/**
 * @module @forge/tcode-core/storage
 * @fileoverview T-Code storage system main implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
import { TCodeHash, TCodeStorage, StorageOptions, StorageStats, StorageConfig } from '../types';
export { CompressedStorage } from './compressed';
export { DeduplicatedStorage } from './deduplicated';
export { IntegrityStorage } from './integrity';
export { StreamingStorage } from './streaming';
export { DiskAdapter } from './disk';
export { RedisAdapter } from './redis';
export { S3Adapter } from './s3';
/**
 * Main T-Code storage implementation
 * Provides content storage with compression, deduplication, and integrity checking
 */
export declare class TCodeStorage extends EventEmitter implements TCodeStorage {
    private adapter;
    private compressedStorage?;
    private deduplicatedStorage?;
    private integrityStorage?;
    private config;
    private stats;
    private constructor();
    /**
     * Create and initialize T-Code storage
     * @param config - Storage configuration
     * @returns Initialized storage
     */
    static create(config: StorageConfig): Promise<TCodeStorage>;
    /**
     * Initialize storage layers
     */
    private initialize;
    /**
     * Create storage adapter based on backend type
     */
    private createAdapter;
    /**
     * Store content with hash
     * @param hash - T-Code hash
     * @param content - Content to store
     * @param options - Storage options
     */
    store(hash: TCodeHash, content: Uint8Array, options?: StorageOptions): Promise<void>;
    /**
     * Retrieve content by hash
     * @param hash - T-Code hash
     * @returns Content or throws if not found
     */
    retrieve(hash: TCodeHash): Promise<Uint8Array>;
    /**
     * Delete content by hash
     * @param hash - T-Code hash
     * @returns True if deleted
     */
    delete(hash: TCodeHash): Promise<boolean>;
    /**
     * Check if content exists
     * @param hash - T-Code hash
     * @returns True if exists
     */
    exists(hash: TCodeHash): Promise<boolean>;
    /**
     * Get storage statistics
     */
    getStats(): Promise<StorageStats>;
    /**
     * Get detailed statistics
     */
    getDetailedStats(): typeof this.stats & {
        compressionRatio?: number;
        deduplicationRatio?: number;
    };
    /**
     * Clear all stored content
     */
    clear(): Promise<void>;
    /**
     * Flush pending operations
     */
    flush(): Promise<void>;
    /**
     * Shutdown storage
     */
    shutdown(): Promise<void>;
    /**
     * Health check for storage
     */
    healthCheck(): Promise<string>;
}
//# sourceMappingURL=index.d.ts.map