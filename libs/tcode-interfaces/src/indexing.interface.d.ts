/**
 * @module @forge/tcode-interfaces/indexing
 * @fileoverview T-Code indexing layer interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import type { TCodeHash, IndexEntry, SearchCriteria, IndexStats, IndexingOptions } from './types';
/**
 * T-Code index interface
 * Defines the contract for content indexing implementations
 */
export interface ITCodeIndex {
    /**
     * Add entry to index
     * @param hash - Content hash
     * @param metadata - Index metadata
     */
    add(hash: TCodeHash, metadata: IndexEntry): Promise<void>;
    /**
     * Get index entry by hash
     * @param hash - Content hash
     * @returns Index entry or null if not found
     */
    get(hash: TCodeHash): Promise<IndexEntry | null>;
    /**
     * Delete entry from index
     * @param hash - Content hash
     * @returns True if deleted, false if not found
     */
    delete(hash: TCodeHash): Promise<boolean>;
    /**
     * Search index with criteria
     * @param criteria - Search criteria
     * @returns Matching hashes
     */
    search(criteria: SearchCriteria): Promise<TCodeHash[]>;
    /**
     * Get index statistics
     * @returns Index statistics
     */
    getStats(): Promise<IndexStats>;
    /**
     * Flush pending index operations
     */
    flush?(): Promise<void>;
    /**
     * Shutdown index and cleanup
     */
    shutdown?(): Promise<void>;
    /**
     * Health check
     * @returns Health status
     */
    healthCheck?(): Promise<string>;
}
/**
 * Extended index interface with advanced features
 */
export interface ITCodeIndexExtended extends ITCodeIndex {
    /**
     * Add multiple entries in batch
     * @param entries - Map of hash to metadata
     * @param options - Indexing options
     */
    addBatch(entries: Map<TCodeHash, IndexEntry>, options?: IndexingOptions): Promise<void>;
    /**
     * Update existing entry
     * @param hash - Content hash
     * @param updates - Partial metadata updates
     * @returns True if updated, false if not found
     */
    update(hash: TCodeHash, updates: Partial<IndexEntry>): Promise<boolean>;
    /**
     * Count entries matching criteria
     * @param criteria - Search criteria
     * @returns Number of matching entries
     */
    count(criteria?: SearchCriteria): Promise<number>;
    /**
     * Get all hashes
     * @param limit - Maximum number to return
     * @param offset - Offset for pagination
     * @returns List of hashes
     */
    list(limit?: number, offset?: number): Promise<TCodeHash[]>;
    /**
     * Clear all index entries
     */
    clear(): Promise<void>;
    /**
     * Rebuild index from storage
     * @returns Number of entries rebuilt
     */
    rebuild(): Promise<number>;
    /**
     * Optimize index for performance
     */
    optimize(): Promise<void>;
    /**
     * Create index snapshot
     * @returns Snapshot ID
     */
    snapshot(): Promise<string>;
    /**
     * Restore from snapshot
     * @param snapshotId - Snapshot ID to restore
     */
    restore(snapshotId: string): Promise<void>;
}
/**
 * Indexing strategy interface
 */
export interface IIndexingStrategy {
    /**
     * Strategy name
     */
    name: string;
    /**
     * Index content
     * @param hash - Content hash
     * @param content - Content data
     * @param metadata - Content metadata
     * @returns Index entry
     */
    index(hash: TCodeHash, content: Uint8Array, metadata: any): Promise<IndexEntry>;
    /**
     * Extract searchable features
     * @param content - Content data
     * @returns Searchable features
     */
    extractFeatures(content: Uint8Array): Promise<Record<string, any>>;
}
//# sourceMappingURL=indexing.interface.d.ts.map