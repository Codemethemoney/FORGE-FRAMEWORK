/**
 * @module @forge/tcode-core/storage/redis
 * @fileoverview Redis storage adapter implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { StorageError } from '../errors';

/**
 * Redis client interface (compatible with ioredis/redis)
 */
interface RedisClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  del(key: string): Promise<number>;
  exists(key: string): Promise<number>;
  hset(hash: string, field: string, value: string): Promise<number>;
  hget(hash: string, field: string): Promise<string | null>;
  hdel(hash: string, field: string): Promise<number>;
  hgetall(hash: string): Promise<Record<string, string>>;
  dbsize(): Promise<number>;
  flushdb(): Promise<void>;
  ping(): Promise<string>;
  quit(): Promise<void>;
}

/**
 * Redis storage adapter for distributed caching
 */
export class RedisAdapter {
  private client: RedisClient | null = null;
  private prefix: string;
  private indexKey: string;
  private connected: boolean = false;

  constructor(connectionString: string, prefix: string = 'tcode:') {
    this.prefix = prefix;
    this.indexKey = `${prefix}index`;
    this.initializeClient(connectionString);
  }

  /**
   * Initialize Redis client
   */
  private async initializeClient(connectionString: string): Promise<void> {
    try {
      // Dynamic import to avoid dependency if not used
      const redis = await import('ioredis');
      this.client = new redis.default(connectionString) as any;
      
      // Test connection
      await this.client!.ping();
      this.connected = true;
      
      console.info('[RedisAdapter] Connected to Redis');
    } catch (error) {
      // Fallback to in-memory mock if Redis not available
      console.warn('[RedisAdapter] Redis not available, using in-memory mock');
      this.client = this.createMockClient();
      this.connected = true;
    }
  }

  /**
   * Create mock Redis client for testing
   */
  private createMockClient(): RedisClient {
    const storage = new Map<string, string>();
    const hashes = new Map<string, Map<string, string>>();

    return {
      async get(key: string): Promise<string | null> {
        return storage.get(key) || null;
      },
      async set(key: string, value: string): Promise<void> {
        storage.set(key, value);
      },
      async del(key: string): Promise<number> {
        return storage.delete(key) ? 1 : 0;
      },
      async exists(key: string): Promise<number> {
        return storage.has(key) ? 1 : 0;
      },
      async hset(hash: string, field: string, value: string): Promise<number> {
        if (!hashes.has(hash)) {
          hashes.set(hash, new Map());
        }
        hashes.get(hash)!.set(field, value);
        return 1;
      },
      async hget(hash: string, field: string): Promise<string | null> {
        return hashes.get(hash)?.get(field) || null;
      },
      async hdel(hash: string, field: string): Promise<number> {
        return hashes.get(hash)?.delete(field) ? 1 : 0;
      },
      async hgetall(hash: string): Promise<Record<string, string>> {
        const map = hashes.get(hash);
        if (!map) return {};
        return Object.fromEntries(map);
      },
      async dbsize(): Promise<number> {
        return storage.size;
      },
      async flushdb(): Promise<void> {
        storage.clear();
        hashes.clear();
      },
      async ping(): Promise<string> {
        return 'PONG';
      },
      async quit(): Promise<void> {
        // No-op for mock
      }
    };
  }

  /**
   * Store content in Redis
   */
  async store(key: string, value: Uint8Array): Promise<void> {
    await this.ensureConnected();

    try {
      const prefixedKey = this.prefix + key;
      
      // Convert Uint8Array to base64 for storage
      const base64 = Buffer.from(value).toString('base64');
      
      // Store content
      await this.client!.set(prefixedKey, base64);
      
      // Update index with metadata
      await this.client!.hset(this.indexKey, key, JSON.stringify({
        size: value.length,
        timestamp: Date.now()
      }));
    } catch (error) {
      throw new StorageError(`Failed to store in Redis: ${(error as Error).message}`);
    }
  }

  /**
   * Retrieve content from Redis
   */
  async retrieve(key: string): Promise<Uint8Array | null> {
    await this.ensureConnected();

    try {
      const prefixedKey = this.prefix + key;
      const base64 = await this.client!.get(prefixedKey);
      
      if (!base64) {
        return null;
      }

      // Convert base64 back to Uint8Array
      return new Uint8Array(Buffer.from(base64, 'base64'));
    } catch (error) {
      throw new StorageError(`Failed to retrieve from Redis: ${(error as Error).message}`);
    }
  }

  /**
   * Delete content from Redis
   */
  async delete(key: string): Promise<boolean> {
    await this.ensureConnected();

    try {
      const prefixedKey = this.prefix + key;
      
      // Delete content
      const deleted = await this.client!.del(prefixedKey);
      
      // Remove from index
      await this.client!.hdel(this.indexKey, key);
      
      return deleted > 0;
    } catch (error) {
      throw new StorageError(`Failed to delete from Redis: ${(error as Error).message}`);
    }
  }

  /**
   * Check if content exists in Redis
   */
  async exists(key: string): Promise<boolean> {
    await this.ensureConnected();

    try {
      const prefixedKey = this.prefix + key;
      const exists = await this.client!.exists(prefixedKey);
      return exists > 0;
    } catch (error) {
      throw new StorageError(`Failed to check existence in Redis: ${(error as Error).message}`);
    }
  }

  /**
   * Clear all stored content
   */
  async clear(): Promise<void> {
    await this.ensureConnected();

    try {
      // Get all keys from index
      const index = await this.client!.hgetall(this.indexKey);
      
      // Delete all content keys
      for (const key of Object.keys(index)) {
        const prefixedKey = this.prefix + key;
        await this.client!.del(prefixedKey);
      }
      
      // Clear index
      await this.client!.del(this.indexKey);
    } catch (error) {
      throw new StorageError(`Failed to clear Redis storage: ${(error as Error).message}`);
    }
  }

  /**
   * Get total size of stored content
   */
  async getSize(): Promise<number> {
    await this.ensureConnected();

    try {
      const index = await this.client!.hgetall(this.indexKey);
      let totalSize = 0;
      
      for (const metadataStr of Object.values(index)) {
        const metadata = JSON.parse(metadataStr);
        totalSize += metadata.size;
      }
      
      return totalSize;
    } catch (error) {
      throw new StorageError(`Failed to get size from Redis: ${(error as Error).message}`);
    }
  }

  /**
   * Ensure connected to Redis
   */
  private async ensureConnected(): Promise<void> {
    if (!this.connected || !this.client) {
      throw new StorageError('Redis client not connected');
    }

    // Ping to verify connection
    try {
      await this.client.ping();
    } catch (error) {
      this.connected = false;
      throw new StorageError(`Redis connection lost: ${(error as Error).message}`);
    }
  }

  /**
   * Get storage statistics
   */
  async getStats(): Promise<{
    totalItems: number;
    totalSize: number;
    connected: boolean;
  }> {
    await this.ensureConnected();

    try {
      const index = await this.client!.hgetall(this.indexKey);
      const totalItems = Object.keys(index).length;
      const totalSize = await this.getSize();

      return {
        totalItems,
        totalSize,
        connected: this.connected
      };
    } catch (error) {
      return {
        totalItems: 0,
        totalSize: 0,
        connected: false
      };
    }
  }

  /**
   * Disconnect from Redis
   */
  async disconnect(): Promise<void> {
    if (this.client && this.connected) {
      await this.client.quit();
      this.connected = false;
      console.info('[RedisAdapter] Disconnected from Redis');
    }
  }
}