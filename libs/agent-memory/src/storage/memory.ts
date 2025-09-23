/**
 * @fileoverview In-memory storage backend implementation
 * @module @forge/agent-memory/storage/memory
 * @version 1.0.0
 */

import { BaseStorage } from './base';
import { StorageBackend, StorageConfig } from '../types';
import { SerializationError, DeserializationError } from '../errors';

/**
 * In-memory storage backend with optional size limits
 */
export class MemoryStorage extends BaseStorage {
  private data: Map<string, string>;
  private sizeMap: Map<string, number>;
  private maxSize: number;
  private currentSize: number;

  constructor(config: StorageConfig) {
    super(config);
    this.data = new Map();
    this.sizeMap = new Map();
    this.maxSize = config.options?.maxConnections || Infinity; // Repurpose as max size in MB
    this.currentSize = 0;
  }

  /**
   * Connect to memory storage (immediate)
   */
  async connect(): Promise<void> {
    this.connected = true;
    this.startHealthCheck();
    this.emit('connected', { backend: StorageBackend.MEMORY });
  }

  /**
   * Disconnect from memory storage
   */
  async disconnect(): Promise<void> {
    await this.cleanup();
    this.data.clear();
    this.sizeMap.clear();
    this.currentSize = 0;
    this.emit('disconnected', { backend: StorageBackend.MEMORY });
  }

  /**
   * Get value from memory
   */
  async get<T>(key: string): Promise<T | undefined> {
    return this.executeOperation('get', async () => {
      this.validateKey(key);
      
      const serialized = this.data.get(key);
      if (!serialized) {
        return undefined;
      }
      
      try {
        return this.deserialize<T>(serialized);
      } catch (error) {
        throw new DeserializationError(
          `Failed to deserialize value for key: ${key}`,
          { key, error: (error as Error).message }
        );
      }
    });
  }

  /**
   * Set value in memory
   */
  async set<T>(key: string, value: T): Promise<void> {
    return this.executeOperation('set', async () => {
      this.validateKey(key);
      
      let serialized: string;
      try {
        serialized = this.serialize(value);
      } catch (error) {
        throw new SerializationError(
          `Failed to serialize value for key: ${key}`,
          { key, error: (error as Error).message }
        );
      }
      
      const size = Buffer.byteLength(serialized);
      const oldSize = this.sizeMap.get(key) || 0;
      const newTotalSize = this.currentSize - oldSize + size;
      
      // Check size limit
      if (this.maxSize !== Infinity) {
        const maxBytes = this.maxSize * 1024 * 1024; // Convert MB to bytes
        if (newTotalSize > maxBytes) {
          throw new Error(
            `Storage size limit exceeded: ${newTotalSize} > ${maxBytes}`
          );
        }
      }
      
      this.data.set(key, serialized);
      this.sizeMap.set(key, size);
      this.currentSize = newTotalSize;
    });
  }

  /**
   * Delete value from memory
   */
  async delete(key: string): Promise<boolean> {
    return this.executeOperation('delete', async () => {
      this.validateKey(key);
      
      const size = this.sizeMap.get(key) || 0;
      const deleted = this.data.delete(key);
      
      if (deleted) {
        this.sizeMap.delete(key);
        this.currentSize -= size;
      }
      
      return deleted;
    });
  }

  /**
   * Check if key exists
   */
  async has(key: string): Promise<boolean> {
    return this.executeOperation('has', async () => {
      this.validateKey(key);
      return this.data.has(key);
    });
  }

  /**
   * Get all keys matching pattern
   */
  async keys(pattern?: string): Promise<string[]> {
    return this.executeOperation('keys', async () => {
      const allKeys = Array.from(this.data.keys());
      
      if (!pattern) {
        return allKeys;
      }
      
      // Convert glob pattern to regex
      const regex = this.patternToRegex(pattern);
      return allKeys.filter(key => regex.test(key));
    });
  }

  /**
   * Clear all data
   */
  async clear(): Promise<void> {
    return this.executeOperation('clear', async () => {
      this.data.clear();
      this.sizeMap.clear();
      this.currentSize = 0;
    });
  }

  /**
   * Get total size in bytes
   */
  async size(): Promise<number> {
    return this.executeOperation('size', async () => {
      return this.currentSize;
    });
  }

  /**
   * Get number of entries
   */
  async count(): Promise<number> {
    return this.data.size;
  }

  /**
   * Export all data
   */
  async export(): Promise<Map<string, any>> {
    const exported = new Map<string, any>();
    
    for (const [key, value] of this.data.entries()) {
      try {
        exported.set(key, this.deserialize(value));
      } catch (error) {
        // Skip corrupted entries
        console.error(`Failed to export key ${key}:`, error);
      }
    }
    
    return exported;
  }

  /**
   * Import data
   */
  async import(data: Map<string, any>): Promise<void> {
    for (const [key, value] of data.entries()) {
      await this.set(key, value);
    }
  }

  /**
   * Serialize value to string
   */
  private serialize<T>(value: T): string {
    try {
      return JSON.stringify(value);
    } catch (error) {
      // Fallback for complex objects
      return JSON.stringify(value, (key, val) => {
        if (val instanceof Map) {
          return { __type: 'Map', data: Array.from(val.entries()) };
        }
        if (val instanceof Set) {
          return { __type: 'Set', data: Array.from(val) };
        }
        if (val instanceof Date) {
          return { __type: 'Date', data: val.toISOString() };
        }
        if (val instanceof RegExp) {
          return { __type: 'RegExp', source: val.source, flags: val.flags };
        }
        if (val instanceof Error) {
          return { 
            __type: 'Error', 
            message: val.message, 
            name: val.name,
            stack: val.stack 
          };
        }
        if (typeof val === 'bigint') {
          return { __type: 'BigInt', data: val.toString() };
        }
        if (val === undefined) {
          return { __type: 'undefined' };
        }
        if (typeof val === 'function') {
          return { __type: 'Function', data: val.toString() };
        }
        return val;
      });
    }
  }

  /**
   * Deserialize string to value
   */
  private deserialize<T>(serialized: string): T {
    try {
      return JSON.parse(serialized, (key, val) => {
        if (val && typeof val === 'object' && val.__type) {
          switch (val.__type) {
            case 'Map':
              return new Map(val.data);
            case 'Set':
              return new Set(val.data);
            case 'Date':
              return new Date(val.data);
            case 'RegExp':
              return new RegExp(val.source, val.flags);
            case 'Error':
              const error = new Error(val.message);
              error.name = val.name;
              error.stack = val.stack;
              return error;
            case 'BigInt':
              return BigInt(val.data);
            case 'undefined':
              return undefined;
            case 'Function':
              // Security: Don't eval functions
              return val.data;
            default:
              return val;
          }
        }
        return val;
      });
    } catch (error) {
      throw new DeserializationError(
        `Failed to parse JSON: ${(error as Error).message}`
      );
    }
  }

  /**
   * Convert glob pattern to regex
   */
  private patternToRegex(pattern: string): RegExp {
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    const regex = escaped
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp(`^${regex}$`);
  }

  /**
   * Get storage statistics
   */
  getStats(): {
    entries: number;
    size: number;
    averageEntrySize: number;
    largestEntry?: { key: string; size: number };
  } {
    const entries = this.data.size;
    const size = this.currentSize;
    const averageEntrySize = entries > 0 ? size / entries : 0;
    
    let largestEntry: { key: string; size: number } | undefined;
    let maxSize = 0;
    
    for (const [key, entrySize] of this.sizeMap.entries()) {
      if (entrySize > maxSize) {
        maxSize = entrySize;
        largestEntry = { key, size: entrySize };
      }
    }
    
    return {
      entries,
      size,
      averageEntrySize,
      largestEntry
    };
  }

  /**
   * Defragment memory (no-op for in-memory storage)
   */
  async defragment(): Promise<void> {
    // In-memory storage doesn't need defragmentation
    // But we can trigger garbage collection if needed
    if (global.gc) {
      global.gc();
    }
  }
}
