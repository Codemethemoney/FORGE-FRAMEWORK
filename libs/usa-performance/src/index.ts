/**
 * @fileoverview Main entry point for USA Performance Optimization system.
 * Exports all performance optimization components and utilities.
 * @module @forge/usa-performance
 * @version 1.0.0
 */

// Export types
export * from './types';

// Export cache system
export {
  MultiLayerCache,
  createMultiLayerCache
} from './multi-layer-cache';

// Export query optimizer
export {
  QueryOptimizer,
  QueryPatternAnalyzer,
  createQueryOptimizer
} from './query-optimizer';

// Export resource management
export {
  ResourcePool,
  ResourceManager,
  createResourceManager
} from './resource-pool';

// Export load balancer
export {
  LoadBalancer,
  HealthChecker,
  createLoadBalancer
} from './load-balancer';

// Export performance monitor
export {
  PerformanceMonitor,
  createPerformanceMonitor
} from './performance-monitor';

// Re-export common types for convenience
export type {
  CacheLevel,
  CacheEntry,
  CacheStats,
  CacheConfig,
  QueryType,
  QueryPlan,
  QueryOptimization,
  QueryStatistics,
  ResourceType,
  ResourcePoolConfig,
  ResourceMetrics,
  ResourceAllocation,
  LoadBalancingAlgorithm,
  BackendServer,
  ServerHealth,
  LoadBalancerConfig,
  MetricType,
  PerformanceMetric,
  PerformanceThreshold,
  PerformanceReport,
  Optimization,
  PerformanceConfig
} from './types';

import pino from 'pino';
import { EventEmitter } from 'events';
import { MultiLayerCache } from './multi-layer-cache';
import { QueryOptimizer } from './query-optimizer';
import { ResourceManager } from './resource-pool';
import { LoadBalancer } from './load-balancer';
import { PerformanceMonitor } from './performance-monitor';

import type {
  PerformanceConfig,
  CacheStats,
  ResourceMetrics,
  QueryStatistics,
  PerformanceReport,
  LoadBalancingAlgorithm,
  ThresholdAction,
  PerformanceEvent,
  PerformanceEventData
} from './types';

/**
 * Main performance optimization orchestrator
 * Coordinates all performance subsystems
 */
export class PerformanceOptimizer extends EventEmitter {
  private readonly logger = pino({ name: 'PerformanceOptimizer' });
  
  // Subsystems
  public readonly cache: MultiLayerCache;
  public readonly queryOptimizer: QueryOptimizer;
  public readonly resourceManager: ResourceManager;
  public readonly loadBalancer: LoadBalancer;
  public readonly monitor: PerformanceMonitor;
  
  // Configuration
  private readonly config: PerformanceConfig;
  
  // Metrics aggregation
  private readonly metricsInterval?: NodeJS.Timeout;
  
  constructor(config: Partial<PerformanceConfig> = {}) {
    super();
    
    // Default configuration
    this.config = {
      cache: config.cache ?? {
        maxSize: 100,
        ttl: 3600,
        compressionThreshold: 1024,
        evictionPolicy: 'LRU'
      },
      queryOptimizer: config.queryOptimizer ?? {
        enabled: true,
        analyzePlan: true,
        cacheQueryPlans: true,
        maxPlanCacheSize: 1000,
        slowQueryThreshold: 100
      },
      resourceManager: config.resourceManager ?? {
        pools: [],
        monitoring: true,
        autoScale: true,
        scalingPolicy: 'MODERATE'
      },
      loadBalancer: config.loadBalancer ?? {
        algorithm: LoadBalancingAlgorithm.ROUND_ROBIN,
        servers: [],
        healthCheckInterval: 5000,
        healthCheckTimeout: 2000,
        maxRetries: 3,
        stickySession: false,
        sessionTimeout: 3600000,
        circuitBreaker: true,
        failureThreshold: 5
      },
      monitoring: config.monitoring ?? {
        enabled: true,
        metricsInterval: 5000,
        retention: 7,
        exporters: []
      },
      optimization: config.optimization ?? {
        strategies: [],
        autoOptimize: true,
        learningMode: false
      }
    };
    
    // Initialize subsystems
    this.cache = new MultiLayerCache(this.config.cache);
    this.queryOptimizer = new QueryOptimizer(this.config.queryOptimizer);
    this.resourceManager = new ResourceManager();
    this.loadBalancer = new LoadBalancer(this.config.loadBalancer);
    this.monitor = new PerformanceMonitor({
      enabled: this.config.monitoring.enabled,
      strategies: this.config.optimization.strategies
    });
    
    // Wire up event handlers
    this.setupEventHandlers();
    
    // Start metrics aggregation
    if (this.config.monitoring.enabled) {
      this.startMetricsAggregation();
    }
    
    this.logger.info('Performance optimizer initialized');
  }
  
  /**
   * Setup event handlers between subsystems
   */
  private setupEventHandlers(): void {
    // Cache events
    this.cache.on('cache:miss', (event) => {
      this.monitor.recordMetric({
        name: 'cache_misses',
        type: 'COUNTER' as any,
        value: 1,
        unit: 'count',
        timestamp: Date.now(),
        tags: new Map()
      });
    });
    
    this.cache.on('cache:hit', (event) => {
      this.monitor.recordMetric({
        name: 'cache_hits',
        type: 'COUNTER' as any,
        value: 1,
        unit: 'count',
        timestamp: Date.now(),
        tags: new Map()
      });
    });
    
    // Query optimizer events
    this.queryOptimizer.on('query:slow', (event) => {
      this.monitor.recordMetric({
        name: 'slow_queries',
        type: 'COUNTER' as any,
        value: 1,
        unit: 'count',
        timestamp: Date.now(),
        tags: new Map()
      });
    });
    
    // Resource manager events
    this.resourceManager.on('resource:exhausted', (event) => {
      this.handleResourceExhaustion(event);
    });
    
    // Load balancer events
    this.loadBalancer.on('server:unhealthy', (event) => {
      this.handleUnhealthyServer(event);
    });
    
    // Monitor events
    this.monitor.on('threshold:exceeded', (event) => {
      this.handleThresholdExceeded(event);
    });
    
    this.monitor.on('optimization:applied', (event) => {
      this.logger.info(event, 'Optimization applied');
    });
  }
  
  /**
   * Start metrics aggregation
   */
  private startMetricsAggregation(): void {
    setInterval(async () => {
      try {
        // Collect metrics from all subsystems
        const cacheStats = this.cache.getStats();
        const resourceMetrics = this.resourceManager.getAllMetrics();
        const loadBalancerStats = this.loadBalancer.getStatistics();
        
        // Record aggregated metrics
        for (const [level, stats] of Object.entries(cacheStats)) {
          this.monitor.recordMetric({
            name: 'cache_hit_rate',
            type: 'GAUGE' as any,
            value: stats.hitRate,
            unit: 'percent',
            timestamp: Date.now(),
            tags: new Map([['level', level]])
          });
        }
        
        for (const [type, metrics] of resourceMetrics.entries()) {
          this.monitor.recordMetric({
            name: 'resource_utilization',
            type: 'GAUGE' as any,
            value: metrics.utilization,
            unit: 'percent',
            timestamp: Date.now(),
            tags: new Map([['type', type]])
          });
        }
      } catch (err) {
        this.logger.error({ err }, 'Failed to aggregate metrics');
      }
    }, this.config.monitoring.metricsInterval);
  }
  
  /**
   * Handle resource exhaustion
   */
  private handleResourceExhaustion(event: any): void {
    this.logger.warn(event, 'Resource exhaustion detected');
    
    // Try to scale up if auto-scaling is enabled
    if (this.config.resourceManager.autoScale) {
      this.emit('scale:up', event);
    }
    
    // Apply back-pressure
    this.emit('backpressure:apply', event);
  }
  
  /**
   * Handle unhealthy server
   */
  private handleUnhealthyServer(event: any): void {
    this.logger.warn(event, 'Unhealthy server detected');
    
    // Update load balancer configuration
    // In production, might trigger auto-healing
    this.emit('server:remove', event);
  }
  
  /**
   * Handle threshold exceeded
   */
  private handleThresholdExceeded(event: PerformanceEventData): void {
    this.logger.warn(event, 'Performance threshold exceeded');
    
    // Take action based on severity
    if (event.severity === 'CRITICAL') {
      this.emit('emergency:scale', event);
    }
  }
  
  /**
   * Get current performance metrics
   */
  async getMetrics(): Promise<{
    cache: Record<string, CacheStats>;
    resources: Map<string, ResourceMetrics>;
    loadBalancer: any;
    system: any;
  }> {
    return {
      cache: this.cache.getStats(),
      resources: this.resourceManager.getAllMetrics(),
      loadBalancer: this.loadBalancer.getStatistics(),
      system: this.resourceManager.getSystemMetrics()
    };
  }
  
  /**
   * Generate performance report
   */
  async generateReport(
    period?: { start: number; end: number }
  ): Promise<PerformanceReport> {
    const defaultPeriod = {
      start: Date.now() - 3600000, // Last hour
      end: Date.now()
    };
    
    return this.monitor.generateReport(period ?? defaultPeriod);
  }
  
  /**
   * Apply optimization recommendations
   */
  async applyOptimizations(recommendations: any[]): Promise<void> {
    for (const recommendation of recommendations) {
      if (recommendation.automated) {
        this.logger.info({ recommendation }, 'Applying automated optimization');
        
        switch (recommendation.type) {
          case 'CACHE':
            // Adjust cache configuration
            break;
          case 'QUERY':
            // Enable query optimization
            break;
          case 'RESOURCE':
            // Scale resources
            break;
          case 'LOAD_BALANCE':
            // Adjust load balancing
            break;
        }
      }
    }
  }
  
  /**
   * Perform health check
   */
  async healthCheck(): Promise<{
    healthy: boolean;
    subsystems: Record<string, boolean>;
    issues: string[];
  }> {
    const issues: string[] = [];
    
    // Check cache
    const cacheStats = this.cache.getStats();
    const cacheHealthy = Object.values(cacheStats).some(s => s.hitRate > 0);
    if (!cacheHealthy) {
      issues.push('Cache not functioning properly');
    }
    
    // Check resources
    const resources = this.resourceManager.getAllMetrics();
    const resourcesHealthy = Array.from(resources.values()).every(r => r.errors === 0);
    if (!resourcesHealthy) {
      issues.push('Resource allocation errors detected');
    }
    
    // Check load balancer
    const lbStats = this.loadBalancer.getStatistics();
    const lbHealthy = lbStats.healthyServers > 0;
    if (!lbHealthy) {
      issues.push('No healthy backend servers');
    }
    
    return {
      healthy: issues.length === 0,
      subsystems: {
        cache: cacheHealthy,
        resources: resourcesHealthy,
        loadBalancer: lbHealthy
      },
      issues
    };
  }
  
  /**
   * Shutdown performance optimizer
   */
  async shutdown(): Promise<void> {
    this.logger.info('Shutting down performance optimizer');
    
    // Stop metrics aggregation
    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
    }
    
    // Shutdown subsystems
    await Promise.all([
      this.cache.shutdown(),
      this.queryOptimizer.shutdown(),
      this.resourceManager.shutdown(),
      this.loadBalancer.shutdown(),
      this.monitor.shutdown()
    ]);
    
    this.removeAllListeners();
    this.logger.info('Performance optimizer shutdown complete');
  }
}

/**
 * Create a performance optimizer instance
 */
export function createPerformanceOptimizer(
  config?: Partial<PerformanceConfig>
): PerformanceOptimizer {
  return new PerformanceOptimizer(config);
}

// Default export
export default PerformanceOptimizer;
