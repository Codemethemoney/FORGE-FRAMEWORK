/**
 * @fileoverview Performance monitoring and reporting system.
 * Collects metrics, generates reports, and provides recommendations.
 * @module @forge/usa-performance/monitor
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import pino from 'pino';
import { metrics } from '@opentelemetry/api';
import { MeterProvider } from '@opentelemetry/sdk-metrics';

import type {
  MetricType,
  PerformanceMetric,
  PerformanceThreshold,
  ThresholdAction,
  PerformanceReport,
  Optimization,
  OptimizationStrategy,
  PerformanceEvent,
  PerformanceEventData,
  CacheStats,
  ResourceMetrics,
  QueryStatistics
} from './types';

/**
 * Performance monitor for tracking and analyzing system metrics
 */
export class PerformanceMonitor extends EventEmitter {
  private readonly logger = pino({ name: 'PerformanceMonitor' });
  
  // OpenTelemetry
  private readonly meterProvider: MeterProvider;
  private readonly meter: metrics.Meter;
  
  // Metrics storage
  private readonly metricsHistory = new Map<string, PerformanceMetric[]>();
  private readonly thresholds: PerformanceThreshold[] = [];
  private readonly strategies: OptimizationStrategy[] = [];
  
  // Metric instruments
  private readonly counters = new Map<string, metrics.Counter>();
  private readonly gauges = new Map<string, metrics.ObservableGauge>();
  private readonly histograms = new Map<string, metrics.Histogram>();
  
  // Monitoring state
  private monitoringInterval?: NodeJS.Timeout;
  private readonly collectionInterval = 5000; // 5 seconds
  private readonly retentionPeriod = 7 * 24 * 60 * 60 * 1000; // 7 days
  
  constructor(config: MonitorConfig = {}) {
    super();
    
    // Initialize OpenTelemetry
    this.meterProvider = new MeterProvider();
    this.meter = this.meterProvider.getMeter('forge-performance', '1.0.0');
    
    // Register default metrics
    this.registerDefaultMetrics();
    
    // Load thresholds and strategies
    if (config.thresholds) {
      this.thresholds.push(...config.thresholds);
    }
    if (config.strategies) {
      this.strategies.push(...config.strategies);
    }
    
    // Start monitoring
    if (config.enabled !== false) {
      this.startMonitoring();
    }
  }
  
  /**
   * Record a metric value
   */
  recordMetric(metric: PerformanceMetric): void {
    // Store in history
    let history = this.metricsHistory.get(metric.name);
    if (!history) {
      history = [];
      this.metricsHistory.set(metric.name, history);
    }
    
    history.push(metric);
    
    // Update OpenTelemetry instruments
    switch (metric.type) {
      case MetricType.COUNTER:
        this.getCounter(metric.name).add(metric.value, Object.fromEntries(metric.tags));
        break;
      case MetricType.HISTOGRAM:
        this.getHistogram(metric.name).record(metric.value, Object.fromEntries(metric.tags));
        break;
      // Gauges are handled via callbacks
    }
    
    // Check thresholds
    this.checkThresholds(metric);
    
    // Clean old metrics
    this.cleanOldMetrics(metric.name, history);
  }
  
  /**
   * Get or create counter
   */
  private getCounter(name: string): metrics.Counter {
    let counter = this.counters.get(name);
    if (!counter) {
      counter = this.meter.createCounter(name, {
        description: `Counter for ${name}`
      });
      this.counters.set(name, counter);
    }
    return counter;
  }
  
  /**
   * Get or create histogram
   */
  private getHistogram(name: string): metrics.Histogram {
    let histogram = this.histograms.get(name);
    if (!histogram) {
      histogram = this.meter.createHistogram(name, {
        description: `Histogram for ${name}`,
        unit: 'ms'
      });
      this.histograms.set(name, histogram);
    }
    return histogram;
  }
  
  /**
   * Register default metrics
   */
  private registerDefaultMetrics(): void {
    // Request throughput counter
    this.counters.set('requests', this.meter.createCounter('requests', {
      description: 'Total number of requests'
    }));
    
    // Response time histogram
    this.histograms.set('response_time', this.meter.createHistogram('response_time', {
      description: 'Response time distribution',
      unit: 'ms'
    }));
    
    // Error rate counter
    this.counters.set('errors', this.meter.createCounter('errors', {
      description: 'Total number of errors'
    }));
    
    // Active connections gauge
    this.gauges.set('active_connections', this.meter.createObservableGauge('active_connections', {
      description: 'Number of active connections'
    }));
    
    // Memory usage gauge
    this.gauges.set('memory_usage', this.meter.createObservableGauge('memory_usage', {
      description: 'Memory usage in bytes'
    }));
  }
  
  /**
   * Add performance threshold
   */
  addThreshold(threshold: PerformanceThreshold): void {
    this.thresholds.push(threshold);
    this.logger.info({ threshold }, 'Added performance threshold');
  }
  
  /**
   * Add optimization strategy
   */
  addStrategy(strategy: OptimizationStrategy): void {
    this.strategies.push(strategy);
    this.logger.info({ strategy: strategy.name }, 'Added optimization strategy');
  }
  
  /**
   * Check thresholds for a metric
   */
  private checkThresholds(metric: PerformanceMetric): void {
    for (const threshold of this.thresholds) {
      if (threshold.metric !== metric.name) continue;
      
      let exceeded = false;
      switch (threshold.comparison) {
        case 'GT':
          exceeded = metric.value > threshold.threshold;
          break;
        case 'GTE':
          exceeded = metric.value >= threshold.threshold;
          break;
        case 'LT':
          exceeded = metric.value < threshold.threshold;
          break;
        case 'LTE':
          exceeded = metric.value <= threshold.threshold;
          break;
        case 'EQ':
          exceeded = metric.value === threshold.threshold;
          break;
      }
      
      if (exceeded) {
        this.handleThresholdExceeded(threshold, metric);
      }
    }
  }
  
  /**
   * Handle threshold exceeded
   */
  private handleThresholdExceeded(
    threshold: PerformanceThreshold,
    metric: PerformanceMetric
  ): void {
    this.logger.warn({
      metric: metric.name,
      value: metric.value,
      threshold: threshold.threshold
    }, 'Performance threshold exceeded');
    
    this.emit('threshold:exceeded', {
      event: PerformanceEvent.THRESHOLD_EXCEEDED,
      timestamp: Date.now(),
      source: 'PerformanceMonitor',
      details: {
        metric: metric.name,
        value: metric.value,
        threshold: threshold.threshold,
        action: threshold.action
      },
      severity: 'WARNING'
    } as PerformanceEventData);
    
    // Execute threshold action
    this.executeThresholdAction(threshold.action, metric);
  }
  
  /**
   * Execute threshold action
   */
  private executeThresholdAction(action: ThresholdAction, metric: PerformanceMetric): void {
    switch (action) {
      case ThresholdAction.LOG:
        this.logger.warn({ metric }, 'Threshold action: LOG');
        break;
      
      case ThresholdAction.ALERT:
        this.emit('alert', { metric, severity: 'HIGH' });
        break;
      
      case ThresholdAction.SCALE_UP:
        this.emit('scale:up', { metric });
        break;
      
      case ThresholdAction.SCALE_DOWN:
        this.emit('scale:down', { metric });
        break;
      
      case ThresholdAction.ROLLBACK:
        this.emit('rollback:trigger', { metric });
        break;
      
      case ThresholdAction.CIRCUIT_BREAK:
        this.emit('circuit:break', { metric });
        break;
    }
  }
  
  /**
   * Generate performance report
   */
  async generateReport(
    period: { start: number; end: number }
  ): Promise<PerformanceReport> {
    const report: PerformanceReport = {
      id: `report-${Date.now()}`,
      period,
      metrics: {
        throughput: this.calculateThroughput(period),
        avgLatency: this.calculateAvgLatency(period),
        p50Latency: this.calculatePercentileLatency(period, 50),
        p95Latency: this.calculatePercentileLatency(period, 95),
        p99Latency: this.calculatePercentileLatency(period, 99),
        errorRate: this.calculateErrorRate(period),
        availability: this.calculateAvailability(period)
      },
      resources: await this.collectResourceMetrics(period),
      cache: await this.collectCacheStats(period),
      queries: await this.collectQueryStats(period),
      recommendations: this.generateRecommendations(period),
      score: 0
    };
    
    // Calculate overall score
    report.score = this.calculatePerformanceScore(report);
    
    return report;
  }
  
  /**
   * Calculate throughput
   */
  private calculateThroughput(period: { start: number; end: number }): number {
    const requests = this.getMetricsInPeriod('requests', period);
    if (requests.length === 0) return 0;
    
    const duration = (period.end - period.start) / 1000; // Convert to seconds
    const totalRequests = requests.reduce((sum, m) => sum + m.value, 0);
    
    return totalRequests / duration; // Requests per second
  }
  
  /**
   * Calculate average latency
   */
  private calculateAvgLatency(period: { start: number; end: number }): number {
    const latencies = this.getMetricsInPeriod('response_time', period);
    if (latencies.length === 0) return 0;
    
    return latencies.reduce((sum, m) => sum + m.value, 0) / latencies.length;
  }
  
  /**
   * Calculate percentile latency
   */
  private calculatePercentileLatency(
    period: { start: number; end: number },
    percentile: number
  ): number {
    const latencies = this.getMetricsInPeriod('response_time', period);
    if (latencies.length === 0) return 0;
    
    const sorted = latencies.map(m => m.value).sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    
    return sorted[Math.max(0, index)];
  }
  
  /**
   * Calculate error rate
   */
  private calculateErrorRate(period: { start: number; end: number }): number {
    const requests = this.getMetricsInPeriod('requests', period);
    const errors = this.getMetricsInPeriod('errors', period);
    
    if (requests.length === 0) return 0;
    
    const totalRequests = requests.reduce((sum, m) => sum + m.value, 0);
    const totalErrors = errors.reduce((sum, m) => sum + m.value, 0);
    
    return (totalErrors / totalRequests) * 100;
  }
  
  /**
   * Calculate availability
   */
  private calculateAvailability(period: { start: number; end: number }): number {
    // Simplified calculation - in production would track actual uptime
    const errorRate = this.calculateErrorRate(period);
    return Math.max(0, 100 - errorRate);
  }
  
  /**
   * Collect resource metrics
   */
  private async collectResourceMetrics(
    period: { start: number; end: number }
  ): Promise<ResourceMetrics[]> {
    // Would collect from actual resource manager
    return [];
  }
  
  /**
   * Collect cache statistics
   */
  private async collectCacheStats(
    period: { start: number; end: number }
  ): Promise<CacheStats> {
    // Would collect from actual cache
    return {
      hits: 0,
      misses: 0,
      evictions: 0,
      hitRate: 0,
      size: 0,
      entries: 0,
      avgLatency: 0,
      p95Latency: 0,
      p99Latency: 0
    };
  }
  
  /**
   * Collect query statistics
   */
  private async collectQueryStats(
    period: { start: number; end: number }
  ): Promise<QueryStatistics[]> {
    // Would collect from actual query optimizer
    return [];
  }
  
  /**
   * Generate optimization recommendations
   */
  private generateRecommendations(
    period: { start: number; end: number }
  ): Optimization[] {
    const recommendations: Optimization[] = [];
    
    // Check cache hit rate
    const cacheMetrics = this.getMetricsInPeriod('cache_hit_rate', period);
    if (cacheMetrics.length > 0) {
      const avgHitRate = cacheMetrics.reduce((sum, m) => sum + m.value, 0) / cacheMetrics.length;
      if (avgHitRate < 70) {
        recommendations.push({
          id: 'cache-optimization',
          type: 'CACHE',
          priority: 'HIGH',
          title: 'Improve Cache Hit Rate',
          description: `Cache hit rate is ${avgHitRate.toFixed(1)}%, below optimal 70%`,
          impact: {
            performance: 30,
            cost: 2,
            risk: 'LOW'
          },
          automated: false
        });
      }
    }
    
    // Check query performance
    const queryLatencies = this.getMetricsInPeriod('query_latency', period);
    if (queryLatencies.length > 0) {
      const avgLatency = queryLatencies.reduce((sum, m) => sum + m.value, 0) / queryLatencies.length;
      if (avgLatency > 100) {
        recommendations.push({
          id: 'query-optimization',
          type: 'QUERY',
          priority: 'MEDIUM',
          title: 'Optimize Slow Queries',
          description: `Average query latency is ${avgLatency.toFixed(1)}ms`,
          impact: {
            performance: 20,
            cost: 4,
            risk: 'MEDIUM'
          },
          automated: true
        });
      }
    }
    
    // Check resource utilization
    const cpuMetrics = this.getMetricsInPeriod('cpu_usage', period);
    if (cpuMetrics.length > 0) {
      const avgCpu = cpuMetrics.reduce((sum, m) => sum + m.value, 0) / cpuMetrics.length;
      if (avgCpu > 80) {
        recommendations.push({
          id: 'resource-scaling',
          type: 'RESOURCE',
          priority: 'HIGH',
          title: 'Scale Resources',
          description: `CPU usage is ${avgCpu.toFixed(1)}%, consider scaling up`,
          impact: {
            performance: 40,
            cost: 10,
            risk: 'LOW'
          },
          automated: true
        });
      }
    }
    
    return recommendations;
  }
  
  /**
   * Calculate overall performance score
   */
  private calculatePerformanceScore(report: PerformanceReport): number {
    let score = 100;
    
    // Deduct for high latency
    if (report.metrics.p95Latency > 100) {
      score -= 10;
    }
    if (report.metrics.p99Latency > 200) {
      score -= 10;
    }
    
    // Deduct for low throughput
    if (report.metrics.throughput < 100) {
      score -= 15;
    }
    
    // Deduct for errors
    score -= Math.min(30, report.metrics.errorRate * 3);
    
    // Deduct for low availability
    score -= Math.min(20, (100 - report.metrics.availability));
    
    // Bonus for good cache performance
    if (report.cache.hitRate > 85) {
      score += 5;
    }
    
    return Math.max(0, Math.min(100, score));
  }
  
  /**
   * Get metrics in time period
   */
  private getMetricsInPeriod(
    name: string,
    period: { start: number; end: number }
  ): PerformanceMetric[] {
    const history = this.metricsHistory.get(name) ?? [];
    return history.filter(m => m.timestamp >= period.start && m.timestamp <= period.end);
  }
  
  /**
   * Clean old metrics
   */
  private cleanOldMetrics(name: string, history: PerformanceMetric[]): void {
    const cutoff = Date.now() - this.retentionPeriod;
    const cleaned = history.filter(m => m.timestamp > cutoff);
    
    if (cleaned.length < history.length) {
      this.metricsHistory.set(name, cleaned);
      this.logger.debug({
        metric: name,
        removed: history.length - cleaned.length
      }, 'Cleaned old metrics');
    }
  }
  
  /**
   * Start monitoring
   */
  private startMonitoring(): void {
    this.monitoringInterval = setInterval(() => {
      // Collect system metrics
      this.collectSystemMetrics();
      
      // Check optimization strategies
      this.checkOptimizationStrategies();
    }, this.collectionInterval);
    
    this.logger.info('Performance monitoring started');
  }
  
  /**
   * Collect system metrics
   */
  private collectSystemMetrics(): void {
    // Collect memory usage
    const memUsage = process.memoryUsage();
    this.recordMetric({
      name: 'memory_usage',
      type: MetricType.GAUGE,
      value: memUsage.heapUsed,
      unit: 'bytes',
      timestamp: Date.now(),
      tags: new Map([['type', 'heap']])
    });
    
    // Collect CPU usage (simplified)
    const cpuUsage = process.cpuUsage();
    this.recordMetric({
      name: 'cpu_usage',
      type: MetricType.GAUGE,
      value: (cpuUsage.user + cpuUsage.system) / 1000000, // Convert to seconds
      unit: 'seconds',
      timestamp: Date.now(),
      tags: new Map()
    });
  }
  
  /**
   * Check optimization strategies
   */
  private checkOptimizationStrategies(): void {
    for (const strategy of this.strategies) {
      if (!strategy.enabled) continue;
      
      // Check triggers
      for (const trigger of strategy.triggers) {
        const metrics = this.metricsHistory.get(trigger.metric) ?? [];
        if (metrics.length === 0) continue;
        
        const recent = metrics[metrics.length - 1];
        let triggered = false;
        
        switch (trigger.comparison) {
          case 'GT':
            triggered = recent.value > trigger.threshold;
            break;
          case 'LT':
            triggered = recent.value < trigger.threshold;
            break;
          // Add other comparisons as needed
        }
        
        if (triggered) {
          this.applyOptimizationStrategy(strategy, recent);
        }
      }
    }
  }
  
  /**
   * Apply optimization strategy
   */
  private applyOptimizationStrategy(
    strategy: OptimizationStrategy,
    metric: PerformanceMetric
  ): void {
    this.logger.info({
      strategy: strategy.name,
      metric: metric.name
    }, 'Applying optimization strategy');
    
    this.emit('optimization:applied', {
      event: PerformanceEvent.OPTIMIZATION_APPLIED,
      timestamp: Date.now(),
      source: 'PerformanceMonitor',
      details: {
        strategy: strategy.name,
        metric: metric.name,
        value: metric.value
      },
      severity: 'INFO'
    } as PerformanceEventData);
    
    // Execute strategy actions
    for (const action of strategy.actions) {
      action.execute({
        metrics: [metric],
        resources: [],
        cache: {} as CacheStats,
        timestamp: Date.now(),
        metadata: new Map()
      }).catch(err => {
        this.logger.error({ err, strategy: strategy.name }, 'Failed to execute optimization action');
      });
    }
  }
  
  /**
   * Stop monitoring
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = undefined;
    }
    this.logger.info('Performance monitoring stopped');
  }
  
  /**
   * Shutdown monitor
   */
  shutdown(): void {
    this.stopMonitoring();
    this.metricsHistory.clear();
    this.removeAllListeners();
    this.logger.info('Performance monitor shutdown');
  }
}

// ============================================================================
// Types
// ============================================================================

interface MonitorConfig {
  enabled?: boolean;
  thresholds?: PerformanceThreshold[];
  strategies?: OptimizationStrategy[];
}

// ============================================================================
// Exports
// ============================================================================

export function createPerformanceMonitor(
  config?: MonitorConfig
): PerformanceMonitor {
  return new PerformanceMonitor(config);
}

export default PerformanceMonitor;
