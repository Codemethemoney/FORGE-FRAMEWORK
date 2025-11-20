/**
 * @module @forge/tcode-core/utils/performance
 * @fileoverview Performance monitoring utilities for T-Code system
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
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
export declare class PerformanceMonitor {
    private metrics;
    private slaThresholds;
    private enabled;
    private maxMetricsPerOperation;
    private stats;
    constructor(config: {
        slaThresholds: SLAThresholds;
        enabled?: boolean;
        maxMetricsPerOperation?: number;
    });
    /**
     * Measure operation performance
     * @param operation - Operation name
     * @param fn - Function to measure
     * @returns Function result
     */
    measure<T>(operation: string, fn: () => Promise<T>): Promise<T>;
    /**
     * Start a manual measurement
     * @param operation - Operation name
     * @returns Measurement handle
     */
    start(operation: string): {
        end: (error?: Error) => void;
    };
    /**
     * Record a metric
     */
    private recordMetric;
    /**
     * Check SLA compliance
     */
    private checkSLA;
    /**
     * Get percentiles for an operation
     * @param operation - Operation name
     * @returns Percentile statistics
     */
    getPercentiles(operation?: string): Record<string, Percentiles> | Percentiles | null;
    /**
     * Calculate percentiles from metrics
     */
    private calculatePercentiles;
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
    };
    /**
     * Reset metrics
     */
    reset(): void;
    /**
     * Export metrics for analysis
     */
    exportMetrics(): Array<PerformanceMetric>;
    /**
     * Enable/disable monitoring
     */
    setEnabled(enabled: boolean): void;
    /**
     * Update SLA thresholds
     */
    updateSLAThresholds(thresholds: Partial<SLAThresholds>): void;
}
export {};
//# sourceMappingURL=performance.d.ts.map