/**
 * @fileoverview Communication Channel for inter-agent messaging
 * @module @forge/agent-core/communication
 * @version 1.0.0
 * @license MIT
 */

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import {
  AgentMessage,
  ICommunicationChannel,
  MessageType,
  Priority,
} from '../types';
import { AgentCommunicationError } from '../errors';

/**
 * Message handler type
 */
type MessageHandler = (message: AgentMessage) => void | Promise<void>;

/**
 * Communication channel for inter-agent messaging
 */
export class CommunicationChannel extends EventEmitter implements ICommunicationChannel {
  private readonly subscribers: Map<string, MessageHandler> = new Map();
  private readonly messageQueue: Map<string, AgentMessage[]> = new Map();
  private readonly messageHistory: AgentMessage[] = [];
  private readonly maxHistorySize: number;
  private readonly maxQueueSize: number;
  private isProcessing: boolean = false;

  constructor(options?: {
    maxHistorySize?: number;
    maxQueueSize?: number;
  }) {
    super();
    this.maxHistorySize = options?.maxHistorySize || 1000;
    this.maxQueueSize = options?.maxQueueSize || 100;
  }

  /**
   * Send a message to a specific agent
   */
  public async send(message: AgentMessage): Promise<void> {
    try {
      // Validate message
      this.validateMessage(message);

      // Add to history
      this.addToHistory(message);

      // Get subscriber
      const handler = this.subscribers.get(message.to);
      
      if (!handler) {
        // Queue message if recipient not available
        this.queueMessage(message);
        this.emit('message:queued', message);
        return;
      }

      // Send message
      await this.deliverMessage(message, handler);
      
      this.emit('message:sent', message);
    } catch (error) {
      throw new AgentCommunicationError(
        `Failed to send message: ${error}`,
        { messageId: message.id }
      );
    }
  }

  /**
   * Broadcast a message to all agents
   */
  public async broadcast(message: AgentMessage): Promise<void> {
    try {
      // Validate message
      this.validateMessage(message);

      // Add to history
      this.addToHistory(message);

      // Send to all subscribers
      const promises: Promise<void>[] = [];
      
      for (const [agentId, handler] of this.subscribers) {
        const broadcastMessage = {
          ...message,
          to: agentId,
        };
        
        promises.push(this.deliverMessage(broadcastMessage, handler));
      }

      await Promise.allSettled(promises);
      
      this.emit('message:broadcast', message);
    } catch (error) {
      throw new AgentCommunicationError(
        `Failed to broadcast message: ${error}`,
        { messageId: message.id }
      );
    }
  }

  /**
   * Subscribe an agent to receive messages
   */
  public subscribe(agentId: string, handler: MessageHandler): void {
    if (this.subscribers.has(agentId)) {
      throw new AgentCommunicationError(
        `Agent ${agentId} is already subscribed`
      );
    }

    this.subscribers.set(agentId, handler);
    
    // Process queued messages for this agent
    this.processQueuedMessages(agentId);
    
    this.emit('agent:subscribed', { agentId });
  }

  /**
   * Unsubscribe an agent from receiving messages
   */
  public unsubscribe(agentId: string): void {
    if (!this.subscribers.has(agentId)) {
      return;
    }

    this.subscribers.delete(agentId);
    
    this.emit('agent:unsubscribed', { agentId });
  }

  /**
   * Create a request-response pattern
   */
  public async request(
    from: string,
    to: string,
    payload: unknown,
    timeout: number = 30000
  ): Promise<AgentMessage> {
    return new Promise((resolve, reject) => {
      const requestId = uuidv4();
      const responseHandler = (message: AgentMessage) => {
        if (message.replyTo === requestId) {
          clearTimeout(timer);
          this.removeListener('message:received', responseHandler);
          resolve(message);
        }
      };

      const timer = setTimeout(() => {
        this.removeListener('message:received', responseHandler);
        reject(new AgentCommunicationError(
          `Request timeout after ${timeout}ms`,
          { requestId, from, to }
        ));
      }, timeout);

      this.on('message:received', responseHandler);

      const message: AgentMessage = {
        id: requestId,
        from,
        to,
        type: MessageType.REQUEST,
        priority: Priority.MEDIUM,
        payload,
        context: {
          agentId: from,
          role: null as any, // Will be filled by sender
          sessionId: uuidv4(),
          correlationId: requestId,
          environment: process.env.NODE_ENV || 'development',
          config: {} as any,
          metadata: {},
          startTime: Date.now(),
        },
        timestamp: Date.now(),
      };

      this.send(message).catch(reject);
    });
  }

  /**
   * Reply to a message
   */
  public async reply(
    originalMessage: AgentMessage,
    payload: unknown
  ): Promise<void> {
    const replyMessage: AgentMessage = {
      id: uuidv4(),
      from: originalMessage.to,
      to: originalMessage.from,
      type: MessageType.RESPONSE,
      priority: originalMessage.priority,
      payload,
      context: originalMessage.context,
      timestamp: Date.now(),
      replyTo: originalMessage.id,
    };

    await this.send(replyMessage);
  }

  /**
   * Get message history
   */
  public getHistory(filter?: {
    from?: string;
    to?: string;
    type?: MessageType;
    limit?: number;
  }): AgentMessage[] {
    let messages = [...this.messageHistory];

    if (filter?.from) {
      messages = messages.filter(m => m.from === filter.from);
    }

    if (filter?.to) {
      messages = messages.filter(m => m.to === filter.to);
    }

    if (filter?.type) {
      messages = messages.filter(m => m.type === filter.type);
    }

    if (filter?.limit) {
      messages = messages.slice(-filter.limit);
    }

    return messages;
  }

  /**
   * Get queued messages
   */
  public getQueuedMessages(agentId?: string): AgentMessage[] {
    if (agentId) {
      return this.messageQueue.get(agentId) || [];
    }

    const allQueued: AgentMessage[] = [];
    for (const messages of this.messageQueue.values()) {
      allQueued.push(...messages);
    }
    return allQueued;
  }

  /**
   * Clear message history
   */
  public clearHistory(): void {
    this.messageHistory.length = 0;
  }

  /**
   * Clear message queues
   */
  public clearQueues(): void {
    this.messageQueue.clear();
  }

  /**
   * Get channel statistics
   */
  public getStats(): {
    subscriberCount: number;
    messageHistorySize: number;
    queuedMessageCount: number;
    queuedByAgent: Record<string, number>;
  } {
    const queuedByAgent: Record<string, number> = {};
    let totalQueued = 0;

    for (const [agentId, messages] of this.messageQueue) {
      queuedByAgent[agentId] = messages.length;
      totalQueued += messages.length;
    }

    return {
      subscriberCount: this.subscribers.size,
      messageHistorySize: this.messageHistory.length,
      queuedMessageCount: totalQueued,
      queuedByAgent,
    };
  }

  /**
   * Validate a message
   */
  private validateMessage(message: AgentMessage): void {
    if (!message.id) {
      throw new AgentCommunicationError('Message ID is required');
    }

    if (!message.from) {
      throw new AgentCommunicationError('Message sender is required');
    }

    if (!message.to && message.type !== MessageType.EVENT) {
      throw new AgentCommunicationError('Message recipient is required');
    }

    if (!message.type) {
      throw new AgentCommunicationError('Message type is required');
    }
  }

  /**
   * Deliver a message to a handler
   */
  private async deliverMessage(
    message: AgentMessage,
    handler: MessageHandler
  ): Promise<void> {
    try {
      await handler(message);
      this.emit('message:delivered', message);
    } catch (error) {
      this.emit('message:failed', { message, error });
      throw error;
    }
  }

  /**
   * Add message to history
   */
  private addToHistory(message: AgentMessage): void {
    this.messageHistory.push(message);
    
    // Maintain max history size
    while (this.messageHistory.length > this.maxHistorySize) {
      this.messageHistory.shift();
    }
  }

  /**
   * Queue a message
   */
  private queueMessage(message: AgentMessage): void {
    const queue = this.messageQueue.get(message.to) || [];
    
    if (queue.length >= this.maxQueueSize) {
      throw new AgentCommunicationError(
        `Message queue full for agent ${message.to}`
      );
    }

    queue.push(message);
    this.messageQueue.set(message.to, queue);
  }

  /**
   * Process queued messages for an agent
   */
  private async processQueuedMessages(agentId: string): Promise<void> {
    const queue = this.messageQueue.get(agentId);
    if (!queue || queue.length === 0) {
      return;
    }

    const handler = this.subscribers.get(agentId);
    if (!handler) {
      return;
    }

    // Process messages
    const messages = [...queue];
    this.messageQueue.delete(agentId);

    for (const message of messages) {
      try {
        await this.deliverMessage(message, handler);
      } catch (error) {
        console.error(`Failed to deliver queued message:`, error);
        // Re-queue failed message
        this.queueMessage(message);
      }
    }
  }
}

/**
 * Singleton instance of the communication channel
 */
export const communicationChannel = new CommunicationChannel();
