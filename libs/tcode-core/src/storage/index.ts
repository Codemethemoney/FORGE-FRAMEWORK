/**
 * @module @forge/tcode-core/storage
 * @fileoverview T-Code storage system main implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { EventEmitter } from 'events';
import {
  TCodeHash,
  TCodeStorage,
  StorageOptions,
  StorageStats,
  StorageBackend,
  StorageConfig
} from '../types';
import { StorageError } from '../errors';
import { CompressedStorage } from './compressed';
import { DeduplicatedStorage } from './deduplicated';
import { IntegrityStorage } from './integrity';
import { DiskAdapter } from './disk';
import { RedisAdapter } from './redis';
import { S3Adapter } from './s3';

// Export sub-modules
export { CompressedStorage } from './compressed';
export { DeduplicatedStorage } from './deduplicated';
export { IntegrityStorage } from './integrity';
export { StreamingStorage } from './streaming';
export { DiskAdapter } from './disk';
export { RedisAdapter } from './redis';
export { S3Adapter } from './s3';

/**
 * Storage adapter interface for different backends
 */
interface StorageAdapter {
  store(key: string, value: Uint8Array): Promise<void>;
  retrieve(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<boolean>;
  exists(key: string): Promise<boolean>;
  clear(): Promise<void>;
  getSize(): Promise<number>;
}

/**
 * In-memory storage adapter
 */
class MemoryAdapter implements StorageAdapter {
  private storage = new Map<string, Uint8Array>();
  private totalSize = 0;

  async store(key: string, value: Uint8Array): Promise<void> {
    const existing = this.storage.get(key);
    if (existing) {
      this.totalSize -= existing.length;
    }
    this.storage.set(key, value);
    this.totalSize += value.length;
  }

  async retrieve(key: string): Promise<Uint8Array | null> {
    return this.storage.get(key) || null;
  }

  async delete(key: string): Promise<boolean> {
    const existing = this.storage.get(key);
    if (existing) {
      this.totalSize -= existing.length;
      return this.storage.delete(key);
    }
    return false;
  }

  async exists(key: string): Promise<boolean> {
    return this.storage.has(key);
  }

  async clear(): Promise<void> {
    this.storage.clear();
    this.totalSize = 0;
  }

  async getSize(): Promise<number> {
    return this.totalSize;
  }
}

/**
 * Main T-Code storage implementation
 * Provides content storage with compression, deduplication, and integrity checking
 */
export class TCodeStorage extends EventEmitter implements TCodeStorage {
  private adapter: StorageAdapter;
  private compressedStorage?: CompressedStorage;
  private deduplicatedStorage?: DeduplicatedStorage;
  private integrityStorage?: IntegrityStorage;
  private config: StorageConfig;
  private stats = {
    items: 0,
    size: 0,
    compressed: 0,
    deduplicated: 0,
    writes: 0,
    reads: 0,
    deletes: 0
  };

  private constructor(config: StorageConfig) {
    super();
    this.config = config;
    this.adapter = this.createAdapter(config.backend);
  }

  /**
   * Create and initialize T-Code storage
   * @param config - Storage configuration
   * @returns Initialized storage
   */
  static async create(config: StorageConfig): Promise<TCodeStorage> {
    const storage = new TCodeStorage(config);
    await storage.initialize();
    return storage;
  }

  /**
   * Initialize storage layers
   */
  private async initialize(): Promise<void> {
    try {
      // Initialize adapter if needed
      if (this.adapter instanceof DiskAdapter) {
        await this.adapter.initialize();
      }

      // Initialize compression layer if enabled
      if (this.config.compression) {
        this.compressedStorage = new CompressedStorage(this.adapter);
      }

      // Initialize deduplication layer
      this.deduplicatedStorage = new DeduplicatedStorage(
        this.compressedStorage || this.adapter
      );

      // Initialize integrity layer
      this.integrityStorage = new IntegrityStorage(
        this.deduplicatedStorage
      );

      console.info('[TCodeStorage] Initialized with backend:', this.config.backend);
    } catch (error) {
      throw new StorageError(
        `Failed to initialize storage: ${(error as Error).message}`
      );
    }
  }

  /**
   * Create storage adapter based on backend type
   */
  private createAdapter(backend: StorageBackend): StorageAdapter {
    switch (backend) {
      case 'memory':
        return new MemoryAdapter();
      
      case 'disk':
        return new DiskAdapter(this.config.path);
      
      case 'redis':
        if (!this.config.connectionString) {
          throw new StorageError('Redis backend requires connectionString');
        }
        return new RedisAdapter(this.config.connectionString) as any;
      
      case 's3':
        if (!this.config.connectionString) {
          throw new StorageError('S3 backend requires configuration');
        }
        return new S3Adapter(this.config.connectionString) as any;
      
      default:
        throw new StorageError(`Unknown storage backend: ${backend}`);
    }
  }

  /**
   * Store content with hash
   * @param hash - T-Code hash
   * @param content - Content to store
   * @param options - Storage options
   */
  async store(
    hash: TCodeHash,
    content: Uint8Array,
    options?: StorageOptions
  ): Promise<void> {
    const startTime = performance.now();

    try {
      // Validate input
      if (!hash || !content || content.length === 0) {
        throw new StorageError('Invalid hash or content');
      }

      // Check size limit
      if (this.config.maxSize && content.length > this.config.maxSize) {
        throw new StorageError(
          `Content size ${content.length} exceeds maximum ${this.config.maxSize}`
        );
      }

      // Use integrity storage as the top layer
      const storage = this.integrityStorage || this.adapter;
      await storage.store(hash, content);

      // Update statistics
      this.stats.items++;
      this.stats.size += content.length;
      this.stats.writes++;

      if (options?.compress) {
        this.stats.compressed++;
      }

      // Emit event
      this.emit('content:stored', { hash, size: content.length });

      const duration = performance.now() - startTime;
      if (duration > 10) {
        console.warn(`[TCodeStorage] Slow store: ${duration.toFixed(2)}ms`);
      }
    } catch (error) {
      throw new StorageError(
        `Failed to store content: ${(error as Error).message}`,
        { hash, size: content.length }
      );
    }
  }

  /**
   * Retrieve content by hash
   * @param hash - T-Code hash
   * @returns Content or throws if not found
   */
  async retrieve(hash: TCodeHash): Promise<Uint8Array> {
    const startTime = performance.now();

    try {
      // Use integrity storage as the top layer
      const storage = this.integrityStorage || this.adapter;
      const content = await storage.retrieve(hash);

      if (!content) {
        throw new StorageError(`Content not found: ${hash}`);
      }

      // Update statistics
      this.stats.reads++;

      // Emit event
      this.emit('content:retrieved', { hash, size: content.length });

      const duration = performance.now() - startTime;
      if (duration > 10) {
        console.warn(`[TCodeStorage] Slow retrieve: ${duration.toFixed(2)}ms`);
      }

      return content;
    } catch (error) {
      if (error instanceof StorageError) {
        throw error;
      }
      throw new StorageError(
        `Failed to retrieve content: ${(error as Error).message}`,
        { hash }
      );
    }
  }

  /**
   * Delete content by hash
   * @param hash - T-Code hash
   * @returns True if deleted
   */
  async delete(hash: TCodeHash): Promise<boolean> {
    try {
      const deleted = await this.adapter.delete(hash);

      if (deleted) {
        this.stats.items--;
        this.stats.deletes++;
        this.emit('content:deleted', { hash });
      }

      return deleted;
    } catch (error) {
      throw new StorageError(
        `Failed to delete content: ${(error as Error).message}`,
        { hash }
      );
    }
  }

  /**
   * Check if content exists
   * @param hash - T-Code hash
   * @returns True if exists
   */
  async exists(hash: TCodeHash): Promise<boolean> {
    try {
      return await this.adapter.exists(hash);
    } catch (error) {
      throw new StorageError(
        `Failed to check existence: ${(error as Error).message}`,
        { hash }
      );
    }
  }

  /**
   * Get storage statistics
   */
  async getStats(): Promise<StorageStats> {
    const size = await this.adapter.getSize();
    
    return {
      items: this.stats.items,
      size,
      compressed: this.stats.compressed,
      deduplicated: this.stats.deduplicated
    };
  }

  /**
   * Get detailed statistics
   */
  getDetailedStats(): typeof this.stats & {
    compressionRatio?: number;
    deduplicationRatio?: number;
  } {
    const stats = { ...this.stats };

    if (this.compressedStorage) {
      const compStats = this.compressedStorage.getStats();
      (stats as any).compressionRatio = compStats.ratio;
    }

    if (this.deduplicatedStorage) {
      const dedupStats = this.deduplicatedStorage.getStats();
      (stats as any).deduplicationRatio = dedupStats.ratio;
    }

    return stats;
  }

  /**
   * Clear all stored content
   */
  async clear(): Promise<void> {
    await this.adapter.clear();
    this.stats = {
      items: 0,
      size: 0,
      compressed: 0,
      deduplicated: 0,
      writes: 0,
      reads: 0,
      deletes: 0
    };
    this.emit('storage:cleared');
  }

  /**
   * Flush pending operations
   */
  async flush(): Promise<void> {
    // Flush any pending operations in storage layers
    if (this.integrityStorage) {
      await this.integrityStorage.flush?.();
    }
    if (this.deduplicatedStorage) {
      await this.deduplicatedStorage.flush?.();
    }
    if (this.compressedStorage) {
      await this.compressedStorage.flush?.();
    }
  }

  /**
   * Shutdown storage
   */
  async shutdown(): Promise<void> {
    await this.flush();
    
    // Disconnect adapters if needed
    if (this.adapter instanceof RedisAdapter) {
      await this.adapter.disconnect();
    }
    
    this.emit('storage:shutdown');
  }

  /**
   * Health check for storage
   */
  async healthCheck(): Promise<string> {
    try {
      // Test write and read
      const testHash = 'test-' + Date.now();
      const testData = new Uint8Array([1, 2, 3]);

      await this.store(testHash, testData);
      const retrieved = await this.retrieve(testHash);
      await this.delete(testHash);

      if (!retrieved || retrieved.length !== testData.length) {
        return 'unhealthy';
      }

      return 'healthy';
    } catch {
      return 'unhealthy';
    }
  }
}