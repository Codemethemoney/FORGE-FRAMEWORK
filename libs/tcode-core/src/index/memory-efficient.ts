/**
 * @module @forge/tcode-core/index/memory-efficient
 * @fileoverview Memory-efficient index implementation for large-scale indexing
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { TCodeHash, IndexEntry } from '../types';
import { IndexingError } from '../errors';

/**
 * Compressed index entry for memory efficiency
 */
interface CompressedEntry {
  s: number;  // size
  t: number;  // timestamp
  c?: 1;      // compressed flag (only if true)
  a?: string; // algorithm (only if not default)
  i?: string; // tenantId (only if present)
  g?: string; // tags (comma-separated)
  m?: string; // metadata (JSON string)
}

/**
 * LRU cache for frequently accessed entries
 */
class LRUCache<K, V> {
  private maxSize: number;
  private cache: Map<K, V> = new Map();

  constructor(maxSize: number) {
    this.maxSize = maxSize;
  }

  get(key: K): V | undefined {
    const value = this.cache.get(key);
    if (value) {
      // Move to end (most recently used)
      this.cache.delete(key);
      this.cache.set(key, value);
    }
    return value;
  }

  set(key: K, value: V): void {
    // Remove if exists to update position
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    // Evict oldest if at capacity
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(key, value);
  }

  delete(key: K): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }
}

/**
 * Memory-efficient index implementation
 * Uses compression and intelligent caching to minimize memory footprint
 */
export class MemoryEfficientIndex {
  private primaryIndex: Map<TCodeHash, CompressedEntry>;
  private cache: LRUCache<TCodeHash, IndexEntry>;
  private bloomFilter: Set<string>; // Simple bloom filter for existence checks
  private maxEntries: number;
  private compressionRatio = 0;
  private stats = {
    compressed: 0,
    decompressed: 0,
    cacheHits: 0,
    cacheMisses: 0
  };

  constructor(maxEntries: number = 10_000_000, cacheSize: number = 1000) {
    this.maxEntries = maxEntries;
    this.primaryIndex = new Map();
    this.cache = new LRUCache(cacheSize);
    this.bloomFilter = new Set();
  }

  /**
   * Add an entry to the memory-efficient index
   * @param hash - T-Code hash
   * @param entry - Index entry
   */
  async add(hash: TCodeHash, entry: IndexEntry): Promise<void> {
    try {
      // Check capacity
      if (this.primaryIndex.size >= this.maxEntries) {
        throw new IndexingError('Index at maximum capacity');
      }

      // Compress entry
      const compressed = this.compressEntry(entry);
      
      // Add to primary index
      this.primaryIndex.set(hash, compressed);
      
      // Add to bloom filter
      this.bloomFilter.add(hash);
      
      // Add to cache if frequently accessed
      if (entry.accessCount && entry.accessCount > 5) {
        this.cache.set(hash, entry);
      }

      // Update compression ratio
      this.updateCompressionRatio(entry, compressed);

    } catch (error) {
      throw new IndexingError(
        `Failed to add entry: ${(error as Error).message}`,
        { hash }
      );
    }
  }

  /**
   * Get an entry from the index
   * @param hash - T-Code hash
   * @returns Index entry or null
   */
  async get(hash: TCodeHash): Promise<IndexEntry | null> {
    try {
      // Quick existence check with bloom filter
      if (!this.bloomFilter.has(hash)) {
        this.stats.cacheMisses++;
        return null;
      }

      // Check cache first
      const cached = this.cache.get(hash);
      if (cached) {
        this.stats.cacheHits++;
        return cached;
      }

      // Get from primary index
      const compressed = this.primaryIndex.get(hash);
      if (!compressed) {
        this.stats.cacheMisses++;
        return null;
      }

      // Decompress entry
      const entry = this.decompressEntry(compressed);
      
      // Add to cache for future access
      this.cache.set(hash, entry);
      
      this.stats.cacheMisses++;
      return entry;

    } catch (error) {
      throw new IndexingError(
        `Failed to get entry: ${(error as Error).message}`,
        { hash }
      );
    }
  }

  /**
   * Delete an entry from the index
   * @param hash - T-Code hash
   * @returns True if deleted
   */
  async delete(hash: TCodeHash): Promise<boolean> {
    const existed = this.primaryIndex.delete(hash);
    this.cache.delete(hash);
    this.bloomFilter.delete(hash);
    return existed;
  }

  /**
   * Search the index
   * @param predicate - Search predicate function
   * @returns Matching hashes
   */
  async search(
    predicate: (entry: IndexEntry) => boolean
  ): Promise<TCodeHash[]> {
    const results: TCodeHash[] = [];

    for (const [hash, compressed] of this.primaryIndex.entries()) {
      const entry = this.decompressEntry(compressed);
      if (predicate(entry)) {
        results.push(hash);
      }
    }

    return results;
  }

  /**
   * Compress an index entry
   */
  private compressEntry(entry: IndexEntry): CompressedEntry {
    this.stats.compressed++;
    
    const compressed: CompressedEntry = {
      s: entry.size,
      t: entry.timestamp
    };

    // Only add optional fields if present
    if (entry.compressed) compressed.c = 1;
    if (entry.algorithm && entry.algorithm !== 'blake3') {
      compressed.a = entry.algorithm;
    }
    if (entry.tenantId) compressed.i = entry.tenantId;
    if (entry.tags && entry.tags.length > 0) {
      compressed.g = entry.tags.join(',');
    }
    if (entry.metadata) {
      compressed.m = JSON.stringify(entry.metadata);
    }

    return compressed;
  }

  /**
   * Decompress an index entry
   */
  private decompressEntry(compressed: CompressedEntry): IndexEntry {
    this.stats.decompressed++;

    const entry: IndexEntry = {
      size: compressed.s,
      timestamp: compressed.t
    };

    // Restore optional fields
    if (compressed.c) entry.compressed = true;
    if (compressed.a) entry.algorithm = compressed.a as any;
    if (compressed.i) entry.tenantId = compressed.i;
    if (compressed.g) entry.tags = compressed.g.split(',');
    if (compressed.m) entry.metadata = JSON.parse(compressed.m);

    return entry;
  }

  /**
   * Update compression ratio statistics
   */
  private updateCompressionRatio(
    original: IndexEntry,
    compressed: CompressedEntry
  ): void {
    const originalSize = JSON.stringify(original).length;
    const compressedSize = JSON.stringify(compressed).length;
    const ratio = 1 - (compressedSize / originalSize);
    
    // Moving average
    this.compressionRatio = (this.compressionRatio + ratio) / 2;
  }

  /**
   * Get memory usage statistics
   */
  getMemoryStats(): {
    entries: number;
    estimatedBytes: number;
    cacheSize: number;
    compressionRatio: number;
    stats: typeof this.stats;
  } {
    // Estimate memory usage
    const avgEntrySize = 100; // Estimated bytes per compressed entry
    const estimatedBytes = this.primaryIndex.size * avgEntrySize;

    return {
      entries: this.primaryIndex.size,
      estimatedBytes,
      cacheSize: this.cache.size,
      compressionRatio: this.compressionRatio,
      stats: { ...this.stats }
    };
  }

  /**
   * Optimize the index by rebuilding internal structures
   */
  async optimize(): Promise<void> {
    // Rebuild bloom filter
    this.bloomFilter.clear();
    for (const hash of this.primaryIndex.keys()) {
      this.bloomFilter.add(hash);
    }

    // Clear cache to free memory
    this.cache.clear();

    // Force garbage collection if available
    if (global.gc) {
      global.gc();
    }
  }

  /**
   * Clear the index
   */
  async clear(): Promise<void> {
    this.primaryIndex.clear();
    this.cache.clear();
    this.bloomFilter.clear();
    this.stats = {
      compressed: 0,
      decompressed: 0,
      cacheHits: 0,
      cacheMisses: 0
    };
  }

  /**
   * Shutdown the index
   */
  async shutdown(): Promise<void> {
    await this.clear();
  }

  /**
   * Get cache hit rate
   */
  getCacheHitRate(): number {
    const total = this.stats.cacheHits + this.stats.cacheMisses;
    return total > 0 ? this.stats.cacheHits / total : 0;
  }
}