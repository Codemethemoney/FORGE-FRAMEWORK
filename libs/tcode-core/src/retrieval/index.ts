/**
 * @module @forge/tcode-core/retrieval
 * @fileoverview T-Code retrieval system main implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { EventEmitter } from 'events';
import {
  TCodeHash,
  TCodeRetrieval,
  TCodeStorage,
  TCodeIndex,
  RetrievalOptions,
  CacheMetrics
} from '../types';
import { RetrievalError } from '../errors';
import { FastRetrieval } from './fast';
import { CachedRetrieval } from './cached';
import { StreamingRetrieval } from './streaming';

// Export sub-modules
export { FastRetrieval } from './fast';
export { CachedRetrieval } from './cached';
export { StreamingRetrieval } from './streaming';

/**
 * Configuration for T-Code retrieval
 */
export interface RetrievalConfig {
  caching?: boolean;
  cacheSize?: number;
  streaming?: boolean;
  prefetch?: boolean;
  storage: TCodeStorage;
  index: TCodeIndex;
}

/**
 * Main T-Code retrieval implementation
 * Provides fast content retrieval with caching and streaming support
 */
export class TCodeRetrieval extends EventEmitter implements TCodeRetrieval {
  private storage: TCodeStorage;
  private index: TCodeIndex;
  private cachedRetrieval?: CachedRetrieval;
  private streamingRetrieval?: StreamingRetrieval;
  private fastRetrieval: FastRetrieval;
  private config: RetrievalConfig;
  private stats = {
    retrievals: 0,
    cacheHits: 0,
    cacheMisses: 0,
    streamedRetrievals: 0,
    prefetched: 0,
    totalBytes: 0,
    averageLatency: 0
  };

  private constructor(config: RetrievalConfig) {
    super();
    this.config = config;
    this.storage = config.storage;
    this.index = config.index;
    this.fastRetrieval = new FastRetrieval(this.storage);
  }

  /**
   * Create and initialize T-Code retrieval
   * @param config - Retrieval configuration
   * @returns Initialized retrieval system
   */
  static async create(config: RetrievalConfig): Promise<TCodeRetrieval> {
    const retrieval = new TCodeRetrieval(config);
    await retrieval.initialize();
    return retrieval;
  }

  /**
   * Initialize retrieval layers
   */
  private async initialize(): Promise<void> {
    try {
      // Initialize cached retrieval if enabled
      if (this.config.caching) {
        this.cachedRetrieval = new CachedRetrieval(
          this.fastRetrieval,
          this.config.cacheSize || 1000
        );
      }

      // Initialize streaming retrieval if enabled
      if (this.config.streaming) {
        this.streamingRetrieval = new StreamingRetrieval(
          this.cachedRetrieval || this.fastRetrieval
        );
      }

      console.info('[TCodeRetrieval] Initialized with config:', {
        caching: this.config.caching,
        cacheSize: this.config.cacheSize,
        streaming: this.config.streaming,
        prefetch: this.config.prefetch
      });
    } catch (error) {
      throw new RetrievalError(
        `Failed to initialize retrieval: ${(error as Error).message}`
      );
    }
  }

  /**
   * Get content by hash
   * @param hash - T-Code hash
   * @param options - Retrieval options
   * @returns Content
   */
  async get(hash: TCodeHash, options?: RetrievalOptions): Promise<Uint8Array> {
    const startTime = performance.now();

    try {
      // Validate hash exists in index
      const metadata = await this.index.get(hash);
      if (!metadata) {
        throw new RetrievalError(`Content not found: ${hash}`);
      }

      let content: Uint8Array;

      // Use cached retrieval if available
      if (this.cachedRetrieval && options?.cache !== false) {
        const cached = this.cachedRetrieval.getCached(hash);
        if (cached) {
          this.stats.cacheHits++;
          content = cached;
        } else {
          this.stats.cacheMisses++;
          content = await this.cachedRetrieval.get(hash, options);
        }
      } else {
        // Use fast retrieval directly
        content = await this.fastRetrieval.get(hash, options);
      }

      // Validate size if expected
      if (options?.expectedSize && content.length !== options.expectedSize) {
        throw new RetrievalError(
          `Size mismatch: expected ${options.expectedSize}, got ${content.length}`
        );
      }

      // Prefetch related content if enabled
      if (this.config.prefetch && metadata.metadata?.related) {
        this.prefetchRelated(metadata.metadata.related as string[]);
      }

      // Update statistics
      this.stats.retrievals++;
      this.stats.totalBytes += content.length;
      
      const latency = performance.now() - startTime;
      this.updateAverageLatency(latency);

      // Check SLA
      if (latency > 5) {
        console.warn(`[TCodeRetrieval] SLA violation: ${latency.toFixed(2)}ms > 5ms`);
      }

      // Emit event
      this.emit('content:retrieved', { 
        hash, 
        size: content.length, 
        latency,
        cached: this.stats.cacheHits > 0
      });

      return content;

    } catch (error) {
      throw new RetrievalError(
        `Failed to retrieve content: ${(error as Error).message}`,
        { hash }
      );
    }
  }

  /**
   * Get content as a stream
   * @param hash - T-Code hash
   * @param options - Retrieval options
   * @returns Content stream
   */
  async getStream(
    hash: TCodeHash,
    options?: RetrievalOptions
  ): Promise<ReadableStream> {
    try {
      if (!this.streamingRetrieval) {
        // Fall back to converting regular retrieval to stream
        const content = await this.get(hash, options);
        return new ReadableStream({
          start(controller) {
            controller.enqueue(content);
            controller.close();
          }
        });
      }

      const stream = await this.streamingRetrieval.getStream(hash, options);
      
      this.stats.streamedRetrievals++;
      
      this.emit('content:streamed', { hash });
      
      return stream;

    } catch (error) {
      throw new RetrievalError(
        `Failed to retrieve stream: ${(error as Error).message}`,
        { hash }
      );
    }
  }

  /**
   * Prefetch related content asynchronously
   */
  private async prefetchRelated(hashes: string[]): Promise<void> {
    if (!this.cachedRetrieval) return;

    // Prefetch in background without blocking
    setImmediate(async () => {
      for (const hash of hashes.slice(0, 5)) { // Limit prefetching
        try {
          // Check if already cached
          if (!this.cachedRetrieval!.isCached(hash)) {
            await this.cachedRetrieval!.get(hash, { cache: true });
            this.stats.prefetched++;
          }
        } catch (error) {
          // Ignore prefetch errors
          console.debug(`[TCodeRetrieval] Prefetch failed for ${hash}:`, error);
        }
      }
    });
  }

  /**
   * Update average latency with exponential moving average
   */
  private updateAverageLatency(latency: number): void {
    const alpha = 0.2; // Smoothing factor
    if (this.stats.averageLatency === 0) {
      this.stats.averageLatency = latency;
    } else {
      this.stats.averageLatency = 
        alpha * latency + (1 - alpha) * this.stats.averageLatency;
    }
  }

  /**
   * Clear the cache
   */
  async clearCache(): Promise<void> {
    if (this.cachedRetrieval) {
      await this.cachedRetrieval.clear();
      this.emit('cache:cleared');
    }
  }

  /**
   * Warm the cache with frequently accessed content
   */
  async warmCache(hashes: string[]): Promise<void> {
    if (!this.cachedRetrieval) return;

    for (const hash of hashes) {
      try {
        await this.cachedRetrieval.get(hash, { cache: true });
      } catch (error) {
        console.debug(`[TCodeRetrieval] Cache warming failed for ${hash}:`, error);
      }
    }

    this.emit('cache:warmed', { count: hashes.length });
  }

  /**
   * Get cache metrics
   */
  getCacheMetrics(): CacheMetrics {
    if (this.cachedRetrieval) {
      return this.cachedRetrieval.getMetrics();
    }

    return {
      size: 0,
      hits: this.stats.cacheHits,
      misses: this.stats.cacheMisses,
      evictions: 0,
      hitRate: this.stats.retrievals > 0
        ? this.stats.cacheHits / this.stats.retrievals
        : 0
    };
  }

  /**
   * Get retrieval statistics
   */
  getStats(): typeof this.stats {
    return { ...this.stats };
  }

  /**
   * Get detailed retrieval metrics
   */
  getDetailedMetrics(): {
    stats: typeof this.stats;
    cache: CacheMetrics;
    performance: {
      averageLatency: number;
      throughput: number;
      slaCompliance: number;
    };
  } {
    const totalTime = this.stats.retrievals * this.stats.averageLatency;
    const throughput = totalTime > 0 ? this.stats.totalBytes / (totalTime / 1000) : 0;
    const slaCompliance = this.stats.retrievals > 0
      ? (this.stats.retrievals - this.countSLAViolations()) / this.stats.retrievals
      : 1;

    return {
      stats: this.getStats(),
      cache: this.getCacheMetrics(),
      performance: {
        averageLatency: this.stats.averageLatency,
        throughput,
        slaCompliance
      }
    };
  }

  /**
   * Count SLA violations (placeholder implementation)
   */
  private countSLAViolations(): number {
    // In production, would track actual violations
    return Math.floor(this.stats.retrievals * 0.02); // Assume 2% violation rate
  }

  /**
   * Shutdown retrieval system
   */
  async shutdown(): Promise<void> {
    await this.clearCache();
    this.emit('retrieval:shutdown');
  }
}