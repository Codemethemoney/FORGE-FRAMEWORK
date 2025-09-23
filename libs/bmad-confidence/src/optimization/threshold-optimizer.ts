/**
 * Threshold Optimizer for B-Mad Confidence System
 * Optimizes confidence thresholds for different decision points
 */

import { EventEmitter } from 'eventemitter3';
import { ConfidenceScore, ConfidenceLevel } from '../types/confidence-types';
import { PerformanceTracker } from '../history/performance-tracker';

export interface ThresholdConfig {
  levels: Map<ConfidenceLevel, ThresholdRange>;
  decisionPoints: Map<string, DecisionThreshold>;
  optimizationMethod: 'roc' | 'precision_recall' | 'f_score' | 'custom';
  updateFrequency: number; // How often to update thresholds
  minSamples: number; // Minimum samples needed for optimization
}

export interface ThresholdRange {
  min: ConfidenceScore;
  max: ConfidenceScore;
  optimal: ConfidenceScore;
  current: ConfidenceScore;
}

export interface DecisionThreshold {
  name: string;
  description: string;
  threshold: ConfidenceScore;
  action: 'proceed' | 'review' | 'reject' | 'escalate';
  priority: number;
  performance: ThresholdPerformance;
}

export interface ThresholdPerformance {
  truePositives: number;
  falsePositives: number;
  trueNegatives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  f1Score: number;
  accuracy: number;
}

export interface OptimizationResult {
  originalThresholds: Map<string, ConfidenceScore>;
  optimizedThresholds: Map<string, ConfidenceScore>;
  improvements: Map<string, number>;
  metrics: {
    before: ThresholdPerformance;
    after: ThresholdPerformance;
  };
  recommendations: string[];
}

export interface ThresholdCurve {
  type: 'roc' | 'precision_recall';
  points: Array<{
    threshold: ConfidenceScore;
    x: number; // FPR for ROC, Recall for PR
    y: number; // TPR for ROC, Precision for PR
  }>;
  auc: number; // Area under curve
  optimal: {
    threshold: ConfidenceScore;
    x: number;
    y: number;
  };
}

export class ThresholdOptimizer extends EventEmitter {
  private config: ThresholdConfig;
  private samples: Array<{
    predicted: ConfidenceScore;
    actual: boolean;
    timestamp: number;
    context?: any;
  }>;
  private curves: Map<string, ThresholdCurve>;
  private performanceHistory: Map<string, ThresholdPerformance[]>;
  private lastOptimization: number;
  private isOptimizing: boolean;
  
  constructor(
    config?: Partial<ThresholdConfig>,
    private performanceTracker?: PerformanceTracker
  ) {
    super();
    
    this.config = {
      levels: this.getDefaultLevels(),
      decisionPoints: this.getDefaultDecisionPoints(),
      optimizationMethod: 'f_score',
      updateFrequency: 1000, // Every 1000 samples
      minSamples: 100,
      ...config,
    };
    
    this.samples = [];
    this.curves = new Map();
    this.performanceHistory = new Map();
    this.lastOptimization = Date.now();
    this.isOptimizing = false;
  }

  /**
   * Add a sample for threshold optimization
   */
  addSample(
    predicted: ConfidenceScore,
    actual: boolean,
    context?: any
  ): void {
    this.samples.push({
      predicted,
      actual,
      timestamp: Date.now(),
      context,
    });
    
    // Limit sample size
    if (this.samples.length > 10000) {
      this.samples = this.samples.slice(-10000);
    }
    
    // Check if optimization needed
    if (
      this.samples.length >= this.config.minSamples &&
      this.samples.length % this.config.updateFrequency === 0
    ) {
      this.optimize();
    }
  }

  /**
   * Optimize thresholds
   */
  async optimize(): Promise<OptimizationResult> {
    if (this.isOptimizing) {
      throw new Error('Optimization already in progress');
    }
    
    if (this.samples.length < this.config.minSamples) {
      throw new Error(`Insufficient samples: ${this.samples.length} < ${this.config.minSamples}`);
    }
    
    this.isOptimizing = true;
    this.emit('optimization:started');
    
    try {
      // Store original thresholds
      const originalThresholds = new Map<string, ConfidenceScore>();
      for (const [name, decision] of this.config.decisionPoints) {
        originalThresholds.set(name, decision.threshold);
      }
      
      // Calculate performance with original thresholds
      const beforeMetrics = this.calculatePerformance(originalThresholds);
      
      // Optimize based on method
      const optimizedThresholds = await this.optimizeThresholds();
      
      // Update decision points
      for (const [name, threshold] of optimizedThresholds) {
        const decision = this.config.decisionPoints.get(name);
        if (decision) {
          decision.threshold = threshold;
        }
      }
      
      // Calculate performance with optimized thresholds
      const afterMetrics = this.calculatePerformance(optimizedThresholds);
      
      // Calculate improvements
      const improvements = this.calculateImprovements(beforeMetrics, afterMetrics);
      
      // Generate recommendations
      const recommendations = this.generateRecommendations(
        optimizedThresholds,
        improvements
      );
      
      // Update history
      this.updatePerformanceHistory(afterMetrics);
      
      // Generate curves
      this.generateCurves();
      
      this.lastOptimization = Date.now();
      
      const result: OptimizationResult = {
        originalThresholds,
        optimizedThresholds,
        improvements,
        metrics: {
          before: beforeMetrics,
          after: afterMetrics,
        },
        recommendations,
      };
      
      this.emit('optimization:completed', result);
      
      return result;
      
    } finally {
      this.isOptimizing = false;
    }
  }

  /**
   * Get ROC curve
   */
  getROCCurve(): ThresholdCurve | undefined {
    return this.curves.get('roc');
  }

  /**
   * Get Precision-Recall curve
   */
  getPrecisionRecallCurve(): ThresholdCurve | undefined {
    return this.curves.get('precision_recall');
  }

  /**
   * Find optimal threshold for a specific metric
   */
  findOptimalThreshold(
    metric: 'accuracy' | 'precision' | 'recall' | 'f1' | 'balanced'
  ): {
    threshold: ConfidenceScore;
    performance: ThresholdPerformance;
  } {
    const thresholds = this.generateThresholdRange();
    let bestThreshold = 0.5;
    let bestScore = 0;
    let bestPerformance: ThresholdPerformance | null = null;
    
    for (const threshold of thresholds) {
      const perf = this.calculateThresholdPerformance(threshold);
      let score = 0;
      
      switch (metric) {
        case 'accuracy':
          score = perf.accuracy;
          break;
        case 'precision':
          score = perf.precision;
          break;
        case 'recall':
          score = perf.recall;
          break;
        case 'f1':
          score = perf.f1Score;
          break;
        case 'balanced':
          // Balanced accuracy
          const sensitivity = perf.recall;
          const specificity = perf.trueNegatives / 
            (perf.trueNegatives + perf.falsePositives);
          score = (sensitivity + specificity) / 2;
          break;
      }
      
      if (score > bestScore) {
        bestScore = score;
        bestThreshold = threshold;
        bestPerformance = perf;
      }
    }
    
    return {
      threshold: bestThreshold,
      performance: bestPerformance || this.getEmptyPerformance(),
    };
  }

  /**
   * Get decision for a confidence score
   */
  getDecision(confidence: ConfidenceScore): {
    level: ConfidenceLevel;
    action: string;
    threshold: ConfidenceScore;
  } {
    // Find confidence level
    let level: ConfidenceLevel = 'very_low';
    for (const [lvl, range] of this.config.levels) {
      if (confidence >= range.min && confidence <= range.max) {
        level = lvl;
        break;
      }
    }
    
    // Find decision point
    let bestDecision = {
      action: 'reject',
      threshold: 0,
    };
    
    for (const decision of this.config.decisionPoints.values()) {
      if (confidence >= decision.threshold && decision.threshold > bestDecision.threshold) {
        bestDecision = {
          action: decision.action,
          threshold: decision.threshold,
        };
      }
    }
    
    return {
      level,
      action: bestDecision.action,
      threshold: bestDecision.threshold,
    };
  }

  /**
   * Get threshold statistics
   */
  getStatistics(): {
    sampleCount: number;
    positiveRate: number;
    thresholds: Map<string, {
      current: ConfidenceScore;
      performance: ThresholdPerformance;
      trend: 'improving' | 'stable' | 'declining';
    }>;
    optimalThresholds: Map<string, ConfidenceScore>;
    lastOptimization: number;
  } {
    const positives = this.samples.filter(s => s.actual).length;
    const positiveRate = this.samples.length > 0 
      ? positives / this.samples.length 
      : 0;
    
    const thresholds = new Map();
    for (const [name, decision] of this.config.decisionPoints) {
      const history = this.performanceHistory.get(name) || [];
      const trend = this.calculateTrend(history);
      
      thresholds.set(name, {
        current: decision.threshold,
        performance: decision.performance,
        trend,
      });
    }
    
    // Find optimal thresholds for each metric
    const optimalThresholds = new Map<string, ConfidenceScore>();
    optimalThresholds.set('accuracy', this.findOptimalThreshold('accuracy').threshold);
    optimalThresholds.set('precision', this.findOptimalThreshold('precision').threshold);
    optimalThresholds.set('recall', this.findOptimalThreshold('recall').threshold);
    optimalThresholds.set('f1', this.findOptimalThreshold('f1').threshold);
    
    return {
      sampleCount: this.samples.length,
      positiveRate,
      thresholds,
      optimalThresholds,
      lastOptimization: this.lastOptimization,
    };
  }

  /**
   * Reset thresholds to defaults
   */
  reset(): void {
    this.config.levels = this.getDefaultLevels();
    this.config.decisionPoints = this.getDefaultDecisionPoints();
    this.samples = [];
    this.curves.clear();
    this.performanceHistory.clear();
    this.lastOptimization = Date.now();
    
    this.emit('thresholds:reset');
  }

  /**
   * Export configuration
   */
  export(): {
    levels: Array<[ConfidenceLevel, ThresholdRange]>;
    decisionPoints: Array<[string, DecisionThreshold]>;
    curves: Array<[string, ThresholdCurve]>;
    samples: number;
  } {
    return {
      levels: Array.from(this.config.levels.entries()),
      decisionPoints: Array.from(this.config.decisionPoints.entries()),
      curves: Array.from(this.curves.entries()),
      samples: this.samples.length,
    };
  }

  /**
   * Import configuration
   */
  import(data: {
    levels?: Array<[ConfidenceLevel, ThresholdRange]>;
    decisionPoints?: Array<[string, DecisionThreshold]>;
  }): void {
    if (data.levels) {
      this.config.levels = new Map(data.levels);
    }
    
    if (data.decisionPoints) {
      this.config.decisionPoints = new Map(data.decisionPoints);
    }
    
    this.emit('config:imported');
  }

  // Private helper methods

  private async optimizeThresholds(): Promise<Map<string, ConfidenceScore>> {
    const optimized = new Map<string, ConfidenceScore>();
    
    switch (this.config.optimizationMethod) {
      case 'roc':
        return this.optimizeUsingROC();
      
      case 'precision_recall':
        return this.optimizeUsingPrecisionRecall();
      
      case 'f_score':
        return this.optimizeUsingFScore();
      
      case 'custom':
      default:
        // Use F1 score as default
        return this.optimizeUsingFScore();
    }
  }

  private optimizeUsingROC(): Map<string, ConfidenceScore> {
    const curve = this.generateROCCurve();
    const optimized = new Map<string, ConfidenceScore>();
    
    // Find optimal point on ROC curve (closest to top-left corner)
    let bestDistance = Infinity;
    let bestThreshold = 0.5;
    
    for (const point of curve.points) {
      const distance = Math.sqrt(
        Math.pow(point.x, 2) + Math.pow(1 - point.y, 2)
      );
      
      if (distance < bestDistance) {
        bestDistance = distance;
        bestThreshold = point.threshold;
      }
    }
    
    // Apply to all decision points
    for (const [name, _] of this.config.decisionPoints) {
      optimized.set(name, bestThreshold);
    }
    
    return optimized;
  }

  private optimizeUsingPrecisionRecall(): Map<string, ConfidenceScore> {
    const curve = this.generatePrecisionRecallCurve();
    const optimized = new Map<string, ConfidenceScore>();
    
    // Find optimal point (maximize F1 score)
    let bestF1 = 0;
    let bestThreshold = 0.5;
    
    for (const point of curve.points) {
      const f1 = 2 * (point.y * point.x) / (point.y + point.x);
      
      if (f1 > bestF1) {
        bestF1 = f1;
        bestThreshold = point.threshold;
      }
    }
    
    // Apply different thresholds based on action priority
    for (const [name, decision] of this.config.decisionPoints) {
      let adjustment = 0;
      
      switch (decision.action) {
        case 'proceed':
          adjustment = -0.05; // Lower threshold for proceed
          break;
        case 'review':
          adjustment = 0;
          break;
        case 'reject':
          adjustment = 0.05; // Higher threshold for reject
          break;
        case 'escalate':
          adjustment = 0.1; // Even higher for escalate
          break;
      }
      
      optimized.set(name, Math.max(0, Math.min(1, bestThreshold + adjustment)));
    }
    
    return optimized;
  }

  private optimizeUsingFScore(beta: number = 1): Map<string, ConfidenceScore> {
    const optimized = new Map<string, ConfidenceScore>();
    const thresholds = this.generateThresholdRange();
    
    for (const [name, decision] of this.config.decisionPoints) {
      let bestThreshold = decision.threshold;
      let bestFScore = 0;
      
      for (const threshold of thresholds) {
        const perf = this.calculateThresholdPerformance(threshold);
        
        // Calculate F-beta score
        const betaSquared = beta * beta;
        const fScore = (1 + betaSquared) * (perf.precision * perf.recall) /
                      ((betaSquared * perf.precision) + perf.recall);
        
        if (fScore > bestFScore) {
          bestFScore = fScore;
          bestThreshold = threshold;
        }
      }
      
      optimized.set(name, bestThreshold);
    }
    
    return optimized;
  }

  private generateROCCurve(): ThresholdCurve {
    const points: ThresholdCurve['points'] = [];
    const thresholds = this.generateThresholdRange();
    
    for (const threshold of thresholds) {
      const perf = this.calculateThresholdPerformance(threshold);
      
      // FPR (False Positive Rate)
      const fpr = perf.falsePositives / 
        (perf.falsePositives + perf.trueNegatives) || 0;
      
      // TPR (True Positive Rate) = Recall
      const tpr = perf.recall;
      
      points.push({
        threshold,
        x: fpr,
        y: tpr,
      });
    }
    
    // Calculate AUC using trapezoidal rule
    const auc = this.calculateAUC(points);
    
    // Find optimal point
    let optimal = points[0];
    let bestDistance = Infinity;
    
    for (const point of points) {
      const distance = Math.sqrt(
        Math.pow(point.x, 2) + Math.pow(1 - point.y, 2)
      );
      
      if (distance < bestDistance) {
        bestDistance = distance;
        optimal = point;
      }
    }
    
    const curve: ThresholdCurve = {
      type: 'roc',
      points,
      auc,
      optimal,
    };
    
    this.curves.set('roc', curve);
    
    return curve;
  }

  private generatePrecisionRecallCurve(): ThresholdCurve {
    const points: ThresholdCurve['points'] = [];
    const thresholds = this.generateThresholdRange();
    
    for (const threshold of thresholds) {
      const perf = this.calculateThresholdPerformance(threshold);
      
      points.push({
        threshold,
        x: perf.recall,
        y: perf.precision,
      });
    }
    
    // Calculate AUC
    const auc = this.calculateAUC(points);
    
    // Find optimal point (maximize F1)
    let optimal = points[0];
    let bestF1 = 0;
    
    for (const point of points) {
      const f1 = 2 * (point.x * point.y) / (point.x + point.y);
      
      if (f1 > bestF1) {
        bestF1 = f1;
        optimal = point;
      }
    }
    
    const curve: ThresholdCurve = {
      type: 'precision_recall',
      points,
      auc,
      optimal,
    };
    
    this.curves.set('precision_recall', curve);
    
    return curve;
  }

  private generateCurves(): void {
    this.generateROCCurve();
    this.generatePrecisionRecallCurve();
  }

  private calculateThresholdPerformance(threshold: ConfidenceScore): ThresholdPerformance {
    let tp = 0, fp = 0, tn = 0, fn = 0;
    
    for (const sample of this.samples) {
      const predicted = sample.predicted >= threshold;
      const actual = sample.actual;
      
      if (predicted && actual) tp++;
      else if (predicted && !actual) fp++;
      else if (!predicted && actual) fn++;
      else tn++;
    }
    
    const precision = tp / (tp + fp) || 0;
    const recall = tp / (tp + fn) || 0;
    const f1Score = 2 * (precision * recall) / (precision + recall) || 0;
    const accuracy = (tp + tn) / this.samples.length || 0;
    
    return {
      truePositives: tp,
      falsePositives: fp,
      trueNegatives: tn,
      falseNegatives: fn,
      precision,
      recall,
      f1Score,
      accuracy,
    };
  }

  private calculatePerformance(thresholds: Map<string, ConfidenceScore>): ThresholdPerformance {
    // Use average of all threshold performances
    const performances: ThresholdPerformance[] = [];
    
    for (const threshold of thresholds.values()) {
      performances.push(this.calculateThresholdPerformance(threshold));
    }
    
    if (performances.length === 0) {
      return this.getEmptyPerformance();
    }
    
    // Average all metrics
    const avg = performances.reduce((acc, perf) => ({
      truePositives: acc.truePositives + perf.truePositives,
      falsePositives: acc.falsePositives + perf.falsePositives,
      trueNegatives: acc.trueNegatives + perf.trueNegatives,
      falseNegatives: acc.falseNegatives + perf.falseNegatives,
      precision: acc.precision + perf.precision,
      recall: acc.recall + perf.recall,
      f1Score: acc.f1Score + perf.f1Score,
      accuracy: acc.accuracy + perf.accuracy,
    }), this.getEmptyPerformance());
    
    const n = performances.length;
    
    return {
      truePositives: Math.round(avg.truePositives / n),
      falsePositives: Math.round(avg.falsePositives / n),
      trueNegatives: Math.round(avg.trueNegatives / n),
      falseNegatives: Math.round(avg.falseNegatives / n),
      precision: avg.precision / n,
      recall: avg.recall / n,
      f1Score: avg.f1Score / n,
      accuracy: avg.accuracy / n,
    };
  }

  private calculateImprovements(
    before: ThresholdPerformance,
    after: ThresholdPerformance
  ): Map<string, number> {
    const improvements = new Map<string, number>();
    
    improvements.set('precision', after.precision - before.precision);
    improvements.set('recall', after.recall - before.recall);
    improvements.set('f1Score', after.f1Score - before.f1Score);
    improvements.set('accuracy', after.accuracy - before.accuracy);
    
    return improvements;
  }

  private generateRecommendations(
    thresholds: Map<string, ConfidenceScore>,
    improvements: Map<string, number>
  ): string[] {
    const recommendations: string[] = [];
    
    // Check improvements
    const f1Improvement = improvements.get('f1Score') || 0;
    const accuracyImprovement = improvements.get('accuracy') || 0;
    
    if (f1Improvement > 0.05) {
      recommendations.push(`Significant F1 score improvement: +${(f1Improvement * 100).toFixed(1)}%`);
    }
    
    if (accuracyImprovement > 0.05) {
      recommendations.push(`Significant accuracy improvement: +${(accuracyImprovement * 100).toFixed(1)}%`);
    }
    
    // Check threshold distribution
    const values = Array.from(thresholds.values());
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    
    if (variance > 0.01) {
      recommendations.push('Consider more uniform thresholds across decision points');
    }
    
    // Check sample balance
    const positives = this.samples.filter(s => s.actual).length;
    const positiveRate = positives / this.samples.length;
    
    if (positiveRate < 0.3 || positiveRate > 0.7) {
      recommendations.push(`Sample imbalance detected (${(positiveRate * 100).toFixed(1)}% positive)`);
      recommendations.push('Consider balanced sampling or weighted optimization');
    }
    
    // Check if more samples needed
    if (this.samples.length < 500) {
      recommendations.push(`Collect more samples for robust optimization (current: ${this.samples.length})`);
    }
    
    return recommendations;
  }

  private updatePerformanceHistory(performance: ThresholdPerformance): void {
    for (const [name, decision] of this.config.decisionPoints) {
      const perf = this.calculateThresholdPerformance(decision.threshold);
      decision.performance = perf;
      
      if (!this.performanceHistory.has(name)) {
        this.performanceHistory.set(name, []);
      }
      
      const history = this.performanceHistory.get(name)!;
      history.push(perf);
      
      // Keep last 100 entries
      if (history.length > 100) {
        history.shift();
      }
    }
  }

  private generateThresholdRange(): ConfidenceScore[] {
    const thresholds: ConfidenceScore[] = [];
    const step = 0.01;
    
    for (let t = 0; t <= 1; t += step) {
      thresholds.push(t);
    }
    
    return thresholds;
  }

  private calculateAUC(points: ThresholdCurve['points']): number {
    // Sort by x value
    const sorted = [...points].sort((a, b) => a.x - b.x);
    
    // Trapezoidal rule
    let auc = 0;
    for (let i = 1; i < sorted.length; i++) {
      const dx = sorted[i].x - sorted[i - 1].x;
      const avgY = (sorted[i].y + sorted[i - 1].y) / 2;
      auc += dx * avgY;
    }
    
    return auc;
  }

  private calculateTrend(history: ThresholdPerformance[]): 'improving' | 'stable' | 'declining' {
    if (history.length < 5) {
      return 'stable';
    }
    
    // Compare recent vs older F1 scores
    const recent = history.slice(-5);
    const older = history.slice(-10, -5);
    
    const recentAvg = recent.reduce((sum, p) => sum + p.f1Score, 0) / recent.length;
    const olderAvg = older.reduce((sum, p) => sum + p.f1Score, 0) / older.length;
    
    const diff = recentAvg - olderAvg;
    
    if (diff > 0.02) {
      return 'improving';
    } else if (diff < -0.02) {
      return 'declining';
    } else {
      return 'stable';
    }
  }

  private getEmptyPerformance(): ThresholdPerformance {
    return {
      truePositives: 0,
      falsePositives: 0,
      trueNegatives: 0,
      falseNegatives: 0,
      precision: 0,
      recall: 0,
      f1Score: 0,
      accuracy: 0,
    };
  }

  private getDefaultLevels(): Map<ConfidenceLevel, ThresholdRange> {
    return new Map([
      ['very_low', { min: 0, max: 0.2, optimal: 0.1, current: 0.1 }],
      ['low', { min: 0.2, max: 0.4, optimal: 0.3, current: 0.3 }],
      ['moderate', { min: 0.4, max: 0.6, optimal: 0.5, current: 0.5 }],
      ['high', { min: 0.6, max: 0.8, optimal: 0.7, current: 0.7 }],
      ['very_high', { min: 0.8, max: 1.0, optimal: 0.9, current: 0.9 }],
    ]);
  }

  private getDefaultDecisionPoints(): Map<string, DecisionThreshold> {
    return new Map([
      ['reject', {
        name: 'reject',
        description: 'Reject task due to low confidence',
        threshold: 0.3,
        action: 'reject',
        priority: 1,
        performance: this.getEmptyPerformance(),
      }],
      ['review', {
        name: 'review',
        description: 'Send task for review',
        threshold: 0.5,
        action: 'review',
        priority: 2,
        performance: this.getEmptyPerformance(),
      }],
      ['proceed', {
        name: 'proceed',
        description: 'Proceed with task execution',
        threshold: 0.7,
        action: 'proceed',
        priority: 3,
        performance: this.getEmptyPerformance(),
      }],
      ['escalate', {
        name: 'escalate',
        description: 'Escalate high-confidence critical tasks',
        threshold: 0.9,
        action: 'escalate',
        priority: 4,
        performance: this.getEmptyPerformance(),
      }],
    ]);
  }
}
