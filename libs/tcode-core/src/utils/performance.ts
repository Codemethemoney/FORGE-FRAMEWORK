/**
 * @module @forge/tcode-core/utils/performance
 * @fileoverview Performance monitoring utilities for T-Code system
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { SLAViolationError } from '../errors';

/**
 * Performance metric
 */
interface PerformanceMetric {
  operation: string;
  startTime: number;
  endTime: number;
  duration: number;
  success: boolean;
  error?: Error;
}

/**
 * SLA thresholds for operations (in milliseconds)
 */
interface SLAThresholds {
  hash: number;
  store: number;
  retrieve: number;
  index: number;
  [key: string]: number;
}

/**
 * Percentile calculation result
 */
interface Percentiles {
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  p99: number;
  p999: number;
  min: number;
  max: number;
  mean: number;
}

/**
 * Performance monitor for tracking operation metrics
 */
export class PerformanceMonitor {
  private metrics: Map<string, PerformanceMetric[]>;
  private slaThresholds: SLAThresholds;
  private enabled: boolean;
  private maxMetricsPerOperation: number;
  private stats = {
    totalOperations: 0,
    slaViolations: 0,
    errors: 0
  };

  constructor(config: {
    slaThresholds: SLAThresholds;
    enabled?: boolean;
    maxMetricsPerOperation?: number;
  }) {
    this.metrics = new Map();
    this.slaThresholds = config.slaThresholds;
    this.enabled = config.enabled ?? true;
    this.maxMetricsPerOperation = config.maxMetricsPerOperation ?? 10000;
  }

  /**
   * Measure operation performance
   * @param operation - Operation name
   * @param fn - Function to measure
   * @returns Function result
   */
  async measure<T>(
    operation: string,
    fn: () => Promise<T>
  ): Promise<T> {
    if (!this.enabled) {
      return fn();
    }

    const startTime = performance.now();
    const metric: PerformanceMetric = {
      operation,
      startTime,
      endTime: 0,
      duration: 0,
      success: false
    };

    try {
      const result = await fn();
      
      metric.endTime = performance.now();
      metric.duration = metric.endTime - metric.startTime;
      metric.success = true;

      this.recordMetric(metric);
      this.checkSLA(metric);

      return result;

    } catch (error) {
      metric.endTime = performance.now();
      metric.duration = metric.endTime - metric.startTime;
      metric.error = error as Error;

      this.recordMetric(metric);
      this.stats.errors++;

      throw error;
    }
  }

  /**
   * Start a manual measurement
   * @param operation - Operation name
   * @returns Measurement handle
   */
  start(operation: string): {
    end: (error?: Error) => void;
  } {
    const startTime = performance.now();

    return {
      end: (error?: Error) => {
        if (!this.enabled) return;

        const endTime = performance.now();
        const metric: PerformanceMetric = {
          operation,
          startTime,
          endTime,
          duration: endTime - startTime,
          success: !error,
          error
        };

        this.recordMetric(metric);
        if (!error) {
          this.checkSLA(metric);
        } else {
          this.stats.errors++;
        }
      }
    };
  }

  /**
   * Record a metric
   */
  private recordMetric(metric: PerformanceMetric): void {
    const operationMetrics = this.metrics.get(metric.operation) || [];
    
    // Add new metric
    operationMetrics.push(metric);

    // Limit stored metrics
    if (operationMetrics.length > this.maxMetricsPerOperation) {
      operationMetrics.shift();
    }

    this.metrics.set(metric.operation, operationMetrics);
    this.stats.totalOperations++;
  }

  /**
   * Check SLA compliance
   */
  private checkSLA(metric: PerformanceMetric): void {
    const threshold = this.slaThresholds[metric.operation];
    if (threshold && metric.duration > threshold) {
      this.stats.slaViolations++;
      
      console.warn(
        `[PerformanceMonitor] SLA violation: ${metric.operation} took ${metric.duration.toFixed(2)}ms (threshold: ${threshold}ms)`
      );

      // Optionally throw error for critical violations
      if (metric.duration > threshold * 2) {
        throw new SLAViolationError(metric.operation, threshold, metric.duration);
      }
    }
  }

  /**
   * Get percentiles for an operation
   * @param operation - Operation name
   * @returns Percentile statistics
   */
  getPercentiles(operation?: string): Record<string, Percentiles> | Percentiles | null {
    if (operation) {
      const metrics = this.metrics.get(operation);
      if (!metrics || metrics.length === 0) {
        return null;
      }
      return this.calculatePercentiles(metrics);
    }

    // Get percentiles for all operations
    const result: Record<string, Percentiles> = {};
    for (const [op, metrics] of this.metrics) {
      if (metrics.length > 0) {
        result[op] = this.calculatePercentiles(metrics);
      }
    }
    return result;
  }

  /**
   * Calculate percentiles from metrics
   */
  private calculatePercentiles(metrics: PerformanceMetric[]): Percentiles {
    const durations = metrics
      .filter(m => m.success)
      .map(m => m.duration)
      .sort((a, b) => a - b);

    if (durations.length === 0) {
      return {
        p50: 0,
        p75: 0,
        p90: 0,
        p95: 0,
        p99: 0,
        p999: 0,
        min: 0,
        max: 0,
        mean: 0
      };
    }

    const percentile = (p: number): number => {
      const index = Math.ceil((p / 100) * durations.length) - 1;
      return durations[Math.max(0, Math.min(index, durations.length - 1))];
    };

    const sum = durations.reduce((a, b) => a + b, 0);

    return {
      p50: percentile(50),
      p75: percentile(75),
      p90: percentile(90),
      p95: percentile(95),
      p99: percentile(99),
      p999: percentile(99.9),
      min: durations[0],
      max: durations[durations.length - 1],
      mean: sum / durations.length
    };
  }

  /**
   * Get operation statistics
   */
  getStats(): {
    operations: Record<string, {
      count: number;
      errors: number;
      successRate: number;
      averageDuration: number;
    }>;
    overall: {
      totalOperations: number;
      slaViolations: number;
      slaCompliance: number;
      errors: number;
    };
  } {
    const operations: Record<string, any> = {};

    for (const [op, metrics] of this.metrics) {
      const successful = metrics.filter(m => m.success);
      const failed = metrics.filter(m => !m.success);
      const totalDuration = successful.reduce((sum, m) => sum + m.duration, 0);

      operations[op] = {
        count: metrics.length,
        errors: failed.length,
        successRate: metrics.length > 0 ? successful.length / metrics.length : 0,
        averageDuration: successful.length > 0 ? totalDuration / successful.length : 0
      };
    }

    return {
      operations,
      overall: {
        totalOperations: this.stats.totalOperations,
        slaViolations: this.stats.slaViolations,
        slaCompliance: this.stats.totalOperations > 0
          ? 1 - (this.stats.slaViolations / this.stats.totalOperations)
          : 1,
        errors: this.stats.errors
      }
    };
  }

  /**
   * Reset metrics
   */
  reset(): void {
    this.metrics.clear();
    this.stats = {
      totalOperations: 0,
      slaViolations: 0,
      errors: 0
    };
  }

  /**
   * Export metrics for analysis
   */
  exportMetrics(): Array<PerformanceMetric> {
    const allMetrics: PerformanceMetric[] = [];
    for (const metrics of this.metrics.values()) {
      allMetrics.push(...metrics);
    }
    return allMetrics;
  }

  /**
   * Enable/disable monitoring
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Update SLA thresholds
   */
  updateSLAThresholds(thresholds: Partial<SLAThresholds>): void {
    this.slaThresholds = { ...this.slaThresholds, ...thresholds };
  }
}