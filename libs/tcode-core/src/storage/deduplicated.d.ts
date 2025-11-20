/**
 * @module @forge/tcode-core/storage/deduplicated
 * @fileoverview Deduplicated storage implementation to eliminate duplicate content
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
/**
 * Storage adapter interface
 */
interface StorageAdapter {
    store(key: string, value: Uint8Array): Promise<void>;
    retrieve(key: string): Promise<Uint8Array | null>;
    delete(key: string): Promise<boolean>;
    exists(key: string): Promise<boolean>;
}
/**
 * Deduplicated storage implementation
 * Stores unique content once and maintains reference counts
 */
export declare class DeduplicatedStorage implements StorageAdapter {
    private adapter;
    private hashToContent;
    private keyToHash;
    private refCounts;
    private stats;
    constructor(adapter: StorageAdapter);
    /**
     * Store content with deduplication
     * @param key - Storage key
     * @param value - Content to store
     */
    store(key: string, value: Uint8Array): Promise<void>;
    /**
     * Retrieve content
     * @param key - Storage key
     * @returns Content or null
     */
    retrieve(key: string): Promise<Uint8Array | null>;
    /**
     * Delete content with reference counting
     * @param key - Storage key
     * @returns True if deleted
     */
    delete(key: string): Promise<boolean>;
    /**
     * Check if content exists
     * @param key - Storage key
     * @returns True if exists
     */
    exists(key: string): Promise<boolean>;
    /**
     * Calculate hash for deduplication
     */
    private calculateHash;
    /**
     * Update deduplication ratio
     */
    private updateRatio;
    /**
     * Get deduplication statistics
     */
    getStats(): typeof this.stats & {
        averageRefCount: number;
        totalSize: number;
        uniqueSize: number;
    };
    /**
     * Get detailed deduplication report
     */
    getDeduplicationReport(): {
        mostDuplicated: Array<{
            hash: string;
            refCount: number;
            size: number;
            savedBytes: number;
        }>;
        summary: {
            totalKeys: number;
            uniqueContent: number;
            spaceEfficiency: number;
        };
    };
    /**
     * Clear all deduplication mappings
     */
    clear(): Promise<void>;
    /**
     * Flush any pending operations
     */
    flush(): Promise<void>;
    /**
     * Verify deduplication integrity
     */
    verifyIntegrity(): Promise<{
        valid: boolean;
        errors: string[];
    }>;
}
export {};
//# sourceMappingURL=deduplicated.d.ts.map