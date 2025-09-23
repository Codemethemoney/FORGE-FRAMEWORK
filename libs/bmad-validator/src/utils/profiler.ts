/**
 * @fileoverview Validation profiler for performance monitoring
 * @module @forge/bmad-validator/utils
 */

import { performance } from 'perf_hooks';

/**
 * Profile entry
 */
interface ProfileEntry {
  id: string;
  name: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  marks: Map<string, number>;
  measures: Array<{
    name: string;
    duration: number;
    start: string;
    end: string;
  }>;
  metadata?: Record<string, any>;
}

/**
 * Profiling statistics
 */
interface ProfilingStats {
  totalDuration: number;
  averageDuration: number;
  minDuration: number;
  maxDuration: number;
  count: number;
  percentiles: {
    p50: number;
    p75: number;
    p90: number;
    p95: number;
    p99: number;
  };
}

/**
 * Validation profiler for performance monitoring
 */
export class ValidationProfiler {
  private profiles: Map<string, ProfileEntry> = new Map();
  private historicalData: ProfileEntry[] = [];
  private enabled: boolean;
  private maxHistorySize = 1000;

  constructor(enabled = true) {
    this.enabled = enabled;
  }

  /**
   * Start profiling a validation
   */
  start(id: string, name = 'validation', metadata?: Record<string, any>): void {
    if (!this.enabled) return;

    const entry: ProfileEntry = {
      id,
      name,
      startTime: performance.now(),
      marks: new Map(),
      measures: [],
      metadata
    };

    this.profiles.set(id, entry);
    performance.mark(`${id}-start`);
  }

  /**
   * Mark a point in the validation
   */
  mark(id: string, markName: string): void {
    if (!this.enabled) return;

    const entry = this.profiles.get(id);
    if (!entry) return;

    const markId = `${id}-${markName}`;
    performance.mark(markId);
    entry.marks.set(markName, performance.now());
  }

  /**
   * Measure between two marks
   */
  measure(
    id: string,
    measureName: string,
    startMark: string,
    endMark?: string
  ): number | null {
    if (!this.enabled) return null;

    const entry = this.profiles.get(id);
    if (!entry) return null;

    const startMarkId = startMark === 'start' ? `${id}-start` : `${id}-${startMark}`;
    const endMarkId = endMark ? `${id}-${endMark}` : undefined;

    try {
      performance.measure(
        `${id}-${measureName}`,
        startMarkId,
        endMarkId
      );

      const measure = performance.getEntriesByName(`${id}-${measureName}`)[0];
      
      if (measure) {
        entry.measures.push({
          name: measureName,
          duration: measure.duration,
          start: startMark,
          end: endMark || 'now'
        });

        return measure.duration;
      }
    } catch (error) {
      console.error(`Failed to measure ${measureName}:`, error);
    }

    return null;
  }

  /**
   * Stop profiling and return results
   */
  stop(id: string): ProfileEntry | null {
    if (!this.enabled) return null;

    const entry = this.profiles.get(id);
    if (!entry) return null;

    entry.endTime = performance.now();
    entry.duration = entry.endTime - entry.startTime;

    performance.mark(`${id}-end`);
    performance.measure(`${id}-total`, `${id}-start`, `${id}-end`);

    // Add to historical data
    this.historicalData.push({ ...entry });
    if (this.historicalData.length > this.maxHistorySize) {
      this.historicalData.shift();
    }

    // Clean up
    this.profiles.delete(id);
    this.clearPerformanceEntries(id);

    return entry;
  }

  /**
   * Get profile entry without stopping
   */
  getProfile(id: string): ProfileEntry | null {
    if (!this.enabled) return null;
    
    const entry = this.profiles.get(id);
    if (!entry) return null;

    return {
      ...entry,
      duration: performance.now() - entry.startTime
    };
  }

  /**
   * Get all active profiles
   */
  getActiveProfiles(): ProfileEntry[] {
    if (!this.enabled) return [];
    return Array.from(this.profiles.values());
  }

  /**
   * Get statistics for a specific profile name
   */
  getStatistics(name?: string): ProfilingStats | null {
    const data = name
      ? this.historicalData.filter(e => e.name === name)
      : this.historicalData;

    if (data.length === 0) return null;

    const durations = data
      .map(e => e.duration)
      .filter((d): d is number => d !== undefined)
      .sort((a, b) => a - b);

    if (durations.length === 0) return null;

    const total = durations.reduce((sum, d) => sum + d, 0);
    const average = total / durations.length;

    return {
      totalDuration: total,
      averageDuration: average,
      minDuration: durations[0],
      maxDuration: durations[durations.length - 1],
      count: durations.length,
      percentiles: {
        p50: this.getPercentile(durations, 50),
        p75: this.getPercentile(durations, 75),
        p90: this.getPercentile(durations, 90),
        p95: this.getPercentile(durations, 95),
        p99: this.getPercentile(durations, 99)
      }
    };
  }

  /**
   * Get percentile value
   */
  private getPercentile(sortedArray: number[], percentile: number): number {
    const index = Math.ceil((percentile / 100) * sortedArray.length) - 1;
    return sortedArray[Math.max(0, index)];
  }

  /**
   * Clear performance entries for an ID
   */
  private clearPerformanceEntries(id: string): void {
    try {
      performance.clearMarks(`${id}-start`);
      performance.clearMarks(`${id}-end`);
      performance.clearMeasures(`${id}-total`);

      const entry = this.profiles.get(id);
      if (entry) {
        entry.marks.forEach((_, markName) => {
          performance.clearMarks(`${id}-${markName}`);
        });
        entry.measures.forEach(measure => {
          performance.clearMeasures(`${id}-${measure.name}`);
        });
      }
    } catch (error) {
      // Ignore errors in cleanup
    }
  }

  /**
   * Clear all profiling data
   */
  clear(): void {
    this.profiles.clear();
    this.historicalData = [];
    performance.clearMarks();
    performance.clearMeasures();
  }

  /**
   * Enable profiling
   */
  enable(): void {
    this.enabled = true;
  }

  /**
   * Disable profiling
   */
  disable(): void {
    this.enabled = false;
  }

  /**
   * Check if profiling is enabled
   */
  isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Export profiling data
   */
  export(): string {
    return JSON.stringify({
      active: Array.from(this.profiles.values()),
      historical: this.historicalData,
      statistics: this.getStatistics()
    }, null, 2);
  }

  /**
   * Generate performance report
   */
  generateReport(): string {
    const stats = this.getStatistics();
    if (!stats) return 'No profiling data available';

    const report = [
      '=== Validation Performance Report ===',
      '',
      `Total Validations: ${stats.count}`,
      `Total Duration: ${stats.totalDuration.toFixed(2)}ms`,
      `Average Duration: ${stats.averageDuration.toFixed(2)}ms`,
      `Min Duration: ${stats.minDuration.toFixed(2)}ms`,
      `Max Duration: ${stats.maxDuration.toFixed(2)}ms`,
      '',
      'Percentiles:',
      `  P50: ${stats.percentiles.p50.toFixed(2)}ms`,
      `  P75: ${stats.percentiles.p75.toFixed(2)}ms`,
      `  P90: ${stats.percentiles.p90.toFixed(2)}ms`,
      `  P95: ${stats.percentiles.p95.toFixed(2)}ms`,
      `  P99: ${stats.percentiles.p99.toFixed(2)}ms`,
      '',
      '==================================='
    ];

    return report.join('\n');
  }

  /**
   * Profile a function execution
   */
  async profileFunction<T>(
    name: string,
    fn: () => Promise<T> | T
  ): Promise<{ result: T; duration: number }> {
    const id = `fn-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    this.start(id, name);
    
    try {
      const result = await fn();
      const profile = this.stop(id);
      
      return {
        result,
        duration: profile?.duration || 0
      };
    } catch (error) {
      this.stop(id);
      throw error;
    }
  }

  /**
   * Create a profiling decorator
   */
  profile(name?: string) {
    return (
      target: any,
      propertyKey: string,
      descriptor: PropertyDescriptor
    ) => {
      const originalMethod = descriptor.value;
      const profileName = name || `${target.constructor.name}.${propertyKey}`;

      descriptor.value = async function (...args: any[]) {
        const profiler = (this as any).profiler as ValidationProfiler;
        
        if (!profiler || !profiler.enabled) {
          return originalMethod.apply(this, args);
        }

        return profiler.profileFunction(profileName, () =>
          originalMethod.apply(this, args)
        );
      };

      return descriptor;
    };
  }
}
