"use strict";
/**
 * @fileoverview Task Aggregation Implementation
 * @module @forge/agent-tasks/aggregation
 * @version 1.0.0
 *
 * Aggregates and analyzes task execution results with statistical analysis.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.StatisticsCalculator = exports.PatternAggregator = exports.TimeBasedAggregator = exports.AdvancedTaskAggregator = void 0;
const types_1 = require("../types");
// ============================================================================
// Statistical Functions
// ============================================================================
/**
 * Calculate statistical metrics
 */
class StatisticsCalculator {
    /**
     * Calculate mean
     */
    static mean(values) {
        if (values.length === 0)
            return 0;
        return values.reduce((sum, val) => sum + val, 0) / values.length;
    }
    /**
     * Calculate median
     */
    static median(values) {
        if (values.length === 0)
            return 0;
        const sorted = [...values].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        if (sorted.length % 2 === 0) {
            return (sorted[mid - 1] + sorted[mid]) / 2;
        }
        return sorted[mid];
    }
    /**
     * Calculate standard deviation
     */
    static standardDeviation(values) {
        if (values.length === 0)
            return 0;
        const avg = this.mean(values);
        const squaredDiffs = values.map(val => Math.pow(val - avg, 2));
        const variance = this.mean(squaredDiffs);
        return Math.sqrt(variance);
    }
    /**
     * Calculate percentile
     */
    static percentile(values, percentile) {
        if (values.length === 0)
            return 0;
        const sorted = [...values].sort((a, b) => a - b);
        const index = Math.ceil((percentile / 100) * sorted.length) - 1;
        return sorted[Math.max(0, index)];
    }
    /**
     * Calculate mode
     */
    static mode(values) {
        if (values.length === 0)
            return null;
        const frequency = new Map();
        let maxFreq = 0;
        let mode = values[0];
        for (const value of values) {
            const freq = (frequency.get(value) || 0) + 1;
            frequency.set(value, freq);
            if (freq > maxFreq) {
                maxFreq = freq;
                mode = value;
            }
        }
        return mode;
    }
    /**
     * Calculate range
     */
    static range(values) {
        if (values.length === 0)
            return 0;
        return Math.max(...values) - Math.min(...values);
    }
}
exports.StatisticsCalculator = StatisticsCalculator;
// ============================================================================
// Task Aggregator Implementation
// ============================================================================
/**
 * Advanced task result aggregator with comprehensive analysis
 */
class AdvancedTaskAggregator {
    reportIdCounter;
    constructor() {
        this.reportIdCounter = 0;
    }
    /**
     * Aggregate task results
     */
    async aggregate(results) {
        if (results.length === 0) {
            return this.createEmptyResult();
        }
        // Count statuses
        let successful = 0;
        let failed = 0;
        let cancelled = 0;
        const errors = [];
        const durations = [];
        for (const result of results) {
            // Count by status
            switch (result.status) {
                case types_1.TaskStatus.COMPLETED:
                    successful++;
                    break;
                case types_1.TaskStatus.FAILED:
                    failed++;
                    if (result.error) {
                        errors.push(result.error);
                    }
                    break;
                case types_1.TaskStatus.CANCELLED:
                    cancelled++;
                    break;
            }
            // Collect durations
            if (result.duration) {
                durations.push(result.duration);
            }
            else if (result.startedAt && result.completedAt) {
                const duration = result.completedAt.getTime() - result.startedAt.getTime();
                durations.push(duration);
            }
        }
        // Calculate duration statistics
        const averageDuration = StatisticsCalculator.mean(durations);
        const totalDuration = durations.reduce((sum, d) => sum + d, 0);
        // Create summary
        const summary = this.createSummary(results);
        return {
            totalTasks: results.length,
            successful,
            failed,
            cancelled,
            averageDuration,
            totalDuration,
            results,
            errors,
            summary
        };
    }
    /**
     * Aggregate by status
     */
    aggregateByStatus(results) {
        const grouped = new Map();
        for (const result of results) {
            const status = result.status;
            if (!grouped.has(status)) {
                grouped.set(status, []);
            }
            grouped.get(status).push(result);
        }
        return grouped;
    }
    /**
     * Aggregate by error
     */
    aggregateByError(results) {
        const grouped = new Map();
        for (const result of results) {
            if (result.error) {
                const errorCode = result.error.code;
                if (!grouped.has(errorCode)) {
                    grouped.set(errorCode, []);
                }
                grouped.get(errorCode).push(result);
            }
        }
        return grouped;
    }
    /**
     * Calculate statistics
     */
    calculateStatistics(results) {
        if (results.length === 0) {
            return this.createEmptyStatistics();
        }
        const durations = [];
        let successCount = 0;
        let failureCount = 0;
        for (const result of results) {
            // Count successes and failures
            if (result.status === types_1.TaskStatus.COMPLETED) {
                successCount++;
            }
            else if (result.status === types_1.TaskStatus.FAILED) {
                failureCount++;
            }
            // Collect durations
            if (result.duration) {
                durations.push(result.duration);
            }
            else if (result.startedAt && result.completedAt) {
                const duration = result.completedAt.getTime() - result.startedAt.getTime();
                durations.push(duration);
            }
        }
        // Calculate rates
        const count = results.length;
        const successRate = count > 0 ? successCount / count : 0;
        const failureRate = count > 0 ? failureCount / count : 0;
        // Calculate duration statistics
        const averageDuration = StatisticsCalculator.mean(durations);
        const medianDuration = StatisticsCalculator.median(durations);
        const minDuration = durations.length > 0 ? Math.min(...durations) : 0;
        const maxDuration = durations.length > 0 ? Math.max(...durations) : 0;
        const standardDeviation = StatisticsCalculator.standardDeviation(durations);
        // Calculate throughput (tasks per second)
        const totalDuration = durations.reduce((sum, d) => sum + d, 0);
        const throughput = totalDuration > 0 ? (count * 1000) / totalDuration : 0;
        return {
            count,
            successRate,
            failureRate,
            averageDuration,
            medianDuration,
            minDuration,
            maxDuration,
            standardDeviation,
            throughput
        };
    }
    /**
     * Generate comprehensive report
     */
    generateReport(results) {
        const reportId = `report-${++this.reportIdCounter}-${Date.now()}`;
        const now = new Date();
        // Find period
        let startDate = now;
        let endDate = now;
        for (const result of results) {
            if (result.startedAt && result.startedAt < startDate) {
                startDate = result.startedAt;
            }
            if (result.completedAt && result.completedAt > endDate) {
                endDate = result.completedAt;
            }
        }
        // Calculate statistics
        const statistics = this.calculateStatistics(results);
        // Group by status
        const tasksByStatus = {};
        for (const status of Object.values(types_1.TaskStatus)) {
            tasksByStatus[status] = 0;
        }
        for (const result of results) {
            tasksByStatus[result.status]++;
        }
        // Group by priority (would need task metadata for this)
        const tasksByPriority = {};
        for (const priority of Object.values(types_1.TaskPriority)) {
            tasksByPriority[priority] = 0;
        }
        // Group by type (would need task metadata for this)
        const tasksByType = {};
        for (const type of Object.values(types_1.TaskType)) {
            tasksByType[type] = 0;
        }
        // Find top errors
        const errorCounts = new Map();
        for (const result of results) {
            if (result.error) {
                const key = `${result.error.code}: ${result.error.message}`;
                if (!errorCounts.has(key)) {
                    errorCounts.set(key, { count: 0, tasks: [] });
                }
                const entry = errorCounts.get(key);
                entry.count++;
                entry.tasks.push(result.taskId);
            }
        }
        const topErrors = Array.from(errorCounts.entries())
            .sort((a, b) => b[1].count - a[1].count)
            .slice(0, 10)
            .map(([error, data]) => ({
            error,
            count: data.count,
            tasks: data.tasks
        }));
        // Generate performance metrics
        const performanceMetrics = this.generatePerformanceMetrics(results);
        // Generate recommendations
        const recommendations = this.generateRecommendations(statistics, topErrors, performanceMetrics);
        return {
            id: reportId,
            generatedAt: now,
            period: {
                start: startDate,
                end: endDate
            },
            statistics,
            tasksByStatus,
            tasksByPriority,
            tasksByType,
            topErrors,
            performanceMetrics,
            recommendations
        };
    }
    /**
     * Generate performance metrics
     */
    generatePerformanceMetrics(results) {
        const durations = [];
        const queueTimes = [];
        const retries = [];
        let totalCpu = 0;
        let totalMemory = 0;
        let metricsCount = 0;
        for (const result of results) {
            if (result.metrics) {
                durations.push(result.metrics.executionTime);
                if (result.metrics.queueTime) {
                    queueTimes.push(result.metrics.queueTime);
                }
                if (result.metrics.retries) {
                    retries.push(result.metrics.retries);
                }
                if (result.metrics.cpuUsage) {
                    totalCpu += result.metrics.cpuUsage;
                    metricsCount++;
                }
                if (result.metrics.memoryUsage) {
                    totalMemory += result.metrics.memoryUsage;
                }
            }
        }
        return {
            period: {
                start: new Date(Math.min(...results.map(r => r.startedAt?.getTime() || 0))),
                end: new Date(Math.max(...results.map(r => r.completedAt?.getTime() || 0)))
            },
            tasksProcessed: results.length,
            successRate: this.calculateSuccessRate(results),
            averageExecutionTime: StatisticsCalculator.mean(durations),
            p50Latency: StatisticsCalculator.percentile(durations, 50),
            p95Latency: StatisticsCalculator.percentile(durations, 95),
            p99Latency: StatisticsCalculator.percentile(durations, 99),
            averageQueueTime: StatisticsCalculator.mean(queueTimes),
            averageRetries: StatisticsCalculator.mean(retries),
            topErrors: [],
            resourceUtilization: {
                cpu: metricsCount > 0 ? totalCpu / metricsCount : 0,
                memory: totalMemory,
                disk: 0
            }
        };
    }
    /**
     * Generate recommendations
     */
    generateRecommendations(statistics, topErrors, performanceMetrics) {
        const recommendations = [];
        // Check success rate
        if (statistics.successRate < 0.95) {
            recommendations.push(`Success rate is ${(statistics.successRate * 100).toFixed(1)}%. ` +
                `Investigate failing tasks to improve reliability.`);
        }
        // Check performance
        if (statistics.averageDuration > 5000) {
            recommendations.push(`Average task duration is ${(statistics.averageDuration / 1000).toFixed(1)}s. ` +
                `Consider optimizing long-running tasks or increasing parallelization.`);
        }
        // Check variability
        if (statistics.standardDeviation > statistics.averageDuration * 0.5) {
            recommendations.push(`High variability in task durations detected. ` +
                `Consider investigating outliers and normalizing task complexity.`);
        }
        // Check errors
        if (topErrors.length > 0 && topErrors[0].count > 5) {
            recommendations.push(`Frequent error detected: "${topErrors[0].error}". ` +
                `This error occurred ${topErrors[0].count} times and should be investigated.`);
        }
        // Check throughput
        if (statistics.throughput < 1) {
            recommendations.push(`Low throughput detected (${statistics.throughput.toFixed(2)} tasks/second). ` +
                `Consider increasing concurrency or optimizing task execution.`);
        }
        // Check resource utilization
        if (performanceMetrics.resourceUtilization.cpu > 80) {
            recommendations.push(`High CPU utilization (${performanceMetrics.resourceUtilization.cpu.toFixed(1)}%). ` +
                `Consider scaling resources or optimizing CPU-intensive operations.`);
        }
        if (performanceMetrics.resourceUtilization.memory > 1024) {
            recommendations.push(`High memory usage (${(performanceMetrics.resourceUtilization.memory / 1024).toFixed(1)}GB). ` +
                `Consider optimizing memory usage or increasing available memory.`);
        }
        // Check queue time
        if (performanceMetrics.averageQueueTime > 1000) {
            recommendations.push(`High average queue time (${(performanceMetrics.averageQueueTime / 1000).toFixed(1)}s). ` +
                `Consider increasing worker capacity or optimizing task scheduling.`);
        }
        // Check retries
        if (performanceMetrics.averageRetries > 0.5) {
            recommendations.push(`High retry rate detected (average ${performanceMetrics.averageRetries.toFixed(1)} retries per task). ` +
                `Investigate causes of failures and consider adjusting retry policies.`);
        }
        // Add positive feedback if everything is good
        if (recommendations.length === 0) {
            recommendations.push(`System is performing well with ${(statistics.successRate * 100).toFixed(1)}% success rate ` +
                `and ${statistics.throughput.toFixed(2)} tasks/second throughput.`);
        }
        return recommendations;
    }
    /**
     * Create summary
     */
    createSummary(results) {
        const summary = {
            totalTasks: results.length,
            statuses: {},
            errors: {},
            timing: {
                earliest: null,
                latest: null,
                totalDuration: 0
            },
            metrics: {
                totalCpu: 0,
                totalMemory: 0,
                totalRetries: 0
            }
        };
        // Count statuses
        for (const result of results) {
            summary.statuses[result.status] = (summary.statuses[result.status] || 0) + 1;
            // Track timing
            if (result.startedAt) {
                if (!summary.timing.earliest || result.startedAt < summary.timing.earliest) {
                    summary.timing.earliest = result.startedAt;
                }
            }
            if (result.completedAt) {
                if (!summary.timing.latest || result.completedAt > summary.timing.latest) {
                    summary.timing.latest = result.completedAt;
                }
            }
            // Track errors
            if (result.error) {
                summary.errors[result.error.code] = (summary.errors[result.error.code] || 0) + 1;
            }
            // Track metrics
            if (result.metrics) {
                if (result.metrics.cpuUsage) {
                    summary.metrics.totalCpu += result.metrics.cpuUsage;
                }
                if (result.metrics.memoryUsage) {
                    summary.metrics.totalMemory += result.metrics.memoryUsage;
                }
                if (result.metrics.retries) {
                    summary.metrics.totalRetries += result.metrics.retries;
                }
                summary.timing.totalDuration += result.metrics.executionTime || 0;
            }
        }
        // Calculate derived metrics
        if (summary.timing.earliest && summary.timing.latest) {
            summary.timing.wallClockTime =
                summary.timing.latest.getTime() - summary.timing.earliest.getTime();
            summary.timing.efficiency = summary.timing.totalDuration > 0
                ? summary.timing.totalDuration / summary.timing.wallClockTime
                : 0;
        }
        return summary;
    }
    /**
     * Calculate success rate
     */
    calculateSuccessRate(results) {
        if (results.length === 0)
            return 0;
        const successful = results.filter(r => r.status === types_1.TaskStatus.COMPLETED).length;
        return successful / results.length;
    }
    /**
     * Create empty result
     */
    createEmptyResult() {
        return {
            totalTasks: 0,
            successful: 0,
            failed: 0,
            cancelled: 0,
            averageDuration: 0,
            totalDuration: 0,
            results: [],
            errors: [],
            summary: {}
        };
    }
    /**
     * Create empty statistics
     */
    createEmptyStatistics() {
        return {
            count: 0,
            successRate: 0,
            failureRate: 0,
            averageDuration: 0,
            medianDuration: 0,
            minDuration: 0,
            maxDuration: 0,
            standardDeviation: 0,
            throughput: 0
        };
    }
}
exports.AdvancedTaskAggregator = AdvancedTaskAggregator;
// ============================================================================
// Specialized Aggregators
// ============================================================================
/**
 * Time-based aggregator for temporal analysis
 */
class TimeBasedAggregator {
    /**
     * Aggregate by time window
     */
    aggregateByTimeWindow(results, windowSize // in milliseconds
    ) {
        const windows = new Map();
        for (const result of results) {
            if (result.startedAt) {
                const windowStart = Math.floor(result.startedAt.getTime() / windowSize) * windowSize;
                if (!windows.has(windowStart)) {
                    windows.set(windowStart, []);
                }
                windows.get(windowStart).push(result);
            }
        }
        return windows;
    }
    /**
     * Calculate time series metrics
     */
    calculateTimeSeries(results, windowSize) {
        const windows = this.aggregateByTimeWindow(results, windowSize);
        const timeSeries = [];
        for (const [windowStart, windowResults] of windows) {
            const successful = windowResults.filter(r => r.status === types_1.TaskStatus.COMPLETED).length;
            const durations = windowResults
                .map(r => r.duration || 0)
                .filter(d => d > 0);
            timeSeries.push({
                timestamp: new Date(windowStart),
                count: windowResults.length,
                successRate: windowResults.length > 0 ? successful / windowResults.length : 0,
                avgDuration: StatisticsCalculator.mean(durations)
            });
        }
        return timeSeries.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    }
}
exports.TimeBasedAggregator = TimeBasedAggregator;
/**
 * Pattern-based aggregator for identifying trends
 */
class PatternAggregator {
    /**
     * Find error patterns
     */
    findErrorPatterns(results) {
        const patterns = new Map();
        for (const result of results) {
            if (result.error) {
                const patternKey = this.getErrorPattern(result.error);
                if (!patterns.has(patternKey)) {
                    patterns.set(patternKey, {
                        count: 0,
                        tasks: [],
                        errors: []
                    });
                }
                const pattern = patterns.get(patternKey);
                pattern.count++;
                pattern.tasks.push(result.taskId);
                pattern.errors.push(result.error);
            }
        }
        return Array.from(patterns.entries()).map(([pattern, data]) => ({
            pattern,
            count: data.count,
            tasks: data.tasks,
            characteristics: this.analyzeErrorCharacteristics(data.errors)
        }));
    }
    /**
     * Find performance patterns
     */
    findPerformancePatterns(results) {
        const durations = results
            .map(r => ({
            result: r,
            duration: r.duration || 0
        }))
            .filter(d => d.duration > 0);
        // Find outliers
        const durValues = durations.map(d => d.duration);
        const mean = StatisticsCalculator.mean(durValues);
        const stdDev = StatisticsCalculator.standardDeviation(durValues);
        const outlierThreshold = mean + (2 * stdDev);
        const outliers = durations
            .filter(d => d.duration > outlierThreshold)
            .map(d => d.result);
        // Find clusters
        const clusters = this.clusterByPerformance(results);
        // Find trends
        const trends = this.identifyTrends(results);
        return {
            outliers,
            clusters,
            trends
        };
    }
    /**
     * Get error pattern key
     */
    getErrorPattern(error) {
        // Create pattern based on error code and message structure
        const messagePattern = error.message
            .replace(/\d+/g, 'N') // Replace numbers with N
            .replace(/[a-f0-9-]{36}/gi, 'UUID') // Replace UUIDs
            .replace(/\b\w+@\w+\.\w+\b/g, 'EMAIL'); // Replace emails
        return `${error.code}:${messagePattern}`;
    }
    /**
     * Analyze error characteristics
     */
    analyzeErrorCharacteristics(errors) {
        const retriable = errors.filter(e => e.retriable).length;
        const timestamps = errors.map(e => e.timestamp.getTime());
        return {
            totalCount: errors.length,
            retriableCount: retriable,
            retriableRate: errors.length > 0 ? retriable / errors.length : 0,
            timeSpan: timestamps.length > 0
                ? Math.max(...timestamps) - Math.min(...timestamps)
                : 0,
            frequency: timestamps.length > 1
                ? (timestamps.length * 1000 * 60) / (Math.max(...timestamps) - Math.min(...timestamps))
                : 0 // Errors per minute
        };
    }
    /**
     * Cluster by performance
     */
    clusterByPerformance(results) {
        const clusters = new Map();
        for (const result of results) {
            const duration = result.duration || 0;
            let cluster;
            if (duration < 100) {
                cluster = 'fast';
            }
            else if (duration < 1000) {
                cluster = 'normal';
            }
            else if (duration < 5000) {
                cluster = 'slow';
            }
            else {
                cluster = 'very-slow';
            }
            if (!clusters.has(cluster)) {
                clusters.set(cluster, []);
            }
            clusters.get(cluster).push(result);
        }
        return clusters;
    }
    /**
     * Identify trends
     */
    identifyTrends(results) {
        const trends = [];
        // Sort by time
        const sorted = results
            .filter(r => r.startedAt)
            .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
        if (sorted.length < 10) {
            return trends;
        }
        // Look for performance degradation
        const firstHalf = sorted.slice(0, Math.floor(sorted.length / 2));
        const secondHalf = sorted.slice(Math.floor(sorted.length / 2));
        const firstHalfAvg = StatisticsCalculator.mean(firstHalf.map(r => r.duration || 0).filter(d => d > 0));
        const secondHalfAvg = StatisticsCalculator.mean(secondHalf.map(r => r.duration || 0).filter(d => d > 0));
        if (secondHalfAvg > firstHalfAvg * 1.2) {
            trends.push({
                type: 'performance-degradation',
                description: 'Performance degraded over time',
                change: ((secondHalfAvg - firstHalfAvg) / firstHalfAvg) * 100,
                firstHalfAvg,
                secondHalfAvg
            });
        }
        // Look for error rate changes
        const firstHalfErrors = firstHalf.filter(r => r.status === types_1.TaskStatus.FAILED).length;
        const secondHalfErrors = secondHalf.filter(r => r.status === types_1.TaskStatus.FAILED).length;
        const firstHalfErrorRate = firstHalf.length > 0 ? firstHalfErrors / firstHalf.length : 0;
        const secondHalfErrorRate = secondHalf.length > 0 ? secondHalfErrors / secondHalf.length : 0;
        if (secondHalfErrorRate > firstHalfErrorRate * 1.5) {
            trends.push({
                type: 'error-rate-increase',
                description: 'Error rate increased over time',
                change: ((secondHalfErrorRate - firstHalfErrorRate) / (firstHalfErrorRate || 0.01)) * 100,
                firstHalfErrorRate,
                secondHalfErrorRate
            });
        }
        return trends;
    }
}
exports.PatternAggregator = PatternAggregator;
//# sourceMappingURL=task-aggregator.js.map