"use strict";
/**
 * @fileoverview Performance monitoring utility
 * @module @forge/bmad-mapper/utils
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PerformanceMonitor = void 0;
/**
 * Performance monitor for tracking metrics
 */
class PerformanceMonitor {
    constructor(maxMetricsPerKey = 1000) {
        this.metrics = new Map();
        this.timers = new Map();
        this.maxMetricsPerKey = maxMetricsPerKey;
    }
    /**
     * Start a timer
     */
    startTimer(name) {
        this.timers.set(name, Date.now());
    }
    /**
     * Stop a timer and record the duration
     */
    stopTimer(name, tags = {}) {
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
    record(name, data) {
        const metric = {
            name,
            value: typeof data === 'number' ? data : data.value || 0,
            timestamp: Date.now(),
            tags: typeof data === 'object' && data.value !== undefined ?
                (({ value, ...tags }) => tags)(data) : {}
        };
        if (!this.metrics.has(name)) {
            this.metrics.set(name, []);
        }
        const metrics = this.metrics.get(name);
        metrics.push(metric);
        // Enforce size limit
        if (metrics.length > this.maxMetricsPerKey) {
            metrics.shift();
        }
    }
    /**
     * Get statistics for a metric
     */
    getStats(name) {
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
    getAllMetrics() {
        return new Map(this.metrics);
    }
    /**
     * Get summary statistics
     */
    getSummary() {
        const summary = {};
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
    clear() {
        this.metrics.clear();
        this.timers.clear();
    }
    /**
     * Clear specific metric
     */
    clearMetric(name) {
        this.metrics.delete(name);
    }
    /**
     * Calculate percentile
     */
    percentile(sortedValues, p) {
        const index = Math.ceil((p / 100) * sortedValues.length) - 1;
        return sortedValues[Math.max(0, index)];
    }
    /**
     * Export metrics for analysis
     */
    export() {
        return {
            metrics: Array.from(this.metrics.entries()),
            timestamp: Date.now()
        };
    }
    /**
     * Import metrics
     */
    import(data) {
        for (const [name, metrics] of data.metrics) {
            this.metrics.set(name, metrics);
        }
    }
    /**
     * Get recent metrics
     */
    getRecent(name, duration = 60000) {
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
    async monitor(name, fn, tags = {}) {
        this.startTimer(name);
        try {
            const result = await fn();
            const duration = this.stopTimer(name, { ...tags, status: 'success' });
            this.record(`${name}.success`, 1);
            return result;
        }
        catch (error) {
            const duration = this.stopTimer(name, { ...tags, status: 'error' });
            this.record(`${name}.error`, 1);
            throw error;
        }
    }
    /**
     * Create a report
     */
    generateReport() {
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
exports.PerformanceMonitor = PerformanceMonitor;
//# sourceMappingURL=performance-monitor.js.map