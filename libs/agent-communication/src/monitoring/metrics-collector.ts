/**
 * @fileoverview Metrics Collector for communication monitoring
 * @module @forge/agent-communication/monitoring
 * @version 1.0.0
 */

import { EventEmitter } from 'eventemitter3';
import { AgentMessage, CommunicationMetrics, Priority } from '../types';

/**
 * Metrics collector configuration
 */
export interface MetricsConfig {
  /** Enable metrics collection */
  enabled: boolean;
  /** Collection interval in ms */
  interval: number;
  /** Maximum history size */
  maxHistorySize?: number;
  /** Enable detailed tracing */
  tracingEnabled?: boolean;
}

/**
 * Latency percentiles
 */
interface LatencyPercentiles {
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  p99: number;
  p999: number;
}

/**
 * Time series data point
 */
interface DataPoint {
  timestamp: number;
  value: number;
}

/**
 * Metrics Collector for communication monitoring
 */
export class MetricsCollector extends EventEmitter {
  private readonly config: MetricsConfig;
  private readonly metrics: CommunicationMetrics;
  private readonly latencyHistogram: number[] = [];
  private readonly throughputHistory: DataPoint[] = [];
  private readonly errorRateHistory: DataPoint[] = [];
  private readonly queueSizeHistory: Map<Priority, DataPoint[]> = new Map();
  
  private collectionInterval?: NodeJS.Timer;
  private startTime: number = Date.now();
  private lastResetTime: number = Date.now();
  private messagesInWindow: number = 0;
  private windowStart: number = Date.now();
  
  // Handler execution tracking
  private handlerExecutions: Array<{ duration: number; success: boolean; timestamp: number }> = [];

  constructor(config: MetricsConfig) {
    super();
    this.config = {
      maxHistorySize: 1000,
      tracingEnabled: false,
      ...config
    };
    
    // Initialize metrics
    this.metrics = {
      messagesSent: 0,
      messagesReceived: 0,
      messagesFailed: 0,
      avgLatency: 0,
      p95Latency: 0,
      p99Latency: 0,
      throughput: 0,
      activeConnections: 0,
      queueSizes: {
        [Priority.CRITICAL]: 0,
        [Priority.HIGH]: 0,
        [Priority.MEDIUM]: 0,
        [Priority.LOW]: 0,
        [Priority.IDLE]: 0
      },
      errorRate: 0,
      lastUpdated: Date.now()
    };
    
    // Initialize queue size history
    for (const priority of Object.values(Priority)) {
      if (typeof priority === 'number') {
        this.queueSizeHistory.set(priority, []);
      }
    }
  }

  /**
   * Start metrics collection
   */
  public start(): void {
    if (!this.config.enabled || this.collectionInterval) {
      return;
    }
    
    this.startTime = Date.now();
    this.lastResetTime = Date.now();
    
    // Start periodic collection
    this.collectionInterval = setInterval(() => {
      this.collect();
    }, this.config.interval);
    
    this.emit('started');
  }

  /**
   * Stop metrics collection
   */
  public stop(): void {
    if (this.collectionInterval) {
      clearInterval(this.collectionInterval);
      this.collectionInterval = undefined;
    }
    
    this.emit('stopped');
  }

  /**
   * Record a sent message
   */
  public recordMessageSent(message: AgentMessage): void {
    this.metrics.messagesSent++;
    this.messagesInWindow++;
    this.updateThroughput();
    
    if (this.config.tracingEnabled) {
      this.emit('message.sent', { message, timestamp: Date.now() });
    }
  }

  /**
   * Record a received message
   */
  public recordMessageReceived(message: AgentMessage): void {
    this.metrics.messagesReceived++;
    this.messagesInWindow++;
    this.updateThroughput();
    
    if (this.config.tracingEnabled) {
      this.emit('message.received', { message, timestamp: Date.now() });
    }
  }

  /**
   * Record a failed message
   */
  public recordMessageFailed(message: AgentMessage): void {
    this.metrics.messagesFailed++;
    this.updateErrorRate();
    
    if (this.config.tracingEnabled) {
      this.emit('message.failed', { message, timestamp: Date.now() });
    }
  }

  /**
   * Record message latency
   */
  public recordLatency(latencyMs: number): void {
    this.latencyHistogram.push(latencyMs);
    
    // Keep histogram size bounded
    if (this.latencyHistogram.length > this.config.maxHistorySize!) {
      this.latencyHistogram.shift();
    }
    
    this.updateLatencyMetrics();
  }

  /**
   * Record handler execution
   */
  public recordHandlerExecution(durationMs: number, success: boolean): void {
    const execution = {
      duration: durationMs,
      success,
      timestamp: Date.now()
    };
    
    this.handlerExecutions.push(execution);
    
    // Keep bounded
    if (this.handlerExecutions.length > this.config.maxHistorySize!) {
      this.handlerExecutions.shift();
    }
    
    // Record as latency
    this.recordLatency(durationMs);
    
    // Record failure if applicable
    if (!success) {
      this.metrics.messagesFailed++;
      this.updateErrorRate();
    }
  }

  /**
   * Update queue size for a priority
   */
  public updateQueueSize(priority: Priority, size: number): void {
    this.metrics.queueSizes[priority] = size;
    
    // Record history
    const history = this.queueSizeHistory.get(priority);
    if (history) {
      history.push({
        timestamp: Date.now(),
        value: size
      });
      
      // Keep bounded
      if (history.length > this.config.maxHistorySize!) {
        history.shift();
      }
    }
  }

  /**
   * Update active connections
   */
  public updateActiveConnections(count: number): void {
    this.metrics.activeConnections = count;
  }

  /**
   * Update throughput calculation
   */
  private updateThroughput(): void {
    const now = Date.now();
    const windowDuration = now - this.windowStart;
    
    // Reset window every second
    if (windowDuration >= 1000) {
      this.metrics.throughput = this.messagesInWindow / (windowDuration / 1000);
      
      // Record history
      this.throughputHistory.push({
        timestamp: now,
        value: this.metrics.throughput
      });
      
      // Keep bounded
      if (this.throughputHistory.length > this.config.maxHistorySize!) {
        this.throughputHistory.shift();
      }
      
      // Reset window
      this.messagesInWindow = 0;
      this.windowStart = now;
    }
  }

  /**
   * Update error rate
   */
  private updateErrorRate(): void {
    const total = this.metrics.messagesSent + this.metrics.messagesReceived;
    
    if (total > 0) {
      this.metrics.errorRate = (this.metrics.messagesFailed / total) * 100;
      
      // Record history
      this.errorRateHistory.push({
        timestamp: Date.now(),
        value: this.metrics.errorRate
      });
      
      // Keep bounded
      if (this.errorRateHistory.length > this.config.maxHistorySize!) {
        this.errorRateHistory.shift();
      }
    }
  }

  /**
   * Update latency metrics
   */
  private updateLatencyMetrics(): void {
    if (this.latencyHistogram.length === 0) {
      return;
    }
    
    // Sort for percentile calculation
    const sorted = [...this.latencyHistogram].sort((a, b) => a - b);
    
    // Calculate average
    this.metrics.avgLatency = 
      sorted.reduce((sum, val) => sum + val, 0) / sorted.length;
    
    // Calculate percentiles
    this.metrics.p95Latency = this.calculatePercentile(sorted, 95);
    this.metrics.p99Latency = this.calculatePercentile(sorted, 99);
  }

  /**
   * Calculate percentile
   */
  private calculatePercentile(sorted: number[], percentile: number): number {
    if (sorted.length === 0) return 0;
    
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, Math.min(index, sorted.length - 1))]!;
  }

  /**
   * Collect metrics snapshot
   */
  private collect(): void {
    this.metrics.lastUpdated = Date.now();
    
    // Emit metrics event
    this.emit('metrics', { ...this.metrics });
    
    // Check for anomalies
    this.detectAnomalies();
  }

  /**
   * Detect anomalies in metrics
   */
  private detectAnomalies(): void {
    // High error rate
    if (this.metrics.errorRate > 10) {
      this.emit('anomaly', {
        type: 'high-error-rate',
        value: this.metrics.errorRate,
        timestamp: Date.now()
      });
    }
    
    // High latency
    if (this.metrics.p99Latency > 1000) { // > 1 second
      this.emit('anomaly', {
        type: 'high-latency',
        value: this.metrics.p99Latency,
        timestamp: Date.now()
      });
    }
    
    // Low throughput
    if (this.metrics.throughput < 10 && this.metrics.messagesSent > 100) {
      this.emit('anomaly', {
        type: 'low-throughput',
        value: this.metrics.throughput,
        timestamp: Date.now()
      });
    }
    
    // Queue buildup
    const totalQueueSize = Object.values(this.metrics.queueSizes).reduce((sum, size) => sum + size, 0);
    if (totalQueueSize > 1000) {
      this.emit('anomaly', {
        type: 'queue-buildup',
        value: totalQueueSize,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Get current metrics
   */
  public getMetrics(): CommunicationMetrics {
    return { ...this.metrics };
  }

  /**
   * Get detailed latency percentiles
   */
  public getLatencyPercentiles(): LatencyPercentiles {
    if (this.latencyHistogram.length === 0) {
      return {
        p50: 0,
        p75: 0,
        p90: 0,
        p95: 0,
        p99: 0,
        p999: 0
      };
    }
    
    const sorted = [...this.latencyHistogram].sort((a, b) => a - b);
    
    return {
      p50: this.calculatePercentile(sorted, 50),
      p75: this.calculatePercentile(sorted, 75),
      p90: this.calculatePercentile(sorted, 90),
      p95: this.calculatePercentile(sorted, 95),
      p99: this.calculatePercentile(sorted, 99),
      p999: this.calculatePercentile(sorted, 99.9)
    };
  }

  /**
   * Get throughput history
   */
  public getThroughputHistory(): DataPoint[] {
    return [...this.throughputHistory];
  }

  /**
   * Get error rate history
   */
  public getErrorRateHistory(): DataPoint[] {
    return [...this.errorRateHistory];
  }

  /**
   * Get queue size history
   */
  public getQueueSizeHistory(priority: Priority): DataPoint[] {
    return [...(this.queueSizeHistory.get(priority) ?? [])];
  }

  /**
   * Reset metrics
   */
  public reset(): void {
    this.metrics.messagesSent = 0;
    this.metrics.messagesReceived = 0;
    this.metrics.messagesFailed = 0;
    this.metrics.avgLatency = 0;
    this.metrics.p95Latency = 0;
    this.metrics.p99Latency = 0;
    this.metrics.throughput = 0;
    this.metrics.errorRate = 0;
    
    this.latencyHistogram.length = 0;
    this.throughputHistory.length = 0;
    this.errorRateHistory.length = 0;
    this.handlerExecutions.length = 0;
    
    for (const history of this.queueSizeHistory.values()) {
      history.length = 0;
    }
    
    this.lastResetTime = Date.now();
    this.messagesInWindow = 0;
    this.windowStart = Date.now();
    
    this.emit('reset');
  }

  /**
   * Get uptime
   */
  public getUptime(): number {
    return Date.now() - this.startTime;
  }

  /**
   * Get time since last reset
   */
  public getTimeSinceReset(): number {
    return Date.now() - this.lastResetTime;
  }

  /**
   * Export metrics for external monitoring
   */
  public export(): Record<string, any> {
    return {
      metrics: this.getMetrics(),
      latencyPercentiles: this.getLatencyPercentiles(),
      uptime: this.getUptime(),
      timeSinceReset: this.getTimeSinceReset(),
      throughputHistory: this.getThroughputHistory(),
      errorRateHistory: this.getErrorRateHistory()
    };
  }
}
