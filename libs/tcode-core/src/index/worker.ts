/**
 * @module @forge/tcode-core/index/worker
 * @fileoverview Worker thread implementation for parallel indexing
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { TCodeHash, IndexEntry } from '../types';

/**
 * Worker task types
 */
export interface WorkerTask {
  id: string;
  type: 'index' | 'search' | 'validate' | 'bulk';
  data: any;
}

/**
 * Worker result
 */
export interface WorkerResult {
  id: string;
  success: boolean;
  result?: any;
  error?: string;
}

/**
 * Index worker implementation
 */
class IndexWorker {
  private index: Map<TCodeHash, IndexEntry> = new Map();
  private reverseIndex: Map<string, Set<TCodeHash>> = new Map();

  constructor() {
    if (!isMainThread) {
      this.initializeWorker();
    }
  }

  /**
   * Initialize worker message handler
   */
  private initializeWorker(): void {
    if (!parentPort) return;

    parentPort.on('message', async (task: WorkerTask) => {
      try {
        const result = await this.processTask(task);
        parentPort!.postMessage({
          id: task.id,
          success: true,
          result
        });
      } catch (error) {
        parentPort!.postMessage({
          id: task.id,
          success: false,
          error: (error as Error).message
        });
      }
    });

    // Send ready signal
    parentPort.postMessage({ type: 'ready' });
  }

  /**
   * Process worker task
   */
  private async processTask(task: WorkerTask): Promise<any> {
    switch (task.type) {
      case 'index':
        return this.indexBatch(task.data);
      
      case 'search':
        return this.searchIndex(task.data);
      
      case 'validate':
        return this.validateEntries(task.data);
      
      case 'bulk':
        return this.bulkOperation(task.data);
      
      default:
        throw new Error(`Unknown task type: ${task.type}`);
    }
  }

  /**
   * Index a batch of entries
   */
  private indexBatch(entries: Array<{ hash: TCodeHash; entry: IndexEntry }>): number {
    let indexed = 0;

    for (const { hash, entry } of entries) {
      this.index.set(hash, entry);
      
      // Update reverse index for tags
      if (entry.tags) {
        for (const tag of entry.tags) {
          if (!this.reverseIndex.has(tag)) {
            this.reverseIndex.set(tag, new Set());
          }
          this.reverseIndex.get(tag)!.add(hash);
        }
      }

      indexed++;
    }

    return indexed;
  }

  /**
   * Search index with criteria
   */
  private searchIndex(criteria: any): TCodeHash[] {
    const results: Set<TCodeHash> = new Set();

    // Search by tags
    if (criteria.tags && criteria.tags.length > 0) {
      for (const tag of criteria.tags) {
        const tagged = this.reverseIndex.get(tag);
        if (tagged) {
          tagged.forEach(hash => results.add(hash));
        }
      }
    }

    // Filter by size range
    if (criteria.sizeRange) {
      for (const [hash, entry] of this.index) {
        if (entry.size >= criteria.sizeRange.min && 
            entry.size <= criteria.sizeRange.max) {
          results.add(hash);
        }
      }
    }

    return Array.from(results);
  }

  /**
   * Validate entries
   */
  private validateEntries(hashes: TCodeHash[]): {
    valid: TCodeHash[];
    invalid: TCodeHash[];
  } {
    const valid: TCodeHash[] = [];
    const invalid: TCodeHash[] = [];

    for (const hash of hashes) {
      const entry = this.index.get(hash);
      if (entry && this.isValidEntry(entry)) {
        valid.push(hash);
      } else {
        invalid.push(hash);
      }
    }

    return { valid, invalid };
  }

  /**
   * Check if entry is valid
   */
  private isValidEntry(entry: IndexEntry): boolean {
    return entry.size > 0 && 
           entry.timestamp > 0 && 
           entry.timestamp <= Date.now();
  }

  /**
   * Perform bulk operation
   */
  private bulkOperation(operation: {
    type: 'clear' | 'export' | 'import';
    data?: any;
  }): any {
    switch (operation.type) {
      case 'clear':
        this.index.clear();
        this.reverseIndex.clear();
        return { cleared: true };
      
      case 'export':
        return {
          index: Array.from(this.index.entries()),
          reverseIndex: Array.from(this.reverseIndex.entries())
            .map(([key, value]) => [key, Array.from(value)])
        };
      
      case 'import':
        if (operation.data) {
          this.index = new Map(operation.data.index);
          this.reverseIndex = new Map(
            operation.data.reverseIndex.map(([key, values]: [string, string[]]) => 
              [key, new Set(values)]
            )
          );
        }
        return { imported: true };
      
      default:
        throw new Error(`Unknown bulk operation: ${operation.type}`);
    }
  }
}

/**
 * Worker pool for parallel indexing
 */
export class IndexWorkerPool {
  private workers: Worker[] = [];
  private availableWorkers: Worker[] = [];
  private taskQueue: Array<{
    task: WorkerTask;
    resolve: (value: any) => void;
    reject: (error: Error) => void;
  }> = [];
  private workerScript: string;
  private size: number;
  private initialized = false;

  constructor(size: number = 4) {
    this.size = size;
    this.workerScript = __filename; // Current file as worker script
  }

  /**
   * Initialize worker pool
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    for (let i = 0; i < this.size; i++) {
      const worker = await this.createWorker(i);
      this.workers.push(worker);
      this.availableWorkers.push(worker);
    }

    this.initialized = true;
    console.info(`[IndexWorkerPool] Initialized with ${this.size} workers`);
  }

  /**
   * Create a worker
   */
  private async createWorker(id: number): Promise<Worker> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(this.workerScript, {
        workerData: { workerId: id }
      });

      worker.once('message', (msg) => {
        if (msg.type === 'ready') {
          resolve(worker);
        }
      });

      worker.once('error', reject);
      
      // Timeout if worker doesn't initialize
      setTimeout(() => {
        reject(new Error(`Worker ${id} initialization timeout`));
      }, 5000);
    });
  }

  /**
   * Execute task on worker
   */
  async execute<T>(task: WorkerTask): Promise<T> {
    if (!this.initialized) {
      await this.initialize();
    }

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

  /**
   * Run task on worker
   */
  private runTask(
    worker: Worker,
    task: WorkerTask,
    resolve: (value: any) => void,
    reject: (error: Error) => void
  ): void {
    const messageHandler = (result: WorkerResult) => {
      if (result.id !== task.id) return;

      worker.off('message', messageHandler);
      worker.off('error', errorHandler);

      if (result.success) {
        resolve(result.result);
      } else {
        reject(new Error(result.error || 'Worker task failed'));
      }

      // Return worker to pool
      this.availableWorkers.push(worker);

      // Process queued tasks
      const queued = this.taskQueue.shift();
      if (queued) {
        this.runTask(worker, queued.task, queued.resolve, queued.reject);
      }
    };

    const errorHandler = (error: Error) => {
      worker.off('message', messageHandler);
      worker.off('error', errorHandler);
      reject(error);
      
      // Replace failed worker
      this.replaceWorker(worker);
    };

    worker.on('message', messageHandler);
    worker.once('error', errorHandler);
    worker.postMessage(task);
  }

  /**
   * Replace failed worker
   */
  private async replaceWorker(failedWorker: Worker): Promise<void> {
    const index = this.workers.indexOf(failedWorker);
    if (index === -1) return;

    try {
      await failedWorker.terminate();
    } catch {
      // Ignore termination errors
    }

    try {
      const newWorker = await this.createWorker(index);
      this.workers[index] = newWorker;
      this.availableWorkers.push(newWorker);
    } catch (error) {
      console.error(`[IndexWorkerPool] Failed to replace worker:`, error);
    }
  }

  /**
   * Execute batch of tasks
   */
  async executeBatch<T>(tasks: WorkerTask[]): Promise<T[]> {
    const promises = tasks.map(task => this.execute<T>(task));
    return Promise.all(promises);
  }

  /**
   * Get pool statistics
   */
  getStats(): {
    totalWorkers: number;
    availableWorkers: number;
    queuedTasks: number;
  } {
    return {
      totalWorkers: this.workers.length,
      availableWorkers: this.availableWorkers.length,
      queuedTasks: this.taskQueue.length
    };
  }

  /**
   * Shutdown worker pool
   */
  async shutdown(): Promise<void> {
    // Clear task queue
    this.taskQueue = [];

    // Terminate all workers
    await Promise.all(
      this.workers.map(worker => worker.terminate())
    );

    this.workers = [];
    this.availableWorkers = [];
    this.initialized = false;

    console.info('[IndexWorkerPool] Shutdown complete');
  }
}

// Worker thread entry point
if (!isMainThread) {
  new IndexWorker();
}