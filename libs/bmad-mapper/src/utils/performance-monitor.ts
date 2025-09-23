/**
 * @fileoverview Performance monitoring utility
 * @module @forge/bmad-mapper/utils
 */

interface PerformanceMetric {
  name: string;
  value: number;
  timestamp: number;
  tags: Record<string, string>;
}

interface PerformanceStats {
  count: number;
  sum: number;
  min: number;
  max: number;
  avg: number;
  p50: number;
  p95: number;
  p99: number;
}

/**
 * Performance monitor for tracking metrics
 */
export class PerformanceMonitor {
  private metrics: Map<string, PerformanceMetric[]>;
  private timers: Map<string, number>;
  private readonly maxMetricsPerKey: number;

  constructor(maxMetricsPerKey: number = 1000) {
    this.metrics = new Map();
    this.timers = new Map();
    this.maxMetricsPerKey = maxMetricsPerKey;
  }

  /**
   * Start a timer
   */
  public startTimer(name: string): void {
    this.timers.set(name, Date.now());
  }

  /**
   * Stop a timer and record the duration
   */
  public stopTimer(name: string, tags: Record<string, string> = {}): number {
    const startTime = this.timers.get(name);
    if (!startTime) {
      throw new Error(`Timer ${name} not started`);
    }

    const duration = Date.now() - startTime;
    this.timers.delete(name);
    
    this.record(`${name}.duration`, { value: duration, ...tags });
    return duration;
  }

  /**
   * Record a metric
   */
  public record(name: string, data: any): void {
    const metric: PerformanceMetric = {
      name,
      value: typeof data === 'number' ? data : data.value || 0,
      timestamp: Date.now(),
      tags: typeof data === 'object' && data.value !== undefined ? 
        (({ value, ...tags }) => tags)(data) : {}
    };

    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }

    const metrics = this.metrics.get(name)!;
    metrics.push(metric);

    // Enforce size limit
    if (metrics.length > this.maxMetricsPerKey) {
      metrics.shift();
    }
  }

  /**
   * Get statistics for a metric
   */
  public getStats(name: string): PerformanceStats | null {
    const metrics = this.metrics.get(name);
    if (!metrics || metrics.length === 0) {
      return null;
    }

    const values = metrics.map(m => m.value).sort((a, b) => a - b);
    const sum = values.reduce((acc, val) => acc + val, 0);

    return {
      count: values.length,
      sum,
      min: values[0],
      max: values[values.length - 1],
      avg: sum / values.length,
      p50: this.percentile(values, 50),
      p95: this.percentile(values, 95),
      p99: this.percentile(values, 99)
    };
  }

  /**
   * Get all metrics
   */
  public getAllMetrics(): Map<string, PerformanceMetric[]> {
    return new Map(this.metrics);
  }

  /**
   * Get summary statistics
   */
  public getSummary(): Record<string, PerformanceStats> {
    const summary: Record<string, PerformanceStats> = {};

    for (const [name] of this.metrics) {
      const stats = this.getStats(name);
      if (stats) {
        summary[name] = stats;
      }
    }

    return summary;
  }

  /**
   * Clear all metrics
   */
  public clear(): void {
    this.metrics.clear();
    this.timers.clear();
  }

  /**
   * Clear specific metric
   */
  public clearMetric(name: string): void {
    this.metrics.delete(name);
  }

  /**
   * Calculate percentile
   */
  private percentile(sortedValues: number[], p: number): number {
    const index = Math.ceil((p / 100) * sortedValues.length) - 1;
    return sortedValues[Math.max(0, index)];
  }

  /**
   * Export metrics for analysis
   */
  public export(): {
    metrics: Array<[string, PerformanceMetric[]]>;
    timestamp: number;
  } {
    return {
      metrics: Array.from(this.metrics.entries()),
      timestamp: Date.now()
    };
  }

  /**
   * Import metrics
   */
  public import(data: {
    metrics: Array<[string, PerformanceMetric[]]>;
  }): void {
    for (const [name, metrics] of data.metrics) {
      this.metrics.set(name, metrics);
    }
  }

  /**
   * Get recent metrics
   */
  public getRecent(name: string, duration: number = 60000): PerformanceMetric[] {
    const metrics = this.metrics.get(name);
    if (!metrics) {
      return [];
    }

    const cutoff = Date.now() - duration;
    return metrics.filter(m => m.timestamp > cutoff);
  }

  /**
   * Monitor a function execution
   */
  public async monitor<T>(
    name: string,
    fn: () => Promise<T>,
    tags: Record<string, string> = {}
  ): Promise<T> {
    this.startTimer(name);
    
    try {
      const result = await fn();
      const duration = this.stopTimer(name, { ...tags, status: 'success' });
      
      this.record(`${name}.success`, 1);
      
      return result;
    } catch (error) {
      const duration = this.stopTimer(name, { ...tags, status: 'error' });
      
      this.record(`${name}.error`, 1);
      
      throw error;
    }
  }

  /**
   * Create a report
   */
  public generateReport(): string {
    const summary = this.getSummary();
    let report = '=== Performance Report ===\n\n';

    for (const [name, stats] of Object.entries(summary)) {
      report += `Metric: ${name}\n`;
      report += `  Count: ${stats.count}\n`;
      report += `  Avg: ${stats.avg.toFixed(2)}ms\n`;
      report += `  Min: ${stats.min.toFixed(2)}ms\n`;
      report += `  Max: ${stats.max.toFixed(2)}ms\n`;
      report += `  P50: ${stats.p50.toFixed(2)}ms\n`;
      report += `  P95: ${stats.p95.toFixed(2)}ms\n`;
      report += `  P99: ${stats.p99.toFixed(2)}ms\n`;
      report += '\n';
    }

    return report;
  }
}
