/**
 * @module @forge/tcode-core/core/batch
 * @fileoverview Batch operations for T-Code system
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeHash, BatchOperation, StorageOptions, RetrievalOptions } from '../types';
/**
 * Batch operation result
 */
interface BatchResult {
    operation: BatchOperation;
    success: boolean;
    result?: any;
    error?: Error;
}
/**
 * T-Code batch operations builder
 */
export declare class TCodeBatch {
    private tcode;
    private operations;
    private results;
    constructor(tcode: any);
    /**
     * Add store operation to batch
     */
    store(content: Uint8Array, options?: StorageOptions): TCodeBatch;
    /**
     * Add retrieve operation to batch
     */
    retrieve(hash: TCodeHash, options?: RetrievalOptions): TCodeBatch;
    /**
     * Add delete operation to batch
     */
    delete(hash: TCodeHash): TCodeBatch;
    /**
     * Execute all batch operations
     */
    execute(): Promise<BatchResult[]>;
    /**
     * Execute operations in parallel
     */
    executeParallel(): Promise<BatchResult[]>;
    /**
     * Execute operations sequentially
     */
    executeSequential(): Promise<BatchResult[]>;
    /**
     * Execute a single operation
     */
    private executeOperation;
    /**
     * Group operations by type for optimized execution
     */
    private groupOperationsByType;
    /**
     * Execute a group of operations
     */
    private executeGroup;
    /**
     * Get successful results
     */
    getSuccessful(): BatchResult[];
    /**
     * Get failed results
     */
    getFailed(): BatchResult[];
    /**
     * Clear batch operations
     */
    clear(): void;
    /**
     * Get operation count
     */
    size(): number;
    /**
     * Check if batch is empty
     */
    isEmpty(): boolean;
}
export {};
//# sourceMappingURL=batch.d.ts.map