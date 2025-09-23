/**
 * @fileoverview Performance monitoring for B-Mad graph operations
 * @module @forge/bmad-graph/monitoring
 */

import { EventEmitter } from 'eventemitter3';

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
  operationCount: number;
  totalDuration: number;
  averageDuration: number;
  minDuration: number;
  maxDuration: number;
  p50Duration: number;
  p95Duration: number;
  p99Duration: number;
  throughput: number;
  errorRate: number;
}

/**
 * Operation record
 */
export interface OperationRecord {
  id: string;
  type: string;
  startTime: number;
  endTime: number;
  duration: number;
  success: boolean;
  error?: Error;
  metadata?: Record<string, any>;
}

/**
 * Performance alert
 */
export interface PerformanceAlert {
  type: 'latency' | 'throughput' | 'error_rate' | 'memory' | 'cpu';
  severity: 'warning' | 'critical';
  message: string;
  value: number;
  threshold: number;
  timestamp: number;
}

/**
 * Performance monitor configuration
 */
export interface PerformanceConfig {
  windowSize: number;
  sampleRate: number;
  alertThresholds: {
    latency: { warning: number; critical: number };
    throughput: { warning: number; critical: number };
    errorRate: { warning: number; critical: number };
    memory: { warning: number; critical: number };
    cpu: { warning: number; critical: number };
  };
}

/**
 * Performance monitoring for graph operations
 */
export class PerformanceMonitor extends EventEmitter {
  private operations: OperationRecord[] = [];
  private config: PerformanceConfig;
  private startTime: number;
  private memoryUsage: number[] = [];
  private cpuUsage: number[] = [];
  private monitoringInterval?: NodeJS.Timer;

  constructor(config?: Partial<PerformanceConfig>) {
    super();
    this.config = {
      windowSize: 1000,
      sampleRate: 100,
      alertThresholds: {
        latency: { warning: 1000, critical: 5000 },
        throughput: { warning: 10, critical: 5 },
        errorRate: { warning: 0.05, critical: 0.1 },
        memory: { warning: 0.8, critical: 0.9 },
        cpu: { warning: 0.7, critical: 0.9 }
      },
      ...config
    };
    this.startTime = Date.now();
    this.startMonitoring();
  }

  /**
   * Start monitoring
   */
  private startMonitoring(): void {
    this.monitoringInterval = setInterval(() => {
      this.collectMetrics();
      this.checkAlerts();
      this.cleanupOldOperations();
    }, this.config.sampleRate);
  }

  /**
   * Stop monitoring
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = undefined;
    }
  }

  /**
   * Record operation start
   */
  startOperation(id: string, type: string, metadata?: Record<string, any>): void {
    const operation: OperationRecord = {
      id,
      type,
      startTime: Date.now(),
      endTime: 0,
      duration: 0,
      success: false,
      metadata
    };
    
    this.operations.push(operation);
  }

  /**
   * Record operation end
   */
  endOperation(id: string, success: boolean = true, error?: Error): void {
    const operation = this.operations.find(op => op.id === id);
    
    if (operation) {
      operation.endTime = Date.now();
      operation.duration = operation.endTime - operation.startTime;
      operation.success = success;
      operation.error = error;
      
      this.emit('operation:complete', operation);
    }
  }

  /**
   * Get performance metrics
   */
  getMetrics(): PerformanceMetrics {
    const recentOps = this.getRecentOperations();
    
    if (recentOps.length === 0) {
      return {
        operationCount: 0,
        totalDuration: 0,
        averageDuration: 0,
        minDuration: 0,
        maxDuration: 0,
        p50Duration: 0,
        p95Duration: 0,
        p99Duration: 0,
        throughput: 0,
        errorRate: 0
      };
    }
    
    const durations = recentOps.map(op => op.duration).sort((a, b) => a - b);
    const successCount = recentOps.filter(op => op.success).length;
    const errorCount = recentOps.length - successCount;
    const totalDuration = durations.reduce((sum, d) => sum + d, 0);
    
    // Calculate time window
    const windowStart = recentOps[0].startTime;
    const windowEnd = recentOps[recentOps.length - 1].endTime || Date.now();
    const windowDuration = windowEnd - windowStart;
    
    return {
      operationCount: recentOps.length,
      totalDuration,
      averageDuration: totalDuration / recentOps.length,
      minDuration: durations[0],
      maxDuration: durations[durations.length - 1],
      p50Duration: this.percentile(durations, 0.5),
      p95Duration: this.percentile(durations, 0.95),
      p99Duration: this.percentile(durations, 0.99),
      throughput: windowDuration > 0 ? (recentOps.length / windowDuration) * 1000 : 0,
      errorRate: recentOps.length > 0 ? errorCount / recentOps.length : 0
    };
  }

  /**
   * Get metrics by operation type
   */
  getMetricsByType(type: string): PerformanceMetrics {
    const typeOps = this.operations.filter(op => op.type === type);
    
    if (typeOps.length === 0) {
      return this.getEmptyMetrics();
    }
    
    // Calculate metrics for specific type
    const durations = typeOps.map(op => op.duration).sort((a, b) => a - b);
    const successCount = typeOps.filter(op => op.success).length;
    const totalDuration = durations.reduce((sum, d) => sum + d, 0);
    
    return {
      operationCount: typeOps.length,
      totalDuration,
      averageDuration: totalDuration / typeOps.length,
      minDuration: Math.min(...durations),
      maxDuration: Math.max(...durations),
      p50Duration: this.percentile(durations, 0.5),
      p95Duration: this.percentile(durations, 0.95),
      p99Duration: this.percentile(durations, 0.99),
      throughput: this.calculateThroughput(typeOps),
      errorRate: (typeOps.length - successCount) / typeOps.length
    };
  }

  /**
   * Get operation history
   */
  getHistory(limit: number = 100): OperationRecord[] {
    return this.operations.slice(-limit);
  }

  /**
   * Get slow operations
   */
  getSlowOperations(threshold: number = 1000): OperationRecord[] {
    return this.operations
      .filter(op => op.duration > threshold)
      .sort((a, b) => b.duration - a.duration);
  }

  /**
   * Get failed operations
   */
  getFailedOperations(): OperationRecord[] {
    return this.operations.filter(op => !op.success);
  }

  /**
   * Get memory usage
   */
  getMemoryUsage(): {
    current: number;
    average: number;
    peak: number;
    trend: 'increasing' | 'decreasing' | 'stable';
  } {
    if (this.memoryUsage.length === 0) {
      return { current: 0, average: 0, peak: 0, trend: 'stable' };
    }
    
    const current = this.memoryUsage[this.memoryUsage.length - 1];
    const average = this.memoryUsage.reduce((sum, m) => sum + m, 0) / this.memoryUsage.length;
    const peak = Math.max(...this.memoryUsage);
    
    // Calculate trend
    const recentSamples = this.memoryUsage.slice(-10);
    const trend = this.calculateTrend(recentSamples);
    
    return { current, average, peak, trend };
  }

  /**
   * Get CPU usage
   */
  getCPUUsage(): {
    current: number;
    average: number;
    peak: number;
    trend: 'increasing' | 'decreasing' | 'stable';
  } {
    if (this.cpuUsage.length === 0) {
      return { current: 0, average: 0, peak: 0, trend: 'stable' };
    }
    
    const current = this.cpuUsage[this.cpuUsage.length - 1];
    const average = this.cpuUsage.reduce((sum, c) => sum + c, 0) / this.cpuUsage.length;
    const peak = Math.max(...this.cpuUsage);
    
    // Calculate trend
    const recentSamples = this.cpuUsage.slice(-10);
    const trend = this.calculateTrend(recentSamples);
    
    return { current, average, peak, trend };
  }

  /**
   * Generate performance report
   */
  generateReport(): {
    summary: PerformanceMetrics;
    byType: Map<string, PerformanceMetrics>;
    slowOperations: OperationRecord[];
    failedOperations: OperationRecord[];
    memoryUsage: ReturnType<typeof this.getMemoryUsage>;
    cpuUsage: ReturnType<typeof this.getCPUUsage>;
    alerts: PerformanceAlert[];
    uptime: number;
  } {
    const byType = new Map<string, PerformanceMetrics>();
    const types = new Set(this.operations.map(op => op.type));
    
    types.forEach(type => {
      byType.set(type, this.getMetricsByType(type));
    });
    
    return {
      summary: this.getMetrics(),
      byType,
      slowOperations: this.getSlowOperations(),
      failedOperations: this.getFailedOperations(),
      memoryUsage: this.getMemoryUsage(),
      cpuUsage: this.getCPUUsage(),
      alerts: this.getActiveAlerts(),
      uptime: Date.now() - this.startTime
    };
  }

  /**
   * Reset metrics
   */
  reset(): void {
    this.operations = [];
    this.memoryUsage = [];
    this.cpuUsage = [];
    this.startTime = Date.now();
  }

  // Private helper methods

  private getRecentOperations(): OperationRecord[] {
    const cutoff = Date.now() - this.config.windowSize;
    return this.operations.filter(op => op.startTime > cutoff);
  }

  private percentile(sorted: number[], p: number): number {
    const index = Math.ceil(sorted.length * p) - 1;
    return sorted[Math.max(0, index)] || 0;
  }

  private calculateThroughput(ops: OperationRecord[]): number {
    if (ops.length === 0) return 0;
    
    const windowStart = ops[0].startTime;
    const windowEnd = ops[ops.length - 1].endTime || Date.now();
    const windowDuration = windowEnd - windowStart;
    
    return windowDuration > 0 ? (ops.length / windowDuration) * 1000 : 0;
  }

  private calculateTrend(samples: number[]): 'increasing' | 'decreasing' | 'stable' {
    if (samples.length < 2) return 'stable';
    
    // Simple linear regression
    const n = samples.length;
    const sumX = (n * (n - 1)) / 2;
    const sumY = samples.reduce((sum, y) => sum + y, 0);
    const sumXY = samples.reduce((sum, y, x) => sum + x * y, 0);
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6;
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    
    if (Math.abs(slope) < 0.01) return 'stable';
    return slope > 0 ? 'increasing' : 'decreasing';
  }

  private collectMetrics(): void {
    // Collect memory usage
    if (typeof process !== 'undefined' && process.memoryUsage) {
      const memUsage = process.memoryUsage();
      const totalMemory = memUsage.heapTotal;
      const usedMemory = memUsage.heapUsed;
      this.memoryUsage.push(usedMemory / totalMemory);
      
      // Keep only recent samples
      if (this.memoryUsage.length > 100) {
        this.memoryUsage.shift();
      }
    }
    
    // Collect CPU usage (simplified)
    // In a real implementation, this would use process.cpuUsage()
    const cpuUsage = Math.random() * 0.5; // Placeholder
    this.cpuUsage.push(cpuUsage);
    
    if (this.cpuUsage.length > 100) {
      this.cpuUsage.shift();
    }
  }

  private checkAlerts(): void {
    const metrics = this.getMetrics();
    const memoryUsage = this.getMemoryUsage();
    const cpuUsage = this.getCPUUsage();
    
    // Check latency
    if (metrics.p95Duration > this.config.alertThresholds.latency.critical) {
      this.emitAlert({
        type: 'latency',
        severity: 'critical',
        message: `P95 latency (${metrics.p95Duration}ms) exceeds critical threshold`,
        value: metrics.p95Duration,
        threshold: this.config.alertThresholds.latency.critical,
        timestamp: Date.now()
      });
    } else if (metrics.p95Duration > this.config.alertThresholds.latency.warning) {
      this.emitAlert({
        type: 'latency',
        severity: 'warning',
        message: `P95 latency (${metrics.p95Duration}ms) exceeds warning threshold`,
        value: metrics.p95Duration,
        threshold: this.config.alertThresholds.latency.warning,
        timestamp: Date.now()
      });
    }
    
    // Check throughput
    if (metrics.throughput < this.config.alertThresholds.throughput.critical) {
      this.emitAlert({
        type: 'throughput',
        severity: 'critical',
        message: `Throughput (${metrics.throughput} ops/s) below critical threshold`,
        value: metrics.throughput,
        threshold: this.config.alertThresholds.throughput.critical,
        timestamp: Date.now()
      });
    }
    
    // Check error rate
    if (metrics.errorRate > this.config.alertThresholds.errorRate.critical) {
      this.emitAlert({
        type: 'error_rate',
        severity: 'critical',
        message: `Error rate (${metrics.errorRate * 100}%) exceeds critical threshold`,
        value: metrics.errorRate,
        threshold: this.config.alertThresholds.errorRate.critical,
        timestamp: Date.now()
      });
    }
    
    // Check memory
    if (memoryUsage.current > this.config.alertThresholds.memory.critical) {
      this.emitAlert({
        type: 'memory',
        severity: 'critical',
        message: `Memory usage (${memoryUsage.current * 100}%) exceeds critical threshold`,
        value: memoryUsage.current,
        threshold: this.config.alertThresholds.memory.critical,
        timestamp: Date.now()
      });
    }
    
    // Check CPU
    if (cpuUsage.current > this.config.alertThresholds.cpu.critical) {
      this.emitAlert({
        type: 'cpu',
        severity: 'critical',
        message: `CPU usage (${cpuUsage.current * 100}%) exceeds critical threshold`,
        value: cpuUsage.current,
        threshold: this.config.alertThresholds.cpu.critical,
        timestamp: Date.now()
      });
    }
  }

  private emitAlert(alert: PerformanceAlert): void {
    this.emit('alert', alert);
    
    // Log critical alerts
    if (alert.severity === 'critical') {
      console.error(`[CRITICAL ALERT] ${alert.message}`);
    } else {
      console.warn(`[WARNING] ${alert.message}`);
    }
  }

  private cleanupOldOperations(): void {
    const cutoff = Date.now() - this.config.windowSize * 10; // Keep 10x window for history
    this.operations = this.operations.filter(op => op.startTime > cutoff);
  }

  private getEmptyMetrics(): PerformanceMetrics {
    return {
      operationCount: 0,
      totalDuration: 0,
      averageDuration: 0,
      minDuration: 0,
      maxDuration: 0,
      p50Duration: 0,
      p95Duration: 0,
      p99Duration: 0,
      throughput: 0,
      errorRate: 0
    };
  }

  private getActiveAlerts(): PerformanceAlert[] {
    const alerts: PerformanceAlert[] = [];
    const metrics = this.getMetrics();
    
    // Check current thresholds
    if (metrics.p95Duration > this.config.alertThresholds.latency.warning) {
      alerts.push({
        type: 'latency',
        severity: metrics.p95Duration > this.config.alertThresholds.latency.critical ? 'critical' : 'warning',
        message: `High P95 latency: ${metrics.p95Duration}ms`,
        value: metrics.p95Duration,
        threshold: this.config.alertThresholds.latency.warning,
        timestamp: Date.now()
      });
    }
    
    if (metrics.errorRate > this.config.alertThresholds.errorRate.warning) {
      alerts.push({
        type: 'error_rate',
        severity: metrics.errorRate > this.config.alertThresholds.errorRate.critical ? 'critical' : 'warning',
        message: `High error rate: ${(metrics.errorRate * 100).toFixed(2)}%`,
        value: metrics.errorRate,
        threshold: this.config.alertThresholds.errorRate.warning,
        timestamp: Date.now()
      });
    }
    
    return alerts;
  }
}
