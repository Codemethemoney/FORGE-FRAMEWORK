/**
 * Confidence Manager - High-level confidence management
 * Orchestrates confidence scoring across the B-Mad pipeline
 */

import { EventEmitter } from 'eventemitter3';
import { ConfidenceEngine } from './confidence-engine';
import { ConfidenceScorer } from './confidence-scorer';
import {
  ConfidenceScore,
  ConfidenceResult,
  ConfidenceLevel,
  ConfidenceThresholds,
  ConfidenceMonitorConfig,
  AlertCondition,
  ConfidenceTrend,
  TrendDataPoint,
} from '../types/confidence-types';
import { BMadTask, BMadResult } from './confidence-engine';

export interface ConfidenceManagerConfig {
  engine?: ConfidenceEngine;
  scorer?: ConfidenceScorer;
  monitoring?: ConfidenceMonitorConfig;
  autoOptimize?: boolean;
  optimizationInterval?: number;
  persistenceEnabled?: boolean;
  persistencePath?: string;
}

export interface ConfidencePipeline {
  id: string;
  name: string;
  stages: PipelineStage[];
  thresholds: ConfidenceThresholds;
  monitoring: boolean;
}

export interface PipelineStage {
  name: string;
  type: 'clarification' | 'decomposition' | 'mapping' | 'validation' | 'execution' | 'aggregation';
  required: boolean;
  weight: number;
  minConfidence: ConfidenceScore;
}

export interface ConfidenceSnapshot {
  timestamp: number;
  taskId: string;
  stage: string;
  score: ConfidenceScore;
  level: ConfidenceLevel;
  factors: Record<string, number>;
  passed: boolean;
}

export class ConfidenceManager extends EventEmitter {
  private engine: ConfidenceEngine;
  private scorer: ConfidenceScorer;
  private pipelines: Map<string, ConfidencePipeline>;
  private snapshots: Map<string, ConfidenceSnapshot[]>;
  private trends: Map<string, ConfidenceTrend>;
  private alerts: Map<string, AlertCondition[]>;
  private monitoring: ConfidenceMonitorConfig;
  private optimizationTimer?: NodeJS.Timer;
  private monitoringTimer?: NodeJS.Timer;
  
  constructor(config: ConfidenceManagerConfig = {}) {
    super();
    
    this.engine = config.engine || new ConfidenceEngine();
    this.scorer = config.scorer || new ConfidenceScorer();
    this.pipelines = new Map();
    this.snapshots = new Map();
    this.trends = new Map();
    this.alerts = new Map();
    
    this.monitoring = config.monitoring || this.getDefaultMonitoring();
    
    this.initializeDefaultPipeline();
    
    if (config.autoOptimize) {
      this.startAutoOptimization(config.optimizationInterval || 3600000); // 1 hour
    }
    
    if (this.monitoring.enabled) {
      this.startMonitoring();
    }
    
    this.emit('manager:initialized', { config });
  }

  /**
   * Process task through confidence pipeline
   */
  async processTask(
    task: BMadTask,
    pipelineId: string = 'default'
  ): Promise<ConfidenceResult> {
    const pipeline = this.pipelines.get(pipelineId);
    if (!pipeline) {
      throw new Error(`Pipeline '${pipelineId}' not found`);
    }

    const snapshots: ConfidenceSnapshot[] = [];
    let currentConfidence: ConfidenceScore = 0.5;
    let failed = false;

    // Process through each stage
    for (const stage of pipeline.stages) {
      try {
        const stageResult = await this.processStage(task, stage, currentConfidence);
        
        // Create snapshot
        const snapshot: ConfidenceSnapshot = {
          timestamp: Date.now(),
          taskId: task.id,
          stage: stage.name,
          score: stageResult.score,
          level: stageResult.level,
          factors: this.extractFactors(stageResult),
          passed: stageResult.score >= stage.minConfidence,
        };
        
        snapshots.push(snapshot);
        
        // Check if stage passed
        if (stage.required && !snapshot.passed) {
          failed = true;
          this.emit('stage:failed', {
            taskId: task.id,
            stage: stage.name,
            score: stageResult.score,
            required: stage.minConfidence,
          });
          
          if (!pipeline.monitoring) {
            break; // Stop pipeline if not monitoring mode
          }
        }
        
        // Update current confidence for propagation
        currentConfidence = stageResult.score;
        
        this.emit('stage:complete', {
          taskId: task.id,
          stage: stage.name,
          result: stageResult,
        });
        
      } catch (error) {
        this.emit('stage:error', {
          taskId: task.id,
          stage: stage.name,
          error,
        });
        
        if (stage.required) {
          throw error;
        }
      }
    }

    // Store snapshots
    this.snapshots.set(task.id, snapshots);
    
    // Calculate final confidence
    const finalResult = this.aggregateStageResults(snapshots, pipeline);
    
    // Check against pipeline thresholds
    this.checkPipelineThresholds(task, finalResult, pipeline);
    
    // Update trends
    this.updateTrends(task.type, finalResult);
    
    // Process alerts
    if (this.monitoring.alerting.enabled) {
      this.processAlerts(task, finalResult);
    }
    
    this.emit('pipeline:complete', {
      taskId: task.id,
      pipeline: pipelineId,
      result: finalResult,
      passed: !failed && finalResult.score >= pipeline.thresholds.target,
    });
    
    return finalResult;
  }

  /**
   * Get confidence trend for a task type
   */
  getConfidenceTrend(
    taskType: string,
    period: 'hourly' | 'daily' | 'weekly' | 'monthly' = 'daily'
  ): ConfidenceTrend | null {
    const key = `${taskType}:${period}`;
    return this.trends.get(key) || null;
  }

  /**
   * Register custom pipeline
   */
  registerPipeline(pipeline: ConfidencePipeline): void {
    this.pipelines.set(pipeline.id, pipeline);
    this.emit('pipeline:registered', { id: pipeline.id });
  }

  /**
   * Set alert conditions
   */
  setAlerts(taskType: string, conditions: AlertCondition[]): void {
    this.alerts.set(taskType, conditions);
    this.emit('alerts:updated', { taskType, count: conditions.length });
  }

  /**
   * Get confidence history for a task
   */
  getTaskHistory(taskId: string): ConfidenceSnapshot[] {
    return this.snapshots.get(taskId) || [];
  }

  /**
   * Optimize confidence scoring based on feedback
   */
  async optimize(feedback: Map<string, { expected: ConfidenceScore; actual: ConfidenceScore }>): Promise<void> {
    // Collect optimization data
    const optimizationData: Array<{
      taskType: string;
      errors: number[];
    }> = [];
    
    for (const [taskId, { expected, actual }] of feedback) {
      const snapshots = this.snapshots.get(taskId);
      if (!snapshots || snapshots.length === 0) continue;
      
      const lastSnapshot = snapshots[snapshots.length - 1];
      const error = Math.abs(expected - actual);
      
      // Group by task type (simplified - would need task type from elsewhere)
      const taskType = 'default'; // Would get from task
      
      let data = optimizationData.find(d => d.taskType === taskType);
      if (!data) {
        data = { taskType, errors: [] };
        optimizationData.push(data);
      }
      data.errors.push(error);
    }
    
    // Optimize each strategy
    for (const data of optimizationData) {
      const avgError = data.errors.reduce((sum, e) => sum + e, 0) / data.errors.length;
      
      // Adjust algorithm weights based on error
      if (avgError > 0.2) {
        // High error - prefer conservative algorithms
        this.scorer.setAlgorithmWeight('pessimistic', 1.2);
        this.scorer.setAlgorithmWeight('optimistic', 0.6);
      } else if (avgError < 0.1) {
        // Low error - can be more optimistic
        this.scorer.setAlgorithmWeight('pessimistic', 0.8);
        this.scorer.setAlgorithmWeight('optimistic', 1.0);
      }
    }
    
    // Optimize engine strategies
    await this.engine.optimizeStrategy('weighted');
    
    this.emit('optimization:complete', {
      feedbackSize: feedback.size,
      avgError: optimizationData.reduce((sum, d) => 
        sum + d.errors.reduce((s, e) => s + e, 0) / d.errors.length, 0
      ) / optimizationData.length,
    });
  }

  /**
   * Generate confidence report
   */
  generateReport(taskId: string): {
    summary: {
      finalScore: ConfidenceScore;
      level: ConfidenceLevel;
      passed: boolean;
      duration: number;
    };
    stages: Array<{
      name: string;
      score: ConfidenceScore;
      passed: boolean;
      duration: number;
    }>;
    factors: Record<string, number>;
    recommendations: string[];
  } {
    const snapshots = this.snapshots.get(taskId) || [];
    if (snapshots.length === 0) {
      throw new Error(`No confidence data for task ${taskId}`);
    }
    
    const firstSnapshot = snapshots[0];
    const lastSnapshot = snapshots[snapshots.length - 1];
    const duration = lastSnapshot.timestamp - firstSnapshot.timestamp;
    
    // Aggregate factors
    const allFactors: Record<string, number[]> = {};
    for (const snapshot of snapshots) {
      for (const [factor, value] of Object.entries(snapshot.factors)) {
        if (!allFactors[factor]) {
          allFactors[factor] = [];
        }
        allFactors[factor].push(value);
      }
    }
    
    // Average factors
    const avgFactors: Record<string, number> = {};
    for (const [factor, values] of Object.entries(allFactors)) {
      avgFactors[factor] = values.reduce((sum, v) => sum + v, 0) / values.length;
    }
    
    // Generate recommendations
    const recommendations = this.generateRecommendations(snapshots, avgFactors);
    
    return {
      summary: {
        finalScore: lastSnapshot.score,
        level: lastSnapshot.level,
        passed: lastSnapshot.passed,
        duration,
      },
      stages: snapshots.map((s, i) => ({
        name: s.stage,
        score: s.score,
        passed: s.passed,
        duration: i > 0 ? s.timestamp - snapshots[i - 1].timestamp : 0,
      })),
      factors: avgFactors,
      recommendations,
    };
  }

  // Private helper methods

  private async processStage(
    task: BMadTask,
    stage: PipelineStage,
    parentConfidence: ConfidenceScore
  ): Promise<ConfidenceResult> {
    // Set task status based on stage
    const stageTask = { ...task };
    stageTask.status = stage.type as any;
    
    // Calculate confidence with stage-specific context
    const context = {
      parentConfidence,
      stage: stage.name,
      weight: stage.weight,
    };
    
    const result = await this.engine.calculateConfidence(
      stageTask,
      undefined,
      context
    );
    
    // Apply stage weight
    result.score = result.score * stage.weight + parentConfidence * (1 - stage.weight);
    
    return result;
  }

  private aggregateStageResults(
    snapshots: ConfidenceSnapshot[],
    pipeline: ConfidencePipeline
  ): ConfidenceResult {
    if (snapshots.length === 0) {
      return {
        score: 0,
        level: ConfidenceLevel.VERY_LOW,
        factors: [],
        timestamp: Date.now(),
        calculationTime: 0,
      };
    }
    
    // Calculate weighted average of stage scores
    let weightedSum = 0;
    let totalWeight = 0;
    
    for (let i = 0; i < snapshots.length; i++) {
      const snapshot = snapshots[i];
      const stage = pipeline.stages[i];
      
      if (stage) {
        weightedSum += snapshot.score * stage.weight;
        totalWeight += stage.weight;
      }
    }
    
    const finalScore = totalWeight > 0 ? weightedSum / totalWeight : 0.5;
    
    return {
      score: finalScore,
      level: this.getLevel(finalScore),
      factors: this.aggregateFactors(snapshots),
      timestamp: Date.now(),
      calculationTime: snapshots[snapshots.length - 1].timestamp - snapshots[0].timestamp,
    };
  }

  private extractFactors(result: ConfidenceResult): Record<string, number> {
    const factors: Record<string, number> = {};
    
    for (const factor of result.factors) {
      factors[factor.name] = factor.value;
    }
    
    return factors;
  }

  private aggregateFactors(snapshots: ConfidenceSnapshot[]): any[] {
    const factorMap = new Map<string, number[]>();
    
    for (const snapshot of snapshots) {
      for (const [name, value] of Object.entries(snapshot.factors)) {
        if (!factorMap.has(name)) {
          factorMap.set(name, []);
        }
        factorMap.get(name)!.push(value);
      }
    }
    
    const aggregated: any[] = [];
    for (const [name, values] of factorMap) {
      const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
      aggregated.push({
        name,
        value: avg,
        weight: 1.0,
      });
    }
    
    return aggregated;
  }

  private checkPipelineThresholds(
    task: BMadTask,
    result: ConfidenceResult,
    pipeline: ConfidencePipeline
  ): void {
    const thresholds = pipeline.thresholds;
    
    if (result.score < thresholds.minimum) {
      this.emit('threshold:violation', {
        taskId: task.id,
        type: 'minimum',
        score: result.score,
        threshold: thresholds.minimum,
      });
    } else if (result.score < thresholds.warning) {
      this.emit('threshold:warning', {
        taskId: task.id,
        score: result.score,
        threshold: thresholds.warning,
      });
    } else if (result.score >= thresholds.optimal) {
      this.emit('threshold:optimal', {
        taskId: task.id,
        score: result.score,
      });
    }
  }

  private updateTrends(taskType: string, result: ConfidenceResult): void {
    const periods: Array<'hourly' | 'daily' | 'weekly' | 'monthly'> = 
      ['hourly', 'daily', 'weekly', 'monthly'];
    
    for (const period of periods) {
      const key = `${taskType}:${period}`;
      let trend = this.trends.get(key);
      
      if (!trend) {
        trend = {
          period,
          data: [],
          statistics: {
            mean: 0,
            median: 0,
            stdDev: 0,
            min: 1,
            max: 0,
            trend: 0,
          },
        };
        this.trends.set(key, trend);
      }
      
      // Add new data point
      const dataPoint: TrendDataPoint = {
        timestamp: result.timestamp,
        score: result.score,
        level: result.level,
        taskCount: 1,
        successRate: result.score >= 0.7 ? 1 : 0,
      };
      
      trend.data.push(dataPoint);
      
      // Keep only relevant data based on period
      const cutoff = this.getCutoffTime(period);
      trend.data = trend.data.filter(d => d.timestamp >= cutoff);
      
      // Update statistics
      if (trend.data.length > 0) {
        const scores = trend.data.map(d => d.score);
        trend.statistics = {
          mean: this.calculateMean(scores),
          median: this.calculateMedian(scores),
          stdDev: this.calculateStdDev(scores),
          min: Math.min(...scores),
          max: Math.max(...scores),
          trend: this.calculateTrendSlope(trend.data),
        };
      }
    }
  }

  private processAlerts(task: BMadTask, result: ConfidenceResult): void {
    const conditions = this.alerts.get(task.type) || this.monitoring.alerting.conditions;
    
    for (const condition of conditions) {
      let triggered = false;
      
      switch (condition.condition) {
        case 'below':
          triggered = result.score < condition.threshold;
          break;
        case 'above':
          triggered = result.score > condition.threshold;
          break;
        case 'equals':
          triggered = Math.abs(result.score - condition.threshold) < 0.01;
          break;
        case 'change':
          // Would need historical data to detect change
          const history = this.getTaskHistory(task.id);
          if (history.length > 1) {
            const prevScore = history[history.length - 2].score;
            const change = Math.abs(result.score - prevScore);
            triggered = change > condition.threshold;
          }
          break;
      }
      
      if (triggered) {
        this.emit('alert:triggered', {
          taskId: task.id,
          condition: condition.name,
          severity: condition.severity,
          score: result.score,
          threshold: condition.threshold,
        });
        
        // Send to alert channels
        this.sendAlert(task, condition, result);
      }
    }
  }

  private sendAlert(
    task: BMadTask,
    condition: AlertCondition,
    result: ConfidenceResult
  ): void {
    // In real implementation, would send to actual channels
    for (const channel of this.monitoring.alerting.channels) {
      this.emit('alert:sent', {
        channel,
        taskId: task.id,
        condition: condition.name,
        message: `Confidence alert for task ${task.id}: ${condition.name} (score: ${result.score.toFixed(3)})`,
      });
    }
  }

  private generateRecommendations(
    snapshots: ConfidenceSnapshot[],
    factors: Record<string, number>
  ): string[] {
    const recommendations: string[] = [];
    
    // Check for failed stages
    const failedStages = snapshots.filter(s => !s.passed);
    if (failedStages.length > 0) {
      recommendations.push(
        `Improve ${failedStages[0].stage} stage - current score: ${failedStages[0].score.toFixed(2)}`
      );
    }
    
    // Check for low factors
    for (const [factor, value] of Object.entries(factors)) {
      if (value < 0.5) {
        recommendations.push(
          `Address low ${factor} confidence (${(value * 100).toFixed(0)}%)`
        );
      }
    }
    
    // Check for high variance
    const scores = snapshots.map(s => s.score);
    const variance = this.calculateVariance(scores);
    if (variance > 0.1) {
      recommendations.push('Reduce confidence variance between stages');
    }
    
    // Check trend
    const lastScores = snapshots.slice(-3).map(s => s.score);
    const trend = this.calculateSimpleTrend(lastScores);
    if (trend < 0) {
      recommendations.push('Confidence declining - investigate recent changes');
    }
    
    return recommendations;
  }

  private initializeDefaultPipeline(): void {
    const defaultPipeline: ConfidencePipeline = {
      id: 'default',
      name: 'Default B-Mad Pipeline',
      stages: [
        {
          name: 'Clarification',
          type: 'clarification',
          required: true,
          weight: 0.2,
          minConfidence: 0.4,
        },
        {
          name: 'Decomposition',
          type: 'decomposition',
          required: true,
          weight: 0.15,
          minConfidence: 0.5,
        },
        {
          name: 'Mapping',
          type: 'mapping',
          required: true,
          weight: 0.15,
          minConfidence: 0.6,
        },
        {
          name: 'Validation',
          type: 'validation',
          required: true,
          weight: 0.2,
          minConfidence: 0.7,
        },
        {
          name: 'Execution',
          type: 'execution',
          required: true,
          weight: 0.2,
          minConfidence: 0.6,
        },
        {
          name: 'Aggregation',
          type: 'aggregation',
          required: false,
          weight: 0.1,
          minConfidence: 0.7,
        },
      ],
      thresholds: {
        minimum: 0.3,
        warning: 0.5,
        target: 0.7,
        optimal: 0.85,
      },
      monitoring: true,
    };
    
    this.pipelines.set('default', defaultPipeline);
  }

  private getDefaultMonitoring(): ConfidenceMonitorConfig {
    return {
      enabled: true,
      interval: 60000, // 1 minute
      thresholds: {
        minimum: 0.3,
        warning: 0.5,
        target: 0.7,
        optimal: 0.85,
      },
      alerting: {
        enabled: true,
        channels: ['console', 'metrics'],
        conditions: [
          {
            name: 'low-confidence',
            condition: 'below',
            threshold: 0.4,
            severity: 'warning',
          },
          {
            name: 'critical-confidence',
            condition: 'below',
            threshold: 0.2,
            severity: 'critical',
          },
        ],
      },
      retention: {
        raw: 7,        // 7 days
        aggregated: 30, // 30 days
        archived: 365,  // 1 year
      },
    };
  }

  private startAutoOptimization(interval: number): void {
    this.optimizationTimer = setInterval(() => {
      // Collect recent feedback
      const feedback = new Map<string, { expected: ConfidenceScore; actual: ConfidenceScore }>();
      
      // In real implementation, would collect from actual results
      // For now, simulate with historical data
      this.snapshots.forEach((snapshots, taskId) => {
        if (snapshots.length > 0) {
          const lastSnapshot = snapshots[snapshots.length - 1];
          feedback.set(taskId, {
            expected: lastSnapshot.score,
            actual: lastSnapshot.score * (0.9 + Math.random() * 0.2), // Simulated actual
          });
        }
      });
      
      if (feedback.size > 0) {
        this.optimize(feedback).catch(error => {
          this.emit('optimization:error', { error });
        });
      }
    }, interval);
  }

  private startMonitoring(): void {
    this.monitoringTimer = setInterval(() => {
      const metrics = this.collectMetrics();
      this.emit('monitoring:update', metrics);
      
      // Clean old data based on retention policy
      this.cleanOldData();
    }, this.monitoring.interval);
  }

  private collectMetrics(): Record<string, any> {
    const totalSnapshots = Array.from(this.snapshots.values())
      .reduce((sum, arr) => sum + arr.length, 0);
    
    const allScores: ConfidenceScore[] = [];
    this.snapshots.forEach(snapshots => {
      snapshots.forEach(s => allScores.push(s.score));
    });
    
    return {
      timestamp: Date.now(),
      totalTasks: this.snapshots.size,
      totalSnapshots,
      averageConfidence: this.calculateMean(allScores),
      medianConfidence: this.calculateMedian(allScores),
      minConfidence: Math.min(...allScores),
      maxConfidence: Math.max(...allScores),
      engineMetrics: this.engine.getMetrics(),
      activePipelines: this.pipelines.size,
      activeAlerts: Array.from(this.alerts.values())
        .reduce((sum, arr) => sum + arr.length, 0),
    };
  }

  private cleanOldData(): void {
    const now = Date.now();
    const rawCutoff = now - (this.monitoring.retention.raw * 24 * 60 * 60 * 1000);
    
    // Clean old snapshots
    this.snapshots.forEach((snapshots, taskId) => {
      const filtered = snapshots.filter(s => s.timestamp >= rawCutoff);
      if (filtered.length === 0) {
        this.snapshots.delete(taskId);
      } else {
        this.snapshots.set(taskId, filtered);
      }
    });
    
    // Clean old trends
    this.trends.forEach((trend, key) => {
      const cutoff = this.getCutoffTime(trend.period);
      trend.data = trend.data.filter(d => d.timestamp >= cutoff);
      if (trend.data.length === 0) {
        this.trends.delete(key);
      }
    });
  }

  private getCutoffTime(period: 'hourly' | 'daily' | 'weekly' | 'monthly'): number {
    const now = Date.now();
    const hour = 60 * 60 * 1000;
    const day = 24 * hour;
    
    switch (period) {
      case 'hourly':
        return now - hour;
      case 'daily':
        return now - day;
      case 'weekly':
        return now - (7 * day);
      case 'monthly':
        return now - (30 * day);
      default:
        return now - day;
    }
  }

  private getLevel(score: ConfidenceScore): ConfidenceLevel {
    if (score < 0.2) return ConfidenceLevel.VERY_LOW;
    if (score < 0.4) return ConfidenceLevel.LOW;
    if (score < 0.6) return ConfidenceLevel.MODERATE;
    if (score < 0.8) return ConfidenceLevel.HIGH;
    return ConfidenceLevel.VERY_HIGH;
  }

  private calculateMean(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((sum, v) => sum + v, 0) / values.length;
  }

  private calculateMedian(values: number[]): number {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  }

  private calculateStdDev(values: number[]): number {
    if (values.length === 0) return 0;
    const mean = this.calculateMean(values);
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    const variance = this.calculateMean(squaredDiffs);
    return Math.sqrt(variance);
  }

  private calculateVariance(values: number[]): number {
    if (values.length === 0) return 0;
    const mean = this.calculateMean(values);
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    return this.calculateMean(squaredDiffs);
  }

  private calculateTrendSlope(data: TrendDataPoint[]): number {
    if (data.length < 2) return 0;
    
    // Simple linear regression on scores
    const n = data.length;
    const x = data.map((_, i) => i);
    const y = data.map(d => d.score);
    
    const sumX = x.reduce((sum, xi) => sum + xi, 0);
    const sumY = y.reduce((sum, yi) => sum + yi, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    return slope;
  }

  private calculateSimpleTrend(values: number[]): number {
    if (values.length < 2) return 0;
    const first = values[0];
    const last = values[values.length - 1];
    return (last - first) / values.length;
  }

  // Public cleanup methods

  dispose(): void {
    if (this.optimizationTimer) {
      clearInterval(this.optimizationTimer);
    }
    if (this.monitoringTimer) {
      clearInterval(this.monitoringTimer);
    }
    this.engine.reset();
    this.scorer.clearCache();
    this.snapshots.clear();
    this.trends.clear();
    this.alerts.clear();
    this.emit('manager:disposed');
  }
}
