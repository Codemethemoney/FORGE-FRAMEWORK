/**
 * @fileoverview Performance Monitor for tracking agent metrics
 * @module @forge/agent-core/utils/performance-monitor
 * @version 1.0.0
 * @license MIT
 */
import { LatencyMetrics } from '../types';
/**
 * Performance monitor for tracking latency and throughput metrics
 */
export declare class PerformanceMonitor {
    private readonly latencyBuffer;
    private readonly maxBufferSize;
    private throughputWindow;
    private readonly windowDuration;
    private totalOperations;
    private totalDuration;
    private minLatency;
    private maxLatency;
    constructor(options?: {
        maxBufferSize?: number;
        windowDuration?: number;
    });
    /**
     * Record a latency measurement
     */
    recordLatency(duration: number): void;
    /**
     * Record an operation for throughput tracking
     */
    recordOperation(): void;
    /**
     * Get latency metrics
     */
    getLatencyMetrics(): LatencyMetrics;
    /**
     * Get throughput (operations per second)
     */
    getThroughput(): number;
    /**
     * Get performance summary
     */
    getSummary(): {
        latency: LatencyMetrics;
        throughput: number;
        totalOperations: number;
        averageLatency: number;
        sampleSize: number;
    };
    /**
     * Reset all metrics
     */
    reset(): void;
    /**
     * Get a specific percentile value
     */
    private getPercentile;
    /**
     * Clean up old throughput window entries
     */
    private cleanupThroughputWindow;
    /**
     * Get histogram data for visualization
     */
    getHistogram(buckets?: number): {
        range: string;
        count: number;
    }[];
}
//# sourceMappingURL=performance-monitor.d.ts.map