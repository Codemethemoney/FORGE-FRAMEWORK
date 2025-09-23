/**
 * @module @forge/tcode-core/retrieval/streaming
 * @fileoverview Streaming retrieval implementation for large content
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { TCodeHash, RetrievalOptions } from '../types';
import { RetrievalError } from '../errors';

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
export class StreamingRetrieval {
  private retrieval: Retrieval;
  private config: StreamConfig;
  private activeStreams: Map<string, ReadableStream>;
  private stats = {
    streamsCreated: 0,
    bytesStreamed: 0,
    chunksDelivered: 0,
    backpressureEvents: 0
  };

  constructor(
    retrieval: Retrieval,
    config: Partial<StreamConfig> = {}
  ) {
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
  async getStream(
    hash: TCodeHash,
    options?: RetrievalOptions & { range?: { start: number; end: number } }
  ): Promise<ReadableStream<Uint8Array>> {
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

    } catch (error) {
      throw new RetrievalError(
        `Streaming retrieval failed: ${(error as Error).message}`,
        { hash }
      );
    }
  }

  /**
   * Create a readable stream from content
   */
  private createStream(
    content: Uint8Array,
    range?: { start: number; end: number }
  ): ReadableStream<Uint8Array> {
    const chunkSize = this.config.chunkSize;
    const start = range?.start || 0;
    const end = range?.end || content.length;
    let position = start;

    return new ReadableStream<Uint8Array>({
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

        } catch (error) {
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
  createTransformStream<T>(
    transform: (chunk: Uint8Array) => T | Promise<T>
  ): TransformStream<Uint8Array, T> {
    return new TransformStream<Uint8Array, T>({
      transform: async (chunk, controller) => {
        try {
          const transformed = await transform(chunk);
          controller.enqueue(transformed);
        } catch (error) {
          controller.error(error);
        }
      }
    });
  }

  /**
   * Pipe stream through transforms
   */
  async pipeThrough<T>(
    hash: TCodeHash,
    transforms: TransformStream<any, any>[]
  ): Promise<ReadableStream<T>> {
    let stream = await this.getStream(hash);

    for (const transform of transforms) {
      stream = stream.pipeThrough(transform);
    }

    return stream as ReadableStream<T>;
  }

  /**
   * Read stream to completion
   */
  async readToEnd(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
    const chunks: Uint8Array[] = [];
    const reader = stream.getReader();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }
    } finally {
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
  teeStream(stream: ReadableStream<Uint8Array>): [
    ReadableStream<Uint8Array>,
    ReadableStream<Uint8Array>
  ] {
    return stream.tee();
  }

  /**
   * Get streaming statistics
   */
  getStats(): typeof this.stats & {
    activeStreams: number;
    averageChunkSize: number;
  } {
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
  clearStreams(): void {
    this.activeStreams.clear();
  }
}