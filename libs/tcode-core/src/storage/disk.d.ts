/**
 * @module @forge/tcode-core/storage/disk
 * @fileoverview Disk storage adapter implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
/**
 * Disk storage adapter for persistent storage
 */
export declare class DiskAdapter {
    private basePath;
    private initialized;
    private indexFile;
    private index;
    constructor(basePath?: string);
    /**
     * Initialize disk storage
     */
    initialize(): Promise<void>;
    /**
     * Store content to disk
     */
    store(key: string, value: Uint8Array): Promise<void>;
    /**
     * Retrieve content from disk
     */
    retrieve(key: string): Promise<Uint8Array | null>;
    /**
     * Delete content from disk
     */
    delete(key: string): Promise<boolean>;
    /**
     * Check if content exists on disk
     */
    exists(key: string): Promise<boolean>;
    /**
     * Clear all stored content
     */
    clear(): Promise<void>;
    /**
     * Get total size of stored content
     */
    getSize(): Promise<number>;
    /**
     * Save index to disk
     */
    private saveIndex;
    /**
     * Clean up empty directories
     */
    private cleanupEmptyDirs;
    /**
     * Ensure storage is initialized
     */
    private ensureInitialized;
    /**
     * Get storage statistics
     */
    getStats(): Promise<{
        totalItems: number;
        totalSize: number;
        indexSize: number;
    }>;
}
//# sourceMappingURL=disk.d.ts.map