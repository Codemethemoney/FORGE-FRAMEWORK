/**
 * @module @forge/tcode-core/index/memory-efficient
 * @fileoverview Memory-efficient index implementation for large-scale indexing
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeHash, IndexEntry } from '../types';
/**
 * Memory-efficient index implementation
 * Uses compression and intelligent caching to minimize memory footprint
 */
export declare class MemoryEfficientIndex {
    private primaryIndex;
    private cache;
    private bloomFilter;
    private maxEntries;
    private compressionRatio;
    private stats;
    constructor(maxEntries?: number, cacheSize?: number);
    /**
     * Add an entry to the memory-efficient index
     * @param hash - T-Code hash
     * @param entry - Index entry
     */
    add(hash: TCodeHash, entry: IndexEntry): Promise<void>;
    /**
     * Get an entry from the index
     * @param hash - T-Code hash
     * @returns Index entry or null
     */
    get(hash: TCodeHash): Promise<IndexEntry | null>;
    /**
     * Delete an entry from the index
     * @param hash - T-Code hash
     * @returns True if deleted
     */
    delete(hash: TCodeHash): Promise<boolean>;
    /**
     * Search the index
     * @param predicate - Search predicate function
     * @returns Matching hashes
     */
    search(predicate: (entry: IndexEntry) => boolean): Promise<TCodeHash[]>;
    /**
     * Compress an index entry
     */
    private compressEntry;
    /**
     * Decompress an index entry
     */
    private decompressEntry;
    /**
     * Update compression ratio statistics
     */
    private updateCompressionRatio;
    /**
     * Get memory usage statistics
     */
    getMemoryStats(): {
        entries: number;
        estimatedBytes: number;
        cacheSize: number;
        compressionRatio: number;
        stats: typeof this.stats;
    };
    /**
     * Optimize the index by rebuilding internal structures
     */
    optimize(): Promise<void>;
    /**
     * Clear the index
     */
    clear(): Promise<void>;
    /**
     * Shutdown the index
     */
    shutdown(): Promise<void>;
    /**
     * Get cache hit rate
     */
    getCacheHitRate(): number;
}
//# sourceMappingURL=memory-efficient.d.ts.map