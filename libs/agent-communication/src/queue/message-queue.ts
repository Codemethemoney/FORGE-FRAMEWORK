/**
 * @fileoverview Message Queue implementation with priority support
 * @module @forge/agent-communication/queue
 * @version 1.0.0
 */

import { EventEmitter } from 'eventemitter3';
import { AgentMessage, Priority, MessageStatus } from '../types';

/**
 * Queue configuration options
 */
export interface QueueConfig {
  /** Maximum queue size */
  maxSize: number;
  /** Queue strategy */
  strategy: 'fifo' | 'lifo' | 'priority';
  /** Persistent storage */
  persistent: boolean;
  /** Dead letter queue settings */
  deadLetter?: {
    enabled: boolean;
    maxRetries: number;
    queue: string;
  };
}

/**
 * Priority queue node
 */
interface QueueNode {
  message: AgentMessage;
  priority: number;
  timestamp: number;
  attempts: number;
}

/**
 * Message Queue with priority support
 */
export class MessageQueue extends EventEmitter {
  private readonly config: QueueConfig;
  private readonly queues: Map<Priority, QueueNode[]>;
  private readonly messageIndex: Map<string, QueueNode>;
  private readonly deadLetterQueue: QueueNode[];
  private size: number = 0;
  private processed: number = 0;
  private failed: number = 0;

  constructor(config: QueueConfig) {
    super();
    this.config = config;
    this.queues = new Map();
    this.messageIndex = new Map();
    this.deadLetterQueue = [];
    
    // Initialize priority queues
    for (const priority of Object.values(Priority)) {
      if (typeof priority === 'number') {
        this.queues.set(priority, []);
      }
    }
  }

  /**
   * Enqueue a message
   */
  public async enqueue(message: AgentMessage): Promise<boolean> {
    // Check capacity
    if (this.size >= this.config.maxSize) {
      this.emit('full');
      
      if (this.config.deadLetter?.enabled) {
        this.moveToDeadLetter({
          message,
          priority: message.priority,
          timestamp: Date.now(),
          attempts: 0
        });
      }
      
      return false;
    }
    
    // Create queue node
    const node: QueueNode = {
      message,
      priority: message.priority,
      timestamp: Date.now(),
      attempts: 0
    };
    
    // Add to appropriate queue
    const queue = this.queues.get(message.priority);
    
    if (!queue) {
      throw new Error(`Invalid priority: ${message.priority}`);
    }
    
    // Add based on strategy
    switch (this.config.strategy) {
      case 'fifo':
        queue.push(node);
        break;
        
      case 'lifo':
        queue.unshift(node);
        break;
        
      case 'priority':
        // Insert in sorted order by timestamp within priority
        const insertIndex = this.findInsertIndex(queue, node);
        queue.splice(insertIndex, 0, node);
        break;
        
      default:
        queue.push(node);
    }
    
    // Update index
    this.messageIndex.set(message.id, node);
    
    // Update size
    this.size++;
    
    // Emit event
    this.emit('enqueued', message);
    
    // Persist if configured
    if (this.config.persistent) {
      await this.persist();
    }
    
    return true;
  }

  /**
   * Dequeue a message
   */
  public async dequeue(): Promise<AgentMessage | null> {
    // Process in priority order
    for (const priority of [
      Priority.CRITICAL,
      Priority.HIGH,
      Priority.MEDIUM,
      Priority.LOW,
      Priority.IDLE
    ]) {
      const queue = this.queues.get(priority);
      
      if (queue && queue.length > 0) {
        const node = queue.shift()!;
        
        // Remove from index
        this.messageIndex.delete(node.message.id);
        
        // Update size
        this.size--;
        
        // Update processed count
        this.processed++;
        
        // Emit event
        this.emit('dequeued', node.message);
        
        // Persist if configured
        if (this.config.persistent) {
          await this.persist();
        }
        
        return node.message;
      }
    }
    
    return null;
  }

  /**
   * Peek at next message without removing
   */
  public peek(): AgentMessage | null {
    for (const priority of [
      Priority.CRITICAL,
      Priority.HIGH,
      Priority.MEDIUM,
      Priority.LOW,
      Priority.IDLE
    ]) {
      const queue = this.queues.get(priority);
      
      if (queue && queue.length > 0) {
        return queue[0]!.message;
      }
    }
    
    return null;
  }

  /**
   * Remove a specific message
   */
  public remove(messageId: string): boolean {
    const node = this.messageIndex.get(messageId);
    
    if (!node) {
      return false;
    }
    
    // Find and remove from queue
    const queue = this.queues.get(node.priority);
    
    if (queue) {
      const index = queue.indexOf(node);
      
      if (index !== -1) {
        queue.splice(index, 1);
        this.messageIndex.delete(messageId);
        this.size--;
        
        this.emit('removed', node.message);
        return true;
      }
    }
    
    return false;
  }

  /**
   * Requeue a message (for retry)
   */
  public async requeue(message: AgentMessage): Promise<boolean> {
    const node = this.messageIndex.get(message.id);
    
    if (node) {
      // Update attempts
      node.attempts++;
      
      // Check if should go to dead letter
      if (
        this.config.deadLetter?.enabled &&
        node.attempts >= this.config.deadLetter.maxRetries
      ) {
        this.moveToDeadLetter(node);
        return false;
      }
      
      // Remove and re-add
      this.remove(message.id);
      return this.enqueue(message);
    }
    
    return this.enqueue(message);
  }

  /**
   * Move message to dead letter queue
   */
  private moveToDeadLetter(node: QueueNode): void {
    this.deadLetterQueue.push(node);
    node.message.status = MessageStatus.FAILED;
    this.failed++;
    
    this.emit('deadLetter', node.message);
  }

  /**
   * Get dead letter messages
   */
  public getDeadLetterMessages(): AgentMessage[] {
    return this.deadLetterQueue.map(node => node.message);
  }

  /**
   * Clear dead letter queue
   */
  public clearDeadLetter(): void {
    this.deadLetterQueue.length = 0;
  }

  /**
   * Find insert index for priority queue
   */
  private findInsertIndex(queue: QueueNode[], node: QueueNode): number {
    let left = 0;
    let right = queue.length;
    
    while (left < right) {
      const mid = Math.floor((left + right) / 2);
      
      if (queue[mid]!.timestamp <= node.timestamp) {
        left = mid + 1;
      } else {
        right = mid;
      }
    }
    
    return left;
  }

  /**
   * Clear all queues
   */
  public clear(): void {
    for (const queue of this.queues.values()) {
      queue.length = 0;
    }
    
    this.messageIndex.clear();
    this.size = 0;
    
    this.emit('cleared');
  }

  /**
   * Check if queue is empty
   */
  public isEmpty(): boolean {
    return this.size === 0;
  }

  /**
   * Check if queue is full
   */
  public isFull(): boolean {
    return this.size >= this.config.maxSize;
  }

  /**
   * Get queue size
   */
  public getSize(): number {
    return this.size;
  }

  /**
   * Get size by priority
   */
  public getSizeByPriority(priority: Priority): number {
    const queue = this.queues.get(priority);
    return queue ? queue.length : 0;
  }

  /**
   * Get queue statistics
   */
  public getStats(): {
    size: number;
    capacity: number;
    utilization: number;
    processed: number;
    failed: number;
    deadLetterSize: number;
    byPriority: Record<Priority, number>;
  } {
    const byPriority: Record<Priority, number> = {} as any;
    
    for (const [priority, queue] of this.queues) {
      byPriority[priority] = queue.length;
    }
    
    return {
      size: this.size,
      capacity: this.config.maxSize,
      utilization: (this.size / this.config.maxSize) * 100,
      processed: this.processed,
      failed: this.failed,
      deadLetterSize: this.deadLetterQueue.length,
      byPriority
    };
  }

  /**
   * Persist queue to storage (stub)
   */
  private async persist(): Promise<void> {
    // In production, this would save to disk or database
    // For now, it's a no-op
  }

  /**
   * Restore queue from storage (stub)
   */
  public async restore(): Promise<void> {
    // In production, this would load from disk or database
    // For now, it's a no-op
  }

  /**
   * Get all messages (for debugging)
   */
  public getAllMessages(): AgentMessage[] {
    const messages: AgentMessage[] = [];
    
    for (const queue of this.queues.values()) {
      for (const node of queue) {
        messages.push(node.message);
      }
    }
    
    return messages;
  }

  /**
   * Drain queue (process all messages with handler)
   */
  public async drain(
    handler: (message: AgentMessage) => Promise<void>
  ): Promise<void> {
    while (!this.isEmpty()) {
      const message = await this.dequeue();
      
      if (message) {
        try {
          await handler(message);
        } catch (error) {
          this.failed++;
          
          if (this.config.deadLetter?.enabled) {
            this.moveToDeadLetter({
              message,
              priority: message.priority,
              timestamp: Date.now(),
              attempts: 1
            });
          }
        }
      }
    }
  }
}
