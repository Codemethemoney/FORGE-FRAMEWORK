/**
 * @module @forge/tcode-core/retrieval/fast
 * @fileoverview Fast retrieval implementation optimized for sub-5ms performance
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeHash, TCodeStorage, RetrievalOptions } from '../types';
/**
 * Performance optimization strategies
 */
interface OptimizationStrategy {
    parallelFetch: boolean;
    prefetchSize: number;
    readAhead: boolean;
    compressionBypass: boolean;
}
/**
 * Fast retrieval implementation
 * Optimized for sub-5ms content retrieval with various strategies
 */
export declare class FastRetrieval {
    private storage;
    private pendingRequests;
    private optimization;
    private stats;
    constructor(storage: TCodeStorage, optimization?: Partial<OptimizationStrategy>);
    /**
     * Get content with fast retrieval optimizations
     * @param hash - T-Code hash
     * @param options - Retrieval options
     * @returns Content
     */
    get(hash: TCodeHash, options?: RetrievalOptions): Promise<Uint8Array>;
    /**
     * Perform optimized retrieval
     */
    private performFastRetrieval;
    /**
     * Batch retrieve multiple hashes
     * @param hashes - Array of hashes
     * @param options - Retrieval options
     * @returns Map of hash to content
     */
    getBatch(hashes: TCodeHash[], options?: RetrievalOptions): Promise<Map<TCodeHash, Uint8Array>>;
    /**
     * Retrieve with read-ahead optimization
     * @param hash - Primary hash
     * @param readAheadCount - Number of items to read ahead
     * @returns Primary content
     */
    getWithReadAhead(hash: TCodeHash, readAheadCount?: number): Promise<Uint8Array>;
    /**
     * Perform read-ahead optimization
     */
    private performReadAhead;
    /**
     * Update average latency with exponential moving average
     */
    private updateAverageLatency;
    /**
     * Get retrieval statistics
     */
    getStats(): typeof this.stats & {
        pendingRequests: number;
        optimizationSettings: OptimizationStrategy;
    };
    /**
     * Update optimization strategy
     */
    updateOptimization(strategy: Partial<OptimizationStrategy>): void;
    /**
     * Clear pending requests
     */
    clearPending(): void;
}
export {};
//# sourceMappingURL=fast.d.ts.map