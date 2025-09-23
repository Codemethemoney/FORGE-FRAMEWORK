/**
 * @module @forge/tcode-core/index/parallel
 * @fileoverview Parallel indexer for high-throughput indexing
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { Worker } from 'worker_threads';
import { EventEmitter } from 'events';
import { TCodeHash, IndexEntry } from '../types';
import { IndexingError } from '../errors';

/**
 * Worker pool for parallel indexing
 */
class WorkerPool {
  private workers: Worker[] = [];
  private availableWorkers: Worker[] = [];
  private taskQueue: Array<{
    task: any;
    resolve: (value: any) => void;
    reject: (error: Error) => void;
  }> = [];
  private size: number;

  constructor(size: number = 4) {
    this.size = size;
  }

  async initialize(): Promise<void> {
    // In production, would create actual workers
    // For now, simulate worker pool
    for (let i = 0; i < this.size; i++) {
      const worker = this.createMockWorker(i);
      this.workers.push(worker as any);
      this.availableWorkers.push(worker as any);
    }
  }

  private createMockWorker(id: number): any {
    return {
      id,
      postMessage: async (task: any) => {
        // Simulate work
        await new Promise(resolve => setTimeout(resolve, 1));
        return { success: true, result: task };
      },
      terminate: () => {}
    };
  }

  async execute(task: any): Promise<any> {
    return new Promise((resolve, reject) => {
      const worker = this.availableWorkers.pop();
      
      if (worker) {
        this.runTask(worker, task, resolve, reject);
      } else {
        // Queue task if no workers available
        this.taskQueue.push({ task, resolve, reject });
      }
    });
  }

  private async runTask(
    worker: any,
    task: any,
    resolve: (value: any) => void,
    reject: (error: Error) => void
  ): Promise<void> {
    try {
      const result = await worker.postMessage(task);
      resolve(result);
      
      // Return worker to pool
      this.availableWorkers.push(worker);
      
      // Process queued tasks
      const queued = this.taskQueue.shift();
      if (queued) {
        this.runTask(worker, queued.task, queued.resolve, queued.reject);
      }
    } catch (error) {
      reject(error as Error);
    }
  }

  async shutdown(): Promise<void> {
    for (const worker of this.workers) {
      worker.terminate();
    }
    this.workers = [];
    this.availableWorkers = [];
    this.taskQueue = [];
  }
}

/**
 * Parallel indexer for high-throughput T-Code indexing
 * Uses worker threads to parallelize indexing operations
 */
export class ParallelIndexer extends EventEmitter {
  private workerPool: WorkerPool;
  private batchQueue: Array<{ hash: TCodeHash; entry: IndexEntry }> = [];
  private batchSize = 100;
  private batchTimeout: NodeJS.Timeout | null = null;
  private processing = false;
  private stats = {
    totalIndexed: 0,
    batchesProcessed: 0,
    errors: 0
  };

  constructor(workerCount: number = 4) {
    super();
    this.workerPool = new WorkerPool(workerCount);
  }

  /**
   * Initialize the parallel indexer
   */
  async initialize(): Promise<void> {
    await this.workerPool.initialize();
    console.info('[ParallelIndexer] Initialized with worker pool');
  }

  /**
   * Index a hash with metadata using parallel processing
   * @param hash - T-Code hash
   * @param entry - Index entry metadata
   */
  async index(hash: TCodeHash, entry: IndexEntry): Promise<void> {
    // Add to batch queue
    this.batchQueue.push({ hash, entry });

    // Process batch if size reached
    if (this.batchQueue.length >= this.batchSize) {
      await this.processBatch();
    } else {
      // Schedule batch processing
      this.scheduleBatchProcessing();
    }
  }

  /**
   * Schedule batch processing with timeout
   */
  private scheduleBatchProcessing(): void {
    if (this.batchTimeout) {
      clearTimeout(this.batchTimeout);
    }

    this.batchTimeout = setTimeout(() => {
      this.processBatch();
    }, 10); // 10ms timeout for batching
  }

  /**
   * Process the current batch
   */
  private async processBatch(): Promise<void> {
    if (this.processing || this.batchQueue.length === 0) {
      return;
    }

    this.processing = true;

    try {
      // Clear timeout
      if (this.batchTimeout) {
        clearTimeout(this.batchTimeout);
        this.batchTimeout = null;
      }

      // Get batch to process
      const batch = this.batchQueue.splice(0, this.batchSize);

      // Split batch into chunks for parallel processing
      const chunkSize = Math.ceil(batch.length / 4);
      const chunks: Array<typeof batch> = [];

      for (let i = 0; i < batch.length; i += chunkSize) {
        chunks.push(batch.slice(i, i + chunkSize));
      }

      // Process chunks in parallel
      const tasks = chunks.map(chunk => this.processChunk(chunk));
      await Promise.all(tasks);

      // Update statistics
      this.stats.totalIndexed += batch.length;
      this.stats.batchesProcessed++;

      // Emit event
      this.emit('batch:processed', { 
        size: batch.length, 
        total: this.stats.totalIndexed 
      });

    } catch (error) {
      this.stats.errors++;
      this.emit('error', error);
      throw new IndexingError(
        `Batch processing failed: ${(error as Error).message}`
      );
    } finally {
      this.processing = false;

      // Process remaining items if any
      if (this.batchQueue.length > 0) {
        await this.processBatch();
      }
    }
  }

  /**
   * Process a chunk of index entries
   */
  private async processChunk(
    chunk: Array<{ hash: TCodeHash; entry: IndexEntry }>
  ): Promise<void> {
    const startTime = performance.now();

    try {
      // Send chunk to worker for processing
      await this.workerPool.execute({
        type: 'index',
        data: chunk
      });

      const duration = performance.now() - startTime;
      if (duration > 5) {
        console.warn(`[ParallelIndexer] Slow chunk: ${duration.toFixed(2)}ms`);
      }
    } catch (error) {
      throw new IndexingError(
        `Chunk processing failed: ${(error as Error).message}`
      );
    }
  }

  /**
   * Remove a hash from the index
   * @param hash - T-Code hash to remove
   */
  async remove(hash: TCodeHash): Promise<void> {
    try {
      await this.workerPool.execute({
        type: 'remove',
        data: { hash }
      });
    } catch (error) {
      throw new IndexingError(
        `Failed to remove hash: ${(error as Error).message}`,
        { hash }
      );
    }
  }

  /**
   * Search the parallel index
   * @param criteria - Search criteria
   * @returns Matching hashes
   */
  async search(criteria: any): Promise<TCodeHash[]> {
    try {
      const result = await this.workerPool.execute({
        type: 'search',
        data: criteria
      });
      return result.result || [];
    } catch (error) {
      throw new IndexingError(
        `Search failed: ${(error as Error).message}`,
        { criteria }
      );
    }
  }

  /**
   * Clear the parallel index
   */
  async clear(): Promise<void> {
    // Process any remaining items
    if (this.batchQueue.length > 0) {
      await this.processBatch();
    }

    await this.workerPool.execute({
      type: 'clear'
    });

    this.batchQueue = [];
    this.stats = {
      totalIndexed: 0,
      batchesProcessed: 0,
      errors: 0
    };

    this.emit('index:cleared');
  }

  /**
   * Flush pending operations
   */
  async flush(): Promise<void> {
    if (this.batchQueue.length > 0) {
      await this.processBatch();
    }
  }

  /**
   * Get statistics
   */
  getStats(): typeof this.stats {
    return { ...this.stats };
  }

  /**
   * Shutdown the parallel indexer
   */
  async shutdown(): Promise<void> {
    await this.flush();
    await this.workerPool.shutdown();
    this.emit('shutdown');
  }
}