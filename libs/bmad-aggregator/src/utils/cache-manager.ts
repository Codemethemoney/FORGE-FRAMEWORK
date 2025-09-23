/**
 * @fileoverview Cache manager for aggregation results
 * @module @forge/bmad-aggregator/utils
 * @version 1.0.0
 */

import { createHash } from 'crypto';
import { AggregatedResult, BMadResult, AggregationConfig } from '../types';

interface CacheEntry {
  key: string;
  value: AggregatedResult;
  timestamp: Date;
  hits: number;
  size: number;
  ttl: number;
}

interface CacheStats {
  hits: number;
  misses: number;
  evictions: number;
  size: number;
  entries: number;
}

/**
 * LRU cache manager for aggregation results
 */
export class CacheManager {
  private cache: Map<string, CacheEntry>;
  private maxSize: number;
  private defaultTTL: number;
  private stats: CacheStats;
  private enabled: boolean;
  private accessOrder: string[];

  constructor(enabled: boolean = true, maxSize: number = 100 * 1024 * 1024) { // 100MB default
    this.cache = new Map();
    this.maxSize = maxSize;
    this.defaultTTL = 3600000; // 1 hour
    this.enabled = enabled;
    this.accessOrder = [];
    this.stats = {
      hits: 0,
      misses: 0,
      evictions: 0,
      size: 0,
      entries: 0
    };
  }

  /**
   * Generate cache key from inputs
   */
  generateKey(results: BMadResult[], config: AggregationConfig): string {
    if (!this.enabled) return '';
    
    const keyData = {
      resultIds: results.map(r => r.id).sort(),
      resultTypes: results.map(r => r.type).sort(),
      strategy: config.strategy,
      conflictResolution: config.conflictResolution,
      thresholds: config.thresholds
    };
    
    const hash = createHash('sha256');
    hash.update(JSON.stringify(keyData));
    return hash.digest('hex');
  }

  /**
   * Get cached result
   */
  async get(key: string): Promise<AggregatedResult | null> {
    if (!this.enabled || !key) return null;
    
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.stats.misses++;
      return null;
    }
    
    // Check TTL
    if (this.isExpired(entry)) {
      await this.delete(key);
      this.stats.misses++;
      return null;
    }
    
    // Update access order for LRU
    this.updateAccessOrder(key);
    
    // Update stats
    entry.hits++;
    this.stats.hits++;
    
    return this.deepClone(entry.value);
  }

  /**
   * Set cache entry
   */
  async set(
    key: string, 
    value: AggregatedResult, 
    ttl: number = this.defaultTTL
  ): Promise<void> {
    if (!this.enabled || !key) return;
    
    const size = this.calculateSize(value);
    
    // Check if we need to evict entries
    while (this.stats.size + size > this.maxSize && this.cache.size > 0) {
      await this.evictLRU();
    }
    
    // Create entry
    const entry: CacheEntry = {
      key,
      value: this.deepClone(value),
      timestamp: new Date(),
      hits: 0,
      size,
      ttl
    };
    
    // If updating existing entry, adjust size
    const existing = this.cache.get(key);
    if (existing) {
      this.stats.size -= existing.size;
      this.stats.entries--;
    }
    
    // Add to cache
    this.cache.set(key, entry);
    this.updateAccessOrder(key);
    
    // Update stats
    this.stats.size += size;
    this.stats.entries++;
  }

  /**
   * Delete cache entry
   */
  async delete(key: string): Promise<boolean> {
    const entry = this.cache.get(key);
    
    if (!entry) return false;
    
    this.cache.delete(key);
    this.removeFromAccessOrder(key);
    
    // Update stats
    this.stats.size -= entry.size;
    this.stats.entries--;
    
    return true;
  }

  /**
   * Clear all cache
   */
  async clear(): Promise<void> {
    this.cache.clear();
    this.accessOrder = [];
    this.stats = {
      hits: 0,
      misses: 0,
      evictions: 0,
      size: 0,
      entries: 0
    };
  }

  /**
   * Check if entry is expired
   */
  private isExpired(entry: CacheEntry): boolean {
    const age = Date.now() - entry.timestamp.getTime();
    return age > entry.ttl;
  }

  /**
   * Evict least recently used entry
   */
  private async evictLRU(): Promise<void> {
    if (this.accessOrder.length === 0) return;
    
    const lruKey = this.accessOrder[0];
    const entry = this.cache.get(lruKey);
    
    if (entry) {
      await this.delete(lruKey);
      this.stats.evictions++;
    }
  }

  /**
   * Update access order for LRU
   */
  private updateAccessOrder(key: string): void {
    this.removeFromAccessOrder(key);
    this.accessOrder.push(key);
  }

  /**
   * Remove from access order
   */
  private removeFromAccessOrder(key: string): void {
    const index = this.accessOrder.indexOf(key);
    if (index > -1) {
      this.accessOrder.splice(index, 1);
    }
  }

  /**
   * Calculate size of value
   */
  private calculateSize(value: any): number {
    // Rough estimation of object size
    const str = JSON.stringify(value);
    return str.length * 2; // 2 bytes per character (UTF-16)
  }

  /**
   * Deep clone object
   */
  private deepClone<T>(obj: T): T {
    if (obj === null || typeof obj !== 'object') {
      return obj;
    }
    
    if (obj instanceof Date) {
      return new Date(obj.getTime()) as any;
    }
    
    if (obj instanceof Array) {
      return obj.map(item => this.deepClone(item)) as any;
    }
    
    if (obj instanceof Map) {
      const cloned = new Map();
      obj.forEach((value, key) => {
        cloned.set(key, this.deepClone(value));
      });
      return cloned as any;
    }
    
    if (obj instanceof Set) {
      const cloned = new Set();
      obj.forEach(value => {
        cloned.add(this.deepClone(value));
      });
      return cloned as any;
    }
    
    // Regular object
    const cloned: any = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        cloned[key] = this.deepClone(obj[key]);
      }
    }
    
    return cloned;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return { ...this.stats };
  }

  /**
   * Get cache hit rate
   */
  getHitRate(): number {
    const total = this.stats.hits + this.stats.misses;
    if (total === 0) return 0;
    return this.stats.hits / total;
  }

  /**
   * Get cache size info
   */
  getSizeInfo(): { used: number; max: number; utilization: number } {
    return {
      used: this.stats.size,
      max: this.maxSize,
      utilization: this.stats.size / this.maxSize
    };
  }

  /**
   * Prune expired entries
   */
  async pruneExpired(): Promise<number> {
    let pruned = 0;
    
    for (const [key, entry] of this.cache) {
      if (this.isExpired(entry)) {
        await this.delete(key);
        pruned++;
      }
    }
    
    return pruned;
  }

  /**
   * Enable/disable caching
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clear();
    }
  }

  /**
   * Check if caching is enabled
   */
  isEnabled(): boolean {
    return this.enabled;
  }
}
