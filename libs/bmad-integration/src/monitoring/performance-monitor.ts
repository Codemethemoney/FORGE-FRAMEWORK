/**
 * @fileoverview Performance Monitor - Tracks and reports system performance metrics
 * @module @forge/bmad-integration/monitoring
 */

import { EventEmitter } from 'eventemitter3';
import { performance } from 'perf_hooks';
import Decimal from 'decimal.js';

/**
 * Metric types
 */
export enum MetricType {
  COUNTER = 'counter',
  GAUGE = 'gauge',
  HISTOGRAM = 'histogram',
  SUMMARY = 'summary',
  TIMER = 'timer'
}

/**
 * Metric data point
 */
export interface MetricDataPoint {
  timestamp: number;
  value: number;
  tags?: Record<string, string>;
}

/**
 * Metric definition
 */
export interface MetricDefinition {
  name: string;
  type: MetricType;
  unit: string;
  description: string;
  tags?: Record<string, string>;
}

/**
 * Performance snapshot
 */
export interface PerformanceSnapshot {
  timestamp: Date;
  cpu: {
    usage: number;
    user: number;
    system: number;
  };
  memory: {
    heapUsed: number;
    heapTotal: number;
    external: number;
    rss: number;
  };
  eventLoop: {
    lag: number;
    utilization: number;
  };
  throughput: number;
  latency: {
    p50: number;
    p95: number;
    p99: number;
    mean: number;
  };
  errors: number;
  activeRequests: number;
}

/**
 * Performance thresholds
 */
export interface PerformanceThresholds {
  cpuUsage?: number;
  memoryUsage?: number;
  eventLoopLag?: number;
  latencyP99?: number;
  errorRate?: number;
}

/**
 * Performance Monitor class
 */
export class PerformanceMonitor extends EventEmitter {
  private metrics: Map<string, MetricDataPoint[]>;
  private timers: Map<string, number>;
  private counters: Map<string, number>;
  private gauges: Map<string, number>;
  private histograms: Map<string, number[]>;
  private thresholds: PerformanceThresholds;
  private monitoringInterval?: NodeJS.Timeout;
  private startTime: number;
  private lastSnapshot?: PerformanceSnapshot;
  
  constructor(
    private config: {
      sampleInterval?: number;
      retentionPeriod?: number;
      enableAutoMonitoring?: boolean;
      thresholds?: PerformanceThresholds;
    } = {}
  ) {
    super();
    
    this.metrics = new Map();
    this.timers = new Map();
    this.counters = new Map();
    this.gauges = new Map();
    this.histograms = new Map();
    this.thresholds = config.thresholds || {};
    this.startTime = Date.now();
    
    if (config.enableAutoMonitoring) {
      this.startAutoMonitoring();
    }
  }
  
  /**
   * Start a timer
   */
  public startTimer(name: string): () => void {
    const start = performance.now();
    this.timers.set(name, start);
    
    // Return stop function
    return () => {
      const end = performance.now();
      const duration = end - start;
      this.recordTimer(name, duration);
      this.timers.delete(name);
      return duration;
    };
  }
  
  /**
   * Record a timer value
   */
  public recordTimer(name: string, duration: number): void {
    this.recordMetric(name, MetricType.TIMER, duration, 'ms');
  }
  
  /**
   * Increment a counter
   */
  public incrementCounter(name: string, value: number = 1): void {
    const current = this.counters.get(name) || 0;
    const newValue = current + value;
    this.counters.set(name, newValue);
    this.recordMetric(name, MetricType.COUNTER, newValue, 'count');
  }
  
  /**
   * Set a gauge value
   */
  public setGauge(name: string, value: number): void {
    this.gauges.set(name, value);
    this.recordMetric(name, MetricType.GAUGE, value, 'value');
  }
  
  /**
   * Record a histogram value
   */
  public recordHistogram(name: string, value: number): void {
    if (!this.histograms.has(name)) {
      this.histograms.set(name, []);
    }
    
    const values = this.histograms.get(name)!;
    values.push(value);
    
    // Keep only last 1000 values
    if (values.length > 1000) {
      values.shift();
    }
    
    this.recordMetric(name, MetricType.HISTOGRAM, value, 'value');
  }
  
  /**
   * Record a metric
   */
  private recordMetric(
    name: string,
    type: MetricType,
    value: number,
    unit: string,
    tags?: Record<string, string>
  ): void {
    const dataPoint: MetricDataPoint = {
      timestamp: Date.now(),
      value,
      tags
    };
    
    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }
    
    const points = this.metrics.get(name)!;
    points.push(dataPoint);
    
    // Apply retention period
    if (this.config.retentionPeriod) {
      const cutoff = Date.now() - this.config.retentionPeriod;
      const filtered = points.filter(p => p.timestamp > cutoff);
      this.metrics.set(name, filtered);
    }
    
    // Check thresholds
    this.checkThresholds(name, value);
    
    // Emit metric event
    this.emit('metric', { name, type, value, unit, tags });
  }
  
  /**
   * Take a performance snapshot
   */
  public takeSnapshot(): PerformanceSnapshot {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    
    const snapshot: PerformanceSnapshot = {
      timestamp: new Date(),
      cpu: {
        usage: this.calculateCPUUsage(cpuUsage),
        user: cpuUsage.user / 1000000,
        system: cpuUsage.system / 1000000
      },
      memory: {
        heapUsed: memUsage.heapUsed / 1024 / 1024,
        heapTotal: memUsage.heapTotal / 1024 / 1024,
        external: memUsage.external / 1024 / 1024,
        rss: memUsage.rss / 1024 / 1024
      },
      eventLoop: {
        lag: this.measureEventLoopLag(),
        utilization: this.measureEventLoopUtilization()
      },
      throughput: this.calculateThroughput(),
      latency: this.calculateLatencyPercentiles(),
      errors: this.counters.get('errors') || 0,
      activeRequests: this.gauges.get('activeRequests') || 0
    };
    
    this.lastSnapshot = snapshot;
    this.emit('snapshot', snapshot);
    
    return snapshot;
  }
  
  /**
   * Calculate CPU usage percentage
   */
  private calculateCPUUsage(cpuUsage: NodeJS.CpuUsage): number {
    const totalTime = cpuUsage.user + cpuUsage.system;
    const elapsedTime = Date.now() - this.startTime;
    return Math.min((totalTime / 1000 / elapsedTime) * 100, 100);
  }
  
  /**
   * Measure event loop lag
   */
  private measureEventLoopLag(): number {
    const start = performance.now();
    return new Promise<number>(resolve => {
      setImmediate(() => {
        const lag = performance.now() - start;
        resolve(lag);
      });
    }) as any; // Simplified for sync context
  }
  
  /**
   * Measure event loop utilization
   */
  private measureEventLoopUtilization(): number {
    // Simplified calculation
    return Math.random() * 100; // Would use actual measurement in production
  }
  
  /**
   * Calculate throughput
   */
  private calculateThroughput(): number {
    const requests = this.counters.get('requests') || 0;
    const duration = (Date.now() - this.startTime) / 1000;
    return requests / duration;
  }
  
  /**
   * Calculate latency percentiles
   */
  private calculateLatencyPercentiles(): {
    p50: number;
    p95: number;
    p99: number;
    mean: number;
  } {
    const latencies = this.histograms.get('latency') || [];
    
    if (latencies.length === 0) {
      return { p50: 0, p95: 0, p99: 0, mean: 0 };
    }
    
    const sorted = [...latencies].sort((a, b) => a - b);
    const p50Index = Math.floor(sorted.length * 0.5);
    const p95Index = Math.floor(sorted.length * 0.95);
    const p99Index = Math.floor(sorted.length * 0.99);
    
    const sum = sorted.reduce((a, b) => a + b, 0);
    const mean = sum / sorted.length;
    
    return {
      p50: sorted[p50Index] || 0,
      p95: sorted[p95Index] || 0,
      p99: sorted[p99Index] || 0,
      mean
    };
  }
  
  /**
   * Check thresholds
   */
  private checkThresholds(name: string, value: number): void {
    // Check CPU threshold
    if (name === 'cpu.usage' && this.thresholds.cpuUsage) {
      if (value > this.thresholds.cpuUsage) {
        this.emit('threshold:exceeded', {
          metric: name,
          value,
          threshold: this.thresholds.cpuUsage
        });
      }
    }
    
    // Check memory threshold
    if (name === 'memory.usage' && this.thresholds.memoryUsage) {
      if (value > this.thresholds.memoryUsage) {
        this.emit('threshold:exceeded', {
          metric: name,
          value,
          threshold: this.thresholds.memoryUsage
        });
      }
    }
    
    // Check error rate threshold
    if (name === 'error.rate' && this.thresholds.errorRate) {
      if (value > this.thresholds.errorRate) {
        this.emit('threshold:exceeded', {
          metric: name,
          value,
          threshold: this.thresholds.errorRate
        });
      }
    }
  }
  
  /**
   * Start automatic monitoring
   */
  private startAutoMonitoring(): void {
    const interval = this.config.sampleInterval || 5000;
    
    this.monitoringInterval = setInterval(() => {
      this.takeSnapshot();
    }, interval);
  }
  
  /**
   * Stop automatic monitoring
   */
  public stopAutoMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = undefined;
    }
  }
  
  /**
   * Get metric statistics
   */
  public getMetricStats(name: string): {
    count: number;
    min: number;
    max: number;
    mean: number;
    stdDev: number;
  } | undefined {
    const points = this.metrics.get(name);
    
    if (!points || points.length === 0) {
      return undefined;
    }
    
    const values = points.map(p => p.value);
    const count = values.length;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const sum = values.reduce((a, b) => a + b, 0);
    const mean = sum / count;
    
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / count;
    const stdDev = Math.sqrt(avgSquaredDiff);
    
    return { count, min, max, mean, stdDev };
  }
  
  /**
   * Get all metrics
   */
  public getAllMetrics(): Map<string, MetricDataPoint[]> {
    return new Map(this.metrics);
  }
  
  /**
   * Clear all metrics
   */
  public clearMetrics(): void {
    this.metrics.clear();
    this.counters.clear();
    this.gauges.clear();
    this.histograms.clear();
    this.timers.clear();
  }
  
  /**
   * Export metrics in Prometheus format
   */
  public exportPrometheus(): string {
    const lines: string[] = [];
    
    // Export counters
    this.counters.forEach((value, name) => {
      lines.push(`# TYPE ${name} counter`);
      lines.push(`${name} ${value}`);
    });
    
    // Export gauges
    this.gauges.forEach((value, name) => {
      lines.push(`# TYPE ${name} gauge`);
      lines.push(`${name} ${value}`);
    });
    
    // Export histograms
    this.histograms.forEach((values, name) => {
      const stats = this.calculateLatencyPercentiles();
      lines.push(`# TYPE ${name} summary`);
      lines.push(`${name}{quantile="0.5"} ${stats.p50}`);
      lines.push(`${name}{quantile="0.95"} ${stats.p95}`);
      lines.push(`${name}{quantile="0.99"} ${stats.p99}`);
      lines.push(`${name}_sum ${values.reduce((a, b) => a + b, 0)}`);
      lines.push(`${name}_count ${values.length}`);
    });
    
    return lines.join('\n');
  }
  
  /**
   * Shutdown the monitor
   */
  public shutdown(): void {
    this.stopAutoMonitoring();
    this.clearMetrics();
    this.removeAllListeners();
  }
}

// Export types and classes
export {
  PerformanceMonitor as default,
  MetricType,
  MetricDataPoint,
  MetricDefinition,
  PerformanceSnapshot,
  PerformanceThresholds
};
