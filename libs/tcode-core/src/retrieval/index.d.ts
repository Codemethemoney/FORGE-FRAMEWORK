/**
 * @module @forge/tcode-core/retrieval
 * @fileoverview T-Code retrieval system main implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
import { TCodeHash, TCodeRetrieval, TCodeStorage, TCodeIndex, RetrievalOptions, CacheMetrics } from '../types';
export { FastRetrieval } from './fast';
export { CachedRetrieval } from './cached';
export { StreamingRetrieval } from './streaming';
/**
 * Configuration for T-Code retrieval
 */
export interface RetrievalConfig {
    caching?: boolean;
    cacheSize?: number;
    streaming?: boolean;
    prefetch?: boolean;
    storage: TCodeStorage;
    index: TCodeIndex;
}
/**
 * Main T-Code retrieval implementation
 * Provides fast content retrieval with caching and streaming support
 */
export declare class TCodeRetrieval extends EventEmitter implements TCodeRetrieval {
    private storage;
    private index;
    private cachedRetrieval?;
    private streamingRetrieval?;
    private fastRetrieval;
    private config;
    private stats;
    private constructor();
    /**
     * Create and initialize T-Code retrieval
     * @param config - Retrieval configuration
     * @returns Initialized retrieval system
     */
    static create(config: RetrievalConfig): Promise<TCodeRetrieval>;
    /**
     * Initialize retrieval layers
     */
    private initialize;
    /**
     * Get content by hash
     * @param hash - T-Code hash
     * @param options - Retrieval options
     * @returns Content
     */
    get(hash: TCodeHash, options?: RetrievalOptions): Promise<Uint8Array>;
    /**
     * Get content as a stream
     * @param hash - T-Code hash
     * @param options - Retrieval options
     * @returns Content stream
     */
    getStream(hash: TCodeHash, options?: RetrievalOptions): Promise<ReadableStream>;
    /**
     * Prefetch related content asynchronously
     */
    private prefetchRelated;
    /**
     * Update average latency with exponential moving average
     */
    private updateAverageLatency;
    /**
     * Clear the cache
     */
    clearCache(): Promise<void>;
    /**
     * Warm the cache with frequently accessed content
     */
    warmCache(hashes: string[]): Promise<void>;
    /**
     * Get cache metrics
     */
    getCacheMetrics(): CacheMetrics;
    /**
     * Get retrieval statistics
     */
    getStats(): typeof this.stats;
    /**
     * Get detailed retrieval metrics
     */
    getDetailedMetrics(): {
        stats: typeof this.stats;
        cache: CacheMetrics;
        performance: {
            averageLatency: number;
            throughput: number;
            slaCompliance: number;
        };
    };
    /**
     * Count SLA violations (placeholder implementation)
     */
    private countSLAViolations;
    /**
     * Shutdown retrieval system
     */
    shutdown(): Promise<void>;
}
//# sourceMappingURL=index.d.ts.map