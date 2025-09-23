/**
 * @fileoverview Memory Manager for Agent Framework
 * @module @forge/agent-core/memory
 * @version 1.0.0
 * @license MIT
 */

import { AgentMemory } from '../types';
import { MemoryLimitExceededError } from '../errors';

/**
 * LRU (Least Recently Used) cache implementation for memory management
 */
export class MemoryManager {
  private readonly memory: AgentMemory;
  private readonly accessOrder: Map<string, number> = new Map();
  private accessCounter: number = 0;

  constructor(memory: AgentMemory) {
    this.memory = memory;
  }

  /**
   * Set a value in memory with LRU eviction
   */
  public set(key: string, value: unknown): void {
    const size = this.estimateSize(value);
    
    // Check if we need to evict items
    while (this.memory.size + size > this.memory.maxSize && this.memory.data.size > 0) {
      this.evictLRU();
    }

    // Check if single item exceeds max size
    if (size > this.memory.maxSize) {
      throw new MemoryLimitExceededError(
        `Item size (${size} bytes) exceeds maximum memory limit (${this.memory.maxSize} bytes)`
      );
    }

    // Remove old value if it exists
    if (this.memory.data.has(key)) {
      const oldValue = this.memory.data.get(key);
      this.memory.size -= this.estimateSize(oldValue);
    }

    // Set new value
    this.memory.data.set(key, value);
    this.memory.size += size;
    this.memory.lastAccessed = Date.now();
    
    // Update access order
    this.accessOrder.set(key, this.accessCounter++);
  }

  /**
   * Get a value from memory
   */
  public get(key: string): unknown {
    if (this.memory.data.has(key)) {
      this.memory.hits++;
      this.memory.lastAccessed = Date.now();
      
      // Update access order
      this.accessOrder.set(key, this.accessCounter++);
      
      return this.memory.data.get(key);
    }

    this.memory.misses++;
    return undefined;
  }

  /**
   * Check if a key exists in memory
   */
  public has(key: string): boolean {
    return this.memory.data.has(key);
  }

  /**
   * Delete a key from memory
   */
  public delete(key: string): boolean {
    if (this.memory.data.has(key)) {
      const value = this.memory.data.get(key);
      this.memory.size -= this.estimateSize(value);
      this.memory.data.delete(key);
      this.accessOrder.delete(key);
      return true;
    }
    return false;
  }

  /**
   * Clear all memory
   */
  public clear(): void {
    this.memory.data.clear();
    this.accessOrder.clear();
    this.memory.size = 0;
    this.memory.hits = 0;
    this.memory.misses = 0;
    this.accessCounter = 0;
  }

  /**
   * Get memory statistics
   */
  public getStats(): {
    size: number;
    maxSize: number;
    utilization: number;
    hitRate: number;
    itemCount: number;
  } {
    const total = this.memory.hits + this.memory.misses;
    const hitRate = total > 0 ? this.memory.hits / total : 0;

    return {
      size: this.memory.size,
      maxSize: this.memory.maxSize,
      utilization: this.memory.size / this.memory.maxSize,
      hitRate,
      itemCount: this.memory.data.size,
    };
  }

  /**
   * Get all keys in memory
   */
  public keys(): string[] {
    return Array.from(this.memory.data.keys());
  }

  /**
   * Get all values in memory
   */
  public values(): unknown[] {
    return Array.from(this.memory.data.values());
  }

  /**
   * Get all entries in memory
   */
  public entries(): Array<[string, unknown]> {
    return Array.from(this.memory.data.entries());
  }

  /**
   * Compact memory by removing expired items
   */
  public compact(): void {
    // This can be extended to support TTL-based expiration
    // For now, just trigger LRU eviction if over 90% capacity
    if (this.memory.size > this.memory.maxSize * 0.9) {
      const targetSize = this.memory.maxSize * 0.7;
      while (this.memory.size > targetSize && this.memory.data.size > 0) {
        this.evictLRU();
      }
    }
  }

  /**
   * Evict the least recently used item
   */
  private evictLRU(): void {
    let lruKey: string | undefined;
    let lruAccess = Infinity;

    for (const [key, accessTime] of this.accessOrder) {
      if (accessTime < lruAccess) {
        lruAccess = accessTime;
        lruKey = key;
      }
    }

    if (lruKey !== undefined) {
      this.delete(lruKey);
    }
  }

  /**
   * Estimate the size of a value in bytes
   */
  private estimateSize(value: unknown): number {
    if (value === null || value === undefined) {
      return 0;
    }

    switch (typeof value) {
      case 'boolean':
        return 4;
      case 'number':
        return 8;
      case 'string':
        return (value as string).length * 2; // UTF-16
      case 'object':
        if (value instanceof Date) {
          return 8;
        }
        if (value instanceof RegExp) {
          return (value as RegExp).source.length * 2;
        }
        if (Array.isArray(value)) {
          return value.reduce((sum, item) => sum + this.estimateSize(item), 24);
        }
        if (value instanceof Map) {
          let size = 24;
          for (const [k, v] of value) {
            size += this.estimateSize(k) + this.estimateSize(v);
          }
          return size;
        }
        if (value instanceof Set) {
          let size = 24;
          for (const item of value) {
            size += this.estimateSize(item);
          }
          return size;
        }
        if (Buffer.isBuffer(value)) {
          return (value as Buffer).length;
        }
        // For regular objects
        return JSON.stringify(value).length * 2;
      default:
        return 0;
    }
  }

  /**
   * Serialize memory state for persistence
   */
  public serialize(): string {
    const data: Record<string, unknown> = {};
    for (const [key, value] of this.memory.data) {
      data[key] = value;
    }

    return JSON.stringify({
      data,
      stats: this.getStats(),
      timestamp: Date.now(),
    });
  }

  /**
   * Deserialize memory state from persistence
   */
  public deserialize(serialized: string): void {
    try {
      const parsed = JSON.parse(serialized);
      
      this.clear();
      
      for (const [key, value] of Object.entries(parsed.data)) {
        this.set(key, value);
      }
    } catch (error) {
      throw new Error(`Failed to deserialize memory: ${error}`);
    }
  }
}
