/**
 * @fileoverview Cache module exports and factory
 * @module @forge/agent-memory/cache
 * @version 1.0.0
 */

import { ICache, CacheConfig, EvictionPolicy } from '../types';
import { LRUCache } from './lru';
import { MultiTierCache } from './multi-tier';
import { CacheError } from '../errors';

/**
 * Cache factory for creating cache implementations
 */
export class CacheFactory {
  /**
   * Create a cache based on eviction policy
   */
  static create<T = any>(config: CacheConfig): ICache<T> {
    switch (config.evictionPolicy) {
      case EvictionPolicy.LRU:
        return new LRUCache<T>(config);
        
      case EvictionPolicy.LFU:
        // LFU implementation would be similar to LRU but track frequency
        return new LRUCache<T>(config); // Fallback to LRU
        
      case EvictionPolicy.FIFO:
        // FIFO implementation would be simpler than LRU
        return new LRUCache<T>(config); // Fallback to LRU
        
      case EvictionPolicy.LIFO:
        // LIFO implementation would be stack-based
        return new LRUCache<T>(config); // Fallback to LRU
        
      case EvictionPolicy.TTL:
        // TTL-only cache, LRU with TTL support works
        return new LRUCache<T>(config);
        
      case EvictionPolicy.ARC:
        // Adaptive Replacement Cache would be more complex
        return new MultiTierCache<T>(config);
        
      case EvictionPolicy.PRIORITY:
        // Priority-based eviction would need additional metadata
        return new LRUCache<T>(config); // Fallback to LRU
        
      default:
        throw new CacheError(`Unknown eviction policy: ${config.evictionPolicy}`);
    }
  }

  /**
   * Create a multi-tier cache
   */
  static createMultiTier<T = any>(config: CacheConfig): MultiTierCache<T> {
    return new MultiTierCache<T>(config);
  }

  /**
   * Create a chain of caches
   */
  static createChain<T = any>(configs: CacheConfig[]): ICache<T> {
    if (configs.length === 0) {
      throw new CacheError('At least one cache configuration is required');
    }

    if (configs.length === 1) {
      return this.create<T>(configs[0]);
    }

    // For multiple configs, could implement a ChainedCache
    // For now, return the first cache
    return this.create<T>(configs[0]);
  }
}

// Re-export cache classes
export { LRUCache, MultiTierCache };

// Export types
export type { ICache };
