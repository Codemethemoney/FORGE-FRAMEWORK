/**
 * @fileoverview LRU (Least Recently Used) cache implementation
 * @module @forge/agent-memory/cache/lru
 * @version 1.0.0
 */

import { ICache, CacheConfig, CacheStats, CacheEntry, MemoryPriority } from '../types';
import { CacheError, CacheFullError } from '../errors';

/**
 * Node in the LRU doubly-linked list
 */
class LRUNode<T = any> {
  key: string;
  value: T;
  size: number;
  prev: LRUNode<T> | null = null;
  next: LRUNode<T> | null = null;
  hits: number = 0;
  lastHit: number = Date.now();
  createdAt: number = Date.now();
  expiresAt?: number;

  constructor(key: string, value: T, size: number, ttl?: number) {
    this.key = key;
    this.value = value;
    this.size = size;
    if (ttl) {
      this.expiresAt = Date.now() + ttl;
    }
  }

  isExpired(): boolean {
    return this.expiresAt ? Date.now() > this.expiresAt : false;
  }
}

/**
 * LRU Cache implementation with TTL support
 */
export class LRUCache<T = any> implements ICache<T> {
  private config: CacheConfig;
  private map: Map<string, LRUNode<T>>;
  private head: LRUNode<T> | null = null;
  private tail: LRUNode<T> | null = null;
  private currentSize: number = 0;
  private stats: {
    hits: number;
    misses: number;
    evictions: number;
    totalAccessTime: number;
  };

  constructor(config: CacheConfig) {
    this.config = config;
    this.map = new Map();
    this.stats = {
      hits: 0,
      misses: 0,
      evictions: 0,
      totalAccessTime: 0
    };

    // Start TTL cleanup if configured
    if (config.ttl) {
      this.startTTLCleanup();
    }
  }

  /**
   * Get value from cache
   */
  get(key: string): T | undefined {
    const startTime = Date.now();
    const node = this.map.get(key);

    if (!node) {
      this.stats.misses++;
      this.updateAccessTime(startTime);
      return undefined;
    }

    // Check if expired
    if (node.isExpired()) {
      this.delete(key);
      this.stats.misses++;
      this.updateAccessTime(startTime);
      return undefined;
    }

    // Move to head (most recently used)
    this.moveToHead(node);
    
    // Update stats
    node.hits++;
    node.lastHit = Date.now();
    this.stats.hits++;
    this.updateAccessTime(startTime);

    // Refresh TTL if configured
    if (this.config.refreshOnAccess && this.config.ttl) {
      node.expiresAt = Date.now() + this.config.ttl;
    }

    return node.value;
  }

  /**
   * Set value in cache
   */
  set(key: string, value: T, ttl?: number): void {
    const size = this.calculateSize(value);
    
    // Check if size exceeds max cache size
    if (size > this.config.maxSize) {
      throw new CacheError(
        `Value size (${size}) exceeds maximum cache size (${this.config.maxSize})`
      );
    }

    // Remove existing entry if present
    if (this.map.has(key)) {
      this.delete(key);
    }

    // Evict entries if necessary
    while (this.currentSize + size > this.config.maxSize) {
      if (!this.evictLRU()) {
        throw new CacheFullError(this.config.maxSize, this.currentSize);
      }
    }

    // Check max entries limit
    if (this.config.maxEntries && this.map.size >= this.config.maxEntries) {
      if (!this.evictLRU()) {
        throw new CacheFullError(this.config.maxSize, this.currentSize);
      }
    }

    // Create new node
    const node = new LRUNode(key, value, size, ttl || this.config.ttl);
    
    // Add to map and list
    this.map.set(key, node);
    this.addToHead(node);
    this.currentSize += size;
  }

  /**
   * Delete entry from cache
   */
  delete(key: string): boolean {
    const node = this.map.get(key);
    
    if (!node) {
      return false;
    }

    this.removeNode(node);
    this.map.delete(key);
    this.currentSize -= node.size;
    
    return true;
  }

  /**
   * Check if key exists in cache
   */
  has(key: string): boolean {
    const node = this.map.get(key);
    
    if (!node) {
      return false;
    }

    if (node.isExpired()) {
      this.delete(key);
      return false;
    }

    return true;
  }

  /**
   * Clear all entries
   */
  clear(): void {
    this.map.clear();
    this.head = null;
    this.tail = null;
    this.currentSize = 0;
    this.stats.evictions += this.map.size;
  }

  /**
   * Get current cache size in bytes
   */
  size(): number {
    return this.currentSize;
  }

  /**
   * Get number of entries
   */
  count(): number {
    return this.map.size;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const total = this.stats.hits + this.stats.misses;
    const hitRate = total > 0 ? this.stats.hits / total : 0;
    const averageAccessTime = total > 0 ? this.stats.totalAccessTime / total : 0;

    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      evictions: this.stats.evictions,
      size: this.currentSize,
      entries: this.map.size,
      hitRate,
      averageAccessTime,
      lastEviction: undefined // Track in evictLRU if needed
    };
  }

  /**
   * Alias for getStats to match interface
   */
  stats(): CacheStats {
    return this.getStats();
  }

  /**
   * Get all keys
   */
  keys(): string[] {
    return Array.from(this.map.keys());
  }

  /**
   * Get all values
   */
  values(): T[] {
    const values: T[] = [];
    for (const node of this.map.values()) {
      if (!node.isExpired()) {
        values.push(node.value);
      }
    }
    return values;
  }

  /**
   * Get all entries
   */
  entries(): Array<[string, T]> {
    const entries: Array<[string, T]> = [];
    for (const [key, node] of this.map.entries()) {
      if (!node.isExpired()) {
        entries.push([key, node.value]);
      }
    }
    return entries;
  }

  /**
   * Move node to head of list
   */
  private moveToHead(node: LRUNode<T>): void {
    if (node === this.head) {
      return;
    }

    this.removeNode(node);
    this.addToHead(node);
  }

  /**
   * Add node to head of list
   */
  private addToHead(node: LRUNode<T>): void {
    node.prev = null;
    node.next = this.head;

    if (this.head) {
      this.head.prev = node;
    }

    this.head = node;

    if (!this.tail) {
      this.tail = node;
    }
  }

  /**
   * Remove node from list
   */
  private removeNode(node: LRUNode<T>): void {
    if (node.prev) {
      node.prev.next = node.next;
    } else {
      this.head = node.next;
    }

    if (node.next) {
      node.next.prev = node.prev;
    } else {
      this.tail = node.prev;
    }

    node.prev = null;
    node.next = null;
  }

  /**
   * Evict least recently used entry
   */
  private evictLRU(): boolean {
    if (!this.tail) {
      return false;
    }

    const key = this.tail.key;
    this.delete(key);
    this.stats.evictions++;
    
    return true;
  }

  /**
   * Calculate size of value
   */
  private calculateSize(value: T): number {
    if (typeof value === 'string') {
      return Buffer.byteLength(value);
    }
    
    // Rough estimation for objects
    try {
      return Buffer.byteLength(JSON.stringify(value));
    } catch {
      // Default size for non-serializable objects
      return 100;
    }
  }

  /**
   * Update access time statistics
   */
  private updateAccessTime(startTime: number): void {
    const duration = Date.now() - startTime;
    this.stats.totalAccessTime += duration;
  }

  /**
   * Start TTL cleanup interval
   */
  private startTTLCleanup(): void {
    const interval = Math.min(this.config.ttl || 60000, 60000);
    
    const timer = setInterval(() => {
      this.cleanupExpired();
    }, interval);

    // Store timer for cleanup
    (this as any)._ttlTimer = timer;
  }

  /**
   * Clean up expired entries
   */
  private cleanupExpired(): void {
    const expired: string[] = [];
    
    for (const [key, node] of this.map.entries()) {
      if (node.isExpired()) {
        expired.push(key);
      }
    }

    for (const key of expired) {
      this.delete(key);
    }
  }

  /**
   * Stop TTL cleanup
   */
  destroy(): void {
    const timer = (this as any)._ttlTimer;
    if (timer) {
      clearInterval(timer);
      delete (this as any)._ttlTimer;
    }
    this.clear();
  }

  /**
   * Get cache entry details
   */
  getEntry(key: string): CacheEntry<T> | undefined {
    const node = this.map.get(key);
    
    if (!node || node.isExpired()) {
      return undefined;
    }

    return {
      id: key,
      agentId: '',
      key,
      value: node.value,
      metadata: {
        type: typeof node.value,
        size: node.size,
        priority: MemoryPriority.MEDIUM,
        tags: [],
        accessCount: node.hits,
        lastAccessDuration: 0
      },
      state: 'cached' as any,
      createdAt: node.createdAt,
      updatedAt: node.lastHit,
      accessedAt: node.lastHit,
      expiresAt: node.expiresAt,
      version: 1,
      hits: node.hits,
      lastHit: node.lastHit,
      cost: node.size,
      pinned: false
    };
  }

  /**
   * Pin entry to prevent eviction
   */
  pin(key: string): boolean {
    // In basic LRU, we can simulate pinning by moving to head
    const node = this.map.get(key);
    if (node) {
      this.moveToHead(node);
      return true;
    }
    return false;
  }

  /**
   * Unpin entry
   */
  unpin(key: string): boolean {
    // No-op for basic LRU
    return this.has(key);
  }

  /**
   * Warmup cache with pre-loaded entries
   */
  async warmup(entries: Array<{ key: string; value: T; ttl?: number }>): Promise<void> {
    for (const entry of entries) {
      try {
        this.set(entry.key, entry.value, entry.ttl);
      } catch (error) {
        console.error(`Failed to warmup cache entry ${entry.key}:`, error);
      }
    }
  }

  /**
   * Export cache state
   */
  export(): Array<{ key: string; value: T; metadata: any }> {
    const exported: Array<{ key: string; value: T; metadata: any }> = [];
    
    for (const [key, node] of this.map.entries()) {
      if (!node.isExpired()) {
        exported.push({
          key,
          value: node.value,
          metadata: {
            size: node.size,
            hits: node.hits,
            createdAt: node.createdAt,
            expiresAt: node.expiresAt
          }
        });
      }
    }

    return exported;
  }

  /**
   * Import cache state
   */
  import(entries: Array<{ key: string; value: T; metadata?: any }>): void {
    for (const entry of entries) {
      try {
        const ttl = entry.metadata?.expiresAt 
          ? entry.metadata.expiresAt - Date.now()
          : undefined;
        
        if (!ttl || ttl > 0) {
          this.set(entry.key, entry.value, ttl);
          
          // Restore hit count if available
          const node = this.map.get(entry.key);
          if (node && entry.metadata?.hits) {
            node.hits = entry.metadata.hits;
          }
        }
      } catch (error) {
        console.error(`Failed to import cache entry ${entry.key}:`, error);
      }
    }
  }
}
