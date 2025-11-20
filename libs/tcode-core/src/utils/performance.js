/**
 * @module @forge/tcode-core/utils/performance
 * @fileoverview Performance monitoring utilities for T-Code system
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { SLAViolationError } from '../errors';
/**
 * Performance monitor for tracking operation metrics
 */
export class PerformanceMonitor {
    metrics;
    slaThresholds;
    enabled;
    maxMetricsPerOperation;
    stats = {
        totalOperations: 0,
        slaViolations: 0,
        errors: 0
    };
    constructor(config) {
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
    async measure(operation, fn) {
        if (!this.enabled) {
            return fn();
        }
        const startTime = performance.now();
        const metric = {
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
        }
        catch (error) {
            metric.endTime = performance.now();
            metric.duration = metric.endTime - metric.startTime;
            metric.error = error;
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
    start(operation) {
        const startTime = performance.now();
        return {
            end: (error) => {
                if (!this.enabled)
                    return;
                const endTime = performance.now();
                const metric = {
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
                }
                else {
                    this.stats.errors++;
                }
            }
        };
    }
    /**
     * Record a metric
     */
    recordMetric(metric) {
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
    checkSLA(metric) {
        const threshold = this.slaThresholds[metric.operation];
        if (threshold && metric.duration > threshold) {
            this.stats.slaViolations++;
            console.warn(`[PerformanceMonitor] SLA violation: ${metric.operation} took ${metric.duration.toFixed(2)}ms (threshold: ${threshold}ms)`);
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
    getPercentiles(operation) {
        if (operation) {
            const metrics = this.metrics.get(operation);
            if (!metrics || metrics.length === 0) {
                return null;
            }
            return this.calculatePercentiles(metrics);
        }
        // Get percentiles for all operations
        const result = {};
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
    calculatePercentiles(metrics) {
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
        const percentile = (p) => {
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
    getStats() {
        const operations = {};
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
    reset() {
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
    exportMetrics() {
        const allMetrics = [];
        for (const metrics of this.metrics.values()) {
            allMetrics.push(...metrics);
        }
        return allMetrics;
    }
    /**
     * Enable/disable monitoring
     */
    setEnabled(enabled) {
        this.enabled = enabled;
    }
    /**
     * Update SLA thresholds
     */
    updateSLAThresholds(thresholds) {
        this.slaThresholds = { ...this.slaThresholds, ...thresholds };
    }
}
//# sourceMappingURL=performance.js.map