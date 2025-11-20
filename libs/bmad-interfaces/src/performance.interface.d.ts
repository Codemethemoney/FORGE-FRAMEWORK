/**
 * @module @forge/bmad-interfaces/performance
 * @fileoverview Performance monitoring interface definitions
 * @description Interfaces for performance tracking in B-Mad system
 */
import { MetricType, PerformanceMetric } from './types';
/**
 * Interface for recording performance metrics
 */
export interface IPerformanceRecorder {
    /**
     * Record a performance metric
     * @param name - Metric name
     * @param value - Metric value
     * @param type - Type of metric
     * @param tags - Optional tags for categorization
     */
    recordMetric(name: string, value: number, type?: MetricType, tags?: Record<string, string>): void;
    /**
     * Record multiple metrics in a batch
     * @param metrics - Array of metrics to record
     */
    recordBatch?(metrics: Omit<PerformanceMetric, 'timestamp'>[]): void;
}
/**
 * Interface for performance monitoring capabilities
 */
export interface IPerformanceMonitor extends IPerformanceRecorder {
    /**
     * Start a timer for measuring duration
     * @param name - Timer name
     * @param tags - Optional tags
     * @returns Timer ID
     */
    startTimer?(name: string, tags?: Record<string, string>): string;
    /**
     * Stop a timer and record the duration
     * @param timerId - Timer to stop
     * @returns Duration in milliseconds
     */
    stopTimer?(timerId: string): number;
    /**
     * Get current performance metrics
     * @param name - Optional metric name filter
     * @param timeRange - Optional time range filter
     * @returns Array of metrics
     */
    getMetrics?(name?: string, timeRange?: {
        start: number;
        end: number;
    }): PerformanceMetric[];
    /**
     * Clear recorded metrics
     * @param before - Optional timestamp to clear metrics before
     * @returns Number of metrics cleared
     */
    clearMetrics?(before?: number): number;
    /**
     * Get aggregated statistics for a metric
     * @param name - Metric name
     * @param timeWindow - Time window in milliseconds
     * @returns Aggregated statistics
     */
    getStatistics?(name: string, timeWindow?: number): {
        count: number;
        min: number;
        max: number;
        mean: number;
        median: number;
        p95: number;
        p99: number;
    };
}
/**
 * Interface for performance degradation detection
 */
export interface IPerformanceDegradationDetector {
    /**
     * Check if performance has degraded
     * @param metric - Metric name to check
     * @param threshold - Threshold value
     * @param timeWindow - Time window to check
     * @returns True if degraded
     */
    isPerformanceDegraded(metric: string, threshold: number, timeWindow?: number): boolean;
    /**
     * Get current performance health status
     * @returns Health status object
     */
    getPerformanceHealth(): {
        healthy: boolean;
        degradedMetrics: string[];
        overallScore: number;
    };
}
//# sourceMappingURL=performance.interface.d.ts.map