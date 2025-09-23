/**
 * @fileoverview Base Transport interface for message communication
 * @module @forge/agent-communication/transport
 * @version 1.0.0
 */

import { EventEmitter } from 'eventemitter3';
import { AgentMessage, TransportType } from '../types';

/**
 * Transport statistics
 */
export interface TransportStats {
  /** Messages sent */
  sent: number;
  /** Messages received */
  received: number;
  /** Bytes sent */
  bytesSent: number;
  /** Bytes received */
  bytesReceived: number;
  /** Errors encountered */
  errors: number;
  /** Connection uptime in ms */
  uptime: number;
  /** Last activity timestamp */
  lastActivity: number;
}

/**
 * Base Transport abstract class
 */
export abstract class Transport extends EventEmitter {
  protected readonly type: TransportType;
  protected isConnected: boolean = false;
  protected stats: TransportStats;
  protected connectionStart: number = 0;

  constructor(type: TransportType) {
    super();
    this.type = type;
    this.stats = {
      sent: 0,
      received: 0,
      bytesSent: 0,
      bytesReceived: 0,
      errors: 0,
      uptime: 0,
      lastActivity: Date.now()
    };
  }

  /**
   * Connect to transport
   */
  public abstract connect(): Promise<void>;

  /**
   * Disconnect from transport
   */
  public abstract disconnect(): Promise<void>;

  /**
   * Send a message
   */
  public abstract send(data: Buffer | string): Promise<void>;

  /**
   * Receive messages (for pull-based transports)
   */
  public abstract receive(): Promise<Buffer | string | null>;

  /**
   * Check connection status
   */
  public async isConnected(): Promise<boolean> {
    return this.isConnected;
  }

  /**
   * Get transport type
   */
  public getType(): TransportType {
    return this.type;
  }

  /**
   * Get transport statistics
   */
  public getStats(): TransportStats {
    return {
      ...this.stats,
      uptime: this.isConnected ? Date.now() - this.connectionStart : 0
    };
  }

  /**
   * Reset statistics
   */
  public resetStats(): void {
    this.stats = {
      sent: 0,
      received: 0,
      bytesSent: 0,
      bytesReceived: 0,
      errors: 0,
      uptime: 0,
      lastActivity: Date.now()
    };
  }

  /**
   * Update statistics for sent message
   */
  protected updateSentStats(bytes: number): void {
    this.stats.sent++;
    this.stats.bytesSent += bytes;
    this.stats.lastActivity = Date.now();
  }

  /**
   * Update statistics for received message
   */
  protected updateReceivedStats(bytes: number): void {
    this.stats.received++;
    this.stats.bytesReceived += bytes;
    this.stats.lastActivity = Date.now();
  }

  /**
   * Record an error
   */
  protected recordError(): void {
    this.stats.errors++;
  }

  /**
   * Handle connection established
   */
  protected onConnect(): void {
    this.isConnected = true;
    this.connectionStart = Date.now();
    this.emit('connected');
  }

  /**
   * Handle connection closed
   */
  protected onDisconnect(): void {
    this.isConnected = false;
    this.emit('disconnected');
  }

  /**
   * Handle error
   */
  protected onError(error: Error): void {
    this.recordError();
    this.emit('error', error);
  }

  /**
   * Handle received message
   */
  protected onMessage(data: Buffer | string): void {
    const bytes = Buffer.isBuffer(data) ? data.length : Buffer.byteLength(data);
    this.updateReceivedStats(bytes);
    
    // Parse and emit message
    try {
      const message = typeof data === 'string' ? 
        JSON.parse(data) : 
        JSON.parse(data.toString());
      
      this.emit('message', message);
    } catch (error) {
      this.onError(error as Error);
    }
  }
}
