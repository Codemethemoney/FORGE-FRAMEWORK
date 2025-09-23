/**
 * Performance Tracker for Confidence Scoring
 * Tracks and analyzes confidence scoring performance over time
 */

import { EventEmitter } from 'eventemitter3';
import {
  ConfidenceScore,
  ConfidenceResult,
  HistoricalConfidence,
  ConfidenceTrend,
  TrendDataPoint,
} from '../types/confidence-types';

export interface PerformanceMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  mse: number;
  mae: number;
  calibrationError: number;
  brierScore: number;
}

export interface PerformanceSnapshot {
  timestamp: number;
  taskId: string;
  taskType: string;
  predicted: ConfidenceScore;
  actual?: ConfidenceScore;
  error?: number;
  metrics?: PerformanceMetrics;
  metadata?: Record<string, any>;
}

export interface PerformanceReport {
  period: {
    start: number;
    end: number;
    duration: number;
  };
  totalPredictions: number;
  metrics: PerformanceMetrics;
  byTaskType: Map<string, PerformanceMetrics>;
  trends: {
    accuracy: number; // Slope
    error: number; // Slope
    confidence: number; // Average
  };
  issues: Array<{
    type: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
    affectedTasks: number;
  }>;
  recommendations: string[];
}

export class PerformanceTracker extends EventEmitter {
  private snapshots: PerformanceSnapshot[];
  private maxSnapshots: number;
  private metricsCache: Map<string, PerformanceMetrics>;
  private trendWindow: number;
  private calibrationBins: number;

  constructor(config?: {
    maxSnapshots?: number;
    trendWindow?: number;
    calibrationBins?: number;
  }) {
    super();
    
    this.snapshots = [];
    this.maxSnapshots = config?.maxSnapshots || 10000;
    this.trendWindow = config?.trendWindow || 100;
    this.calibrationBins = config?.calibrationBins || 10;
    this.metricsCache = new Map();
  }

  /**
   * Record a prediction
   */
  recordPrediction(
    taskId: string,
    taskType: string,
    predicted: ConfidenceScore,
    metadata?: Record<string, any>
  ): void {
    const snapshot: PerformanceSnapshot = {
      timestamp: Date.now(),
      taskId,
      taskType,
      predicted,
      metadata,
    };

    this.addSnapshot(snapshot);
    this.emit('prediction:recorded', snapshot);
  }

  /**
   * Update with actual result
   */
  updateActual(taskId: string, actual: ConfidenceScore): void {
    const snapshot = this.snapshots.find(s => s.taskId === taskId);
    
    if (snapshot) {
      snapshot.actual = actual;
      snapshot.error = Math.abs(snapshot.predicted - actual);
      
      // Invalidate cache for this task type
      this.metricsCache.delete(snapshot.taskType);
      
      this.emit('actual:updated', {
        taskId,
        predicted: snapshot.predicted,
        actual,
        error: snapshot.error,
      });
    }
  }

  /**
   * Calculate performance metrics
   */
  calculateMetrics(taskType?: string): PerformanceMetrics {
    // Check cache
    const cacheKey = taskType || '_all';
    const cached = this.metricsCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    // Filter snapshots
    const relevantSnapshots = taskType
      ? this.snapshots.filter(s => s.taskType === taskType && s.actual !== undefined)
      : this.snapshots.filter(s => s.actual !== undefined);

    if (relevantSnapshots.length === 0) {
      return this.getDefaultMetrics();
    }

    // Calculate metrics
    const metrics = this.computeMetrics(relevantSnapshots);
    
    // Cache results
    this.metricsCache.set(cacheKey, metrics);
    
    return metrics;
  }

  /**
   * Generate performance report
   */
  generateReport(
    startTime?: number,
    endTime?: number
  ): PerformanceReport {
    const start = startTime || this.snapshots[0]?.timestamp || Date.now();
    const end = endTime || Date.now();
    
    // Filter snapshots by time range
    const periodSnapshots = this.snapshots.filter(
      s => s.timestamp >= start && s.timestamp <= end
    );

    // Overall metrics
    const overallMetrics = this.computeMetrics(
      periodSnapshots.filter(s => s.actual !== undefined)
    );

    // By task type
    const byTaskType = new Map<string, PerformanceMetrics>();
    const taskTypes = new Set(periodSnapshots.map(s => s.taskType));
    
    for (const taskType of taskTypes) {
      const typeSnapshots = periodSnapshots.filter(
        s => s.taskType === taskType && s.actual !== undefined
      );
      if (typeSnapshots.length > 0) {
        byTaskType.set(taskType, this.computeMetrics(typeSnapshots));
      }
    }

    // Calculate trends
    const trends = this.calculateTrends(periodSnapshots);
    
    // Identify issues
    const issues = this.identifyIssues(periodSnapshots, overallMetrics);
    
    // Generate recommendations
    const recommendations = this.generateRecommendations(overallMetrics, issues);

    return {
      period: {
        start,
        end,
        duration: end - start,
      },
      totalPredictions: periodSnapshots.length,
      metrics: overallMetrics,
      byTaskType,
      trends,
      issues,
      recommendations,
    };
  }

  /**
   * Get historical trend
   */
  getTrend(
    metric: 'accuracy' | 'error' | 'confidence',
    window?: number
  ): ConfidenceTrend {
    const w = window || this.trendWindow;
    const recentSnapshots = this.snapshots.slice(-w);
    
    if (recentSnapshots.length === 0) {
      return {
        period: 'hourly',
        data: [],
        statistics: {
          mean: 0,
          median: 0,
          stdDev: 0,
          min: 0,
          max: 0,
          trend: 0,
        },
      };
    }

    // Group by time buckets
    const buckets = this.groupByTimeBuckets(recentSnapshots, 'hourly');
    
    // Calculate metrics for each bucket
    const data: TrendDataPoint[] = [];
    
    for (const [timestamp, snapshots] of buckets) {
      const validSnapshots = snapshots.filter(s => s.actual !== undefined);
      
      if (validSnapshots.length > 0) {
        let value: number;
        
        switch (metric) {
          case 'accuracy':
            value = this.calculateAccuracy(validSnapshots);
            break;
          case 'error':
            value = this.calculateMeanError(validSnapshots);
            break;
          case 'confidence':
            value = this.calculateMeanConfidence(validSnapshots);
            break;
        }
        
        data.push({
          timestamp,
          score: value,
          level: this.getConfidenceLevel(value),
          taskCount: validSnapshots.length,
          successRate: this.calculateSuccessRate(validSnapshots),
        });
      }
    }

    // Calculate statistics
    const values = data.map(d => d.score);
    const statistics = {
      mean: this.mean(values),
      median: this.median(values),
      stdDev: this.stdDev(values),
      min: Math.min(...values),
      max: Math.max(...values),
      trend: this.calculateTrendSlope(data),
    };

    return {
      period: 'hourly',
      data,
      statistics,
    };
  }

  /**
   * Get snapshots for analysis
   */
  getSnapshots(
    filter?: {
      taskType?: string;
      startTime?: number;
      endTime?: number;
      hasActual?: boolean;
    }
  ): PerformanceSnapshot[] {
    let filtered = [...this.snapshots];
    
    if (filter?.taskType) {
      filtered = filtered.filter(s => s.taskType === filter.taskType);
    }
    
    if (filter?.startTime) {
      filtered = filtered.filter(s => s.timestamp >= filter.startTime!);
    }
    
    if (filter?.endTime) {
      filtered = filtered.filter(s => s.timestamp <= filter.endTime!);
    }
    
    if (filter?.hasActual) {
      filtered = filtered.filter(s => s.actual !== undefined);
    }
    
    return filtered;
  }

  /**
   * Clear old snapshots
   */
  cleanup(olderThan?: number): number {
    const cutoff = olderThan || Date.now() - (30 * 24 * 60 * 60 * 1000); // 30 days
    const originalLength = this.snapshots.length;
    
    this.snapshots = this.snapshots.filter(s => s.timestamp >= cutoff);
    
    // Clear cache
    this.metricsCache.clear();
    
    const removed = originalLength - this.snapshots.length;
    if (removed > 0) {
      this.emit('cleanup:complete', { removed, remaining: this.snapshots.length });
    }
    
    return removed;
  }

  // Private helper methods

  private addSnapshot(snapshot: PerformanceSnapshot): void {
    this.snapshots.push(snapshot);
    
    // Enforce size limit
    if (this.snapshots.length > this.maxSnapshots) {
      this.snapshots.shift();
    }
  }

  private computeMetrics(snapshots: PerformanceSnapshot[]): PerformanceMetrics {
    if (snapshots.length === 0) {
      return this.getDefaultMetrics();
    }

    // Calculate errors
    const errors = snapshots.map(s => s.error || 0);
    const squaredErrors = errors.map(e => e * e);
    
    // Calculate classification metrics (threshold at 0.5)
    let truePositives = 0;
    let falsePositives = 0;
    let trueNegatives = 0;
    let falseNegatives = 0;
    
    for (const snapshot of snapshots) {
      const predictedHigh = snapshot.predicted >= 0.5;
      const actualHigh = (snapshot.actual || 0) >= 0.5;
      
      if (predictedHigh && actualHigh) truePositives++;
      else if (predictedHigh && !actualHigh) falsePositives++;
      else if (!predictedHigh && actualHigh) falseNegatives++;
      else trueNegatives++;
    }
    
    const total = snapshots.length;
    const accuracy = (truePositives + trueNegatives) / total;
    const precision = truePositives / (truePositives + falsePositives) || 0;
    const recall = truePositives / (truePositives + falseNegatives) || 0;
    const f1Score = 2 * (precision * recall) / (precision + recall) || 0;
    
    // Calculate regression metrics
    const mse = this.mean(squaredErrors);
    const mae = this.mean(errors);
    
    // Calculate calibration error
    const calibrationError = this.calculateCalibrationError(snapshots);
    
    // Calculate Brier score
    const brierScore = this.calculateBrierScore(snapshots);
    
    return {
      accuracy,
      precision,
      recall,
      f1Score,
      mse,
      mae,
      calibrationError,
      brierScore,
    };
  }

  private calculateCalibrationError(snapshots: PerformanceSnapshot[]): number {
    // Expected Calibration Error (ECE)
    const bins = new Array(this.calibrationBins).fill(0).map(() => ({
      count: 0,
      sumPredicted: 0,
      sumActual: 0,
    }));
    
    for (const snapshot of snapshots) {
      const binIndex = Math.min(
        Math.floor(snapshot.predicted * this.calibrationBins),
        this.calibrationBins - 1
      );
      bins[binIndex].count++;
      bins[binIndex].sumPredicted += snapshot.predicted;
      bins[binIndex].sumActual += snapshot.actual || 0;
    }
    
    let ece = 0;
    const total = snapshots.length;
    
    for (const bin of bins) {
      if (bin.count > 0) {
        const avgPredicted = bin.sumPredicted / bin.count;
        const avgActual = bin.sumActual / bin.count;
        const binWeight = bin.count / total;
        ece += binWeight * Math.abs(avgPredicted - avgActual);
      }
    }
    
    return ece;
  }

  private calculateBrierScore(snapshots: PerformanceSnapshot[]): number {
    const scores = snapshots.map(s => {
      const predicted = s.predicted;
      const actual = s.actual || 0;
      return Math.pow(predicted - actual, 2);
    });
    
    return this.mean(scores);
  }

  private calculateTrends(snapshots: PerformanceSnapshot[]): {
    accuracy: number;
    error: number;
    confidence: number;
  } {
    const validSnapshots = snapshots.filter(s => s.actual !== undefined);
    
    if (validSnapshots.length < 2) {
      return { accuracy: 0, error: 0, confidence: 0 };
    }

    // Sort by timestamp
    validSnapshots.sort((a, b) => a.timestamp - b.timestamp);
    
    // Calculate rolling metrics
    const windowSize = Math.min(20, Math.floor(validSnapshots.length / 5));
    const accuracies: number[] = [];
    const errors: number[] = [];
    const confidences: number[] = [];
    
    for (let i = windowSize; i <= validSnapshots.length; i++) {
      const window = validSnapshots.slice(i - windowSize, i);
      accuracies.push(this.calculateAccuracy(window));
      errors.push(this.calculateMeanError(window));
      confidences.push(this.calculateMeanConfidence(window));
    }
    
    return {
      accuracy: this.calculateSlope(accuracies),
      error: this.calculateSlope(errors),
      confidence: this.mean(confidences),
    };
  }

  private identifyIssues(
    snapshots: PerformanceSnapshot[],
    metrics: PerformanceMetrics
  ): Array<{
    type: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
    affectedTasks: number;
  }> {
    const issues: Array<{
      type: string;
      severity: 'low' | 'medium' | 'high';
      description: string;
      affectedTasks: number;
    }> = [];

    // Check accuracy
    if (metrics.accuracy < 0.6) {
      issues.push({
        type: 'low_accuracy',
        severity: 'high',
        description: `Accuracy is ${(metrics.accuracy * 100).toFixed(1)}%, below acceptable threshold`,
        affectedTasks: snapshots.length,
      });
    }

    // Check calibration
    if (metrics.calibrationError > 0.15) {
      issues.push({
        type: 'poor_calibration',
        severity: 'medium',
        description: `Calibration error is ${(metrics.calibrationError * 100).toFixed(1)}%, predictions not well-calibrated`,
        affectedTasks: snapshots.length,
      });
    }

    // Check for systematic bias
    const validSnapshots = snapshots.filter(s => s.actual !== undefined);
    const meanError = this.calculateMeanSignedError(validSnapshots);
    
    if (Math.abs(meanError) > 0.1) {
      issues.push({
        type: 'systematic_bias',
        severity: meanError > 0 ? 'medium' : 'medium',
        description: meanError > 0 
          ? `Systematic overconfidence detected (${(meanError * 100).toFixed(1)}%)`
          : `Systematic underconfidence detected (${(Math.abs(meanError) * 100).toFixed(1)}%)`,
        affectedTasks: validSnapshots.length,
      });
    }

    // Check for high variance
    const errors = validSnapshots.map(s => s.error || 0);
    const errorStdDev = this.stdDev(errors);
    
    if (errorStdDev > 0.2) {
      issues.push({
        type: 'high_variance',
        severity: 'low',
        description: `High prediction variance (σ = ${(errorStdDev * 100).toFixed(1)}%)`,
        affectedTasks: validSnapshots.length,
      });
    }

    // Check specific task types
    const taskTypeMetrics = new Map<string, PerformanceMetrics>();
    const taskTypes = new Set(snapshots.map(s => s.taskType));
    
    for (const taskType of taskTypes) {
      const typeSnapshots = snapshots.filter(
        s => s.taskType === taskType && s.actual !== undefined
      );
      if (typeSnapshots.length >= 5) {
        const typeMetrics = this.computeMetrics(typeSnapshots);
        taskTypeMetrics.set(taskType, typeMetrics);
        
        if (typeMetrics.accuracy < 0.5) {
          issues.push({
            type: 'task_type_performance',
            severity: 'medium',
            description: `Poor performance for ${taskType} tasks (accuracy: ${(typeMetrics.accuracy * 100).toFixed(1)}%)`,
            affectedTasks: typeSnapshots.length,
          });
        }
      }
    }

    return issues;
  }

  private generateRecommendations(
    metrics: PerformanceMetrics,
    issues: Array<{ type: string; severity: string }>
  ): string[] {
    const recommendations: string[] = [];

    // Based on metrics
    if (metrics.accuracy < 0.7) {
      recommendations.push('Consider retraining confidence models with more data');
    }

    if (metrics.calibrationError > 0.1) {
      recommendations.push('Apply calibration techniques (Platt scaling or isotonic regression)');
    }

    if (metrics.mae > 0.15) {
      recommendations.push('Review and adjust confidence calculation weights');
    }

    // Based on issues
    const hasSystematicBias = issues.some(i => i.type === 'systematic_bias');
    if (hasSystematicBias) {
      recommendations.push('Implement bias correction in confidence scoring');
    }

    const hasHighVariance = issues.some(i => i.type === 'high_variance');
    if (hasHighVariance) {
      recommendations.push('Use ensemble methods to reduce prediction variance');
    }

    const hasTaskTypeIssues = issues.some(i => i.type === 'task_type_performance');
    if (hasTaskTypeIssues) {
      recommendations.push('Develop specialized models for underperforming task types');
    }

    // General recommendations
    if (metrics.f1Score < 0.7) {
      recommendations.push('Balance precision and recall in confidence thresholds');
    }

    return recommendations;
  }

  private groupByTimeBuckets(
    snapshots: PerformanceSnapshot[],
    period: 'hourly' | 'daily' | 'weekly'
  ): Map<number, PerformanceSnapshot[]> {
    const buckets = new Map<number, PerformanceSnapshot[]>();
    const bucketSize = this.getBucketSize(period);
    
    for (const snapshot of snapshots) {
      const bucketTime = Math.floor(snapshot.timestamp / bucketSize) * bucketSize;
      
      if (!buckets.has(bucketTime)) {
        buckets.set(bucketTime, []);
      }
      buckets.get(bucketTime)!.push(snapshot);
    }
    
    return buckets;
  }

  private getBucketSize(period: 'hourly' | 'daily' | 'weekly'): number {
    const hour = 60 * 60 * 1000;
    
    switch (period) {
      case 'hourly':
        return hour;
      case 'daily':
        return 24 * hour;
      case 'weekly':
        return 7 * 24 * hour;
    }
  }

  private calculateAccuracy(snapshots: PerformanceSnapshot[]): number {
    const validSnapshots = snapshots.filter(s => s.actual !== undefined);
    if (validSnapshots.length === 0) return 0;
    
    const threshold = 0.5;
    let correct = 0;
    
    for (const snapshot of validSnapshots) {
      const predictedHigh = snapshot.predicted >= threshold;
      const actualHigh = (snapshot.actual || 0) >= threshold;
      
      if (predictedHigh === actualHigh) {
        correct++;
      }
    }
    
    return correct / validSnapshots.length;
  }

  private calculateMeanError(snapshots: PerformanceSnapshot[]): number {
    const errors = snapshots.map(s => s.error || 0);
    return this.mean(errors);
  }

  private calculateMeanSignedError(snapshots: PerformanceSnapshot[]): number {
    const errors = snapshots.map(s => 
      s.actual !== undefined ? s.predicted - s.actual : 0
    );
    return this.mean(errors);
  }

  private calculateMeanConfidence(snapshots: PerformanceSnapshot[]): number {
    const confidences = snapshots.map(s => s.predicted);
    return this.mean(confidences);
  }

  private calculateSuccessRate(snapshots: PerformanceSnapshot[]): number {
    const successful = snapshots.filter(s => 
      s.actual !== undefined && s.actual >= 0.5
    ).length;
    return snapshots.length > 0 ? successful / snapshots.length : 0;
  }

  private calculateTrendSlope(data: TrendDataPoint[]): number {
    if (data.length < 2) return 0;
    
    const x = data.map((_, i) => i);
    const y = data.map(d => d.score);
    
    return this.calculateSlope(y);
  }

  private calculateSlope(values: number[]): number {
    if (values.length < 2) return 0;
    
    const n = values.length;
    const x = Array.from({ length: n }, (_, i) => i);
    
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = values.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * values[i], 0);
    const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);
    
    return (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  }

  private mean(values: number[]): number {
    return values.length > 0
      ? values.reduce((sum, v) => sum + v, 0) / values.length
      : 0;
  }

  private median(values: number[]): number {
    if (values.length === 0) return 0;
    
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    
    return sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  }

  private stdDev(values: number[]): number {
    if (values.length === 0) return 0;
    
    const m = this.mean(values);
    const squaredDiffs = values.map(v => Math.pow(v - m, 2));
    const variance = this.mean(squaredDiffs);
    
    return Math.sqrt(variance);
  }

  private getConfidenceLevel(score: number): any {
    if (score < 0.2) return 'very_low';
    if (score < 0.4) return 'low';
    if (score < 0.6) return 'moderate';
    if (score < 0.8) return 'high';
    return 'very_high';
  }

  private getDefaultMetrics(): PerformanceMetrics {
    return {
      accuracy: 0,
      precision: 0,
      recall: 0,
      f1Score: 0,
      mse: 1,
      mae: 0.5,
      calibrationError: 0.5,
      brierScore: 0.5,
    };
  }
}
