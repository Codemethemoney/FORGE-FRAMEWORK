/**
 * @module @forge/tcode-core/retrieval/streaming
 * @fileoverview Streaming retrieval implementation for large content
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { RetrievalError } from '../errors';
/**
 * Streaming retrieval implementation
 * Provides streaming interface for large content retrieval
 */
export class StreamingRetrieval {
    retrieval;
    config;
    activeStreams;
    stats = {
        streamsCreated: 0,
        bytesStreamed: 0,
        chunksDelivered: 0,
        backpressureEvents: 0
    };
    constructor(retrieval, config = {}) {
        this.retrieval = retrieval;
        this.config = {
            chunkSize: 64 * 1024, // 64KB chunks
            highWaterMark: 1024 * 1024, // 1MB buffer
            backpressureThreshold: 2 * 1024 * 1024, // 2MB
            ...config
        };
        this.activeStreams = new Map();
    }
    /**
     * Get content as a stream
     * @param hash - T-Code hash
     * @param options - Retrieval options
     * @returns Readable stream
     */
    async getStream(hash, options) {
        try {
            // Check if stream already exists
            const existing = this.activeStreams.get(hash);
            if (existing) {
                return existing;
            }
            // Retrieve content
            const content = await this.retrieval.get(hash, options);
            // Create stream
            const stream = this.createStream(content, options?.range);
            // Track active stream
            this.activeStreams.set(hash, stream);
            this.stats.streamsCreated++;
            // Clean up when stream ends
            setTimeout(() => {
                this.activeStreams.delete(hash);
            }, 60000); // Clean up after 1 minute
            return stream;
        }
        catch (error) {
            throw new RetrievalError(`Streaming retrieval failed: ${error.message}`, { hash });
        }
    }
    /**
     * Create a readable stream from content
     */
    createStream(content, range) {
        const chunkSize = this.config.chunkSize;
        const start = range?.start || 0;
        const end = range?.end || content.length;
        let position = start;
        return new ReadableStream({
            start: (controller) => {
                // Initial setup
                console.debug(`[StreamingRetrieval] Stream started, range: ${start}-${end}`);
            },
            pull: (controller) => {
                try {
                    if (position >= end) {
                        controller.close();
                        return;
                    }
                    // Calculate chunk boundaries
                    const chunkEnd = Math.min(position + chunkSize, end);
                    const chunk = content.slice(position, chunkEnd);
                    // Enqueue chunk
                    controller.enqueue(chunk);
                    // Update statistics
                    this.stats.bytesStreamed += chunk.length;
                    this.stats.chunksDelivered++;
                    // Update position
                    position = chunkEnd;
                    // Check backpressure
                    if (controller.desiredSize !== undefined &&
                        controller.desiredSize < -this.config.backpressureThreshold) {
                        this.stats.backpressureEvents++;
                        console.warn('[StreamingRetrieval] Backpressure detected');
                    }
                }
                catch (error) {
                    controller.error(error);
                }
            },
            cancel: () => {
                console.debug('[StreamingRetrieval] Stream cancelled');
            }
        }, {
            highWaterMark: this.config.highWaterMark,
            size: (chunk) => chunk.length
        });
    }
    /**
     * Create a transform stream for processing chunks
     */
    createTransformStream(transform) {
        return new TransformStream({
            transform: async (chunk, controller) => {
                try {
                    const transformed = await transform(chunk);
                    controller.enqueue(transformed);
                }
                catch (error) {
                    controller.error(error);
                }
            }
        });
    }
    /**
     * Pipe stream through transforms
     */
    async pipeThrough(hash, transforms) {
        let stream = await this.getStream(hash);
        for (const transform of transforms) {
            stream = stream.pipeThrough(transform);
        }
        return stream;
    }
    /**
     * Read stream to completion
     */
    async readToEnd(stream) {
        const chunks = [];
        const reader = stream.getReader();
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done)
                    break;
                chunks.push(value);
            }
        }
        finally {
            reader.releaseLock();
        }
        // Combine chunks
        const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
        const result = new Uint8Array(totalLength);
        let offset = 0;
        for (const chunk of chunks) {
            result.set(chunk, offset);
            offset += chunk.length;
        }
        return result;
    }
    /**
     * Tee stream for multiple consumers
     */
    teeStream(stream) {
        return stream.tee();
    }
    /**
     * Get streaming statistics
     */
    getStats() {
        return {
            ...this.stats,
            activeStreams: this.activeStreams.size,
            averageChunkSize: this.stats.chunksDelivered > 0
                ? this.stats.bytesStreamed / this.stats.chunksDelivered
                : 0
        };
    }
    /**
     * Clear all active streams
     */
    clearStreams() {
        this.activeStreams.clear();
    }
}
//# sourceMappingURL=streaming.js.map