/**
 * @module @forge/tcode-interfaces/retrieval
 * @fileoverview T-Code retrieval layer interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import type { TCodeHash, RetrievalOptions, CacheMetrics } from './types';
/**
 * T-Code retrieval interface
 * Defines the contract for content retrieval implementations
 */
export interface ITCodeRetrieval {
    /**
     * Get content by hash
     * @param hash - Content hash
     * @param options - Retrieval options
     * @returns Content data
     */
    get(hash: TCodeHash, options?: RetrievalOptions): Promise<Uint8Array>;
    /**
     * Get content as stream
     * @param hash - Content hash
     * @param options - Retrieval options
     * @returns Content stream
     */
    getStream(hash: TCodeHash, options?: RetrievalOptions): Promise<ReadableStream>;
    /**
     * Prefetch content for faster retrieval
     * @param hashes - Content hashes to prefetch
     */
    prefetch(hashes: TCodeHash[]): Promise<void>;
    /**
     * Get cache metrics
     * @returns Cache performance metrics
     */
    getCacheMetrics(): CacheMetrics;
    /**
     * Clear retrieval cache
     */
    clearCache?(): Promise<void>;
    /**
     * Warm up cache with frequently accessed content
     * @param hashes - Content hashes to warm up
     */
    warmCache?(hashes: TCodeHash[]): Promise<void>;
}
/**
 * Extended retrieval interface with advanced features
 */
export interface ITCodeRetrievalExtended extends ITCodeRetrieval {
    /**
     * Get multiple contents in parallel
     * @param hashes - Content hashes
     * @param options - Retrieval options
     * @returns Map of hash to content
     */
    getBatch(hashes: TCodeHash[], options?: RetrievalOptions): Promise<Map<TCodeHash, Uint8Array>>;
    /**
     * Get content with metadata
     * @param hash - Content hash
     * @param options - Retrieval options
     * @returns Content and metadata
     */
    getWithMetadata(hash: TCodeHash, options?: RetrievalOptions): Promise<{
        content: Uint8Array;
        metadata: any;
    }>;
    /**
     * Configure cache behavior
     * @param config - Cache configuration
     */
    configureCache(config: CacheConfig): Promise<void>;
    /**
     * Get retrieval statistics
     * @returns Retrieval statistics
     */
    getStats(): Promise<RetrievalStats>;
    /**
     * Set retrieval strategy
     * @param strategy - Retrieval strategy
     */
    setStrategy(strategy: RetrievalStrategy): void;
}
/**
 * Cache configuration
 */
export interface CacheConfig {
    enabled: boolean;
    size: number;
    ttl: number;
    evictionPolicy: 'lru' | 'lfu' | 'fifo' | 'ttl';
    warmupOnStart?: boolean;
    persistCache?: boolean;
}
/**
 * Retrieval statistics
 */
export interface RetrievalStats {
    totalRequests: number;
    cacheHits: number;
    cacheMisses: number;
    averageLatency: number;
    p95Latency: number;
    p99Latency: number;
    bytesRetrieved: number;
}
/**
 * Retrieval strategy
 */
export interface RetrievalStrategy {
    name: string;
    priority: 'cache' | 'storage' | 'network';
    timeout: number;
    retries: number;
    fallbackStrategy?: RetrievalStrategy;
}
//# sourceMappingURL=retrieval.interface.d.ts.map