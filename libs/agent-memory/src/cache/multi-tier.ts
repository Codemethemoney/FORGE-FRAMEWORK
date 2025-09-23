/**
 * @fileoverview Multi-tier cache implementation with L1/L2 caching
 * @module @forge/agent-memory/cache/multi-tier
 * @version 1.0.0
 */

import { LRUCache } from './lru';
import { ICache, CacheConfig, CacheStats, EvictionPolicy } from '../types';

/**
 * Multi-tier cache with L1 (hot) and L2 (warm) layers
 */
export class MultiTierCache<T = any> implements ICache<T> {
  private l1: LRUCache<T>;
  private l2: LRUCache<T>;
  private promotionThreshold: number;
  private stats: {
    l1Hits: number;
    l2Hits: number;
    misses: number;
    promotions: number;
    demotions: number;
  };

  constructor(config: CacheConfig) {
    // L1 cache gets 20% of total size
    const l1Size = Math.floor(config.maxSize * 0.2);
    const l2Size = config.maxSize - l1Size;

    // L1: Hot cache with shorter TTL
    this.l1 = new LRUCache<T>({
      ...config,
      maxSize: l1Size,
      maxEntries: config.maxEntries ? Math.floor(config.maxEntries * 0.2) : undefined,
      ttl: config.ttl ? Math.floor(config.ttl * 0.5) : undefined
    });

    // L2: Warm cache with full TTL
    this.l2 = new LRUCache<T>({
      ...config,
      maxSize: l2Size,
      maxEntries: config.maxEntries ? Math.floor(config.maxEntries * 0.8) : undefined
    });

    this.promotionThreshold = 3; // Hits needed for L2 -> L1 promotion
    this.stats = {
      l1Hits: 0,
      l2Hits: 0,
      misses: 0,
      promotions: 0,
      demotions: 0
    };
  }

  /**
   * Get value from cache (check L1, then L2)
   */
  get(key: string): T | undefined {
    // Check L1 first
    let value = this.l1.get(key);
    if (value !== undefined) {
      this.stats.l1Hits++;
      return value;
    }

    // Check L2
    value = this.l2.get(key);
    if (value !== undefined) {
      this.stats.l2Hits++;
      
      // Check if should promote to L1
      const l2Entry = this.l2.getEntry(key);
      if (l2Entry && l2Entry.hits >= this.promotionThreshold) {
        this.promote(key, value);
      }
      
      return value;
    }

    this.stats.misses++;
    return undefined;
  }

  /**
   * Set value in cache
   */
  set(key: string, value: T, ttl?: number): void {
    // New entries go to L2 first
    this.l2.set(key, value, ttl);
    
    // Remove from L1 if exists (will be promoted later if hot)
    this.l1.delete(key);
  }

  /**
   * Delete from both tiers
   */
  delete(key: string): boolean {
    const l1Deleted = this.l1.delete(key);
    const l2Deleted = this.l2.delete(key);
    return l1Deleted || l2Deleted;
  }

  /**
   * Check if key exists in either tier
   */
  has(key: string): boolean {
    return this.l1.has(key) || this.l2.has(key);
  }

  /**
   * Clear both tiers
   */
  clear(): void {
    this.l1.clear();
    this.l2.clear();
  }

  /**
   * Get total size across tiers
   */
  size(): number {
    return this.l1.size() + this.l2.size();
  }

  /**
   * Get total entry count
   */
  count(): number {
    return this.l1.count() + this.l2.count();
  }

  /**
   * Get cache statistics
   */
  stats(): CacheStats {
    const l1Stats = this.l1.stats();
    const l2Stats = this.l2.stats();
    const totalHits = this.stats.l1Hits + this.stats.l2Hits;
    const total = totalHits + this.stats.misses;
    
    return {
      hits: totalHits,
      misses: this.stats.misses,
      evictions: l1Stats.evictions + l2Stats.evictions,
      size: this.size(),
      entries: this.count(),
      hitRate: total > 0 ? totalHits / total : 0,
      averageAccessTime: (l1Stats.averageAccessTime + l2Stats.averageAccessTime) / 2,
      lastEviction: l1Stats.lastEviction || l2Stats.lastEviction
    };
  }

  /**
   * Promote entry from L2 to L1
   */
  private promote(key: string, value: T): void {
    // Check if L1 is full and needs eviction
    const l1Entry = this.l1.getEntry(key);
    const l2Entry = this.l2.getEntry(key);
    
    if (!l2Entry) return;
    
    try {
      // Add to L1
      this.l1.set(key, value, l2Entry.expiresAt ? l2Entry.expiresAt - Date.now() : undefined);
      
      // Remove from L2
      this.l2.delete(key);
      
      this.stats.promotions++;
    } catch (error) {
      // L1 is full, demote least recently used from L1 to L2
      const l1Keys = this.l1.keys();
      if (l1Keys.length > 0) {
        const lruKey = l1Keys[l1Keys.length - 1];
        const lruValue = this.l1.get(lruKey);
        if (lruValue !== undefined) {
          this.l1.delete(lruKey);
          this.l2.set(lruKey, lruValue);
          this.stats.demotions++;
          
          // Retry promotion
          this.l1.set(key, value);
          this.l2.delete(key);
          this.stats.promotions++;
        }
      }
    }
  }

  /**
   * Get tier-specific statistics
   */
  getTierStats(): {
    l1: CacheStats;
    l2: CacheStats;
    promotions: number;
    demotions: number;
    l1HitRate: number;
    l2HitRate: number;
  } {
    const totalHits = this.stats.l1Hits + this.stats.l2Hits;
    
    return {
      l1: this.l1.stats(),
      l2: this.l2.stats(),
      promotions: this.stats.promotions,
      demotions: this.stats.demotions,
      l1HitRate: totalHits > 0 ? this.stats.l1Hits / totalHits : 0,
      l2HitRate: totalHits > 0 ? this.stats.l2Hits / totalHits : 0
    };
  }

  /**
   * Rebalance tiers based on access patterns
   */
  rebalance(): void {
    const tierStats = this.getTierStats();
    
    // If L1 hit rate is very high and L2 is low, increase L1 size
    if (tierStats.l1HitRate > 0.8 && tierStats.l2HitRate < 0.2) {
      // Implementation would require resizing caches
      console.log('Consider increasing L1 cache size');
    }
    
    // If L2 hit rate is very high, lower promotion threshold
    if (tierStats.l2HitRate > 0.7) {
      this.promotionThreshold = Math.max(1, this.promotionThreshold - 1);
    }
  }

  /**
   * Destroy cache and cleanup
   */
  destroy(): void {
    this.l1.destroy();
    this.l2.destroy();
  }
}
