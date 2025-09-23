/**
 * @fileoverview Storage module exports and factory
 * @module @forge/agent-memory/storage
 * @version 1.0.0
 */

import { IStorageBackend, StorageBackend, StorageConfig } from '../types';
import { BaseStorage } from './base';
import { MemoryStorage } from './memory';
import { DiskStorage } from './disk';
import { HybridStorage } from './hybrid';
import { StorageError } from '../errors';

/**
 * Storage factory for creating storage backends
 */
export class StorageFactory {
  /**
   * Create a storage backend based on configuration
   */
  static create(config: StorageConfig): IStorageBackend {
    switch (config.backend) {
      case StorageBackend.MEMORY:
        return new MemoryStorage(config);
        
      case StorageBackend.DISK:
        return new DiskStorage(config);
        
      case StorageBackend.HYBRID:
        return new HybridStorage(config);
        
      case StorageBackend.REDIS:
        // Redis implementation would be loaded dynamically
        throw new StorageError(
          StorageBackend.REDIS,
          'create',
          'Redis storage requires optional dependency: ioredis'
        );
        
      case StorageBackend.SQLITE:
        // SQLite implementation would be loaded dynamically
        throw new StorageError(
          StorageBackend.SQLITE,
          'create',
          'SQLite storage requires optional dependency: sqlite3'
        );
        
      case StorageBackend.S3:
        // S3 implementation would be loaded dynamically
        throw new StorageError(
          StorageBackend.S3,
          'create',
          'S3 storage requires optional dependency: @aws-sdk/client-s3'
        );
        
      default:
        throw new StorageError(
          'unknown',
          'create',
          `Unknown storage backend: ${config.backend}`
        );
    }
  }

  /**
   * Check if a storage backend is available
   */
  static isAvailable(backend: StorageBackend): boolean {
    switch (backend) {
      case StorageBackend.MEMORY:
      case StorageBackend.DISK:
      case StorageBackend.HYBRID:
        return true;
        
      case StorageBackend.REDIS:
        try {
          require.resolve('ioredis');
          return true;
        } catch {
          return false;
        }
        
      case StorageBackend.SQLITE:
        try {
          require.resolve('sqlite3');
          return true;
        } catch {
          return false;
        }
        
      case StorageBackend.S3:
        try {
          require.resolve('@aws-sdk/client-s3');
          return true;
        } catch {
          return false;
        }
        
      default:
        return false;
    }
  }

  /**
   * Get available storage backends
   */
  static getAvailable(): StorageBackend[] {
    return Object.values(StorageBackend).filter(backend => 
      this.isAvailable(backend)
    );
  }
}

// Re-export storage classes
export { BaseStorage, MemoryStorage, DiskStorage, HybridStorage };

// Export types
export type { IStorageBackend };
