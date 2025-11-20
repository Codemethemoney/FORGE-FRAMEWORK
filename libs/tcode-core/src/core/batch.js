/**
 * @module @forge/tcode-core/core/batch
 * @fileoverview Batch operations for T-Code system
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeError } from '../errors';
/**
 * T-Code batch operations builder
 */
export class TCodeBatch {
    tcode; // Reference to TCode instance
    operations = [];
    results = [];
    constructor(tcode) {
        this.tcode = tcode;
    }
    /**
     * Add store operation to batch
     */
    store(content, options) {
        this.operations.push({
            type: 'store',
            content,
            options
        });
        return this;
    }
    /**
     * Add retrieve operation to batch
     */
    retrieve(hash, options) {
        this.operations.push({
            type: 'retrieve',
            hash,
            options
        });
        return this;
    }
    /**
     * Add delete operation to batch
     */
    delete(hash) {
        this.operations.push({
            type: 'delete',
            hash
        });
        return this;
    }
    /**
     * Execute all batch operations
     */
    async execute() {
        if (this.operations.length === 0) {
            return [];
        }
        const startTime = performance.now();
        this.results = [];
        // Execute operations in parallel groups by type
        const groups = this.groupOperationsByType();
        for (const [type, ops] of groups) {
            await this.executeGroup(type, ops);
        }
        const duration = performance.now() - startTime;
        console.info(`[TCodeBatch] Executed ${this.operations.length} operations in ${duration.toFixed(2)}ms`);
        return this.results;
    }
    /**
     * Execute operations in parallel
     */
    async executeParallel() {
        if (this.operations.length === 0) {
            return [];
        }
        const promises = this.operations.map(op => this.executeOperation(op));
        this.results = await Promise.all(promises);
        return this.results;
    }
    /**
     * Execute operations sequentially
     */
    async executeSequential() {
        if (this.operations.length === 0) {
            return [];
        }
        this.results = [];
        for (const op of this.operations) {
            const result = await this.executeOperation(op);
            this.results.push(result);
        }
        return this.results;
    }
    /**
     * Execute a single operation
     */
    async executeOperation(operation) {
        try {
            let result;
            switch (operation.type) {
                case 'store':
                    if (!operation.content) {
                        throw new TCodeError('Store operation requires content');
                    }
                    result = await this.tcode.store(operation.content, operation.options);
                    break;
                case 'retrieve':
                    if (!operation.hash) {
                        throw new TCodeError('Retrieve operation requires hash');
                    }
                    result = await this.tcode.retrieve(operation.hash, operation.options);
                    break;
                case 'delete':
                    if (!operation.hash) {
                        throw new TCodeError('Delete operation requires hash');
                    }
                    result = await this.tcode.delete(operation.hash);
                    break;
                default:
                    throw new TCodeError(`Unknown operation type: ${operation.type}`);
            }
            return {
                operation,
                success: true,
                result
            };
        }
        catch (error) {
            return {
                operation,
                success: false,
                error: error
            };
        }
    }
    /**
     * Group operations by type for optimized execution
     */
    groupOperationsByType() {
        const groups = new Map();
        for (const op of this.operations) {
            const group = groups.get(op.type) || [];
            group.push(op);
            groups.set(op.type, group);
        }
        return groups;
    }
    /**
     * Execute a group of operations
     */
    async executeGroup(type, operations) {
        // Execute in chunks to avoid overwhelming the system
        const chunkSize = 10;
        for (let i = 0; i < operations.length; i += chunkSize) {
            const chunk = operations.slice(i, Math.min(i + chunkSize, operations.length));
            const promises = chunk.map(op => this.executeOperation(op));
            const results = await Promise.all(promises);
            this.results.push(...results);
        }
    }
    /**
     * Get successful results
     */
    getSuccessful() {
        return this.results.filter(r => r.success);
    }
    /**
     * Get failed results
     */
    getFailed() {
        return this.results.filter(r => !r.success);
    }
    /**
     * Clear batch operations
     */
    clear() {
        this.operations = [];
        this.results = [];
    }
    /**
     * Get operation count
     */
    size() {
        return this.operations.length;
    }
    /**
     * Check if batch is empty
     */
    isEmpty() {
        return this.operations.length === 0;
    }
}
//# sourceMappingURL=batch.js.map