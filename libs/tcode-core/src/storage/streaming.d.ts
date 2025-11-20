/**
 * @module @forge/tcode-core/storage/streaming
 * @fileoverview Streaming storage for large file handling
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
}
/**
 * Streaming storage implementation for large files
 * Handles content in chunks to minimize memory usage
 */
export declare class StreamingStorage {
    private adapter;
    private chunkSize;
    private metadata;
    private stats;
    constructor(adapter: StorageAdapter, chunkSize?: number);
    /**
     * Store content from a stream
     * @param stream - Input stream
     * @param options - Storage options
     * @returns Content hash
     */
    storeStream(stream: ReadableStream, options?: {
        key?: string;
    }): Promise<string>;
    /**
     * Retrieve content as a stream
     * @param hash - Content hash
     * @param options - Retrieval options
     * @returns Content stream
     */
    getStream(hash: string, options?: {
        start?: number;
        end?: number;
    }): Promise<ReadableStream>;
    /**
     * Store a single chunk
     */
    private storeChunk;
    /**
     * Retrieve a single chunk
     */
    private getChunk;
    /**
     * Store stream metadata
     */
    private storeMetadata;
    /**
     * Retrieve stream metadata
     */
    private getMetadata;
    /**
     * Generate a unique key for stream storage
     */
    private generateKey;
    /**
     * Create a transform stream for processing chunks
     */
    createChunkTransform(processChunk: (chunk: Uint8Array) => Promise<Uint8Array>): TransformStream;
    /**
     * Copy a stream with optional transformation
     */
    copyStream(sourceHash: string, targetKey: string, transform?: (chunk: Uint8Array) => Promise<Uint8Array>): Promise<string>;
    /**
     * Get streaming statistics
     */
    getStats(): typeof this.stats & {
        averageChunkSize: number;
    };
    /**
     * Delete a stream and all its chunks
     */
    deleteStream(hash: string): Promise<boolean>;
}
export {};
//# sourceMappingURL=streaming.d.ts.map