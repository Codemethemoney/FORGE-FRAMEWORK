/**
 * @module @forge/tcode-core/index
 * @fileoverview T-Code indexer main implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
import { TCodeHash, TCodeIndex, IndexEntry, SearchCriteria, IndexStats } from '../types';
export { ParallelIndexer } from './parallel';
export { MemoryEfficientIndex } from './memory-efficient';
export { IndexValidator } from './validator';
/**
 * Configuration for T-Code indexer
 */
export interface IndexerConfig {
    parallel?: boolean;
    memoryEfficient?: boolean;
    maxEntries?: number;
    persistPath?: string;
    cacheSize?: number;
}
/**
 * Main T-Code indexer implementation
 * Provides ultra-fast indexing with parallel processing and memory efficiency
 */
export declare class TCodeIndexer extends EventEmitter implements TCodeIndex {
    private index;
    private reverseIndex;
    private tenantIndex;
    private parallelIndexer?;
    private memoryIndex?;
    private validator;
    private config;
    private stats;
    private constructor();
    /**
     * Create and initialize a T-Code indexer
     * @param config - Indexer configuration
     * @returns Initialized indexer
     */
    static create(config?: IndexerConfig): Promise<TCodeIndexer>;
    /**
     * Initialize the indexer
     */
    private initialize;
    /**
     * Add an entry to the index
     * @param hash - T-Code hash
     * @param metadata - Entry metadata
     */
    add(hash: TCodeHash, metadata: IndexEntry): Promise<void>;
    /**
     * Get an entry from the index
     * @param hash - T-Code hash
     * @returns Entry metadata or null if not found
     */
    get(hash: TCodeHash): Promise<IndexEntry | null>;
    /**
     * Delete an entry from the index
     * @param hash - T-Code hash
     * @returns True if deleted, false if not found
     */
    delete(hash: TCodeHash): Promise<boolean>;
    /**
     * Search the index based on criteria
     * @param criteria - Search criteria
     * @returns Array of matching hashes
     */
    search(criteria: SearchCriteria): Promise<TCodeHash[]>;
    /**
     * Check if metadata matches search criteria
     */
    private matchesMetadata;
    /**
     * Evict oldest entries when reaching max capacity
     */
    private evictOldest;
    /**
     * Get index statistics
     */
    getStats(): Promise<IndexStats>;
    /**
     * Get detailed index information
     */
    getDetailedInfo(): {
        totalEntries: number;
        totalSize: number;
        tenants: number;
        tags: number;
        averageEntrySize: number;
        hitRate: number;
    };
    /**
     * Clear the entire index
     */
    clear(): Promise<void>;
    /**
     * Load index from disk
     */
    private loadFromDisk;
    /**
     * Save index to disk
     */
    saveToDisk(): Promise<void>;
    /**
     * Flush any pending operations
     */
    flush(): Promise<void>;
    /**
     * Shutdown the indexer
     */
    shutdown(): Promise<void>;
    /**
     * Health check for the indexer
     */
    healthCheck(): Promise<string>;
}
//# sourceMappingURL=index.d.ts.map