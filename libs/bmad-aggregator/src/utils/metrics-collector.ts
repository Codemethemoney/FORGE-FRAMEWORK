/**
 * @fileoverview Metrics collector for aggregation performance tracking
 * @module @forge/bmad-aggregator/utils
 * @version 1.0.0
 */

import { AggregationEvent, AggregationEventType } from '../types';

interface MetricSnapshot {
  timestamp: Date;
  value: number;
  metadata?: Record<string, any>;
}

interface AggregationMetricSummary {
  totalAggregations: number;
  successfulAggregations: number;
  failedAggregations: number;
  averageProcessingTime: number;
  averageConfidence: number;
  totalConflicts: number;
  resolvedConflicts: number;
  strategyUsage: Map<string, number>;
  eventCounts: Map<AggregationEventType, number>;
  performanceP50: number;
  performanceP95: number;
  performanceP99: number;
}

/**
 * Collects and analyzes aggregation metrics
 */
export class MetricsCollector {
  private events: AggregationEvent[];
  private processingTimes: number[];
  private confidenceScores: number[];
  private strategyUsage: Map<string, number>;
  private eventCounts: Map<AggregationEventType, number>;
  private conflictMetrics: {
    detected: number;
    resolved: number;
    failed: number;
  };
  private memorySnapshots: MetricSnapshot[];
  private startTime: Date;

  constructor() {
    this.events = [];
    this.processingTimes = [];
    this.confidenceScores = [];
    this.strategyUsage = new Map();
    this.eventCounts = new Map();
    this.conflictMetrics = {
      detected: 0,
      resolved: 0,
      failed: 0
    };
    this.memorySnapshots = [];
    this.startTime = new Date();
  }

  /**
   * Record an aggregation event
   */
  recordEvent(event: AggregationEvent): void {
    this.events.push(event);
    
    // Update event counts
    const count = this.eventCounts.get(event.type) || 0;
    this.eventCounts.set(event.type, count + 1);
    
    // Process specific event types
    switch (event.type) {
      case AggregationEventType.COMPLETED:
        this.recordCompletion(event);
        break;
        
      case AggregationEventType.FAILED:
        this.recordFailure(event);
        break;
        
      case AggregationEventType.CONFLICT_DETECTED:
        this.conflictMetrics.detected += event.data.conflicts || 1;
        break;
        
      case AggregationEventType.CONFLICT_RESOLVED:
        this.conflictMetrics.resolved++;
        break;
        
      case AggregationEventType.STRATEGY_SELECTED:
        this.recordStrategyUsage(event.data.strategy);
        break;
    }
    
    // Take memory snapshot periodically
    if (this.events.length % 100 === 0) {
      this.takeMemorySnapshot();
    }
  }

  /**
   * Record successful completion
   */
  private recordCompletion(event: AggregationEvent): void {
    if (event.data.processingTime) {
      this.processingTimes.push(event.data.processingTime);
    }
    
    if (event.data.confidence) {
      this.confidenceScores.push(event.data.confidence);
    }
  }

  /**
   * Record failure
   */
  private recordFailure(event: AggregationEvent): void {
    this.conflictMetrics.failed++;
  }

  /**
   * Record strategy usage
   */
  private recordStrategyUsage(strategy: string): void {
    const count = this.strategyUsage.get(strategy) || 0;
    this.strategyUsage.set(strategy, count + 1);
  }

  /**
   * Take memory snapshot
   */
  private takeMemorySnapshot(): void {
    const usage = process.memoryUsage();
    this.memorySnapshots.push({
      timestamp: new Date(),
      value: usage.heapUsed,
      metadata: {
        heapTotal: usage.heapTotal,
        external: usage.external,
        arrayBuffers: usage.arrayBuffers
      }
    });
    
    // Keep only last 100 snapshots
    if (this.memorySnapshots.length > 100) {
      this.memorySnapshots = this.memorySnapshots.slice(-100);
    }
  }

  /**
   * Get comprehensive metrics
   */
  getMetrics(): AggregationMetricSummary {
    const totalAggregations = this.eventCounts.get(AggregationEventType.STARTED) || 0;
    const successfulAggregations = this.eventCounts.get(AggregationEventType.COMPLETED) || 0;
    const failedAggregations = this.eventCounts.get(AggregationEventType.FAILED) || 0;
    
    return {
      totalAggregations,
      successfulAggregations,
      failedAggregations,
      averageProcessingTime: this.calculateAverage(this.processingTimes),
      averageConfidence: this.calculateAverage(this.confidenceScores),
      totalConflicts: this.conflictMetrics.detected,
      resolvedConflicts: this.conflictMetrics.resolved,
      strategyUsage: new Map(this.strategyUsage),
      eventCounts: new Map(this.eventCounts),
      performanceP50: this.calculatePercentile(this.processingTimes, 0.5),
      performanceP95: this.calculatePercentile(this.processingTimes, 0.95),
      performanceP99: this.calculatePercentile(this.processingTimes, 0.99)
    };
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics(): Record<string, any> {
    return {
      processingTimes: {
        count: this.processingTimes.length,
        average: this.calculateAverage(this.processingTimes),
        min: Math.min(...this.processingTimes),
        max: Math.max(...this.processingTimes),
        p50: this.calculatePercentile(this.processingTimes, 0.5),
        p95: this.calculatePercentile(this.processingTimes, 0.95),
        p99: this.calculatePercentile(this.processingTimes, 0.99)
      },
      confidence: {
        average: this.calculateAverage(this.confidenceScores),
        min: Math.min(...this.confidenceScores),
        max: Math.max(...this.confidenceScores)
      },
      memory: this.getMemoryMetrics(),
      throughput: this.calculateThroughput()
    };
  }

  /**
   * Get memory metrics
   */
  private getMemoryMetrics(): Record<string, any> {
    if (this.memorySnapshots.length === 0) {
      return { current: process.memoryUsage().heapUsed };
    }
    
    const values = this.memorySnapshots.map(s => s.value);
    return {
      current: process.memoryUsage().heapUsed,
      average: this.calculateAverage(values),
      min: Math.min(...values),
      max: Math.max(...values),
      trend: this.calculateMemoryTrend()
    };
  }

  /**
   * Calculate memory usage trend
   */
  private calculateMemoryTrend(): string {
    if (this.memorySnapshots.length < 2) return 'stable';
    
    const recent = this.memorySnapshots.slice(-10);
    const older = this.memorySnapshots.slice(-20, -10);
    
    if (older.length === 0) return 'stable';
    
    const recentAvg = this.calculateAverage(recent.map(s => s.value));
    const olderAvg = this.calculateAverage(older.map(s => s.value));
    
    const change = (recentAvg - olderAvg) / olderAvg;
    
    if (change > 0.1) return 'increasing';
    if (change < -0.1) return 'decreasing';
    return 'stable';
  }

  /**
   * Calculate throughput
   */
  private calculateThroughput(): number {
    const runtime = Date.now() - this.startTime.getTime();
    const completed = this.eventCounts.get(AggregationEventType.COMPLETED) || 0;
    
    if (runtime === 0) return 0;
    
    // Aggregations per second
    return Number((completed / (runtime / 1000)).toFixed(2));
  }

  /**
   * Calculate average
   */
  private calculateAverage(values: number[]): number {
    if (values.length === 0) return 0;
    return Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(4));
  }

  /**
   * Calculate percentile
   */
  private calculatePercentile(values: number[], percentile: number): number {
    if (values.length === 0) return 0;
    
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil(percentile * sorted.length) - 1;
    
    return sorted[Math.max(0, index)];
  }

  /**
   * Get events by type
   */
  getEventsByType(type: AggregationEventType): AggregationEvent[] {
    return this.events.filter(e => e.type === type);
  }

  /**
   * Get recent events
   */
  getRecentEvents(count: number = 10): AggregationEvent[] {
    return this.events.slice(-count);
  }

  /**
   * Clear metrics
   */
  clear(): void {
    this.events = [];
    this.processingTimes = [];
    this.confidenceScores = [];
    this.strategyUsage.clear();
    this.eventCounts.clear();
    this.conflictMetrics = {
      detected: 0,
      resolved: 0,
      failed: 0
    };
    this.memorySnapshots = [];
    this.startTime = new Date();
  }

  /**
   * Export metrics as JSON
   */
  exportMetrics(): string {
    return JSON.stringify({
      summary: this.getMetrics(),
      performance: this.getPerformanceMetrics(),
      events: this.events.slice(-100), // Last 100 events
      timestamp: new Date().toISOString()
    }, null, 2);
  }
}
