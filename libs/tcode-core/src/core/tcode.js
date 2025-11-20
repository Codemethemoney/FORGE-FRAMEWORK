/**
 * @module @forge/tcode-core/core/tcode
 * @fileoverview Main T-Code implementation class
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
import { RetrievalError, MemoryPressureError } from '../errors';
import { TCodeBatch } from './batch';
import { TCodeValidator } from './validator';
/**
 * Main T-Code system class
 * Provides content-addressable storage with sub-8ms retrieval
 */
export class TCode extends EventEmitter {
    static instance = null;
    config;
    hasher;
    indexer;
    storage;
    retrieval;
    performanceMonitor;
    circuitBreaker;
    telemetry;
    metricsAggregator;
    memoryManager;
    middlewares = [];
    initialized = false;
    constructor(config) {
        super();
        this.config = config;
        this.setMaxListeners(100);
    }
    /**
     * Initialize T-Code system
     */
    static async initialize(config = {}) {
        if (TCode.instance && TCode.instance.initialized) {
            console.warn('[TCode] Already initialized, returning existing instance');
            return TCode.instance;
        }
        const defaultConfig = {
            algorithm: 'blake3',
            compression: {
                enabled: true,
                algorithm: 'gzip',
                level: 6,
                threshold: 1024
            },
            deduplication: {
                enabled: true,
                strategy: 'hash-based',
                windowSize: 4096
            },
            integrity: {
                enabled: true,
                checksumAlgorithm: 'crc32c',
                validateOnRead: true
            },
            performance: {
                slaEnforcement: true,
                telemetryEnabled: true,
                circuitBreakerEnabled: true
            },
            storage: {
                backend: 'memory',
                maxSize: 100 * 1024 * 1024,
                compression: true
            },
            indexing: {
                parallel: true,
                memoryEfficient: true,
                maxEntries: 10_000_000
            },
            retrieval: {
                caching: true,
                cacheSize: 1000,
                streaming: false
            },
            limits: {
                maxMemoryUsage: 512 * 1024 * 1024,
                memoryPressureThreshold: 0.9
            }
        };
        const instance = new TCode({ ...defaultConfig, ...config });
        await instance.init();
        TCode.instance = instance;
        return instance;
    }
    /**
     * Get current instance
     */
    static getInstance() {
        if (!TCode.instance || !TCode.instance.initialized) {
            throw new Error('TCode not initialized. Call TCode.initialize() first.');
        }
        return TCode.instance;
    }
    /**
     * Internal initialization
     */
    async init() {
        try {
            // Initialize memory manager
            const { MemoryManager } = await import('../utils/memory-manager');
            this.memoryManager = new MemoryManager({
                maxUsage: this.config.limits?.maxMemoryUsage ?? 512 * 1024 * 1024,
                pressureThreshold: this.config.limits?.memoryPressureThreshold ?? 0.9
            });
            // Initialize performance monitoring
            const { PerformanceMonitor } = await import('../utils/performance');
            this.performanceMonitor = new PerformanceMonitor({
                slaThresholds: {
                    hash: 1,
                    store: 10,
                    retrieve: 5,
                    index: 8
                },
                enabled: this.config.performance?.telemetryEnabled ?? true
            });
            // Initialize metrics aggregator
            const { MetricsAggregator } = await import('../utils/metrics-aggregator');
            this.metricsAggregator = new MetricsAggregator();
            // Initialize circuit breaker
            const { CircuitBreaker } = await import('../utils/circuit-breaker');
            this.circuitBreaker = new CircuitBreaker({
                threshold: 5,
                timeout: 60000,
                enabled: this.config.performance?.circuitBreakerEnabled ?? true
            });
            // Initialize telemetry
            const { TelemetryCollector } = await import('../utils/telemetry');
            this.telemetry = new TelemetryCollector({
                serviceName: 'tcode-core',
                enabled: this.config.performance?.telemetryEnabled ?? true
            });
            // Initialize hash provider
            const { HashProvider } = await import('../hash/provider');
            this.hasher = await HashProvider.create({
                algorithm: this.config.algorithm,
                hardwareAccelerated: true,
                fallbackEnabled: true
            });
            // Initialize indexer
            const { TCodeIndexer } = await import('../index/index');
            this.indexer = await TCodeIndexer.create(this.config.indexing);
            // Initialize storage
            const { TCodeStorage } = await import('../storage');
            this.storage = await TCodeStorage.create(this.config.storage);
            // Initialize retrieval
            const { TCodeRetrieval } = await import('../retrieval');
            this.retrieval = await TCodeRetrieval.create({
                ...this.config.retrieval,
                storage: this.storage,
                index: this.indexer
            });
            this.initialized = true;
            console.info(`[TCode] Initialized with algorithm: ${this.config.algorithm}`);
            this.emit('initialized', { config: this.config });
        }
        catch (error) {
            console.error('[TCode] Initialization failed:', error);
            this.emit('error', error);
            throw error;
        }
    }
    /**
     * Add middleware
     */
    use(middleware) {
        this.middlewares.push(middleware);
    }
    /**
     * Store content
     */
    async store(content, options = {}, context) {
        this.ensureInitialized();
        return this.executeWithMiddleware('store', [content, options], async () => {
            return this.performanceMonitor.measure('store', async () => {
                return this.circuitBreaker.execute(async () => {
                    // Check memory pressure
                    await this.checkMemoryPressure();
                    // Generate hash
                    const hash = await this.hasher.hash(content, {
                        algorithm: options.algorithm || this.config.algorithm
                    });
                    // Check for deduplication
                    if (this.config.deduplication?.enabled) {
                        const existing = await this.indexer.get(hash);
                        if (existing) {
                            this.telemetry.recordMetric('deduplication.hit', 1);
                            this.metricsAggregator.recordDeduplication(hash);
                            this.emit('content:deduplicated', { hash, size: content.length, context });
                            return hash;
                        }
                    }
                    // Store content
                    await this.storage.store(hash, content, options);
                    // Update index
                    await this.indexer.add(hash, {
                        size: content.length,
                        timestamp: Date.now(),
                        compressed: options.compress ?? this.config.compression?.enabled,
                        algorithm: options.algorithm || this.config.algorithm,
                        tenantId: context?.tenantId
                    });
                    this.telemetry.recordMetric('content.stored', 1);
                    this.metricsAggregator.recordOperation('store', content.length);
                    this.emit('content:stored', { hash, size: content.length, context });
                    return hash;
                });
            });
        });
    }
    /**
     * Retrieve content
     */
    async retrieve(hash, options = {}, context) {
        this.ensureInitialized();
        return this.executeWithMiddleware('retrieve', [hash, options], async () => {
            return this.performanceMonitor.measure('retrieve', async () => {
                return this.circuitBreaker.execute(async () => {
                    // Check index
                    const metadata = await this.indexer.get(hash);
                    if (!metadata) {
                        throw new RetrievalError(`Content not found: ${hash}`);
                    }
                    // Check tenant access
                    if (this.config.tenancy?.enabled && context?.tenantId &&
                        metadata.tenantId !== context.tenantId) {
                        throw new RetrievalError(`Access denied: tenant mismatch`);
                    }
                    // Retrieve content
                    const content = await this.retrieval.get(hash, {
                        ...options,
                        expectedSize: metadata.size
                    });
                    this.telemetry.recordMetric('content.retrieved', 1);
                    this.metricsAggregator.recordOperation('retrieve', content.length);
                    this.emit('content:retrieved', { hash, size: content.length, context });
                    return content;
                });
            });
        });
    }
    /**
     * Check if content exists
     */
    async exists(hash, context) {
        this.ensureInitialized();
        const metadata = await this.indexer.get(hash);
        if (metadata && this.config.tenancy?.enabled && context?.tenantId &&
            metadata.tenantId !== context.tenantId) {
            return false;
        }
        return metadata !== null;
    }
    /**
     * Delete content
     */
    async delete(hash, context) {
        this.ensureInitialized();
        return this.performanceMonitor.measure('delete', async () => {
            return this.circuitBreaker.execute(async () => {
                const metadata = await this.indexer.get(hash);
                if (!metadata) {
                    return false;
                }
                // Check tenant access
                if (this.config.tenancy?.enabled && context?.tenantId &&
                    metadata.tenantId !== context.tenantId) {
                    throw new Error('Access denied: tenant mismatch');
                }
                await Promise.all([
                    this.storage.delete(hash),
                    this.indexer.delete(hash)
                ]);
                this.telemetry.recordMetric('content.deleted', 1);
                this.emit('content:deleted', { hash, context });
                return true;
            });
        });
    }
    /**
     * Create batch operation
     */
    batch() {
        this.ensureInitialized();
        return new TCodeBatch(this);
    }
    /**
     * Get statistics
     */
    async getStats() {
        this.ensureInitialized();
        const [indexStats, storageStats, performanceStats] = await Promise.all([
            this.indexer.getStats(),
            this.storage.getStats(),
            this.performanceMonitor.getStats()
        ]);
        return {
            operations: performanceStats.overall,
            latency: {
                p50: 0,
                p95: 0,
                p99: 0,
                mean: 0
            },
            throughput: {
                ops: performanceStats.overall.totalOperations,
                bytes: storageStats.size
            },
            index: indexStats,
            storage: storageStats,
            circuitBreaker: this.circuitBreaker.getStats(),
            memory: this.memoryManager.getStats()
        };
    }
    /**
     * Health check
     */
    async healthCheck() {
        this.ensureInitialized();
        const checks = await Promise.allSettled([
            this.hasher.healthCheck?.() ?? Promise.resolve('healthy'),
            this.storage.healthCheck?.() ?? Promise.resolve('healthy'),
            this.indexer.healthCheck?.() ?? Promise.resolve('healthy'),
            this.memoryManager.healthCheck()
        ]);
        return {
            healthy: checks.every(c => c.status === 'fulfilled'),
            components: checks.map((c, i) => ({
                name: ['hasher', 'storage', 'indexer', 'memory'][i],
                status: c.status === 'fulfilled' ? 'healthy' : 'unhealthy',
                error: c.status === 'rejected' ? c.reason.message : undefined
            })),
            timestamp: Date.now()
        };
    }
    /**
     * Validate integrity
     */
    async validate() {
        this.ensureInitialized();
        const validator = new TCodeValidator({
            index: this.indexer,
            storage: this.storage,
            integrity: this.config.integrity
        });
        return validator.validate();
    }
    /**
     * Flush operations
     */
    async flush() {
        await Promise.all([
            this.storage.flush?.(),
            this.indexer.flush?.(),
            this.telemetry.flush?.()
        ]);
        this.emit('flushed');
    }
    /**
     * Shutdown
     */
    async shutdown() {
        if (!this.initialized)
            return;
        try {
            await this.flush();
            await Promise.all([
                this.storage.shutdown?.(),
                this.indexer.shutdown?.(),
                this.telemetry.shutdown?.()
            ]);
            this.initialized = false;
            TCode.instance = null;
            console.info('[TCode] Shutdown completed');
            this.emit('shutdown');
        }
        catch (error) {
            console.error('[TCode] Shutdown error:', error);
            this.emit('error', error);
            throw error;
        }
    }
    /**
     * Execute with middleware
     */
    async executeWithMiddleware(operation, args, fn) {
        const chain = this.middlewares.reduceRight((next, middleware) => () => middleware(operation, args, next), fn);
        return chain();
    }
    /**
     * Check memory pressure
     */
    async checkMemoryPressure() {
        const pressure = await this.memoryManager.checkPressure();
        if (pressure.critical) {
            // Try to release memory
            await this.retrieval.clearCache?.();
            if (global.gc) {
                global.gc();
            }
            // Check again
            const finalPressure = await this.memoryManager.checkPressure();
            if (finalPressure.critical) {
                throw new MemoryPressureError('Memory limit exceeded', 0, 0);
            }
        }
    }
    /**
     * Ensure initialized
     */
    ensureInitialized() {
        if (!this.initialized) {
            throw new Error('TCode not initialized. Call TCode.initialize() first.');
        }
    }
    /**
     * Get configuration
     */
    getConfig() {
        return Object.freeze({ ...this.config });
    }
}
//# sourceMappingURL=tcode.js.map