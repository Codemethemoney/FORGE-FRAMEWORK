/**
 * @module @forge/tcode-core/retrieval/cached
 * @fileoverview Cached retrieval implementation for improved performance
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeHash, RetrievalOptions, CacheMetrics } from '../types';
import { FastRetrieval } from './fast';
/**
 * LRU cache implementation with size limits
 */
declare class LRUCache {
    private cache;
    private maxSize;
    private maxMemory;
    private currentMemory;
    private stats;
    constructor(maxSize?: number, maxMemory?: number);
    /**
     * Get entry from cache
     */
    get(key: string): Uint8Array | null;
    /**
     * Set entry in cache
     */
    set(key: string, content: Uint8Array): void;
    /**
     * Check if key is cached
     */
    has(key: string): boolean;
    /**
     * Evict oldest entry
     */
    private evictOldest;
    /**
     * Clear cache
     */
    clear(): void;
    /**
     * Get cache statistics
     */
    getStats(): typeof this.stats & {
        size: number;
        memoryUsage: number;
    };
    /**
     * Get cache metrics
     */
    getMetrics(): CacheMetrics;
    /**
     * Get entries sorted by access frequency
     */
    getMostFrequent(limit?: number): Array<{
        key: string;
        accessCount: number;
        size: number;
    }>;
}
/**
 * Cached retrieval implementation
 * Adds intelligent caching layer on top of fast retrieval
 */
export declare class CachedRetrieval {
    private retrieval;
    private cache;
    private prefetchQueue;
    private stats;
    constructor(retrieval: FastRetrieval, cacheSize?: number, maxMemory?: number);
    /**
     * Get content with caching
     * @param hash - T-Code hash
     * @param options - Retrieval options
     * @returns Content
     */
    get(hash: TCodeHash, options?: RetrievalOptions): Promise<Uint8Array>;
    /**
     * Get from cache only (no retrieval)
     */
    getCached(hash: TCodeHash): Uint8Array | null;
    /**
     * Check if content is cached
     */
    isCached(hash: TCodeHash): boolean;
    /**
     * Prefetch content into cache
     * @param hashes - Hashes to prefetch
     */
    prefetch(hashes: TCodeHash[]): Promise<void>;
    /**
     * Warm cache with batch retrieval
     * @param hashes - Hashes to warm cache with
     */
    warmCache(hashes: TCodeHash[]): Promise<void>;
    /**
     * Clear cache
     */
    clear(): Promise<void>;
    /**
     * Get cache metrics
     */
    getMetrics(): CacheMetrics;
    /**
     * Get detailed statistics
     */
    getStats(): typeof this.stats & {
        cache: ReturnType<LRUCache['getStats']>;
        mostFrequent: ReturnType<LRUCache['getMostFrequent']>;
        prefetchQueueSize: number;
    };
    /**
     * Evict specific entries from cache
     * @param hashes - Hashes to evict
     */
    evict(hashes: TCodeHash[]): void;
}
export {};
//# sourceMappingURL=cached.d.ts.map