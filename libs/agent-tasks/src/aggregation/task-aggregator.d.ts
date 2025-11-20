/**
 * @fileoverview Task Aggregation Implementation
 * @module @forge/agent-tasks/aggregation
 * @version 1.0.0
 *
 * Aggregates and analyzes task execution results with statistical analysis.
 */
import { TaskResult, TaskStatus, TaskAggregator, AggregatedResult, TaskStatistics, TaskReport, TaskId } from '../types';
/**
 * Calculate statistical metrics
 */
declare class StatisticsCalculator {
    /**
     * Calculate mean
     */
    static mean(values: number[]): number;
    /**
     * Calculate median
     */
    static median(values: number[]): number;
    /**
     * Calculate standard deviation
     */
    static standardDeviation(values: number[]): number;
    /**
     * Calculate percentile
     */
    static percentile(values: number[], percentile: number): number;
    /**
     * Calculate mode
     */
    static mode(values: any[]): any;
    /**
     * Calculate range
     */
    static range(values: number[]): number;
}
/**
 * Advanced task result aggregator with comprehensive analysis
 */
export declare class AdvancedTaskAggregator implements TaskAggregator {
    private reportIdCounter;
    constructor();
    /**
     * Aggregate task results
     */
    aggregate(results: TaskResult[]): Promise<AggregatedResult>;
    /**
     * Aggregate by status
     */
    aggregateByStatus(results: TaskResult[]): Map<TaskStatus, TaskResult[]>;
    /**
     * Aggregate by error
     */
    aggregateByError(results: TaskResult[]): Map<string, TaskResult[]>;
    /**
     * Calculate statistics
     */
    calculateStatistics(results: TaskResult[]): TaskStatistics;
    /**
     * Generate comprehensive report
     */
    generateReport(results: TaskResult[]): TaskReport;
    /**
     * Generate performance metrics
     */
    private generatePerformanceMetrics;
    /**
     * Generate recommendations
     */
    private generateRecommendations;
    /**
     * Create summary
     */
    private createSummary;
    /**
     * Calculate success rate
     */
    private calculateSuccessRate;
    /**
     * Create empty result
     */
    private createEmptyResult;
    /**
     * Create empty statistics
     */
    private createEmptyStatistics;
}
/**
 * Time-based aggregator for temporal analysis
 */
export declare class TimeBasedAggregator {
    /**
     * Aggregate by time window
     */
    aggregateByTimeWindow(results: TaskResult[], windowSize: number): Map<number, TaskResult[]>;
    /**
     * Calculate time series metrics
     */
    calculateTimeSeries(results: TaskResult[], windowSize: number): Array<{
        timestamp: Date;
        count: number;
        successRate: number;
        avgDuration: number;
    }>;
}
/**
 * Pattern-based aggregator for identifying trends
 */
export declare class PatternAggregator {
    /**
     * Find error patterns
     */
    findErrorPatterns(results: TaskResult[]): Array<{
        pattern: string;
        count: number;
        tasks: TaskId[];
        characteristics: any;
    }>;
    /**
     * Find performance patterns
     */
    findPerformancePatterns(results: TaskResult[]): {
        outliers: TaskResult[];
        clusters: Map<string, TaskResult[]>;
        trends: any[];
    };
    /**
     * Get error pattern key
     */
    private getErrorPattern;
    /**
     * Analyze error characteristics
     */
    private analyzeErrorCharacteristics;
    /**
     * Cluster by performance
     */
    private clusterByPerformance;
    /**
     * Identify trends
     */
    private identifyTrends;
}
export { StatisticsCalculator, TimeBasedAggregator, PatternAggregator };
//# sourceMappingURL=task-aggregator.d.ts.map