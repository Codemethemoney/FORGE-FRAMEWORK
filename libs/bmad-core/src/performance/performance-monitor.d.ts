/**
 * B-Mad Performance Monitor
 * @module bmad-core/performance
 * @description High-performance metrics collection and monitoring
 */
import { EventEmitter } from 'events';
import { IEventEmitter, IPerformanceMonitor } from '@forge/bmad-interfaces';
/**
 * Performance metric types
 */
export declare enum MetricType {
    COUNTER = "counter",
    GAUGE = "gauge",
    HISTOGRAM = "histogram",
    SUMMARY = "summary"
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
export declare class PerformanceMonitor extends EventEmitter implements IPerformanceMonitor {
    private static instance;
    private metrics;
    private thresholds;
    private eventBus;
    private readonly maxMetricsPerName;
    private readonly aggregationInterval;
    private aggregationTimer;
    private startTime;
    private readonly defaultThresholds;
    private constructor();
    /**
     * Set event bus for event emission
     */
    setEventBus(eventBus: IEventEmitter): void;
    /**
     * Get singleton instance
     */
    static getInstance(): PerformanceMonitor;
    /**
     * Record a metric value
     */
    recordMetric(name: string, value: number, type?: MetricType, tags?: Record<string, string>): void;
    /**
     * Start timing operation
     */
    startTimer(operationName: string, tags?: Record<string, string>): () => void;
    /**
     * Increment counter
     */
    incrementCounter(name: string, value?: number, tags?: Record<string, string>): void;
    /**
     * Set gauge value
     */
    setGauge(name: string, value: number, tags?: Record<string, string>): void;
    /**
     * Get metrics by name
     */
    getMetrics(name: string, since?: number): PerformanceMetric[];
    /**
     * Get all metric names
     */
    getMetricNames(): string[];
    /**
     * Get aggregated metrics
     */
    getAggregatedMetrics(name: string, windowMs?: number): AggregatedMetrics | null;
    /**
     * Get system metrics
     */
    getSystemMetrics(): SystemMetrics;
    /**
     * Get performance report
     */
    generateReport(windowMs?: number): PerformanceReport;
    /**
     * Clear metrics
     */
    clearMetrics(name?: string): void;
    /**
     * Set threshold
     */
    setThreshold(threshold: PerformanceThreshold): void;
    /**
     * Remove threshold
     */
    removeThreshold(metric: string): void;
    /**
     * Setup default thresholds
     */
    private setupDefaultThresholds;
    /**
     * Check threshold
     */
    private checkThreshold;
    /**
     * Check if threshold is violated
     */
    private isThresholdViolated;
    /**
     * Handle threshold violation
     */
    private handleThresholdViolation;
    /**
     * Start aggregation timer
     */
    private startAggregation;
    /**
     * Stop aggregation timer
     */
    stopAggregation(): void;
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
//# sourceMappingURL=performance-monitor.d.ts.map