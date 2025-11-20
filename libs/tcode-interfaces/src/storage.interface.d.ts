/**
 * @module @forge/tcode-interfaces/storage
 * @fileoverview T-Code storage layer interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import type { TCodeHash, StorageOptions, StorageStats, ContentDescriptor, RequestContext } from './types';
/**
 * T-Code storage interface
 * Defines the contract for content storage implementations
 */
export interface ITCodeStorage {
    /**
     * Store content with hash
     * @param hash - Content hash
     * @param content - Content to store
     * @param options - Storage options
     */
    store(hash: TCodeHash, content: Uint8Array, options?: StorageOptions): Promise<void>;
    /**
     * Retrieve content by hash
     * @param hash - Content hash
     * @returns Content data
     * @throws Error if content not found
     */
    retrieve(hash: TCodeHash): Promise<Uint8Array>;
    /**
     * Delete content by hash
     * @param hash - Content hash
     * @returns True if deleted, false if not found
     */
    delete(hash: TCodeHash): Promise<boolean>;
    /**
     * Check if content exists
     * @param hash - Content hash
     * @returns True if exists
     */
    exists(hash: TCodeHash): Promise<boolean>;
    /**
     * Get storage statistics
     * @returns Storage statistics
     */
    getStats(): Promise<StorageStats>;
    /**
     * Flush pending operations
     */
    flush?(): Promise<void>;
    /**
     * Shutdown storage and cleanup
     */
    shutdown?(): Promise<void>;
    /**
     * Health check
     * @returns Health status
     */
    healthCheck?(): Promise<string>;
}
/**
 * Extended storage interface with advanced features
 */
export interface ITCodeStorageExtended extends ITCodeStorage {
    /**
     * Store multiple items in batch
     * @param items - Content descriptors to store
     * @param options - Storage options
     */
    storeBatch(items: ContentDescriptor[], options?: StorageOptions): Promise<void>;
    /**
     * Retrieve multiple items by hash
     * @param hashes - Content hashes
     * @returns Map of hash to content
     */
    retrieveBatch(hashes: TCodeHash[]): Promise<Map<TCodeHash, Uint8Array>>;
    /**
     * Delete multiple items by hash
     * @param hashes - Content hashes to delete
     * @returns Number of items deleted
     */
    deleteBatch(hashes: TCodeHash[]): Promise<number>;
    /**
     * Get size of stored content
     * @param hash - Content hash
     * @returns Size in bytes or null if not found
     */
    getSize(hash: TCodeHash): Promise<number | null>;
    /**
     * List all stored hashes
     * @param limit - Maximum number to return
     * @param offset - Offset for pagination
     * @returns List of hashes
     */
    list(limit?: number, offset?: number): Promise<TCodeHash[]>;
    /**
     * Clear all stored content
     * @param context - Request context for authorization
     */
    clear(context?: RequestContext): Promise<void>;
    /**
     * Compact storage to reclaim space
     * @returns Space reclaimed in bytes
     */
    compact(): Promise<number>;
    /**
     * Get storage capacity information
     * @returns Capacity information
     */
    getCapacity(): Promise<{
        used: number;
        available: number;
        total: number;
    }>;
}
/**
 * Storage backend factory interface
 */
export interface IStorageBackendFactory {
    /**
     * Create storage backend instance
     * @param config - Storage configuration
     * @returns Storage backend instance
     */
    create(config: any): Promise<ITCodeStorage>;
    /**
     * Check if backend is available
     * @returns True if backend can be used
     */
    isAvailable(): Promise<boolean>;
    /**
     * Get backend capabilities
     * @returns Backend capability flags
     */
    getCapabilities(): StorageCapabilities;
}
/**
 * Storage capabilities
 */
export interface StorageCapabilities {
    streaming: boolean;
    compression: boolean;
    encryption: boolean;
    deduplication: boolean;
    transactions: boolean;
    atomicOperations: boolean;
    persistence: boolean;
    replication: boolean;
}
//# sourceMappingURL=storage.interface.d.ts.map