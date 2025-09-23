/**
 * @fileoverview Message Serialization for efficient data transfer
 * @module @forge/agent-communication/serialization
 * @version 1.0.0
 */

import * as msgpack from 'msgpack-lite';
import { AgentMessage } from '../types';

/**
 * Serialization configuration
 */
export interface SerializerConfig {
  /** Serialization format */
  format: 'json' | 'msgpack' | 'protobuf';
  /** Compression settings */
  compression?: {
    enabled: boolean;
    algorithm: 'gzip' | 'snappy' | 'lz4';
    level?: number;
  };
  /** Schema validation */
  validateSchema?: boolean;
}

/**
 * Serialization statistics
 */
export interface SerializationStats {
  /** Total serializations */
  serializations: number;
  /** Total deserializations */
  deserializations: number;
  /** Total bytes serialized */
  bytesOut: number;
  /** Total bytes deserialized */
  bytesIn: number;
  /** Average serialization time */
  avgSerializationTime: number;
  /** Average deserialization time */
  avgDeserializationTime: number;
  /** Compression ratio */
  compressionRatio: number;
}

/**
 * Message Serializer for efficient data transfer
 */
export class MessageSerializer {
  private readonly config: SerializerConfig;
  private readonly stats: SerializationStats;
  private serializationTimes: number[] = [];
  private deserializationTimes: number[] = [];

  constructor(config: SerializerConfig) {
    this.config = config;
    this.stats = {
      serializations: 0,
      deserializations: 0,
      bytesOut: 0,
      bytesIn: 0,
      avgSerializationTime: 0,
      avgDeserializationTime: 0,
      compressionRatio: 1.0
    };
  }

  /**
   * Serialize a message
   */
  public async serialize(message: AgentMessage): Promise<Buffer> {
    const startTime = Date.now();
    
    try {
      // Validate message if configured
      if (this.config.validateSchema) {
        this.validateMessage(message);
      }
      
      let data: Buffer;
      
      // Serialize based on format
      switch (this.config.format) {
        case 'msgpack':
          data = this.serializeMsgPack(message);
          break;
          
        case 'protobuf':
          // Protobuf would require schema definitions
          // For now, fallback to JSON
          data = this.serializeJSON(message);
          break;
          
        case 'json':
        default:
          data = this.serializeJSON(message);
      }
      
      // Apply compression if enabled
      if (this.config.compression?.enabled) {
        data = await this.compress(data);
      }
      
      // Update statistics
      this.updateSerializationStats(data.length, Date.now() - startTime);
      
      return data;
    } catch (error) {
      throw new Error(`Serialization failed: ${(error as Error).message}`);
    }
  }

  /**
   * Deserialize a message
   */
  public async deserialize(data: Buffer): Promise<AgentMessage> {
    const startTime = Date.now();
    
    try {
      let decompressed = data;
      
      // Decompress if needed
      if (this.config.compression?.enabled) {
        decompressed = await this.decompress(data);
      }
      
      let message: AgentMessage;
      
      // Deserialize based on format
      switch (this.config.format) {
        case 'msgpack':
          message = this.deserializeMsgPack(decompressed);
          break;
          
        case 'protobuf':
          // Protobuf would require schema definitions
          // For now, fallback to JSON
          message = this.deserializeJSON(decompressed);
          break;
          
        case 'json':
        default:
          message = this.deserializeJSON(decompressed);
      }
      
      // Validate deserialized message if configured
      if (this.config.validateSchema) {
        this.validateMessage(message);
      }
      
      // Update statistics
      this.updateDeserializationStats(data.length, Date.now() - startTime);
      
      return message;
    } catch (error) {
      throw new Error(`Deserialization failed: ${(error as Error).message}`);
    }
  }

  /**
   * Serialize to JSON
   */
  private serializeJSON(message: AgentMessage): Buffer {
    return Buffer.from(JSON.stringify(message));
  }

  /**
   * Deserialize from JSON
   */
  private deserializeJSON(data: Buffer): AgentMessage {
    return JSON.parse(data.toString());
  }

  /**
   * Serialize to MessagePack
   */
  private serializeMsgPack(message: AgentMessage): Buffer {
    return msgpack.encode(message);
  }

  /**
   * Deserialize from MessagePack
   */
  private deserializeMsgPack(data: Buffer): AgentMessage {
    return msgpack.decode(data);
  }

  /**
   * Compress data
   */
  private async compress(data: Buffer): Promise<Buffer> {
    // In production, would use actual compression libraries
    // For now, return as-is
    return data;
  }

  /**
   * Decompress data
   */
  private async decompress(data: Buffer): Promise<Buffer> {
    // In production, would use actual compression libraries
    // For now, return as-is
    return data;
  }

  /**
   * Validate message schema
   */
  private validateMessage(message: AgentMessage): void {
    // Basic validation
    if (!message.id || typeof message.id !== 'string') {
      throw new Error('Invalid message: missing or invalid id');
    }
    
    if (!message.from || !message.to) {
      throw new Error('Invalid message: missing from or to');
    }
    
    if (!message.type) {
      throw new Error('Invalid message: missing type');
    }
    
    if (message.priority === undefined || message.priority === null) {
      throw new Error('Invalid message: missing priority');
    }
    
    if (!message.context) {
      throw new Error('Invalid message: missing context');
    }
    
    if (typeof message.timestamp !== 'number') {
      throw new Error('Invalid message: invalid timestamp');
    }
  }

  /**
   * Update serialization statistics
   */
  private updateSerializationStats(bytes: number, time: number): void {
    this.stats.serializations++;
    this.stats.bytesOut += bytes;
    
    this.serializationTimes.push(time);
    if (this.serializationTimes.length > 100) {
      this.serializationTimes.shift();
    }
    
    this.stats.avgSerializationTime = 
      this.serializationTimes.reduce((a, b) => a + b, 0) / this.serializationTimes.length;
  }

  /**
   * Update deserialization statistics
   */
  private updateDeserializationStats(bytes: number, time: number): void {
    this.stats.deserializations++;
    this.stats.bytesIn += bytes;
    
    this.deserializationTimes.push(time);
    if (this.deserializationTimes.length > 100) {
      this.deserializationTimes.shift();
    }
    
    this.stats.avgDeserializationTime = 
      this.deserializationTimes.reduce((a, b) => a + b, 0) / this.deserializationTimes.length;
    
    // Update compression ratio
    if (this.stats.bytesIn > 0) {
      this.stats.compressionRatio = this.stats.bytesOut / this.stats.bytesIn;
    }
  }

  /**
   * Get serialization statistics
   */
  public getStats(): SerializationStats {
    return { ...this.stats };
  }

  /**
   * Reset statistics
   */
  public resetStats(): void {
    this.stats.serializations = 0;
    this.stats.deserializations = 0;
    this.stats.bytesOut = 0;
    this.stats.bytesIn = 0;
    this.stats.avgSerializationTime = 0;
    this.stats.avgDeserializationTime = 0;
    this.stats.compressionRatio = 1.0;
    this.serializationTimes = [];
    this.deserializationTimes = [];
  }

  /**
   * Clone a message (deep copy)
   */
  public cloneMessage(message: AgentMessage): AgentMessage {
    // Use serialization for deep cloning
    if (this.config.format === 'msgpack') {
      return msgpack.decode(msgpack.encode(message));
    } else {
      return JSON.parse(JSON.stringify(message));
    }
  }

  /**
   * Get estimated message size
   */
  public getEstimatedSize(message: AgentMessage): number {
    try {
      const serialized = this.config.format === 'msgpack' 
        ? msgpack.encode(message)
        : Buffer.from(JSON.stringify(message));
      
      return serialized.length;
    } catch {
      return 0;
    }
  }

  /**
   * Check if a message is too large
   */
  public isMessageTooLarge(message: AgentMessage, maxSize: number): boolean {
    return this.getEstimatedSize(message) > maxSize;
  }
}
