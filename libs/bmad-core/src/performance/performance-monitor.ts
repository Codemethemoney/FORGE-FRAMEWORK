/**
 * B-Mad Performance Monitor
 * @module bmad-core/performance
 * @description High-performance metrics collection and monitoring
 */

import { EventEmitter } from 'events';
import { BMadEventType } from '../types/bmad.types';
import { IEventEmitter, IPerformanceMonitor, MetricType as InterfaceMetricType } from '@forge/bmad-interfaces';

/**
 * Performance metric types
 */
export enum MetricType {
  COUNTER = 'counter',
  GAUGE = 'gauge',
  HISTOGRAM = 'histogram',
  SUMMARY = 'summary'
}

/**
 * Performance metric
 */
export interface PerformanceMetric {
  name: string;
  type: MetricType;
  value: number;
  timestamp: number;
  tags?: Record<string, string>;
}

/**
 * Performance threshold configuration
 */
export interface PerformanceThreshold {
  metric: string;
  threshold: number;
  comparison: 'gt' | 'lt' | 'gte' | 'lte' | 'eq';
  action: 'warn' | 'error' | 'event';
}

/**
 * Aggregated metrics
 */
export interface AggregatedMetrics {
  metric: string;
  count: number;
  sum: number;
  min: number;
  max: number;
  avg: number;
  p50: number;
  p95: number;
  p99: number;
  stdDev: number;
}

/**
 * Performance monitor for B-Mad system
 */
export class PerformanceMonitor extends EventEmitter implements IPerformanceMonitor {
  private static instance: PerformanceMonitor;
  private metrics: Map<string, PerformanceMetric[]> = new Map();
  private thresholds: Map<string, PerformanceThreshold> = new Map();
  private eventBus: IEventEmitter | null = null;
  private readonly maxMetricsPerName = 10000;
  private readonly aggregationInterval = 60000; // 1 minute
  private aggregationTimer: NodeJS.Timeout | null = null;
  private startTime: number;

  private readonly defaultThresholds: PerformanceThreshold[] = [
    { metric: 'task_creation_ms', threshold: 10, comparison: 'gt', action: 'warn' },
    { metric: 'state_transition_ms', threshold: 5, comparison: 'gt', action: 'warn' },
    { metric: 'event_propagation_ms', threshold: 2, comparison: 'gt', action: 'warn' },
    { metric: 'memory_usage_mb', threshold: 50, comparison: 'gt', action: 'error' },
    { metric: 'recursion_depth', threshold: 10, comparison: 'gt', action: 'error' },
    { metric: 'circular_dependencies', threshold: 0, comparison: 'gt', action: 'error' }
  ];

  private constructor() {
    super();
    // Event bus will be injected
    this.startTime = Date.now();
    this.setupDefaultThresholds();
    this.startAggregation();
  }

  /**
   * Set event bus for event emission
   */
  setEventBus(eventBus: IEventEmitter): void {
    this.eventBus = eventBus;
  }

  /**
   * Get singleton instance
   */
  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor();
    }
    return PerformanceMonitor.instance;
  }

  /**
   * Record a metric value
   */
  recordMetric(
    name: string,
    value: number,
    type: MetricType = MetricType.GAUGE,
    tags?: Record<string, string>
  ): void {
    const metric: PerformanceMetric = {
      name,
      type,
      value,
      timestamp: Date.now(),
      tags
    };

    // Store metric
    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }
    
    const metricArray = this.metrics.get(name)!;
    metricArray.push(metric);

    // Maintain circular buffer
    if (metricArray.length > this.maxMetricsPerName) {
      metricArray.shift();
    }

    // Check thresholds
    this.checkThreshold(metric);

    // Emit metric event
    this.emit('metric', metric);
  }

  /**
   * Start timing operation
   */
  startTimer(operationName: string, tags?: Record<string, string>): () => void {
    const startTime = performance.now();
    
    return () => {
      const duration = performance.now() - startTime;
      this.recordMetric(`${operationName}_ms`, duration, MetricType.HISTOGRAM, tags);
    };
  }

  /**
   * Increment counter
   */
  incrementCounter(name: string, value: number = 1, tags?: Record<string, string>): void {
    this.recordMetric(name, value, MetricType.COUNTER, tags);
  }

  /**
   * Set gauge value
   */
  setGauge(name: string, value: number, tags?: Record<string, string>): void {
    this.recordMetric(name, value, MetricType.GAUGE, tags);
  }

  /**
   * Get metrics by name
   */
  getMetrics(name: string, since?: number): PerformanceMetric[] {
    const metrics = this.metrics.get(name) || [];
    
    if (since) {
      return metrics.filter(m => m.timestamp >= since);
    }
    
    return [...metrics];
  }

  /**
   * Get all metric names
   */
  getMetricNames(): string[] {
    return Array.from(this.metrics.keys());
  }

  /**
   * Get aggregated metrics
   */
  getAggregatedMetrics(name: string, windowMs: number = 60000): AggregatedMetrics | null {
    const since = Date.now() - windowMs;
    const metrics = this.getMetrics(name, since);
    
    if (metrics.length === 0) {
      return null;
    }

    const values = metrics.map(m => m.value).sort((a, b) => a - b);
    const sum = values.reduce((a, b) => a + b, 0);
    const avg = sum / values.length;
    
    // Calculate standard deviation
    const squareDiffs = values.map(v => Math.pow(v - avg, 2));
    const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / values.length;
    const stdDev = Math.sqrt(avgSquareDiff);
    
    // Calculate percentiles
    const percentile = (p: number): number => {
      const index = Math.ceil((p / 100) * values.length) - 1;
      return values[Math.max(0, index)];
    };

    return {
      metric: name,
      count: values.length,
      sum,
      min: values[0],
      max: values[values.length - 1],
      avg,
      p50: percentile(50),
      p95: percentile(95),
      p99: percentile(99),
      stdDev
    };
  }

  /**
   * Get system metrics
   */
  getSystemMetrics(): SystemMetrics {
    const memUsage = process.memoryUsage();
    const uptime = Date.now() - this.startTime;
    
    return {
      uptimeMs: uptime,
      memoryUsageMB: {
        rss: memUsage.rss / 1024 / 1024,
        heapTotal: memUsage.heapTotal / 1024 / 1024,
        heapUsed: memUsage.heapUsed / 1024 / 1024,
        external: memUsage.external / 1024 / 1024
      },
      cpuUsage: process.cpuUsage(),
      eventLoopLag: 0 // Would need additional monitoring
    };
  }

  /**
   * Get performance report
   */
  generateReport(windowMs: number = 300000): PerformanceReport {
    const metricNames = this.getMetricNames();
    const aggregatedMetrics: AggregatedMetrics[] = [];
    const violations: ThresholdViolation[] = [];
    
    metricNames.forEach(name => {
      const agg = this.getAggregatedMetrics(name, windowMs);
      if (agg) {
        aggregatedMetrics.push(agg);
        
        // Check for threshold violations
        const threshold = this.thresholds.get(name);
        if (threshold && this.isThresholdViolated(agg.avg, threshold)) {
          violations.push({
            metric: name,
            value: agg.avg,
            threshold: threshold.threshold,
            comparison: threshold.comparison,
            severity: threshold.action === 'error' ? 'high' : 'medium'
          });
        }
      }
    });

    return {
      timestamp: Date.now(),
      windowMs,
      systemMetrics: this.getSystemMetrics(),
      aggregatedMetrics,
      violations,
      summary: {
        totalMetrics: metricNames.length,
        totalDataPoints: Array.from(this.metrics.values()).reduce((sum, arr) => sum + arr.length, 0),
        violations: violations.length,
        health: violations.length === 0 ? 'healthy' : 
                violations.some(v => v.severity === 'high') ? 'critical' : 'warning'
      }
    };
  }

  /**
   * Clear metrics
   */
  clearMetrics(name?: string): void {
    if (name) {
      this.metrics.delete(name);
    } else {
      this.metrics.clear();
    }
  }

  /**
   * Set threshold
   */
  setThreshold(threshold: PerformanceThreshold): void {
    this.thresholds.set(threshold.metric, threshold);
  }

  /**
   * Remove threshold
   */
  removeThreshold(metric: string): void {
    this.thresholds.delete(metric);
  }

  /**
   * Setup default thresholds
   */
  private setupDefaultThresholds(): void {
    this.defaultThresholds.forEach(threshold => {
      this.setThreshold(threshold);
    });
  }

  /**
   * Check threshold
   */
  private checkThreshold(metric: PerformanceMetric): void {
    const threshold = this.thresholds.get(metric.name);
    
    if (!threshold) {
      return;
    }

    if (this.isThresholdViolated(metric.value, threshold)) {
      this.handleThresholdViolation(metric, threshold);
    }
  }

  /**
   * Check if threshold is violated
   */
  private isThresholdViolated(value: number, threshold: PerformanceThreshold): boolean {
    switch (threshold.comparison) {
      case 'gt': return value > threshold.threshold;
      case 'lt': return value < threshold.threshold;
      case 'gte': return value >= threshold.threshold;
      case 'lte': return value <= threshold.threshold;
      case 'eq': return value === threshold.threshold;
      default: return false;
    }
  }

  /**
   * Handle threshold violation
   */
  private handleThresholdViolation(metric: PerformanceMetric, threshold: PerformanceThreshold): void {
    const message = `Performance threshold violated: ${metric.name} = ${metric.value} ${threshold.comparison} ${threshold.threshold}`;
    
    switch (threshold.action) {
      case 'warn':
        console.warn(message);
        break;
      case 'error':
        console.error(message);
        break;
      case 'event':
        this.eventBus?.emitEvent(
          BMadEventType.PERFORMANCE_DEGRADED,
          'PerformanceMonitor',
          {
            metric: metric.name,
            value: metric.value,
            threshold: threshold.threshold,
            comparison: threshold.comparison
          }
        );
        break;
    }

    this.emit('threshold-violation', { metric, threshold });
  }

  /**
   * Start aggregation timer
   */
  private startAggregation(): void {
    this.aggregationTimer = setInterval(() => {
      const report = this.generateReport(this.aggregationInterval);
      this.emit('aggregation', report);
      
      // Clean old metrics
      const cutoff = Date.now() - this.aggregationInterval * 10; // Keep 10 intervals
      this.metrics.forEach((metricArray, name) => {
        const filtered = metricArray.filter(m => m.timestamp > cutoff);
        if (filtered.length !== metricArray.length) {
          this.metrics.set(name, filtered);
        }
      });
    }, this.aggregationInterval);
  }

  /**
   * Stop aggregation timer
   */
  stopAggregation(): void {
    if (this.aggregationTimer) {
      clearInterval(this.aggregationTimer);
      this.aggregationTimer = null;
    }
  }
}

/**
 * System metrics
 */
export interface SystemMetrics {
  uptimeMs: number;
  memoryUsageMB: {
    rss: number;
    heapTotal: number;
    heapUsed: number;
    external: number;
  };
  cpuUsage: NodeJS.CpuUsage;
  eventLoopLag: number;
}

/**
 * Threshold violation
 */
export interface ThresholdViolation {
  metric: string;
  value: number;
  threshold: number;
  comparison: string;
  severity: 'low' | 'medium' | 'high';
}

/**
 * Performance report
 */
export interface PerformanceReport {
  timestamp: number;
  windowMs: number;
  systemMetrics: SystemMetrics;
  aggregatedMetrics: AggregatedMetrics[];
  violations: ThresholdViolation[];
  summary: {
    totalMetrics: number;
    totalDataPoints: number;
    violations: number;
    health: 'healthy' | 'warning' | 'critical';
  };
}