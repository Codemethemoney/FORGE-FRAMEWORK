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
 * Message broker for handling inter-agent communication
 */
export class MessageBroker extends EventEmitter implements ICommunicationChannel {
  private readonly subscriptions: Map<string, (message: AgentMessage) => void> = new Map();
  private readonly messageQueue: Map<string, AgentMessage[]> = new Map();
  private readonly messageHistory: AgentMessage[] = [];
  private readonly maxHistorySize: number;
  private readonly maxQueueSize: number;
  private readonly pendingResponses: Map<string, {
    resolve: (message: AgentMessage) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }> = new Map();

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

      // Check if recipient is subscribed
      const handler = this.subscriptions.get(message.to);
      
      if (handler) {
        // Direct delivery
        await this.deliverMessage(message, handler);
      } else {
        // Queue the message
        this.queueMessage(message);
      }

      // Emit event
      this.emit('message:sent', message);
    } catch (error) {
      throw new AgentCommunicationError(
        `Failed to send message: ${error}`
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

      // Deliver to all subscribers
      const promises: Promise<void>[] = [];
      
      for (const [agentId, handler] of this.subscriptions) {
        if (agentId !== message.from) {
          const broadcastMessage = { ...message, to: agentId };
          promises.push(this.deliverMessage(broadcastMessage, handler));
        }
      }

      await Promise.all(promises);

      // Emit event
      this.emit('message:broadcast', message);
    } catch (error) {
      throw new AgentCommunicationError(
        `Failed to broadcast message: ${error}`
      );
    }
  }

  /**
   * Subscribe to messages for an agent
   */
  public subscribe(
    agentId: string,
    handler: (message: AgentMessage) => void
  ): void {
    this.subscriptions.set(agentId, handler);

    // Deliver any queued messages
    const queuedMessages = this.messageQueue.get(agentId);
    if (queuedMessages && queuedMessages.length > 0) {
      this.messageQueue.delete(agentId);
      
      // Deliver messages asynchronously
      setImmediate(() => {
        queuedMessages.forEach(message => {
          this.deliverMessage(message, handler).catch(error => {
            console.error(`Failed to deliver queued message: ${error}`);
          });
        });
      });
    }

    this.emit('agent:subscribed', { agentId });
  }

  /**
   * Unsubscribe an agent from messages
   */
  public unsubscribe(agentId: string): void {
    this.subscriptions.delete(agentId);
    this.emit('agent:unsubscribed', { agentId });
  }

  /**
   * Send a request and wait for response
   */
  public async request(
    message: Omit<AgentMessage, 'id' | 'timestamp'>,
    timeout: number = 30000
  ): Promise<AgentMessage> {
    const requestMessage: AgentMessage = {
      ...message,
      id: uuidv4(),
      timestamp: Date.now(),
      type: MessageType.REQUEST,
    };

    return new Promise((resolve, reject) => {
      // Set up timeout
      const timeoutHandle = setTimeout(() => {
        this.pendingResponses.delete(requestMessage.id);
        reject(new AgentCommunicationError(
          `Request timeout after ${timeout}ms`
        ));
      }, timeout);

      // Store pending response handler
      this.pendingResponses.set(requestMessage.id, {
        resolve,
        reject,
        timeout: timeoutHandle,
      });

      // Send the request
      this.send(requestMessage).catch(error => {
        this.pendingResponses.delete(requestMessage.id);
        clearTimeout(timeoutHandle);
        reject(error);
      });
    });
  }

  /**
   * Send a response to a request
   */
  public async respond(
    originalMessage: AgentMessage,
    responseData: unknown
  ): Promise<void> {
    const responseMessage: AgentMessage = {
      id: uuidv4(),
      from: originalMessage.to,
      to: originalMessage.from,
      type: MessageType.RESPONSE,
      priority: originalMessage.priority,
      payload: responseData,
      context: originalMessage.context,
      timestamp: Date.now(),
      replyTo: originalMessage.id,
    };

    // Check if this is a response to a pending request
    const pending = this.pendingResponses.get(originalMessage.id);
    if (pending) {
      clearTimeout(pending.timeout);
      this.pendingResponses.delete(originalMessage.id);
      pending.resolve(responseMessage);
    } else {
      await this.send(responseMessage);
    }
  }

  /**
   * Get message history
   */
  public getHistory(filter?: {
    from?: string;
    to?: string;
    type?: MessageType;
    startTime?: number;
    endTime?: number;
  }): AgentMessage[] {
    let messages = [...this.messageHistory];

    if (filter) {
      if (filter.from) {
        messages = messages.filter(m => m.from === filter.from);
      }
      if (filter.to) {
        messages = messages.filter(m => m.to === filter.to);
      }
      if (filter.type) {
        messages = messages.filter(m => m.type === filter.type);
      }
      if (filter.startTime) {
        messages = messages.filter(m => m.timestamp >= filter.startTime!);
      }
      if (filter.endTime) {
        messages = messages.filter(m => m.timestamp <= filter.endTime!);
      }
    }

    return messages;
  }

  /**
   * Clear message history
   */
  public clearHistory(): void {
    this.messageHistory.length = 0;
  }

  /**
   * Get queue size for an agent
   */
  public getQueueSize(agentId: string): number {
    const queue = this.messageQueue.get(agentId);
    return queue ? queue.length : 0;
  }

  /**
   * Get total queue size
   */
  public getTotalQueueSize(): number {
    let total = 0;
    for (const queue of this.messageQueue.values()) {
      total += queue.length;
    }
    return total;
  }

  /**
   * Get statistics
   */
  public getStats(): {
    subscriberCount: number;
    queuedMessages: number;
    historySize: number;
    pendingResponses: number;
    messagesByType: Record<string, number>;
    messagesByPriority: Record<string, number>;
  } {
    const messagesByType: Record<string, number> = {};
    const messagesByPriority: Record<string, number> = {};

    for (const message of this.messageHistory) {
      messagesByType[message.type] = (messagesByType[message.type] || 0) + 1;
      messagesByPriority[message.priority] = (messagesByPriority[message.priority] || 0) + 1;
    }

    return {
      subscriberCount: this.subscriptions.size,
      queuedMessages: this.getTotalQueueSize(),
      historySize: this.messageHistory.length,
      pendingResponses: this.pendingResponses.size,
      messagesByType,
      messagesByPriority,
    };
  }

  /**
   * Validate a message
   */
  private validateMessage(message: AgentMessage): void {
    if (!message.id) {
      throw new Error('Message ID is required');
    }
    if (!message.from) {
      throw new Error('Message sender (from) is required');
    }
    if (!message.to && message.type !== MessageType.EVENT) {
      throw new Error('Message recipient (to) is required for non-event messages');
    }
    if (!message.type) {
      throw new Error('Message type is required');
    }
    if (message.priority === undefined) {
      throw new Error('Message priority is required');
    }
  }

  /**
   * Deliver a message to a handler
   */
  private async deliverMessage(
    message: AgentMessage,
    handler: (message: AgentMessage) => void
  ): Promise<void> {
    try {
      // Handle TTL
      if (message.ttl && Date.now() > message.timestamp + message.ttl) {
        this.emit('message:expired', message);
        return;
      }

      // Deliver message
      await handler(message);
      
      this.emit('message:delivered', message);
    } catch (error) {
      this.emit('message:delivery-failed', { message, error });
      throw error;
    }
  }

  /**
   * Queue a message for later delivery
   */
  private queueMessage(message: AgentMessage): void {
    const queue = this.messageQueue.get(message.to) || [];
    
    // Check queue size limit
    if (queue.length >= this.maxQueueSize) {
      // Remove oldest message based on priority
      const lowestPriorityIndex = queue.reduce((minIdx, msg, idx) => {
        return msg.priority > queue[minIdx].priority ? idx : minIdx;
      }, 0);
      queue.splice(lowestPriorityIndex, 1);
    }

    // Add message to queue (priority ordering)
    const insertIndex = queue.findIndex(m => m.priority > message.priority);
    if (insertIndex === -1) {
      queue.push(message);
    } else {
      queue.splice(insertIndex, 0, message);
    }

    this.messageQueue.set(message.to, queue);
    this.emit('message:queued', message);
  }

  /**
   * Add message to history
   */
  private addToHistory(message: AgentMessage): void {
    this.messageHistory.push(message);

    // Maintain history size limit
    while (this.messageHistory.length > this.maxHistorySize) {
      this.messageHistory.shift();
    }
  }

  /**
   * Clear all data
   */
  public clear(): void {
    this.subscriptions.clear();
    this.messageQueue.clear();
    this.messageHistory.length = 0;
    
    // Clear pending responses
    for (const pending of this.pendingResponses.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new Error('Message broker cleared'));
    }
    this.pendingResponses.clear();
    
    this.removeAllListeners();
  }
}

// Singleton instance
export const messageBroker = new MessageBroker();