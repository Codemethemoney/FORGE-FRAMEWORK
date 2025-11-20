/**
 * @module @forge/tcode-core/core/tcode
 * @fileoverview Main T-Code implementation class
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
import { TCodeConfig, StorageOptions, RetrievalOptions, RequestContext, PerformanceMetrics, HealthStatus, ValidationResult } from '../types';
import { TCodeBatch } from './batch';
/**
 * Main T-Code system class
 * Provides content-addressable storage with sub-8ms retrieval
 */
export declare class TCode extends EventEmitter {
    private static instance;
    private config;
    private hasher;
    private indexer;
    private storage;
    private retrieval;
    private performanceMonitor;
    private circuitBreaker;
    private telemetry;
    private metricsAggregator;
    private memoryManager;
    private middlewares;
    private initialized;
    private constructor();
    /**
     * Initialize T-Code system
     */
    static initialize(config?: Partial<TCodeConfig>): Promise<TCode>;
    /**
     * Get current instance
     */
    static getInstance(): TCode;
    /**
     * Internal initialization
     */
    private init;
    /**
     * Add middleware
     */
    use(middleware: (op: string, args: any[], next: () => Promise<any>) => Promise<any>): void;
    /**
     * Store content
     */
    store(content: Uint8Array, options?: StorageOptions, context?: RequestContext): Promise<string>;
    /**
     * Retrieve content
     */
    retrieve(hash: string, options?: RetrievalOptions, context?: RequestContext): Promise<Uint8Array>;
    /**
     * Check if content exists
     */
    exists(hash: string, context?: RequestContext): Promise<boolean>;
    /**
     * Delete content
     */
    delete(hash: string, context?: RequestContext): Promise<boolean>;
    /**
     * Create batch operation
     */
    batch(): TCodeBatch;
    /**
     * Get statistics
     */
    getStats(): Promise<PerformanceMetrics>;
    /**
     * Health check
     */
    healthCheck(): Promise<HealthStatus>;
    /**
     * Validate integrity
     */
    validate(): Promise<ValidationResult>;
    /**
     * Flush operations
     */
    flush(): Promise<void>;
    /**
     * Shutdown
     */
    shutdown(): Promise<void>;
    /**
     * Execute with middleware
     */
    private executeWithMiddleware;
    /**
     * Check memory pressure
     */
    private checkMemoryPressure;
    /**
     * Ensure initialized
     */
    private ensureInitialized;
    /**
     * Get configuration
     */
    getConfig(): Readonly<TCodeConfig>;
}
//# sourceMappingURL=tcode.d.ts.map