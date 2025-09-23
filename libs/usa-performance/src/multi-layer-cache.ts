/**
 * @fileoverview Multi-layer caching system implementation.
 * Provides L1 (memory), L2 (Redis), L3 (CDN), and L4 (disk) cache layers
 * with automatic fallback and promotion strategies.
 * @module @forge/usa-performance/cache
 * @version 1.0.0
 */

import { LRUCache } from 'lru-cache';
import Redis from 'ioredis';
import { createHash } from 'crypto';
import { gzip, gunzip } from 'zlib';
import { promisify } from 'util';
import { writeFile, readFile, unlink, mkdir } from 'fs/promises';
import { join } from 'path';
import { EventEmitter } from 'events';
import pino from 'pino';

import type {
  CacheLevel,
  CacheEntry,
  CacheStats,
  CacheConfig,
  PerformanceEvent,
  PerformanceEventData
} from './types';

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

/**
 * Multi-layer cache implementation with automatic tiering
 */
export class MultiLayerCache extends EventEmitter {
  private readonly logger = pino({ name: 'MultiLayerCache' });
  private readonly config: Required<CacheConfig>;
  
  // Cache layers
  private readonly l1Cache: LRUCache<string, Buffer>;
  private l2Redis?: Redis;
  private l3CDN?: Map<string, Buffer>; // Simplified CDN simulation
  private readonly l4DiskPath: string;
  
  // Statistics
  private stats: Record<CacheLevel, CacheStats> = {} as Record<CacheLevel, CacheStats>;
  private readonly latencyHistory: Map<CacheLevel, number[]> = new Map();
  
  // Optimization
  private readonly hotKeys = new Map<string, number>();
  private readonly promotionThreshold = 5; // Hits before promotion
  
  constructor(config: Partial<CacheConfig> = {}) {
    super();
    
    this.config = {
      maxSize: config.maxSize ?? 100, // MB
      ttl: config.ttl ?? 3600, // 1 hour
      compressionThreshold: config.compressionThreshold ?? 1024, // 1KB
      evictionPolicy: config.evictionPolicy ?? 'LRU',
      warmupOnStart: config.warmupOnStart ?? false,
      persistToDisk: config.persistToDisk ?? true,
      redisUrl: config.redisUrl,
      cdnUrl: config.cdnUrl
    };
    
    // Initialize L1 memory cache
    this.l1Cache = new LRUCache<string, Buffer>({
      max: this.config.maxSize * 1024 * 1024, // Convert MB to bytes
      ttl: this.config.ttl * 1000, // Convert to ms
      updateAgeOnGet: true,
      sizeCalculation: (value) => value.length,
      dispose: (value, key) => {
        this.handleEviction(CacheLevel.L1_MEMORY, key);
      }
    });
    
    // Initialize L4 disk cache path
    this.l4DiskPath = join(process.cwd(), '.cache', 'forge-performance');
    
    // Initialize statistics
    this.initializeStats();
    
    // Start async initialization
    this.initialize().catch(err => {
      this.logger.error({ err }, 'Failed to initialize cache');
    });
  }
  
  /**
   * Initialize cache layers
   */
  private async initialize(): Promise<void> {
    // Initialize Redis if configured
    if (this.config.redisUrl) {
      try {
        this.l2Redis = new Redis(this.config.redisUrl, {
          enableReadyCheck: true,
          maxRetriesPerRequest: 3,
          retryStrategy: (times) => Math.min(times * 100, 3000)
        });
        
        await this.l2Redis.ping();
        this.logger.info('Redis cache layer initialized');
      } catch (err) {
        this.logger.warn({ err }, 'Failed to connect to Redis');
      }
    }
    
    // Initialize CDN simulation if configured
    if (this.config.cdnUrl) {
      this.l3CDN = new Map<string, Buffer>();
      this.logger.info('CDN cache layer initialized');
    }
    
    // Initialize disk cache directory
    if (this.config.persistToDisk) {
      try {
        await mkdir(this.l4DiskPath, { recursive: true });
        this.logger.info({ path: this.l4DiskPath }, 'Disk cache initialized');
      } catch (err) {
        this.logger.warn({ err }, 'Failed to create disk cache directory');
      }
    }
    
    // Warm up cache if configured
    if (this.config.warmupOnStart) {
      await this.warmupCache();
    }
    
    // Start metrics collection
    this.startMetricsCollection();
  }
  
  /**
   * Get value from cache with multi-layer lookup
   */
  async get<T = unknown>(key: string): Promise<T | null> {
    const startTime = Date.now();
    const normalizedKey = this.normalizeKey(key);
    
    // L1: Memory cache
    let value = this.l1Cache.get(normalizedKey);
    if (value) {
      await this.recordHit(CacheLevel.L1_MEMORY, startTime);
      this.trackHotKey(normalizedKey);
      return this.deserialize<T>(value);
    }
    
    // L2: Redis cache
    if (this.l2Redis) {
      try {
        const redisValue = await this.l2Redis.getBuffer(normalizedKey);
        if (redisValue) {
          await this.recordHit(CacheLevel.L2_REDIS, startTime);
          await this.promoteToL1(normalizedKey, redisValue);
          this.trackHotKey(normalizedKey);
          return this.deserialize<T>(redisValue);
        }
      } catch (err) {
        this.logger.warn({ err, key }, 'Redis cache error');
      }
    }
    
    // L3: CDN cache
    if (this.l3CDN) {
      const cdnValue = this.l3CDN.get(normalizedKey);
      if (cdnValue) {
        await this.recordHit(CacheLevel.L3_CDN, startTime);
        await this.promoteToL2(normalizedKey, cdnValue);
        this.trackHotKey(normalizedKey);
        return this.deserialize<T>(cdnValue);
      }
    }
    
    // L4: Disk cache
    if (this.config.persistToDisk) {
      try {
        const diskPath = this.getDiskPath(normalizedKey);
        const diskValue = await readFile(diskPath);
        if (diskValue) {
          await this.recordHit(CacheLevel.L4_DISK, startTime);
          await this.promoteToL3(normalizedKey, diskValue);
          this.trackHotKey(normalizedKey);
          return this.deserialize<T>(diskValue);
        }
      } catch (err) {
        // File doesn't exist or read error
      }
    }
    
    // Cache miss
    await this.recordMiss(startTime);
    return null;
  }
  
  /**
   * Set value in cache with multi-layer write-through
   */
  async set<T = unknown>(
    key: string,
    value: T,
    ttl?: number
  ): Promise<void> {
    const normalizedKey = this.normalizeKey(key);
    const serialized = await this.serialize(value);
    const effectiveTtl = ttl ?? this.config.ttl;
    
    // Compress if needed
    const compressed = await this.maybeCompress(serialized);
    
    // Write to all layers (write-through)
    const writes: Promise<void>[] = [];
    
    // L1: Memory cache
    this.l1Cache.set(normalizedKey, compressed, {
      ttl: effectiveTtl * 1000
    });
    
    // L2: Redis cache
    if (this.l2Redis) {
      writes.push(
        this.l2Redis
          .set(normalizedKey, compressed, 'EX', effectiveTtl)
          .then(() => undefined)
          .catch(err => {
            this.logger.warn({ err, key }, 'Failed to write to Redis');
          })
      );
    }
    
    // L3: CDN cache
    if (this.l3CDN) {
      this.l3CDN.set(normalizedKey, compressed);
      // In real implementation, would push to CDN
    }
    
    // L4: Disk cache
    if (this.config.persistToDisk) {
      writes.push(
        this.writeToDisk(normalizedKey, compressed).catch(err => {
          this.logger.warn({ err, key }, 'Failed to write to disk');
        })
      );
    }
    
    await Promise.all(writes);
  }
  
  /**
   * Delete value from all cache layers
   */
  async delete(key: string): Promise<void> {
    const normalizedKey = this.normalizeKey(key);
    
    // Delete from all layers
    const deletes: Promise<void>[] = [];
    
    // L1: Memory cache
    this.l1Cache.delete(normalizedKey);
    
    // L2: Redis cache
    if (this.l2Redis) {
      deletes.push(
        this.l2Redis.del(normalizedKey).then(() => undefined)
      );
    }
    
    // L3: CDN cache
    if (this.l3CDN) {
      this.l3CDN.delete(normalizedKey);
    }
    
    // L4: Disk cache
    if (this.config.persistToDisk) {
      deletes.push(
        unlink(this.getDiskPath(normalizedKey)).catch(() => undefined)
      );
    }
    
    await Promise.all(deletes);
  }
  
  /**
   * Clear all cache layers
   */
  async clear(): Promise<void> {
    // Clear all layers
    this.l1Cache.clear();
    
    if (this.l2Redis) {
      await this.l2Redis.flushdb();
    }
    
    if (this.l3CDN) {
      this.l3CDN.clear();
    }
    
    // Note: Disk cache clearing would be implemented with directory cleanup
    
    this.hotKeys.clear();
    this.initializeStats();
  }
  
  /**
   * Get cache statistics
   */
  getStats(): Record<CacheLevel, CacheStats> {
    return { ...this.stats };
  }
  
  /**
   * Get hot keys (frequently accessed)
   */
  getHotKeys(limit: number = 10): string[] {
    return Array.from(this.hotKeys.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([key]) => key);
  }
  
  /**
   * Invalidate cache entries by tags
   */
  async invalidateByTags(tags: string[]): Promise<number> {
    // This would be implemented with tag tracking
    // For now, return 0
    return 0;
  }
  
  /**
   * Warm up cache with frequently accessed data
   */
  private async warmupCache(): Promise<void> {
    try {
      // Load hot keys from previous session
      const hotKeysPath = join(this.l4DiskPath, 'hot-keys.json');
      const hotKeysData = await readFile(hotKeysPath, 'utf-8');
      const hotKeys = JSON.parse(hotKeysData) as Array<[string, number]>;
      
      // Pre-load hot keys into memory
      for (const [key, count] of hotKeys) {
        this.hotKeys.set(key, count);
        // Optionally pre-fetch the actual data
      }
      
      this.logger.info({ count: hotKeys.length }, 'Cache warmed up');
    } catch (err) {
      this.logger.debug('No hot keys to warm up');
    }
  }
  
  /**
   * Promote value to L1 cache
   */
  private async promoteToL1(key: string, value: Buffer): Promise<void> {
    const hits = this.hotKeys.get(key) ?? 0;
    if (hits >= this.promotionThreshold) {
      this.l1Cache.set(key, value, {
        ttl: this.config.ttl * 1000
      });
    }
  }
  
  /**
   * Promote value to L2 cache
   */
  private async promoteToL2(key: string, value: Buffer): Promise<void> {
    if (this.l2Redis) {
      const hits = this.hotKeys.get(key) ?? 0;
      if (hits >= this.promotionThreshold / 2) {
        await this.l2Redis.set(key, value, 'EX', this.config.ttl);
      }
    }
    await this.promoteToL1(key, value);
  }
  
  /**
   * Promote value to L3 cache
   */
  private async promoteToL3(key: string, value: Buffer): Promise<void> {
    if (this.l3CDN) {
      this.l3CDN.set(key, value);
    }
    await this.promoteToL2(key, value);
  }
  
  /**
   * Write value to disk cache
   */
  private async writeToDisk(key: string, value: Buffer): Promise<void> {
    const path = this.getDiskPath(key);
    await mkdir(join(path, '..'), { recursive: true });
    await writeFile(path, value);
  }
  
  /**
   * Get disk cache file path for key
   */
  private getDiskPath(key: string): string {
    const hash = createHash('sha256').update(key).digest('hex');
    const dir1 = hash.substring(0, 2);
    const dir2 = hash.substring(2, 4);
    return join(this.l4DiskPath, dir1, dir2, hash);
  }
  
  /**
   * Maybe compress value if above threshold
   */
  private async maybeCompress(value: Buffer): Promise<Buffer> {
    if (value.length > this.config.compressionThreshold) {
      return gzipAsync(value);
    }
    return value;
  }
  
  /**
   * Maybe decompress value
   */
  private async maybeDecompress(value: Buffer): Promise<Buffer> {
    // Check if gzipped (magic bytes)
    if (value[0] === 0x1f && value[1] === 0x8b) {
      return gunzipAsync(value);
    }
    return value;
  }
  
  /**
   * Serialize value to buffer
   */
  private async serialize<T>(value: T): Promise<Buffer> {
    return Buffer.from(JSON.stringify(value), 'utf-8');
  }
  
  /**
   * Deserialize buffer to value
   */
  private async deserialize<T>(buffer: Buffer): Promise<T> {
    const decompressed = await this.maybeDecompress(buffer);
    return JSON.parse(decompressed.toString('utf-8')) as T;
  }
  
  /**
   * Normalize cache key
   */
  private normalizeKey(key: string): string {
    return key.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  }
  
  /**
   * Track hot key access
   */
  private trackHotKey(key: string): void {
    const count = (this.hotKeys.get(key) ?? 0) + 1;
    this.hotKeys.set(key, count);
    
    // Limit hot keys map size
    if (this.hotKeys.size > 1000) {
      // Remove least accessed keys
      const sorted = Array.from(this.hotKeys.entries())
        .sort((a, b) => a[1] - b[1]);
      for (let i = 0; i < 100; i++) {
        this.hotKeys.delete(sorted[i][0]);
      }
    }
  }
  
  /**
   * Record cache hit
   */
  private async recordHit(level: CacheLevel, startTime: number): Promise<void> {
    const latency = Date.now() - startTime;
    const stats = this.stats[level];
    
    stats.hits++;
    stats.hitRate = (stats.hits / (stats.hits + stats.misses)) * 100;
    
    // Track latency
    let history = this.latencyHistory.get(level);
    if (!history) {
      history = [];
      this.latencyHistory.set(level, history);
    }
    history.push(latency);
    if (history.length > 1000) {
      history.shift();
    }
    
    // Update latency stats
    stats.avgLatency = history.reduce((a, b) => a + b, 0) / history.length;
    stats.p95Latency = this.percentile(history, 95);
    stats.p99Latency = this.percentile(history, 99);
    
    this.emit('cache:hit', {
      event: PerformanceEvent.CACHE_HIT,
      timestamp: Date.now(),
      source: `MultiLayerCache:${level}`,
      details: { key: 'hidden', level, latency },
      severity: 'INFO'
    } as PerformanceEventData);
  }
  
  /**
   * Record cache miss
   */
  private async recordMiss(startTime: number): Promise<void> {
    const latency = Date.now() - startTime;
    
    // Update all level stats
    for (const level of Object.values(CacheLevel)) {
      const stats = this.stats[level];
      stats.misses++;
      stats.hitRate = (stats.hits / (stats.hits + stats.misses)) * 100;
    }
    
    this.emit('cache:miss', {
      event: PerformanceEvent.CACHE_MISS,
      timestamp: Date.now(),
      source: 'MultiLayerCache',
      details: { latency },
      severity: 'INFO'
    } as PerformanceEventData);
  }
  
  /**
   * Handle cache eviction
   */
  private handleEviction(level: CacheLevel, key: string): void {
    const stats = this.stats[level];
    stats.evictions++;
    
    this.emit('cache:eviction', {
      event: PerformanceEvent.CACHE_EVICTION,
      timestamp: Date.now(),
      source: `MultiLayerCache:${level}`,
      details: { key, level },
      severity: 'INFO'
    } as PerformanceEventData);
  }
  
  /**
   * Initialize statistics
   */
  private initializeStats(): void {
    for (const level of Object.values(CacheLevel)) {
      this.stats[level] = {
        hits: 0,
        misses: 0,
        evictions: 0,
        hitRate: 0,
        size: 0,
        entries: 0,
        avgLatency: 0,
        p95Latency: 0,
        p99Latency: 0
      };
    }
  }
  
  /**
   * Start metrics collection
   */
  private startMetricsCollection(): void {
    setInterval(() => {
      // Update L1 stats
      this.stats[CacheLevel.L1_MEMORY].size = this.l1Cache.calculatedSize ?? 0;
      this.stats[CacheLevel.L1_MEMORY].entries = this.l1Cache.size;
      
      // Save hot keys periodically
      if (this.config.persistToDisk && this.hotKeys.size > 0) {
        const hotKeysPath = join(this.l4DiskPath, 'hot-keys.json');
        const hotKeysData = JSON.stringify(Array.from(this.hotKeys.entries()));
        writeFile(hotKeysPath, hotKeysData).catch(err => {
          this.logger.warn({ err }, 'Failed to save hot keys');
        });
      }
    }, 10000); // Every 10 seconds
  }
  
  /**
   * Calculate percentile
   */
  private percentile(values: number[], percentile: number): number {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }
  
  /**
   * Shutdown cache gracefully
   */
  async shutdown(): Promise<void> {
    // Save hot keys
    if (this.config.persistToDisk && this.hotKeys.size > 0) {
      const hotKeysPath = join(this.l4DiskPath, 'hot-keys.json');
      const hotKeysData = JSON.stringify(Array.from(this.hotKeys.entries()));
      await writeFile(hotKeysPath, hotKeysData);
    }
    
    // Close Redis connection
    if (this.l2Redis) {
      await this.l2Redis.quit();
    }
    
    // Clear in-memory caches
    this.l1Cache.clear();
    if (this.l3CDN) {
      this.l3CDN.clear();
    }
    
    this.removeAllListeners();
    this.logger.info('Cache shutdown complete');
  }
}

/**
 * Create a multi-layer cache instance
 */
export function createMultiLayerCache(
  config?: Partial<CacheConfig>
): MultiLayerCache {
  return new MultiLayerCache(config);
}

export default MultiLayerCache;
