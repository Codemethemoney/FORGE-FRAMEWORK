/**
 * @module @forge/tcode-core/retrieval/fast
 * @fileoverview Fast retrieval implementation optimized for sub-5ms performance
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { TCodeHash, TCodeStorage, RetrievalOptions } from '../types';
import { RetrievalError } from '../errors';

/**
 * Performance optimization strategies
 */
interface OptimizationStrategy {
  parallelFetch: boolean;
  prefetchSize: number;
  readAhead: boolean;
  compressionBypass: boolean;
}

/**
 * Fast retrieval implementation
 * Optimized for sub-5ms content retrieval with various strategies
 */
export class FastRetrieval {
  private storage: TCodeStorage;
  private pendingRequests: Map<TCodeHash, Promise<Uint8Array>>;
  private optimization: OptimizationStrategy;
  private stats = {
    fastRetrievals: 0,
    parallelRetrievals: 0,
    readAheadHits: 0,
    averageLatency: 0
  };

  constructor(
    storage: TCodeStorage,
    optimization: Partial<OptimizationStrategy> = {}
  ) {
    this.storage = storage;
    this.pendingRequests = new Map();
    this.optimization = {
      parallelFetch: true,
      prefetchSize: 3,
      readAhead: true,
      compressionBypass: false,
      ...optimization
    };
  }

  /**
   * Get content with fast retrieval optimizations
   * @param hash - T-Code hash
   * @param options - Retrieval options
   * @returns Content
   */
  async get(hash: TCodeHash, options?: RetrievalOptions): Promise<Uint8Array> {
    const startTime = performance.now();

    try {
      // Check for pending request to avoid duplicate fetches
      const pending = this.pendingRequests.get(hash);
      if (pending) {
        this.stats.parallelRetrievals++;
        return await pending;
      }

      // Create retrieval promise
      const retrievalPromise = this.performFastRetrieval(hash, options);
      
      // Store as pending
      this.pendingRequests.set(hash, retrievalPromise);

      try {
        const content = await retrievalPromise;
        
        // Update statistics
        this.stats.fastRetrievals++;
        const latency = performance.now() - startTime;
        this.updateAverageLatency(latency);

        // Check performance
        if (latency > 5) {
          console.warn(`[FastRetrieval] Slow retrieval: ${latency.toFixed(2)}ms for ${hash}`);
        }

        return content;
      } finally {
        // Remove from pending
        this.pendingRequests.delete(hash);
      }

    } catch (error) {
      throw new RetrievalError(
        `Fast retrieval failed: ${(error as Error).message}`,
        { hash }
      );
    }
  }

  /**
   * Perform optimized retrieval
   */
  private async performFastRetrieval(
    hash: TCodeHash,
    options?: RetrievalOptions
  ): Promise<Uint8Array> {
    // Direct storage retrieval with minimal overhead
    const content = await this.storage.retrieve(hash);

    // Decompress if needed (unless bypassed for speed)
    if (options?.decompress && !this.optimization.compressionBypass) {
      // Decompression handled by storage layer
      return content;
    }

    return content;
  }

  /**
   * Batch retrieve multiple hashes
   * @param hashes - Array of hashes
   * @param options - Retrieval options
   * @returns Map of hash to content
   */
  async getBatch(
    hashes: TCodeHash[],
    options?: RetrievalOptions
  ): Promise<Map<TCodeHash, Uint8Array>> {
    const startTime = performance.now();
    const results = new Map<TCodeHash, Uint8Array>();

    try {
      if (this.optimization.parallelFetch) {
        // Parallel retrieval for speed
        const promises = hashes.map(async hash => {
          try {
            const content = await this.get(hash, options);
            return { hash, content };
          } catch (error) {
            console.warn(`[FastRetrieval] Batch retrieval failed for ${hash}:`, error);
            return { hash, content: null };
          }
        });

        const batchResults = await Promise.all(promises);
        
        for (const result of batchResults) {
          if (result.content) {
            results.set(result.hash, result.content);
          }
        }
      } else {
        // Sequential retrieval
        for (const hash of hashes) {
          try {
            const content = await this.get(hash, options);
            results.set(hash, content);
          } catch (error) {
            console.warn(`[FastRetrieval] Batch retrieval failed for ${hash}:`, error);
          }
        }
      }

      const latency = performance.now() - startTime;
      const avgLatencyPerItem = latency / hashes.length;
      
      if (avgLatencyPerItem > 5) {
        console.warn(
          `[FastRetrieval] Slow batch: ${avgLatencyPerItem.toFixed(2)}ms per item`
        );
      }

      return results;

    } catch (error) {
      throw new RetrievalError(
        `Batch retrieval failed: ${(error as Error).message}`,
        { count: hashes.length }
      );
    }
  }

  /**
   * Retrieve with read-ahead optimization
   * @param hash - Primary hash
   * @param readAheadCount - Number of items to read ahead
   * @returns Primary content
   */
  async getWithReadAhead(
    hash: TCodeHash,
    readAheadCount: number = 3
  ): Promise<Uint8Array> {
    if (!this.optimization.readAhead) {
      return this.get(hash);
    }

    // Get primary content
    const primaryPromise = this.get(hash);

    // Start read-ahead in background (non-blocking)
    setImmediate(() => {
      this.performReadAhead(hash, readAheadCount);
    });

    return await primaryPromise;
  }

  /**
   * Perform read-ahead optimization
   */
  private async performReadAhead(
    baseHash: string,
    count: number
  ): Promise<void> {
    // In a real implementation, would predict next hashes based on access patterns
    // For now, this is a placeholder
    console.debug(`[FastRetrieval] Read-ahead for ${baseHash} (${count} items)`);
    this.stats.readAheadHits++;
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
   * Get retrieval statistics
   */
  getStats(): typeof this.stats & {
    pendingRequests: number;
    optimizationSettings: OptimizationStrategy;
  } {
    return {
      ...this.stats,
      pendingRequests: this.pendingRequests.size,
      optimizationSettings: { ...this.optimization }
    };
  }

  /**
   * Update optimization strategy
   */
  updateOptimization(strategy: Partial<OptimizationStrategy>): void {
    this.optimization = { ...this.optimization, ...strategy };
  }

  /**
   * Clear pending requests
   */
  clearPending(): void {
    this.pendingRequests.clear();
  }
}