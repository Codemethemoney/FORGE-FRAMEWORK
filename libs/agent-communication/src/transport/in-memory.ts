/**
 * @fileoverview In-Memory Transport implementation for local communication
 * @module @forge/agent-communication/transport
 * @version 1.0.0
 */

import { Transport } from './base';
import { TransportType } from '../types';

/**
 * Message broker for in-memory transport
 */
class InMemoryBroker {
  private static instance: InMemoryBroker;
  private readonly subscribers: Set<InMemoryTransport> = new Set();
  private readonly messageQueue: Array<Buffer | string> = [];
  private processing: boolean = false;

  private constructor() {}

  /**
   * Get singleton instance
   */
  public static getInstance(): InMemoryBroker {
    if (!InMemoryBroker.instance) {
      InMemoryBroker.instance = new InMemoryBroker();
    }
    return InMemoryBroker.instance;
  }

  /**
   * Subscribe a transport
   */
  public subscribe(transport: InMemoryTransport): void {
    this.subscribers.add(transport);
  }

  /**
   * Unsubscribe a transport
   */
  public unsubscribe(transport: InMemoryTransport): void {
    this.subscribers.delete(transport);
  }

  /**
   * Publish a message to all subscribers
   */
  public async publish(data: Buffer | string, sender: InMemoryTransport): Promise<void> {
    // Add to queue for processing
    this.messageQueue.push(data);
    
    // Process queue if not already processing
    if (!this.processing) {
      await this.processQueue(sender);
    }
  }

  /**
   * Process message queue
   */
  private async processQueue(sender: InMemoryTransport): Promise<void> {
    this.processing = true;
    
    while (this.messageQueue.length > 0) {
      const data = this.messageQueue.shift()!;
      
      // Deliver to all subscribers except sender
      for (const subscriber of this.subscribers) {
        if (subscriber !== sender && subscriber.isConnected()) {
          // Use setImmediate to avoid blocking
          setImmediate(() => {
            subscriber.receive(data);
          });
        }
      }
    }
    
    this.processing = false;
  }
}

/**
 * In-Memory Transport for local inter-agent communication
 */
export class InMemoryTransport extends Transport {
  private broker: InMemoryBroker;
  private incomingQueue: Array<Buffer | string> = [];
  private receiveCallback?: (data: Buffer | string) => void;

  constructor() {
    super(TransportType.IN_MEMORY);
    this.broker = InMemoryBroker.getInstance();
  }

  /**
   * Connect to the in-memory broker
   */
  public async connect(): Promise<void> {
    return new Promise((resolve) => {
      // Simulate async connection
      setImmediate(() => {
        this.broker.subscribe(this);
        this.onConnect();
        resolve();
      });
    });
  }

  /**
   * Disconnect from the in-memory broker
   */
  public async disconnect(): Promise<void> {
    return new Promise((resolve) => {
      setImmediate(() => {
        this.broker.unsubscribe(this);
        this.onDisconnect();
        resolve();
      });
    });
  }

  /**
   * Send a message through the broker
   */
  public async send(data: Buffer | string): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Transport not connected');
    }
    
    const bytes = Buffer.isBuffer(data) ? data.length : Buffer.byteLength(data);
    
    return new Promise((resolve, reject) => {
      setImmediate(async () => {
        try {
          await this.broker.publish(data, this);
          this.updateSentStats(bytes);
          resolve();
        } catch (error) {
          this.onError(error as Error);
          reject(error);
        }
      });
    });
  }

  /**
   * Receive a message (called by broker)
   */
  public receive(data: Buffer | string): void {
    if (this.receiveCallback) {
      this.receiveCallback(data);
    } else {
      this.incomingQueue.push(data);
    }
    
    // Emit message event
    this.onMessage(data);
  }

  /**
   * Pull a message from the queue
   */
  public async receive(): Promise<Buffer | string | null> {
    if (this.incomingQueue.length > 0) {
      return this.incomingQueue.shift()!;
    }
    
    // Wait for a message with timeout
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        this.receiveCallback = undefined;
        resolve(null);
      }, 1000); // 1 second timeout
      
      this.receiveCallback = (data) => {
        clearTimeout(timeout);
        this.receiveCallback = undefined;
        resolve(data);
      };
    });
  }

  /**
   * Clear incoming queue
   */
  public clearQueue(): void {
    this.incomingQueue = [];
  }

  /**
   * Get queue size
   */
  public getQueueSize(): number {
    return this.incomingQueue.length;
  }
}
