/**
 * @module @forge/tcode-core/index/parallel
 * @fileoverview Parallel indexer for high-throughput indexing
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
import { TCodeHash, IndexEntry } from '../types';
/**
 * Parallel indexer for high-throughput T-Code indexing
 * Uses worker threads to parallelize indexing operations
 */
export declare class ParallelIndexer extends EventEmitter {
    private workerPool;
    private batchQueue;
    private batchSize;
    private batchTimeout;
    private processing;
    private stats;
    constructor(workerCount?: number);
    /**
     * Initialize the parallel indexer
     */
    initialize(): Promise<void>;
    /**
     * Index a hash with metadata using parallel processing
     * @param hash - T-Code hash
     * @param entry - Index entry metadata
     */
    index(hash: TCodeHash, entry: IndexEntry): Promise<void>;
    /**
     * Schedule batch processing with timeout
     */
    private scheduleBatchProcessing;
    /**
     * Process the current batch
     */
    private processBatch;
    /**
     * Process a chunk of index entries
     */
    private processChunk;
    /**
     * Remove a hash from the index
     * @param hash - T-Code hash to remove
     */
    remove(hash: TCodeHash): Promise<void>;
    /**
     * Search the parallel index
     * @param criteria - Search criteria
     * @returns Matching hashes
     */
    search(criteria: any): Promise<TCodeHash[]>;
    /**
     * Clear the parallel index
     */
    clear(): Promise<void>;
    /**
     * Flush pending operations
     */
    flush(): Promise<void>;
    /**
     * Get statistics
     */
    getStats(): typeof this.stats;
    /**
     * Shutdown the parallel indexer
     */
    shutdown(): Promise<void>;
}
//# sourceMappingURL=parallel.d.ts.map