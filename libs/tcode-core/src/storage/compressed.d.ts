/**
 * @module @forge/tcode-core/storage/compressed
 * @fileoverview Compressed storage implementation for space efficiency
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
 * Compression algorithms
 */
type CompressionAlgorithm = 'gzip' | 'brotli' | 'none';
/**
 * Compressed storage implementation
 * Automatically compresses content based on size and type
 */
export declare class CompressedStorage implements StorageAdapter {
    private adapter;
    private algorithm;
    private compressionLevel;
    private threshold;
    private stats;
    constructor(adapter: StorageAdapter, algorithm?: CompressionAlgorithm, compressionLevel?: number, threshold?: number);
    /**
     * Store content with automatic compression
     * @param key - Storage key
     * @param value - Content to store
     */
    store(key: string, value: Uint8Array): Promise<void>;
    /**
     * Retrieve content with automatic decompression
     * @param key - Storage key
     * @returns Decompressed content or null
     */
    retrieve(key: string): Promise<Uint8Array | null>;
    /**
     * Compress content using configured algorithm
     */
    private compress;
    /**
     * Decompress content based on algorithm
     */
    private decompress;
    /**
     * Add compression header to content
     */
    private addHeader;
    /**
     * Extract compression header from content
     */
    private extractHeader;
    /**
     * Get algorithm ID for header
     */
    private getAlgorithmId;
    /**
     * Get algorithm from ID
     */
    private getAlgorithmFromId;
    /**
     * Update compression ratio
     */
    private updateRatio;
    /**
     * Delete content
     */
    delete(key: string): Promise<boolean>;
    /**
     * Check if content exists
     */
    exists(key: string): Promise<boolean>;
    /**
     * Get compression statistics
     */
    getStats(): typeof this.stats;
    /**
     * Reset statistics
     */
    resetStats(): void;
    /**
     * Flush any pending operations
     */
    flush(): Promise<void>;
}
export {};
//# sourceMappingURL=compressed.d.ts.map