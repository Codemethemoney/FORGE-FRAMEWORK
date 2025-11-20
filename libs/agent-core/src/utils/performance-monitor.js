"use strict";
/**
 * @fileoverview Performance Monitor for tracking agent metrics
 * @module @forge/agent-core/utils/performance-monitor
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PerformanceMonitor = void 0;
/**
 * Performance monitor for tracking latency and throughput metrics
 */
class PerformanceMonitor {
    latencyBuffer = [];
    maxBufferSize;
    throughputWindow = [];
    windowDuration;
    totalOperations = 0;
    totalDuration = 0;
    minLatency = Infinity;
    maxLatency = 0;
    constructor(options) {
        this.maxBufferSize = options?.maxBufferSize || 10000;
        this.windowDuration = options?.windowDuration || 60000; // 1 minute
    }
    /**
     * Record a latency measurement
     */
    recordLatency(duration) {
        this.latencyBuffer.push(duration);
        // Maintain buffer size
        while (this.latencyBuffer.length > this.maxBufferSize) {
            this.latencyBuffer.shift();
        }
        // Update statistics
        this.totalOperations++;
        this.totalDuration += duration;
        this.minLatency = Math.min(this.minLatency, duration);
        this.maxLatency = Math.max(this.maxLatency, duration);
    }
    /**
     * Record an operation for throughput tracking
     */
    recordOperation() {
        const now = Date.now();
        // Clean old entries
        this.cleanupThroughputWindow(now);
        // Add new entry
        const lastEntry = this.throughputWindow[this.throughputWindow.length - 1];
        if (lastEntry && now - lastEntry.timestamp < 1000) {
            lastEntry.count++;
        }
        else {
            this.throughputWindow.push({ timestamp: now, count: 1 });
        }
    }
    /**
     * Get latency metrics
     */
    getLatencyMetrics() {
        if (this.latencyBuffer.length === 0) {
            return {
                p50: 0,
                p90: 0,
                p95: 0,
                p99: 0,
                min: 0,
                max: 0,
                mean: 0,
            };
        }
        const sorted = [...this.latencyBuffer].sort((a, b) => a - b);
        const mean = this.totalDuration / this.totalOperations;
        return {
            p50: this.getPercentile(sorted, 50),
            p90: this.getPercentile(sorted, 90),
            p95: this.getPercentile(sorted, 95),
            p99: this.getPercentile(sorted, 99),
            min: this.minLatency === Infinity ? 0 : this.minLatency,
            max: this.maxLatency,
            mean: Math.round(mean * 100) / 100,
        };
    }
    /**
     * Get throughput (operations per second)
     */
    getThroughput() {
        const now = Date.now();
        this.cleanupThroughputWindow(now);
        const totalCount = this.throughputWindow.reduce((sum, entry) => sum + entry.count, 0);
        const windowSize = Math.min(this.windowDuration, now - (this.throughputWindow[0]?.timestamp || now));
        return windowSize > 0 ? (totalCount / (windowSize / 1000)) : 0;
    }
    /**
     * Get performance summary
     */
    getSummary() {
        return {
            latency: this.getLatencyMetrics(),
            throughput: this.getThroughput(),
            totalOperations: this.totalOperations,
            averageLatency: this.totalOperations > 0 ? this.totalDuration / this.totalOperations : 0,
            sampleSize: this.latencyBuffer.length,
        };
    }
    /**
     * Reset all metrics
     */
    reset() {
        this.latencyBuffer.length = 0;
        this.throughputWindow.length = 0;
        this.totalOperations = 0;
        this.totalDuration = 0;
        this.minLatency = Infinity;
        this.maxLatency = 0;
    }
    /**
     * Get a specific percentile value
     */
    getPercentile(sortedArray, percentile) {
        const index = Math.ceil((percentile / 100) * sortedArray.length) - 1;
        return sortedArray[Math.max(0, index)];
    }
    /**
     * Clean up old throughput window entries
     */
    cleanupThroughputWindow(now) {
        const cutoff = now - this.windowDuration;
        let i = 0;
        while (i < this.throughputWindow.length && this.throughputWindow[i].timestamp < cutoff) {
            i++;
        }
        if (i > 0) {
            this.throughputWindow.splice(0, i);
        }
    }
    /**
     * Get histogram data for visualization
     */
    getHistogram(buckets = 20) {
        if (this.latencyBuffer.length === 0) {
            return [];
        }
        const min = Math.min(...this.latencyBuffer);
        const max = Math.max(...this.latencyBuffer);
        const bucketSize = (max - min) / buckets;
        const histogram = [];
        for (let i = 0; i < buckets; i++) {
            const start = min + i * bucketSize;
            const end = start + bucketSize;
            const count = this.latencyBuffer.filter(v => v >= start && (i === buckets - 1 ? v <= end : v < end)).length;
            histogram.push({
                range: `${Math.round(start)}-${Math.round(end)}ms`,
                count,
            });
        }
        return histogram;
    }
}
exports.PerformanceMonitor = PerformanceMonitor;
//# sourceMappingURL=performance-monitor.js.map