/**
 * @fileoverview Task Monitoring Implementation
 * @module @forge/agent-tasks/monitoring
 * @version 1.0.0
 * 
 * Comprehensive monitoring and metrics collection for task execution.
 */

import { EventEmitter } from 'events';
import {
  TaskId,
  Task,
  TaskStatus,
  TaskMonitor,
  TaskMetrics,
  HealthStatus,
  PerformanceReport,
  TaskEventType,
  TaskEvent,
  TaskResult
} from '../types';

// ============================================================================
// Monitoring Data Structures
// ============================================================================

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

// ============================================================================
// Task Monitor Implementation
// ============================================================================

/**
 * Comprehensive task monitoring with real-time metrics and health tracking
 */
export class AdvancedTaskMonitor implements TaskMonitor {
  private monitoringData: Map<TaskId, MonitoringData>;
  private eventEmitter: EventEmitter;
  private metricsWindow: MetricsWindow;
  private historicalWindows: MetricsWindow[];
  private samplingInterval: NodeJS.Timeout | null;
  private samplingRate: number;
  private maxHistoricalWindows: number;
  private alertThresholds: {
    errorRate: number;
    latencyP95: number;
    cpuUsage: number;
    memoryUsage: number;
  };

  constructor(
    samplingRate = 1000,
    maxHistoricalWindows = 100
  ) {
    this.monitoringData = new Map();
    this.eventEmitter = new EventEmitter();
    this.samplingRate = samplingRate;
    this.maxHistoricalWindows = maxHistoricalWindows;
    this.samplingInterval = null;
    this.historicalWindows = [];
    
    this.metricsWindow = this.createNewWindow();
    
    this.alertThresholds = {
      errorRate: 0.1,      // 10% error rate
      latencyP95: 5000,    // 5 seconds
      cpuUsage: 80,        // 80%
      memoryUsage: 1024    // 1GB
    };

    this.startSampling();
  }

  /**
   * Start monitoring a task
   */
  startMonitoring(task: Task): void {
    if (this.monitoringData.has(task.metadata.id)) {
      return;
    }

    const data: MonitoringData = {
      taskId: task.metadata.id,
      task,
      metrics: {
        executionTime: 0,
        queueTime: 0,
        retries: 0,
        cpuUsage: 0,
        memoryUsage: 0,
        diskIO: 0,
        networkIO: 0,
        customMetrics: {}
      },
      startTime: new Date(),
      status: TaskStatus.RUNNING,
      events: [],
      checkpoints: 0,
      resourceSnapshots: []
    };

    this.monitoringData.set(task.metadata.id, data);
    
    // Record start event
    this.recordEvent(task.metadata.id, TaskEventType.STARTED);
    
    // Emit monitoring started event
    this.eventEmitter.emit('monitoringStarted', {
      taskId: task.metadata.id,
      timestamp: new Date()
    });
  }

  /**
   * Stop monitoring a task
   */
  stopMonitoring(taskId: TaskId): void {
    const data = this.monitoringData.get(taskId);
    if (!data) {
      return;
    }

    data.endTime = new Date();
    data.metrics.executionTime = 
      data.endTime.getTime() - data.startTime.getTime();

    // Update metrics window
    this.updateMetricsWindow(data);

    // Emit monitoring stopped event
    this.eventEmitter.emit('monitoringStopped', {
      taskId,
      timestamp: new Date(),
      metrics: data.metrics
    });

    // Keep data for historical analysis
    setTimeout(() => {
      this.monitoringData.delete(taskId);
    }, 60000); // Keep for 1 minute
  }

  /**
   * Get metrics for a specific task
   */
  getMetrics(taskId: TaskId): TaskMetrics | undefined {
    return this.monitoringData.get(taskId)?.metrics;
  }

  /**
   * Get all metrics
   */
  getAllMetrics(): Map<TaskId, TaskMetrics> {
    const metrics = new Map<TaskId, TaskMetrics>();
    
    for (const [taskId, data] of this.monitoringData) {
      metrics.set(taskId, data.metrics);
    }

    return metrics;
  }

  /**
   * Get health status
   */
  getHealthStatus(): HealthStatus {
    const now = Date.now();
    const activeData = Array.from(this.monitoringData.values());
    const recentWindows = this.getRecentWindows(5); // Last 5 windows

    // Calculate metrics
    const activeTasks = activeData.filter(
      d => d.status === TaskStatus.RUNNING
    ).length;
    
    const queuedTasks = activeData.filter(
      d => d.status === TaskStatus.QUEUED
    ).length;

    let totalTasks = 0;
    let totalFailures = 0;
    let totalLatency = 0;

    for (const window of recentWindows) {
      totalTasks += window.taskCount;
      totalFailures += window.failureCount;
      totalLatency += window.totalLatency;
    }

    const errorRate = totalTasks > 0 ? totalFailures / totalTasks : 0;
    const avgLatency = totalTasks > 0 ? totalLatency / totalTasks : 0;
    const throughput = this.calculateThroughput(recentWindows);

    // Determine health
    const healthy = 
      errorRate < this.alertThresholds.errorRate &&
      avgLatency < this.alertThresholds.latencyP95;

    return {
      healthy,
      activeTasks,
      queuedTasks,
      failedTasks: totalFailures,
      averageLatency: avgLatency,
      errorRate,
      throughput
    };
  }

  /**
   * Get performance report
   */
  getPerformanceReport(
    period?: { start: Date; end: Date }
  ): PerformanceReport {
    const windows = period
      ? this.getWindowsInPeriod(period.start, period.end)
      : this.getRecentWindows(10);

    if (windows.length === 0) {
      return this.createEmptyReport(period);
    }

    // Aggregate metrics
    const allLatencies: number[] = [];
    const errorCounts = new Map<string, number>();
    let totalTasks = 0;
    let totalSuccess = 0;

    for (const window of windows) {
      totalTasks += window.taskCount;
      totalSuccess += window.successCount;
      allLatencies.push(...window.latencies);

      for (const [error, count] of window.errorCounts) {
        errorCounts.set(error, (errorCounts.get(error) || 0) + count);
      }
    }

    // Calculate percentiles
    allLatencies.sort((a, b) => a - b);
    const p50 = this.calculatePercentile(allLatencies, 50);
    const p95 = this.calculatePercentile(allLatencies, 95);
    const p99 = this.calculatePercentile(allLatencies, 99);

    // Get top errors
    const topErrors = Array.from(errorCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([error, count]) => ({ error, count }));

    // Calculate resource utilization
    const resourceUtilization = this.calculateResourceUtilization();

    return {
      period: period || {
        start: windows[0].windowStart,
        end: windows[windows.length - 1].windowEnd
      },
      tasksProcessed: totalTasks,
      successRate: totalTasks > 0 ? totalSuccess / totalTasks : 0,
      averageExecutionTime: 
        allLatencies.length > 0
          ? allLatencies.reduce((a, b) => a + b, 0) / allLatencies.length
          : 0,
      p50Latency: p50,
      p95Latency: p95,
      p99Latency: p99,
      topErrors,
      resourceUtilization
    };
  }

  /**
   * Update task metrics
   */
  updateMetrics(taskId: TaskId, metrics: Partial<TaskMetrics>): void {
    const data = this.monitoringData.get(taskId);
    if (!data) {
      return;
    }

    data.metrics = {
      ...data.metrics,
      ...metrics
    };

    // Take resource snapshot
    if (this.shouldTakeSnapshot()) {
      this.takeResourceSnapshot(data);
    }

    // Check for alerts
    this.checkAlerts(data);
  }

  /**
   * Record task event
   */
  recordEvent(taskId: TaskId, type: TaskEventType, eventData?: any): void {
    const data = this.monitoringData.get(taskId);
    if (!data) {
      return;
    }

    const event: TaskEvent = {
      type,
      taskId,
      timestamp: new Date(),
      data: eventData,
      source: 'monitor'
    };

    data.events.push(event);

    // Update status based on event
    switch (type) {
      case TaskEventType.STARTED:
        data.status = TaskStatus.RUNNING;
        break;
      case TaskEventType.COMPLETED:
        data.status = TaskStatus.COMPLETED;
        break;
      case TaskEventType.FAILED:
        data.status = TaskStatus.FAILED;
        break;
      case TaskEventType.PAUSED:
        data.status = TaskStatus.PAUSED;
        break;
      case TaskEventType.CANCELLED:
        data.status = TaskStatus.CANCELLED;
        break;
    }
  }

  /**
   * Record checkpoint
   */
  recordCheckpoint(taskId: TaskId, checkpoint: any): void {
    const data = this.monitoringData.get(taskId);
    if (!data) {
      return;
    }

    data.checkpoints++;
    
    this.eventEmitter.emit('checkpoint', {
      taskId,
      checkpoint,
      count: data.checkpoints,
      timestamp: new Date()
    });
  }

  /**
   * Get task history
   */
  getTaskHistory(taskId: TaskId): MonitoringData | undefined {
    return this.monitoringData.get(taskId);
  }

  /**
   * Set alert threshold
   */
  setAlertThreshold(
    metric: keyof typeof this.alertThresholds,
    value: number
  ): void {
    this.alertThresholds[metric] = value;
  }

  /**
   * Subscribe to monitoring events
   */
  on(event: string, listener: (...args: any[]) => void): void {
    this.eventEmitter.on(event, listener);
  }

  /**
   * Unsubscribe from monitoring events
   */
  off(event: string, listener: (...args: any[]) => void): void {
    this.eventEmitter.off(event, listener);
  }

  /**
   * Create new metrics window
   */
  private createNewWindow(): MetricsWindow {
    return {
      windowStart: new Date(),
      windowEnd: new Date(Date.now() + 60000), // 1 minute window
      taskCount: 0,
      successCount: 0,
      failureCount: 0,
      totalLatency: 0,
      latencies: [],
      errorCounts: new Map()
    };
  }

  /**
   * Update metrics window with task data
   */
  private updateMetricsWindow(data: MonitoringData): void {
    this.metricsWindow.taskCount++;
    
    if (data.status === TaskStatus.COMPLETED) {
      this.metricsWindow.successCount++;
    } else if (data.status === TaskStatus.FAILED) {
      this.metricsWindow.failureCount++;
      
      // Track error type
      const errorType = data.events
        .filter(e => e.type === TaskEventType.FAILED)
        .map(e => e.data?.error?.code || 'UNKNOWN')
        .pop();
      
      if (errorType) {
        this.metricsWindow.errorCounts.set(
          errorType,
          (this.metricsWindow.errorCounts.get(errorType) || 0) + 1
        );
      }
    }

    this.metricsWindow.totalLatency += data.metrics.executionTime;
    this.metricsWindow.latencies.push(data.metrics.executionTime);
  }

  /**
   * Start sampling interval
   */
  private startSampling(): void {
    this.samplingInterval = setInterval(() => {
      this.sample();
    }, this.samplingRate);
  }

  /**
   * Stop sampling interval
   */
  private stopSampling(): void {
    if (this.samplingInterval) {
      clearInterval(this.samplingInterval);
      this.samplingInterval = null;
    }
  }

  /**
   * Sample current metrics
   */
  private sample(): void {
    // Rotate metrics window if needed
    if (Date.now() > this.metricsWindow.windowEnd.getTime()) {
      this.rotateMetricsWindow();
    }

    // Sample active tasks
    for (const data of this.monitoringData.values()) {
      if (data.status === TaskStatus.RUNNING) {
        this.takeResourceSnapshot(data);
      }
    }
  }

  /**
   * Rotate metrics window
   */
  private rotateMetricsWindow(): void {
    // Save current window
    this.historicalWindows.push(this.metricsWindow);
    
    // Trim historical windows
    if (this.historicalWindows.length > this.maxHistoricalWindows) {
      this.historicalWindows.shift();
    }

    // Create new window
    this.metricsWindow = this.createNewWindow();
  }

  /**
   * Take resource snapshot
   */
  private takeResourceSnapshot(data: MonitoringData): void {
    const snapshot: ResourceSnapshot = {
      timestamp: new Date(),
      cpuUsage: this.getCurrentCpuUsage(),
      memoryUsage: this.getCurrentMemoryUsage(),
      diskIO: 0, // Would need OS-specific implementation
      networkIO: 0 // Would need network monitoring
    };

    data.resourceSnapshots.push(snapshot);
    
    // Keep only recent snapshots
    if (data.resourceSnapshots.length > 100) {
      data.resourceSnapshots.shift();
    }

    // Update metrics
    data.metrics.cpuUsage = snapshot.cpuUsage;
    data.metrics.memoryUsage = snapshot.memoryUsage;
    data.metrics.diskIO = snapshot.diskIO;
    data.metrics.networkIO = snapshot.networkIO;
  }

  /**
   * Check if should take snapshot
   */
  private shouldTakeSnapshot(): boolean {
    // Take snapshot every 5 seconds
    return Date.now() % 5000 < this.samplingRate;
  }

  /**
   * Check for alerts
   */
  private checkAlerts(data: MonitoringData): void {
    const alerts: string[] = [];

    if (data.metrics.cpuUsage && 
        data.metrics.cpuUsage > this.alertThresholds.cpuUsage) {
      alerts.push(`High CPU usage: ${data.metrics.cpuUsage}%`);
    }

    if (data.metrics.memoryUsage && 
        data.metrics.memoryUsage > this.alertThresholds.memoryUsage) {
      alerts.push(`High memory usage: ${data.metrics.memoryUsage}MB`);
    }

    if (data.metrics.executionTime > this.alertThresholds.latencyP95) {
      alerts.push(`High latency: ${data.metrics.executionTime}ms`);
    }

    if (alerts.length > 0) {
      this.eventEmitter.emit('alert', {
        taskId: data.taskId,
        alerts,
        timestamp: new Date()
      });
    }
  }

  /**
   * Get recent windows
   */
  private getRecentWindows(count: number): MetricsWindow[] {
    const windows = [...this.historicalWindows, this.metricsWindow];
    return windows.slice(-count);
  }

  /**
   * Get windows in period
   */
  private getWindowsInPeriod(start: Date, end: Date): MetricsWindow[] {
    return this.historicalWindows.filter(
      w => w.windowStart >= start && w.windowEnd <= end
    );
  }

  /**
   * Calculate percentile
   */
  private calculatePercentile(values: number[], percentile: number): number {
    if (values.length === 0) {
      return 0;
    }

    const index = Math.ceil((percentile / 100) * values.length) - 1;
    return values[Math.max(0, index)];
  }

  /**
   * Calculate throughput
   */
  private calculateThroughput(windows: MetricsWindow[]): number {
    if (windows.length === 0) {
      return 0;
    }

    const totalTasks = windows.reduce((sum, w) => sum + w.taskCount, 0);
    const timeSpan = 
      windows[windows.length - 1].windowEnd.getTime() - 
      windows[0].windowStart.getTime();

    // Tasks per second
    return timeSpan > 0 ? (totalTasks * 1000) / timeSpan : 0;
  }

  /**
   * Calculate resource utilization
   */
  private calculateResourceUtilization(): {
    cpu: number;
    memory: number;
    disk: number;
  } {
    const activeData = Array.from(this.monitoringData.values())
      .filter(d => d.status === TaskStatus.RUNNING);

    if (activeData.length === 0) {
      return { cpu: 0, memory: 0, disk: 0 };
    }

    const totalCpu = activeData.reduce(
      (sum, d) => sum + (d.metrics.cpuUsage || 0), 0
    );
    const totalMemory = activeData.reduce(
      (sum, d) => sum + (d.metrics.memoryUsage || 0), 0
    );
    const totalDisk = activeData.reduce(
      (sum, d) => sum + (d.metrics.diskIO || 0), 0
    );

    return {
      cpu: totalCpu / activeData.length,
      memory: totalMemory,
      disk: totalDisk
    };
  }

  /**
   * Create empty report
   */
  private createEmptyReport(
    period?: { start: Date; end: Date }
  ): PerformanceReport {
    return {
      period: period || {
        start: new Date(),
        end: new Date()
      },
      tasksProcessed: 0,
      successRate: 0,
      averageExecutionTime: 0,
      p50Latency: 0,
      p95Latency: 0,
      p99Latency: 0,
      topErrors: [],
      resourceUtilization: {
        cpu: 0,
        memory: 0,
        disk: 0
      }
    };
  }

  /**
   * Get current CPU usage
   */
  private getCurrentCpuUsage(): number {
    const cpuUsage = process.cpuUsage();
    return (cpuUsage.user + cpuUsage.system) / 1000000 * 100;
  }

  /**
   * Get current memory usage
   */
  private getCurrentMemoryUsage(): number {
    const memUsage = process.memoryUsage();
    return memUsage.heapUsed / 1024 / 1024; // Convert to MB
  }

  /**
   * Cleanup
   */
  destroy(): void {
    this.stopSampling();
    this.monitoringData.clear();
    this.historicalWindows = [];
    this.eventEmitter.removeAllListeners();
  }
}

// ============================================================================
// Export
// ============================================================================

export {
  MonitoringData,
  ResourceSnapshot,
  MetricsWindow
};
