/**
 * @module @forge/tcode-core/utils/metrics-aggregator
 * @fileoverview Metrics aggregation for T-Code system analytics
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { OperationMetrics, DeduplicationMetrics } from '../types';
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
export declare class MetricsAggregator {
    private operationMetrics;
    private deduplicationData;
    private windows;
    private maxDataPoints;
    private windowSize;
    private maxWindows;
    constructor();
    /**
     * Record an operation metric
     */
    recordOperation(operation: string, size: number, latency?: number): void;
    /**
     * Update aggregation window
     */
    private updateWindow;
    /**
     * Record deduplication event
     */
    recordDeduplication(hash: string): void;
    /**
     * Get operation metrics
     */
    getOperationMetrics(): OperationMetrics;
    /**
     * Get metric summary for an operation
     */
    private getMetricSummary;
    /**
     * Calculate latency metrics from values
     */
    private calculateLatencyMetrics;
    /**
     * Get empty latency metrics
     */
    private getEmptyLatencyMetrics;
    /**
     * Get deduplication metrics
     */
    getDeduplicationMetrics(): DeduplicationMetrics;
    /**
     * Get time series data for an operation
     */
    getTimeSeries(operation: string, duration?: number): DataPoint[];
    /**
     * Get aggregated windows for an operation
     */
    getWindows(operation: string): AggregationWindow[];
    /**
     * Calculate moving average
     */
    getMovingAverage(operation: string, windowCount?: number): number;
    /**
     * Get trend analysis
     */
    getTrend(operation: string): {
        trend: 'increasing' | 'decreasing' | 'stable';
        changeRate: number;
    };
    /**
     * Calculate average from windows
     */
    private calculateWindowAverage;
    /**
     * Get anomalies in metrics
     */
    getAnomalies(operation: string, threshold?: number): DataPoint[];
    /**
     * Reset metrics
     */
    reset(): void;
    /**
     * Export metrics for persistence
     */
    export(): {
        operations: Array<[string, DataPoint[]]>;
        deduplication: Array<[string, number]>;
        windows: Array<[string, AggregationWindow[]]>;
    };
    /**
     * Import metrics from persistence
     */
    import(data: ReturnType<MetricsAggregator['export']>): void;
}
export {};
//# sourceMappingURL=metrics-aggregator.d.ts.map