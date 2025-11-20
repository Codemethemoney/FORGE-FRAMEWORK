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
export declare class PerformanceMonitor {
    private metrics;
    private timers;
    private readonly maxMetricsPerKey;
    constructor(maxMetricsPerKey?: number);
    /**
     * Start a timer
     */
    startTimer(name: string): void;
    /**
     * Stop a timer and record the duration
     */
    stopTimer(name: string, tags?: Record<string, string>): number;
    /**
     * Record a metric
     */
    record(name: string, data: any): void;
    /**
     * Get statistics for a metric
     */
    getStats(name: string): PerformanceStats | null;
    /**
     * Get all metrics
     */
    getAllMetrics(): Map<string, PerformanceMetric[]>;
    /**
     * Get summary statistics
     */
    getSummary(): Record<string, PerformanceStats>;
    /**
     * Clear all metrics
     */
    clear(): void;
    /**
     * Clear specific metric
     */
    clearMetric(name: string): void;
    /**
     * Calculate percentile
     */
    private percentile;
    /**
     * Export metrics for analysis
     */
    export(): {
        metrics: Array<[string, PerformanceMetric[]]>;
        timestamp: number;
    };
    /**
     * Import metrics
     */
    import(data: {
        metrics: Array<[string, PerformanceMetric[]]>;
    }): void;
    /**
     * Get recent metrics
     */
    getRecent(name: string, duration?: number): PerformanceMetric[];
    /**
     * Monitor a function execution
     */
    monitor<T>(name: string, fn: () => Promise<T>, tags?: Record<string, string>): Promise<T>;
    /**
     * Create a report
     */
    generateReport(): string;
}
export {};
//# sourceMappingURL=performance-monitor.d.ts.map