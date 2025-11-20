/**
 * @fileoverview Task Monitoring Implementation
 * @module @forge/agent-tasks/monitoring
 * @version 1.0.0
 *
 * Comprehensive monitoring and metrics collection for task execution.
 */
import { TaskId, Task, TaskStatus, TaskMonitor, TaskMetrics, HealthStatus, PerformanceReport, TaskEventType, TaskEvent } from '../types';
interface MonitoringData {
    taskId: TaskId;
    task: Task;
    metrics: TaskMetrics;
    startTime: Date;
    endTime?: Date;
    status: TaskStatus;
    events: TaskEvent[];
    checkpoints: number;
    resourceSnapshots: ResourceSnapshot[];
}
interface ResourceSnapshot {
    timestamp: Date;
    cpuUsage: number;
    memoryUsage: number;
    diskIO: number;
    networkIO: number;
}
interface MetricsWindow {
    windowStart: Date;
    windowEnd: Date;
    taskCount: number;
    successCount: number;
    failureCount: number;
    totalLatency: number;
    latencies: number[];
    errorCounts: Map<string, number>;
}
/**
 * Comprehensive task monitoring with real-time metrics and health tracking
 */
export declare class AdvancedTaskMonitor implements TaskMonitor {
    private monitoringData;
    private eventEmitter;
    private metricsWindow;
    private historicalWindows;
    private samplingInterval;
    private samplingRate;
    private maxHistoricalWindows;
    private alertThresholds;
    constructor(samplingRate?: number, maxHistoricalWindows?: number);
    /**
     * Start monitoring a task
     */
    startMonitoring(task: Task): void;
    /**
     * Stop monitoring a task
     */
    stopMonitoring(taskId: TaskId): void;
    /**
     * Get metrics for a specific task
     */
    getMetrics(taskId: TaskId): TaskMetrics | undefined;
    /**
     * Get all metrics
     */
    getAllMetrics(): Map<TaskId, TaskMetrics>;
    /**
     * Get health status
     */
    getHealthStatus(): HealthStatus;
    /**
     * Get performance report
     */
    getPerformanceReport(period?: {
        start: Date;
        end: Date;
    }): PerformanceReport;
    /**
     * Update task metrics
     */
    updateMetrics(taskId: TaskId, metrics: Partial<TaskMetrics>): void;
    /**
     * Record task event
     */
    recordEvent(taskId: TaskId, type: TaskEventType, eventData?: any): void;
    /**
     * Record checkpoint
     */
    recordCheckpoint(taskId: TaskId, checkpoint: any): void;
    /**
     * Get task history
     */
    getTaskHistory(taskId: TaskId): MonitoringData | undefined;
    /**
     * Set alert threshold
     */
    setAlertThreshold(metric: keyof typeof this.alertThresholds, value: number): void;
    /**
     * Subscribe to monitoring events
     */
    on(event: string, listener: (...args: any[]) => void): void;
    /**
     * Unsubscribe from monitoring events
     */
    off(event: string, listener: (...args: any[]) => void): void;
    /**
     * Create new metrics window
     */
    private createNewWindow;
    /**
     * Update metrics window with task data
     */
    private updateMetricsWindow;
    /**
     * Start sampling interval
     */
    private startSampling;
    /**
     * Stop sampling interval
     */
    private stopSampling;
    /**
     * Sample current metrics
     */
    private sample;
    /**
     * Rotate metrics window
     */
    private rotateMetricsWindow;
    /**
     * Take resource snapshot
     */
    private takeResourceSnapshot;
    /**
     * Check if should take snapshot
     */
    private shouldTakeSnapshot;
    /**
     * Check for alerts
     */
    private checkAlerts;
    /**
     * Get recent windows
     */
    private getRecentWindows;
    /**
     * Get windows in period
     */
    private getWindowsInPeriod;
    /**
     * Calculate percentile
     */
    private calculatePercentile;
    /**
     * Calculate throughput
     */
    private calculateThroughput;
    /**
     * Calculate resource utilization
     */
    private calculateResourceUtilization;
    /**
     * Create empty report
     */
    private createEmptyReport;
    /**
     * Get current CPU usage
     */
    private getCurrentCpuUsage;
    /**
     * Get current memory usage
     */
    private getCurrentMemoryUsage;
    /**
     * Cleanup
     */
    destroy(): void;
}
export { MonitoringData, ResourceSnapshot, MetricsWindow };
//# sourceMappingURL=task-monitor.d.ts.map