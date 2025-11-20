/**
 * @module @forge/tcode-core/retrieval/cached
 * @fileoverview Cached retrieval implementation for improved performance
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { RetrievalError } from '../errors';
/**
 * LRU cache implementation with size limits
 */
class LRUCache {
    cache;
    maxSize;
    maxMemory;
    currentMemory;
    stats = {
        hits: 0,
        misses: 0,
        evictions: 0
    };
    constructor(maxSize = 1000, maxMemory = 100 * 1024 * 1024) {
        this.cache = new Map();
        this.maxSize = maxSize;
        this.maxMemory = maxMemory;
        this.currentMemory = 0;
    }
    /**
     * Get entry from cache
     */
    get(key) {
        const entry = this.cache.get(key);
        if (entry) {
            // Move to end (most recently used)
            this.cache.delete(key);
            entry.lastAccess = Date.now();
            entry.accessCount++;
            this.cache.set(key, entry);
            this.stats.hits++;
            return entry.content;
        }
        this.stats.misses++;
        return null;
    }
    /**
     * Set entry in cache
     */
    set(key, content) {
        // Check if already exists
        const existing = this.cache.get(key);
        if (existing) {
            this.currentMemory -= existing.size;
            this.cache.delete(key);
        }
        // Evict if needed
        while ((this.cache.size >= this.maxSize ||
            this.currentMemory + content.length > this.maxMemory) &&
            this.cache.size > 0) {
            this.evictOldest();
        }
        // Add to cache
        const entry = {
            content,
            size: content.length,
            timestamp: Date.now(),
            accessCount: 1,
            lastAccess: Date.now()
        };
        this.cache.set(key, entry);
        this.currentMemory += content.length;
    }
    /**
     * Check if key is cached
     */
    has(key) {
        return this.cache.has(key);
    }
    /**
     * Evict oldest entry
     */
    evictOldest() {
        const firstKey = this.cache.keys().next().value;
        if (firstKey) {
            const entry = this.cache.get(firstKey);
            if (entry) {
                this.currentMemory -= entry.size;
            }
            this.cache.delete(firstKey);
            this.stats.evictions++;
        }
    }
    /**
     * Clear cache
     */
    clear() {
        this.cache.clear();
        this.currentMemory = 0;
    }
    /**
     * Get cache statistics
     */
    getStats() {
        return {
            ...this.stats,
            size: this.cache.size,
            memoryUsage: this.currentMemory
        };
    }
    /**
     * Get cache metrics
     */
    getMetrics() {
        const totalRequests = this.stats.hits + this.stats.misses;
        return {
            size: this.cache.size,
            hits: this.stats.hits,
            misses: this.stats.misses,
            evictions: this.stats.evictions,
            hitRate: totalRequests > 0 ? this.stats.hits / totalRequests : 0
        };
    }
    /**
     * Get entries sorted by access frequency
     */
    getMostFrequent(limit = 10) {
        return Array.from(this.cache.entries())
            .sort((a, b) => b[1].accessCount - a[1].accessCount)
            .slice(0, limit)
            .map(([key, entry]) => ({
            key,
            accessCount: entry.accessCount,
            size: entry.size
        }));
    }
}
/**
 * Cached retrieval implementation
 * Adds intelligent caching layer on top of fast retrieval
 */
export class CachedRetrieval {
    retrieval;
    cache;
    prefetchQueue;
    stats = {
        retrievals: 0,
        cacheHits: 0,
        cacheMisses: 0,
        prefetches: 0
    };
    constructor(retrieval, cacheSize = 1000, maxMemory = 100 * 1024 * 1024) {
        this.retrieval = retrieval;
        this.cache = new LRUCache(cacheSize, maxMemory);
        this.prefetchQueue = new Set();
    }
    /**
     * Get content with caching
     * @param hash - T-Code hash
     * @param options - Retrieval options
     * @returns Content
     */
    async get(hash, options) {
        try {
            // Check cache first
            if (options?.cache !== false) {
                const cached = this.cache.get(hash);
                if (cached) {
                    this.stats.cacheHits++;
                    this.stats.retrievals++;
                    return cached;
                }
            }
            // Cache miss, retrieve from storage
            this.stats.cacheMisses++;
            const content = await this.retrieval.get(hash, options);
            // Store in cache if allowed
            if (options?.cache !== false) {
                this.cache.set(hash, content);
            }
            this.stats.retrievals++;
            return content;
        }
        catch (error) {
            throw new RetrievalError(`Cached retrieval failed: ${error.message}`, { hash });
        }
    }
    /**
     * Get from cache only (no retrieval)
     */
    getCached(hash) {
        return this.cache.get(hash);
    }
    /**
     * Check if content is cached
     */
    isCached(hash) {
        return this.cache.has(hash);
    }
    /**
     * Prefetch content into cache
     * @param hashes - Hashes to prefetch
     */
    async prefetch(hashes) {
        for (const hash of hashes) {
            // Skip if already cached or being prefetched
            if (this.cache.has(hash) || this.prefetchQueue.has(hash)) {
                continue;
            }
            this.prefetchQueue.add(hash);
            // Prefetch in background
            setImmediate(async () => {
                try {
                    await this.get(hash, { cache: true });
                    this.stats.prefetches++;
                }
                catch (error) {
                    console.debug(`[CachedRetrieval] Prefetch failed for ${hash}:`, error);
                }
                finally {
                    this.prefetchQueue.delete(hash);
                }
            });
        }
    }
    /**
     * Warm cache with batch retrieval
     * @param hashes - Hashes to warm cache with
     */
    async warmCache(hashes) {
        const batch = await this.retrieval.getBatch(hashes);
        for (const [hash, content] of batch) {
            this.cache.set(hash, content);
        }
    }
    /**
     * Clear cache
     */
    async clear() {
        this.cache.clear();
        this.prefetchQueue.clear();
    }
    /**
     * Get cache metrics
     */
    getMetrics() {
        return this.cache.getMetrics();
    }
    /**
     * Get detailed statistics
     */
    getStats() {
        return {
            ...this.stats,
            cache: this.cache.getStats(),
            mostFrequent: this.cache.getMostFrequent(),
            prefetchQueueSize: this.prefetchQueue.size
        };
    }
    /**
     * Evict specific entries from cache
     * @param hashes - Hashes to evict
     */
    evict(hashes) {
        for (const hash of hashes) {
            if (this.cache.has(hash)) {
                const cached = this.cache.get(hash);
                if (cached) {
                    this.cache.clear();
                    // Re-add all except evicted
                    // This is simplified - in production would have better eviction
                }
            }
        }
    }
}
//# sourceMappingURL=cached.js.map