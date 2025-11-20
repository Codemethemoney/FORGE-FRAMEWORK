/**
 * @module @forge/tcode-core/storage/streaming
 * @fileoverview Streaming storage for large file handling
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { pipeline } from 'stream';
import { promisify } from 'util';
import { StorageError } from '../errors';
const pipelineAsync = promisify(pipeline);
/**
 * Streaming storage implementation for large files
 * Handles content in chunks to minimize memory usage
 */
export class StreamingStorage {
    adapter;
    chunkSize;
    metadata;
    stats = {
        streamsWritten: 0,
        streamsRead: 0,
        bytesStreamed: 0,
        chunksProcessed: 0
    };
    constructor(adapter, chunkSize = 1024 * 1024) {
        this.adapter = adapter;
        this.chunkSize = chunkSize;
        this.metadata = new Map();
    }
    /**
     * Store content from a stream
     * @param stream - Input stream
     * @param options - Storage options
     * @returns Content hash
     */
    async storeStream(stream, options) {
        try {
            const key = options?.key || this.generateKey();
            const chunks = [];
            let totalSize = 0;
            // Convert Web Streams API to Node.js stream if needed
            const reader = stream.getReader();
            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done)
                        break;
                    chunks.push(value);
                    totalSize += value.length;
                    // Store chunk when size threshold reached
                    if (totalSize >= this.chunkSize) {
                        await this.storeChunk(key, chunks.length - 1, value);
                    }
                }
            }
            finally {
                reader.releaseLock();
            }
            // Store remaining chunks
            for (let i = 0; i < chunks.length; i++) {
                await this.storeChunk(key, i, chunks[i]);
            }
            // Store metadata
            const metadata = {
                totalChunks: chunks.length,
                chunkSize: this.chunkSize,
                totalSize,
                hash: key
            };
            this.metadata.set(key, metadata);
            await this.storeMetadata(key, metadata);
            // Update statistics
            this.stats.streamsWritten++;
            this.stats.bytesStreamed += totalSize;
            this.stats.chunksProcessed += chunks.length;
            return key;
        }
        catch (error) {
            throw new StorageError(`Failed to store stream: ${error.message}`);
        }
    }
    /**
     * Retrieve content as a stream
     * @param hash - Content hash
     * @param options - Retrieval options
     * @returns Content stream
     */
    async getStream(hash, options) {
        try {
            // Get metadata
            const metadata = await this.getMetadata(hash);
            if (!metadata) {
                throw new StorageError(`Stream not found: ${hash}`);
            }
            // Create readable stream
            const stream = new ReadableStream({
                start: async (controller) => {
                    try {
                        const startChunk = options?.start
                            ? Math.floor(options.start / metadata.chunkSize)
                            : 0;
                        const endChunk = options?.end
                            ? Math.ceil(options.end / metadata.chunkSize)
                            : metadata.totalChunks;
                        for (let i = startChunk; i < endChunk; i++) {
                            const chunk = await this.getChunk(hash, i);
                            if (chunk) {
                                // Handle byte range within chunks
                                let chunkData = chunk;
                                if (i === startChunk && options?.start) {
                                    const offset = options.start % metadata.chunkSize;
                                    chunkData = chunk.slice(offset);
                                }
                                if (i === endChunk - 1 && options?.end) {
                                    const endOffset = options.end % metadata.chunkSize;
                                    chunkData = chunkData.slice(0, endOffset);
                                }
                                controller.enqueue(chunkData);
                            }
                        }
                        controller.close();
                    }
                    catch (error) {
                        controller.error(error);
                    }
                }
            });
            // Update statistics
            this.stats.streamsRead++;
            return stream;
        }
        catch (error) {
            throw new StorageError(`Failed to retrieve stream: ${error.message}`, { hash });
        }
    }
    /**
     * Store a single chunk
     */
    async storeChunk(key, index, chunk) {
        const chunkKey = `${key}-chunk-${index}`;
        await this.adapter.store(chunkKey, chunk);
    }
    /**
     * Retrieve a single chunk
     */
    async getChunk(key, index) {
        const chunkKey = `${key}-chunk-${index}`;
        return await this.adapter.retrieve(chunkKey);
    }
    /**
     * Store stream metadata
     */
    async storeMetadata(key, metadata) {
        const metadataKey = `${key}-metadata`;
        const metadataBytes = new TextEncoder().encode(JSON.stringify(metadata));
        await this.adapter.store(metadataKey, metadataBytes);
    }
    /**
     * Retrieve stream metadata
     */
    async getMetadata(key) {
        // Check cache first
        const cached = this.metadata.get(key);
        if (cached) {
            return cached;
        }
        // Retrieve from storage
        const metadataKey = `${key}-metadata`;
        const metadataBytes = await this.adapter.retrieve(metadataKey);
        if (!metadataBytes) {
            return null;
        }
        const metadata = JSON.parse(new TextDecoder().decode(metadataBytes));
        // Cache metadata
        this.metadata.set(key, metadata);
        return metadata;
    }
    /**
     * Generate a unique key for stream storage
     */
    generateKey() {
        return `stream-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    /**
     * Create a transform stream for processing chunks
     */
    createChunkTransform(processChunk) {
        return new TransformStream({
            async transform(chunk, controller) {
                try {
                    const processed = await processChunk(chunk);
                    controller.enqueue(processed);
                }
                catch (error) {
                    controller.error(error);
                }
            }
        });
    }
    /**
     * Copy a stream with optional transformation
     */
    async copyStream(sourceHash, targetKey, transform) {
        const sourceStream = await this.getStream(sourceHash);
        let processedStream = sourceStream;
        if (transform) {
            const transformStream = this.createChunkTransform(transform);
            processedStream = sourceStream.pipeThrough(transformStream);
        }
        return await this.storeStream(processedStream, { key: targetKey });
    }
    /**
     * Get streaming statistics
     */
    getStats() {
        return {
            ...this.stats,
            averageChunkSize: this.stats.chunksProcessed > 0
                ? this.stats.bytesStreamed / this.stats.chunksProcessed
                : 0
        };
    }
    /**
     * Delete a stream and all its chunks
     */
    async deleteStream(hash) {
        const metadata = await this.getMetadata(hash);
        if (!metadata) {
            return false;
        }
        // Delete all chunks
        for (let i = 0; i < metadata.totalChunks; i++) {
            const chunkKey = `${hash}-chunk-${i}`;
            await this.adapter.delete?.(chunkKey);
        }
        // Delete metadata
        const metadataKey = `${hash}-metadata`;
        await this.adapter.delete?.(metadataKey);
        // Remove from cache
        this.metadata.delete(hash);
        return true;
    }
}
//# sourceMappingURL=streaming.js.map