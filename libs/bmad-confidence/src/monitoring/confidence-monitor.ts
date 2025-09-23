/**
 * Confidence Monitor for B-Mad System
 * Real-time monitoring and alerting for confidence scoring
 */

import { EventEmitter } from 'eventemitter3';
import {
  ConfidenceScore,
  ConfidenceResult,
  ConfidenceLevel,
  ConfidenceTrend,
} from '../types/confidence-types';
import { BMadTask } from '../core/confidence-engine';

export interface MonitoringConfig {
  enabled: boolean;
  sampleRate: number; // 0-1, percentage of tasks to monitor
  windowSize: number; // Number of samples for moving averages
  alertThresholds: {
    lowConfidence: ConfidenceScore;
    highError: number;
    rapidDecline: number;
    stagnation: number;
  };
  checkInterval: number; // ms between health checks
  metricsRetention: number; // ms to retain metrics
}

export interface MonitoringMetrics {
  timestamp: number;
  period: {
    start: number;
    end: number;
  };
  samples: number;
  averageConfidence: ConfidenceScore;
  confidenceDistribution: Map<ConfidenceLevel, number>;
  errorRate: number;
  averageError: number;
  trend: 'improving' | 'stable' | 'declining';
  alerts: MonitoringAlert[];
  healthScore: number;
}

export interface MonitoringAlert {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  timestamp: number;
  taskId?: string;
  value?: number;
  threshold?: number;
  acknowledged: boolean;
}

export enum AlertType {
  LOW_CONFIDENCE = 'low_confidence',
  HIGH_ERROR = 'high_error',
  RAPID_DECLINE = 'rapid_decline',
  STAGNATION = 'stagnation',
  ANOMALY = 'anomaly',
  SYSTEM_ISSUE = 'system_issue',
}

export enum AlertSeverity {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical',
}

export interface HealthStatus {
  healthy: boolean;
  score: number; // 0-100
  issues: string[];
  lastCheck: number;
  uptime: number;
  tasksMonitored: number;
  alertsActive: number;
}

export class ConfidenceMonitor extends EventEmitter {
  private config: MonitoringConfig;
  private metrics: MonitoringMetrics[];
  private alerts: Map<string, MonitoringAlert>;
  private samples: Array<{
    taskId: string;
    confidence: ConfidenceScore;
    actual?: ConfidenceScore;
    error?: number;
    timestamp: number;
  }>;
  private healthCheckInterval: NodeJS.Timeout | null;
  private startTime: number;
  private tasksMonitored: number;
  private isRunning: boolean;
  
  constructor(config?: Partial<MonitoringConfig>) {
    super();
    
    this.config = {
      enabled: true,
      sampleRate: 1.0,
      windowSize: 100,
      alertThresholds: {
        lowConfidence: 0.3,
        highError: 0.3,
        rapidDecline: 0.2,
        stagnation: 0.05,
      },
      checkInterval: 30000, // 30 seconds
      metricsRetention: 24 * 60 * 60 * 1000, // 24 hours
      ...config,
    };
    
    this.metrics = [];
    this.alerts = new Map();
    this.samples = [];
    this.healthCheckInterval = null;
    this.startTime = Date.now();
    this.tasksMonitored = 0;
    this.isRunning = false;
  }

  /**
   * Start monitoring
   */
  start(): void {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    this.startTime = Date.now();
    
    // Start periodic health checks
    if (this.config.enabled) {
      this.healthCheckInterval = setInterval(
        () => this.performHealthCheck(),
        this.config.checkInterval
      );
    }
    
    this.emit('monitor:started');
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
    
    this.emit('monitor:stopped');
  }

  /**
   * Monitor a confidence prediction
   */
  monitor(
    task: BMadTask,
    result: ConfidenceResult
  ): void {
    if (!this.config.enabled || !this.isRunning) {
      return;
    }

    // Apply sampling rate
    if (Math.random() > this.config.sampleRate) {
      return;
    }

    this.tasksMonitored++;
    
    // Add sample
    const sample = {
      taskId: task.id,
      confidence: result.confidence,
      timestamp: Date.now(),
    };
    
    this.samples.push(sample);
    
    // Limit sample size
    if (this.samples.length > this.config.windowSize * 2) {
      this.samples = this.samples.slice(-this.config.windowSize);
    }
    
    // Check for immediate alerts
    this.checkAlertConditions(sample);
    
    this.emit('sample:added', sample);
  }

  /**
   * Update with actual result
   */
  updateActual(
    taskId: string,
    actual: ConfidenceScore
  ): void {
    const sample = this.samples.find(s => s.taskId === taskId);
    
    if (sample) {
      sample.actual = actual;
      sample.error = Math.abs(sample.confidence - actual);
      
      // Check error-based alerts
      if (sample.error > this.config.alertThresholds.highError) {
        this.createAlert(
          AlertType.HIGH_ERROR,
          AlertSeverity.WARNING,
          `High prediction error: ${(sample.error * 100).toFixed(1)}%`,
          taskId,
          sample.error
        );
      }
      
      this.emit('actual:updated', {
        taskId,
        error: sample.error,
      });
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(period?: number): MonitoringMetrics {
    const now = Date.now();
    const start = period ? now - period : now - this.config.checkInterval;
    
    // Filter samples by period
    const periodSamples = this.samples.filter(
      s => s.timestamp >= start
    );
    
    if (periodSamples.length === 0) {
      return this.getEmptyMetrics(start, now);
    }

    // Calculate metrics
    const confidences = periodSamples.map(s => s.confidence);
    const avgConfidence = this.mean(confidences);
    
    // Confidence distribution
    const distribution = this.calculateDistribution(confidences);
    
    // Error metrics
    const samplesWithActual = periodSamples.filter(s => s.actual !== undefined);
    const errorRate = samplesWithActual.length > 0
      ? samplesWithActual.filter(s => s.error! > this.config.alertThresholds.highError).length / samplesWithActual.length
      : 0;
    const avgError = samplesWithActual.length > 0
      ? this.mean(samplesWithActual.map(s => s.error!))
      : 0;
    
    // Trend
    const trend = this.calculateTrend(periodSamples);
    
    // Active alerts
    const activeAlerts = Array.from(this.alerts.values())
      .filter(a => !a.acknowledged && a.timestamp >= start);
    
    // Health score
    const healthScore = this.calculateHealthScore(
      avgConfidence,
      errorRate,
      trend,
      activeAlerts.length
    );
    
    const metrics: MonitoringMetrics = {
      timestamp: now,
      period: { start, end: now },
      samples: periodSamples.length,
      averageConfidence: avgConfidence,
      confidenceDistribution: distribution,
      errorRate,
      averageError: avgError,
      trend,
      alerts: activeAlerts,
      healthScore,
    };
    
    // Store metrics
    this.metrics.push(metrics);
    this.cleanOldMetrics();
    
    return metrics;
  }

  /**
   * Get health status
   */
  getHealthStatus(): HealthStatus {
    const metrics = this.getMetrics();
    const issues: string[] = [];
    
    // Check for issues
    if (metrics.averageConfidence < this.config.alertThresholds.lowConfidence) {
      issues.push('Low average confidence');
    }
    
    if (metrics.errorRate > 0.2) {
      issues.push('High error rate');
    }
    
    if (metrics.trend === 'declining') {
      issues.push('Declining performance trend');
    }
    
    const activeAlerts = Array.from(this.alerts.values())
      .filter(a => !a.acknowledged);
    
    if (activeAlerts.length > 5) {
      issues.push(`${activeAlerts.length} active alerts`);
    }
    
    const healthy = issues.length === 0 && metrics.healthScore >= 70;
    
    return {
      healthy,
      score: metrics.healthScore,
      issues,
      lastCheck: Date.now(),
      uptime: Date.now() - this.startTime,
      tasksMonitored: this.tasksMonitored,
      alertsActive: activeAlerts.length,
    };
  }

  /**
   * Get active alerts
   */
  getAlerts(
    filter?: {
      type?: AlertType;
      severity?: AlertSeverity;
      acknowledged?: boolean;
      since?: number;
    }
  ): MonitoringAlert[] {
    let alerts = Array.from(this.alerts.values());
    
    if (filter) {
      if (filter.type !== undefined) {
        alerts = alerts.filter(a => a.type === filter.type);
      }
      if (filter.severity !== undefined) {
        alerts = alerts.filter(a => a.severity === filter.severity);
      }
      if (filter.acknowledged !== undefined) {
        alerts = alerts.filter(a => a.acknowledged === filter.acknowledged);
      }
      if (filter.since !== undefined) {
        alerts = alerts.filter(a => a.timestamp >= filter.since);
      }
    }
    
    return alerts.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Acknowledge an alert
   */
  acknowledgeAlert(alertId: string): boolean {
    const alert = this.alerts.get(alertId);
    
    if (alert) {
      alert.acknowledged = true;
      this.emit('alert:acknowledged', alert);
      return true;
    }
    
    return false;
  }

  /**
   * Clear old alerts
   */
  clearAlerts(olderThan?: number): number {
    const cutoff = olderThan || Date.now() - (24 * 60 * 60 * 1000);
    const toRemove: string[] = [];
    
    for (const [id, alert] of this.alerts) {
      if (alert.timestamp < cutoff || alert.acknowledged) {
        toRemove.push(id);
      }
    }
    
    for (const id of toRemove) {
      this.alerts.delete(id);
    }
    
    return toRemove.length;
  }

  /**
   * Get monitoring statistics
   */
  getStatistics(): {
    uptime: number;
    tasksMonitored: number;
    samplesCollected: number;
    alertsGenerated: number;
    currentSampleRate: number;
    averageHealthScore: number;
    metricsStored: number;
  } {
    const uptime = Date.now() - this.startTime;
    const alertsGenerated = this.alerts.size;
    const avgHealthScore = this.metrics.length > 0
      ? this.mean(this.metrics.map(m => m.healthScore))
      : 100;
    
    return {
      uptime,
      tasksMonitored: this.tasksMonitored,
      samplesCollected: this.samples.length,
      alertsGenerated,
      currentSampleRate: this.config.sampleRate,
      averageHealthScore: avgHealthScore,
      metricsStored: this.metrics.length,
    };
  }

  /**
   * Export monitoring data
   */
  export(): {
    config: MonitoringConfig;
    metrics: MonitoringMetrics[];
    alerts: MonitoringAlert[];
    statistics: any;
  } {
    return {
      config: { ...this.config },
      metrics: [...this.metrics],
      alerts: Array.from(this.alerts.values()),
      statistics: this.getStatistics(),
    };
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<MonitoringConfig>): void {
    this.config = { ...this.config, ...config };
    
    // Restart health checks if interval changed
    if (config.checkInterval && this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = setInterval(
        () => this.performHealthCheck(),
        this.config.checkInterval
      );
    }
    
    this.emit('config:updated', this.config);
  }

  // Private helper methods

  private performHealthCheck(): void {
    const health = this.getHealthStatus();
    
    if (!health.healthy) {
      this.createAlert(
        AlertType.SYSTEM_ISSUE,
        AlertSeverity.WARNING,
        `System health degraded: ${health.issues.join(', ')}`,
        undefined,
        health.score
      );
    }
    
    this.emit('health:checked', health);
  }

  private checkAlertConditions(sample: any): void {
    // Low confidence alert
    if (sample.confidence < this.config.alertThresholds.lowConfidence) {
      this.createAlert(
        AlertType.LOW_CONFIDENCE,
        AlertSeverity.WARNING,
        `Low confidence: ${(sample.confidence * 100).toFixed(1)}%`,
        sample.taskId,
        sample.confidence
      );
    }
    
    // Check for rapid decline
    if (this.samples.length >= 10) {
      const recent = this.samples.slice(-10);
      const trend = this.calculateTrend(recent);
      
      if (trend === 'declining') {
        const decline = this.calculateDeclineRate(recent);
        if (decline > this.config.alertThresholds.rapidDecline) {
          this.createAlert(
            AlertType.RAPID_DECLINE,
            AlertSeverity.ERROR,
            `Rapid confidence decline: ${(decline * 100).toFixed(1)}% drop`,
            undefined,
            decline
          );
        }
      }
    }
    
    // Check for stagnation
    if (this.samples.length >= 20) {
      const recent = this.samples.slice(-20);
      const variance = this.calculateVariance(recent.map(s => s.confidence));
      
      if (variance < this.config.alertThresholds.stagnation) {
        this.createAlert(
          AlertType.STAGNATION,
          AlertSeverity.INFO,
          'Confidence scores showing little variation',
          undefined,
          variance
        );
      }
    }
    
    // Anomaly detection
    const anomaly = this.detectAnomaly(sample.confidence);
    if (anomaly) {
      this.createAlert(
        AlertType.ANOMALY,
        AlertSeverity.WARNING,
        `Anomalous confidence score detected`,
        sample.taskId,
        sample.confidence
      );
    }
  }

  private createAlert(
    type: AlertType,
    severity: AlertSeverity,
    message: string,
    taskId?: string,
    value?: number
  ): void {
    const alertId = `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const alert: MonitoringAlert = {
      id: alertId,
      type,
      severity,
      message,
      timestamp: Date.now(),
      taskId,
      value,
      threshold: this.getThresholdForType(type),
      acknowledged: false,
    };
    
    this.alerts.set(alertId, alert);
    
    // Limit alert count
    if (this.alerts.size > 100) {
      // Remove oldest acknowledged alert
      const oldestAcknowledged = Array.from(this.alerts.values())
        .filter(a => a.acknowledged)
        .sort((a, b) => a.timestamp - b.timestamp)[0];
      
      if (oldestAcknowledged) {
        this.alerts.delete(oldestAcknowledged.id);
      }
    }
    
    this.emit('alert:created', alert);
    
    // Emit severity-specific event
    this.emit(`alert:${severity}`, alert);
  }

  private getThresholdForType(type: AlertType): number | undefined {
    switch (type) {
      case AlertType.LOW_CONFIDENCE:
        return this.config.alertThresholds.lowConfidence;
      case AlertType.HIGH_ERROR:
        return this.config.alertThresholds.highError;
      case AlertType.RAPID_DECLINE:
        return this.config.alertThresholds.rapidDecline;
      case AlertType.STAGNATION:
        return this.config.alertThresholds.stagnation;
      default:
        return undefined;
    }
  }

  private calculateDistribution(confidences: ConfidenceScore[]): Map<ConfidenceLevel, number> {
    const distribution = new Map<ConfidenceLevel, number>();
    const levels: ConfidenceLevel[] = ['very_low', 'low', 'moderate', 'high', 'very_high'];
    
    for (const level of levels) {
      distribution.set(level, 0);
    }
    
    for (const confidence of confidences) {
      const level = this.getConfidenceLevel(confidence);
      distribution.set(level, (distribution.get(level) || 0) + 1);
    }
    
    return distribution;
  }

  private getConfidenceLevel(score: ConfidenceScore): ConfidenceLevel {
    if (score < 0.2) return 'very_low';
    if (score < 0.4) return 'low';
    if (score < 0.6) return 'moderate';
    if (score < 0.8) return 'high';
    return 'very_high';
  }

  private calculateTrend(samples: any[]): 'improving' | 'stable' | 'declining' {
    if (samples.length < 5) {
      return 'stable';
    }

    const confidences = samples.map(s => s.confidence);
    const n = confidences.length;
    
    // Simple linear regression
    const x = Array.from({ length: n }, (_, i) => i);
    const y = confidences;
    
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    
    if (slope > 0.01) {
      return 'improving';
    } else if (slope < -0.01) {
      return 'declining';
    } else {
      return 'stable';
    }
  }

  private calculateDeclineRate(samples: any[]): number {
    if (samples.length < 2) {
      return 0;
    }

    const first = samples[0].confidence;
    const last = samples[samples.length - 1].confidence;
    
    return Math.max(0, first - last);
  }

  private calculateVariance(values: number[]): number {
    if (values.length === 0) {
      return 0;
    }

    const mean = this.mean(values);
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    
    return this.mean(squaredDiffs);
  }

  private detectAnomaly(confidence: ConfidenceScore): boolean {
    if (this.samples.length < 20) {
      return false;
    }

    // Use simple z-score method
    const recent = this.samples.slice(-20).map(s => s.confidence);
    const mean = this.mean(recent);
    const stdDev = Math.sqrt(this.calculateVariance(recent));
    
    if (stdDev === 0) {
      return false;
    }

    const zScore = Math.abs((confidence - mean) / stdDev);
    
    return zScore > 3; // 3 standard deviations
  }

  private calculateHealthScore(
    avgConfidence: ConfidenceScore,
    errorRate: number,
    trend: string,
    alertCount: number
  ): number {
    let score = 100;
    
    // Confidence component (30 points)
    score -= (1 - avgConfidence) * 30;
    
    // Error rate component (30 points)
    score -= errorRate * 30;
    
    // Trend component (20 points)
    if (trend === 'declining') {
      score -= 20;
    } else if (trend === 'improving') {
      score -= 0;
    } else {
      score -= 10;
    }
    
    // Alert component (20 points)
    score -= Math.min(alertCount * 4, 20);
    
    return Math.max(0, Math.min(100, score));
  }

  private cleanOldMetrics(): void {
    const cutoff = Date.now() - this.config.metricsRetention;
    this.metrics = this.metrics.filter(m => m.timestamp >= cutoff);
  }

  private mean(values: number[]): number {
    return values.length > 0
      ? values.reduce((sum, v) => sum + v, 0) / values.length
      : 0;
  }

  private getEmptyMetrics(start: number, end: number): MonitoringMetrics {
    return {
      timestamp: Date.now(),
      period: { start, end },
      samples: 0,
      averageConfidence: 0,
      confidenceDistribution: new Map(),
      errorRate: 0,
      averageError: 0,
      trend: 'stable',
      alerts: [],
      healthScore: 100,
    };
  }
}
