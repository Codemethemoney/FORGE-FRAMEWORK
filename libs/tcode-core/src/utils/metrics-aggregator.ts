/**
 * @module @forge/tcode-core/utils/metrics-aggregator
 * @fileoverview Metrics aggregation for T-Code system analytics
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { 
  OperationMetrics, 
  MetricSummary, 
  LatencyMetrics, 
  DeduplicationMetrics 
} from '../types';

/**
 * Time series data point
 */
interface DataPoint {
  timestamp: number;
  value: number;
}

/**
 * Aggregation window
 */
interface AggregationWindow {
  start: number;
  end: number;
  count: number;
  sum: number;
  min: number;
  max: number;
  values: number[];
}

/**
 * Metrics aggregator for comprehensive analytics
 */
export class MetricsAggregator {
  private operationMetrics: Map<string, DataPoint[]>;
  private deduplicationData: Map<string, number>;
  private windows: Map<string, AggregationWindow[]>;
  private maxDataPoints = 10000;
  private windowSize = 60000; // 1 minute windows
  private maxWindows = 60; // Keep 1 hour of windows

  constructor() {
    this.operationMetrics = new Map();
    this.deduplicationData = new Map();
    this.windows = new Map();
  }

  /**
   * Record an operation metric
   */
  recordOperation(operation: string, size: number, latency?: number): void {
    const timestamp = Date.now();
    
    // Get or create metrics array for operation
    const metrics = this.operationMetrics.get(operation) || [];
    
    // Add data point
    metrics.push({ timestamp, value: latency || 0 });
    
    // Limit data points
    if (metrics.length > this.maxDataPoints) {
      metrics.shift();
    }
    
    this.operationMetrics.set(operation, metrics);

    // Update aggregation window
    this.updateWindow(operation, timestamp, latency || 0, size);
  }

  /**
   * Update aggregation window
   */
  private updateWindow(
    operation: string, 
    timestamp: number, 
    latency: number, 
    size: number
  ): void {
    const windowStart = Math.floor(timestamp / this.windowSize) * this.windowSize;
    const windows = this.windows.get(operation) || [];
    
    // Find or create current window
    let window = windows.find(w => w.start === windowStart);
    if (!window) {
      window = {
        start: windowStart,
        end: windowStart + this.windowSize,
        count: 0,
        sum: 0,
        min: Infinity,
        max: -Infinity,
        values: []
      };
      windows.push(window);
    }

    // Update window statistics
    window.count++;
    window.sum += latency;
    window.min = Math.min(window.min, latency);
    window.max = Math.max(window.max, latency);
    window.values.push(latency);

    // Clean old windows
    const cutoff = timestamp - (this.maxWindows * this.windowSize);
    const cleanedWindows = windows.filter(w => w.start > cutoff);
    
    this.windows.set(operation, cleanedWindows);
  }

  /**
   * Record deduplication event
   */
  recordDeduplication(hash: string): void {
    const count = this.deduplicationData.get(hash) || 0;
    this.deduplicationData.set(hash, count + 1);
  }

  /**
   * Get operation metrics
   */
  getOperationMetrics(): OperationMetrics {
    const metrics: OperationMetrics = {
      store: this.getMetricSummary('store'),
      retrieve: this.getMetricSummary('retrieve'),
      delete: this.getMetricSummary('delete'),
      index: this.getMetricSummary('index')
    };

    return metrics;
  }

  /**
   * Get metric summary for an operation
   */
  private getMetricSummary(operation: string): MetricSummary {
    const dataPoints = this.operationMetrics.get(operation) || [];
    const windows = this.windows.get(operation) || [];

    if (dataPoints.length === 0) {
      return {
        count: 0,
        bytes: 0,
        latency: this.getEmptyLatencyMetrics(),
        errors: 0
      };
    }

    // Calculate latency metrics
    const latencies = dataPoints.map(dp => dp.value).filter(v => v > 0);
    const latencyMetrics = this.calculateLatencyMetrics(latencies);

    // Calculate total from windows
    const totalCount = windows.reduce((sum, w) => sum + w.count, 0);
    const totalBytes = totalCount * 1000; // Approximate

    return {
      count: totalCount,
      bytes: totalBytes,
      latency: latencyMetrics,
      errors: 0 // Would track errors separately
    };
  }

  /**
   * Calculate latency metrics from values
   */
  private calculateLatencyMetrics(values: number[]): LatencyMetrics {
    if (values.length === 0) {
      return this.getEmptyLatencyMetrics();
    }

    const sorted = [...values].sort((a, b) => a - b);
    const sum = sorted.reduce((a, b) => a + b, 0);

    const percentile = (p: number): number => {
      const index = Math.ceil((p / 100) * sorted.length) - 1;
      return sorted[Math.max(0, Math.min(index, sorted.length - 1))];
    };

    return {
      min: sorted[0],
      max: sorted[sorted.length - 1],
      mean: sum / sorted.length,
      p50: percentile(50),
      p95: percentile(95),
      p99: percentile(99)
    };
  }

  /**
   * Get empty latency metrics
   */
  private getEmptyLatencyMetrics(): LatencyMetrics {
    return {
      min: 0,
      max: 0,
      mean: 0,
      p50: 0,
      p95: 0,
      p99: 0
    };
  }

  /**
   * Get deduplication metrics
   */
  getDeduplicationMetrics(): DeduplicationMetrics {
    const totalHashes = this.deduplicationData.size;
    let totalDuplicates = 0;
    let savedBytes = 0;

    for (const count of this.deduplicationData.values()) {
      if (count > 1) {
        totalDuplicates += count - 1;
        savedBytes += (count - 1) * 1000; // Approximate size
      }
    }

    const uniqueHashes = totalHashes;
    const ratio = totalHashes > 0 ? totalDuplicates / (totalHashes + totalDuplicates) : 0;

    return {
      totalHashes: totalHashes + totalDuplicates,
      uniqueHashes,
      duplicates: totalDuplicates,
      savedBytes,
      ratio
    };
  }

  /**
   * Get time series data for an operation
   */
  getTimeSeries(operation: string, duration: number = 3600000): DataPoint[] {
    const dataPoints = this.operationMetrics.get(operation) || [];
    const cutoff = Date.now() - duration;
    
    return dataPoints.filter(dp => dp.timestamp > cutoff);
  }

  /**
   * Get aggregated windows for an operation
   */
  getWindows(operation: string): AggregationWindow[] {
    return [...(this.windows.get(operation) || [])];
  }

  /**
   * Calculate moving average
   */
  getMovingAverage(operation: string, windowCount: number = 5): number {
    const windows = this.windows.get(operation) || [];
    const recentWindows = windows.slice(-windowCount);
    
    if (recentWindows.length === 0) {
      return 0;
    }

    const totalSum = recentWindows.reduce((sum, w) => sum + w.sum, 0);
    const totalCount = recentWindows.reduce((sum, w) => sum + w.count, 0);
    
    return totalCount > 0 ? totalSum / totalCount : 0;
  }

  /**
   * Get trend analysis
   */
  getTrend(operation: string): {
    trend: 'increasing' | 'decreasing' | 'stable';
    changeRate: number;
  } {
    const windows = this.windows.get(operation) || [];
    
    if (windows.length < 2) {
      return { trend: 'stable', changeRate: 0 };
    }

    const recentWindows = windows.slice(-10);
    const firstHalf = recentWindows.slice(0, Math.floor(recentWindows.length / 2));
    const secondHalf = recentWindows.slice(Math.floor(recentWindows.length / 2));

    const firstAvg = this.calculateWindowAverage(firstHalf);
    const secondAvg = this.calculateWindowAverage(secondHalf);

    const changeRate = secondAvg - firstAvg;
    const changePercent = firstAvg > 0 ? Math.abs(changeRate / firstAvg) : 0;

    let trend: 'increasing' | 'decreasing' | 'stable';
    if (changePercent < 0.1) {
      trend = 'stable';
    } else if (changeRate > 0) {
      trend = 'increasing';
    } else {
      trend = 'decreasing';
    }

    return { trend, changeRate };
  }

  /**
   * Calculate average from windows
   */
  private calculateWindowAverage(windows: AggregationWindow[]): number {
    if (windows.length === 0) return 0;
    
    const totalSum = windows.reduce((sum, w) => sum + w.sum, 0);
    const totalCount = windows.reduce((sum, w) => sum + w.count, 0);
    
    return totalCount > 0 ? totalSum / totalCount : 0;
  }

  /**
   * Get anomalies in metrics
   */
  getAnomalies(operation: string, threshold: number = 3): DataPoint[] {
    const dataPoints = this.operationMetrics.get(operation) || [];
    if (dataPoints.length < 10) return [];

    const values = dataPoints.map(dp => dp.value);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const stdDev = Math.sqrt(
      values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
    );

    const anomalies: DataPoint[] = [];
    for (const dp of dataPoints) {
      if (Math.abs(dp.value - mean) > threshold * stdDev) {
        anomalies.push(dp);
      }
    }

    return anomalies;
  }

  /**
   * Reset metrics
   */
  reset(): void {
    this.operationMetrics.clear();
    this.deduplicationData.clear();
    this.windows.clear();
  }

  /**
   * Export metrics for persistence
   */
  export(): {
    operations: Array<[string, DataPoint[]]>;
    deduplication: Array<[string, number]>;
    windows: Array<[string, AggregationWindow[]]>;
  } {
    return {
      operations: Array.from(this.operationMetrics.entries()),
      deduplication: Array.from(this.deduplicationData.entries()),
      windows: Array.from(this.windows.entries())
    };
  }

  /**
   * Import metrics from persistence
   */
  import(data: ReturnType<MetricsAggregator['export']>): void {
    this.operationMetrics = new Map(data.operations);
    this.deduplicationData = new Map(data.deduplication);
    this.windows = new Map(data.windows);
  }
}