/**
 * @module @forge/tcode-core/retrieval/streaming
 * @fileoverview Streaming retrieval implementation for large content
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeHash, RetrievalOptions } from '../types';
/**
 * Retrieval interface for underlying storage
 */
interface Retrieval {
    get(hash: TCodeHash, options?: RetrievalOptions): Promise<Uint8Array>;
}
/**
 * Stream configuration
 */
interface StreamConfig {
    chunkSize: number;
    highWaterMark: number;
    backpressureThreshold: number;
}
/**
 * Streaming retrieval implementation
 * Provides streaming interface for large content retrieval
 */
export declare class StreamingRetrieval {
    private retrieval;
    private config;
    private activeStreams;
    private stats;
    constructor(retrieval: Retrieval, config?: Partial<StreamConfig>);
    /**
     * Get content as a stream
     * @param hash - T-Code hash
     * @param options - Retrieval options
     * @returns Readable stream
     */
    getStream(hash: TCodeHash, options?: RetrievalOptions & {
        range?: {
            start: number;
            end: number;
        };
    }): Promise<ReadableStream<Uint8Array>>;
    /**
     * Create a readable stream from content
     */
    private createStream;
    /**
     * Create a transform stream for processing chunks
     */
    createTransformStream<T>(transform: (chunk: Uint8Array) => T | Promise<T>): TransformStream<Uint8Array, T>;
    /**
     * Pipe stream through transforms
     */
    pipeThrough<T>(hash: TCodeHash, transforms: TransformStream<any, any>[]): Promise<ReadableStream<T>>;
    /**
     * Read stream to completion
     */
    readToEnd(stream: ReadableStream<Uint8Array>): Promise<Uint8Array>;
    /**
     * Tee stream for multiple consumers
     */
    teeStream(stream: ReadableStream<Uint8Array>): [
        ReadableStream<Uint8Array>,
        ReadableStream<Uint8Array>
    ];
    /**
     * Get streaming statistics
     */
    getStats(): typeof this.stats & {
        activeStreams: number;
        averageChunkSize: number;
    };
    /**
     * Clear all active streams
     */
    clearStreams(): void;
}
export {};
//# sourceMappingURL=streaming.d.ts.map