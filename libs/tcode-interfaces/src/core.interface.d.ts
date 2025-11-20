/**
 * @module @forge/tcode-interfaces/core
 * @fileoverview Core T-Code system interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import type { TCodeHash, TCodeMetadata, RequestContext, StorageOptions, RetrievalOptions, BatchResult, PerformanceMetrics, DetailedMetrics, HealthStatus, ValidationResult, Middleware } from './types';
/**
 * Core T-Code system interface
 * Defines the main contract for content-addressable storage operations
 */
export interface ITCodeCore {
    /**
     * Store content and return its hash
     * @param content - Content to store
     * @param options - Storage options
     * @param context - Request context for tracing
     * @returns Content hash
     */
    store(content: Uint8Array, options?: StorageOptions, context?: RequestContext): Promise<TCodeHash>;
    /**
     * Store content via stream for large files
     * @param stream - Content stream
     * @param options - Storage options
     * @param context - Request context
     * @returns Content hash
     */
    storeStream(stream: ReadableStream, options?: StorageOptions, context?: RequestContext): Promise<TCodeHash>;
    /**
     * Retrieve content by hash
     * @param hash - Content hash
     * @param options - Retrieval options
     * @param context - Request context
     * @returns Content data
     */
    retrieve(hash: TCodeHash, options?: RetrievalOptions, context?: RequestContext): Promise<Uint8Array>;
    /**
     * Retrieve content as stream
     * @param hash - Content hash
     * @param options - Retrieval options
     * @param context - Request context
     * @returns Content stream
     */
    retrieveStream(hash: TCodeHash, options?: RetrievalOptions, context?: RequestContext): Promise<ReadableStream>;
    /**
     * Check if content exists
     * @param hash - Content hash to check
     * @param context - Request context
     * @returns True if content exists
     */
    exists(hash: TCodeHash, context?: RequestContext): Promise<boolean>;
    /**
     * Delete content by hash
     * @param hash - Content hash to delete
     * @param context - Request context
     * @returns True if deleted, false if not found
     */
    delete(hash: TCodeHash, context?: RequestContext): Promise<boolean>;
    /**
     * Verify content integrity
     * @param hash - Content hash
     * @param content - Content to verify
     * @returns True if content matches hash
     */
    verify(hash: TCodeHash, content: Uint8Array): Promise<boolean>;
    /**
     * Get content metadata
     * @param hash - Content hash
     * @param context - Request context
     * @returns Content metadata or null if not found
     */
    getMetadata(hash: TCodeHash, context?: RequestContext): Promise<TCodeMetadata | null>;
    /**
     * Update content metadata
     * @param hash - Content hash
     * @param metadata - Partial metadata to update
     * @param context - Request context
     */
    updateMetadata(hash: TCodeHash, metadata: Partial<TCodeMetadata>, context?: RequestContext): Promise<void>;
}
/**
 * Extended T-Code operations interface
 */
export interface ITCodeExtended extends ITCodeCore {
    /**
     * Create a batch operation for multiple operations
     * @returns Batch operation builder
     */
    batch(): ITCodeBatch;
    /**
     * Add middleware to the processing chain
     * @param middleware - Middleware function
     */
    use(middleware: Middleware): void;
    /**
     * Get system statistics
     * @returns Performance and usage statistics
     */
    getStats(): Promise<PerformanceMetrics>;
    /**
     * Get detailed metrics with aggregations
     * @returns Detailed metrics including percentiles and trends
     */
    getDetailedMetrics(): Promise<DetailedMetrics>;
    /**
     * Perform health check on all components
     * @returns Health status of all components
     */
    healthCheck(): Promise<HealthStatus>;
    /**
     * Validate system integrity
     * @returns Validation results
     */
    validate(): Promise<ValidationResult>;
    /**
     * Flush all pending operations
     */
    flush(): Promise<void>;
    /**
     * Shutdown system and cleanup resources
     */
    shutdown(): Promise<void>;
}
/**
 * T-Code batch operations interface
 */
export interface ITCodeBatch {
    /**
     * Add store operation to batch
     * @param content - Content to store
     * @param options - Storage options
     */
    store(content: Uint8Array, options?: StorageOptions): ITCodeBatch;
    /**
     * Add retrieve operation to batch
     * @param hash - Content hash
     * @param options - Retrieval options
     */
    retrieve(hash: TCodeHash, options?: RetrievalOptions): ITCodeBatch;
    /**
     * Add delete operation to batch
     * @param hash - Content hash to delete
     */
    delete(hash: TCodeHash): ITCodeBatch;
    /**
     * Add exists check to batch
     * @param hash - Content hash to check
     */
    exists(hash: TCodeHash): ITCodeBatch;
    /**
     * Execute all batch operations
     * @param context - Request context for all operations
     * @returns Batch execution results
     */
    execute(context?: RequestContext): Promise<BatchResult>;
    /**
     * Clear all pending operations
     */
    clear(): ITCodeBatch;
    /**
     * Get number of pending operations
     */
    size(): number;
}
//# sourceMappingURL=core.interface.d.ts.map