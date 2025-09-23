/**
 * Ensemble Calculator for Confidence Scoring
 * Combines multiple calculators for robust confidence estimation
 */

import { BaseCalculator } from './base-calculator';
import { WeightedCalculator } from './weighted-calculator';
import { BayesianCalculator } from './bayesian-calculator';
import { MLCalculator } from './ml-calculator';
import { ConfidenceScore } from '../types/confidence-types';
import { BMadTask } from '../core/confidence-engine';

export interface EnsembleCalculatorConfig {
  calculators: Array<{
    type: 'weighted' | 'bayesian' | 'ml' | 'custom';
    weight: number;
    enabled: boolean;
    config?: any;
  }>;
  votingStrategy: 'average' | 'weighted' | 'median' | 'max' | 'min' | 'trimmed_mean';
  outlierDetection: {
    enabled: boolean;
    method: 'iqr' | 'zscore' | 'isolation';
    threshold: number;
  };
  confidence: {
    method: 'variance' | 'agreement' | 'entropy';
    threshold: number;
  };
  adaptiveWeights: boolean;
  performanceTracking: boolean;
}

export interface EnsemblePrediction {
  score: ConfidenceScore;
  confidence: number;
  individualScores: Map<string, ConfidenceScore>;
  agreementLevel: number;
  variance: number;
  metadata: Record<string, any>;
}

export class EnsembleCalculator extends BaseCalculator {
  private calculators: Map<string, BaseCalculator>;
  private calculatorWeights: Map<string, number>;
  private config: EnsembleCalculatorConfig;
  private performanceHistory: Map<string, number[]>;
  private predictionHistory: Array<{
    timestamp: number;
    predictions: Map<string, ConfidenceScore>;
    ensemble: ConfidenceScore;
    actual?: ConfidenceScore;
  }>;

  constructor(config?: Partial<EnsembleCalculatorConfig>) {
    super('ensemble', 1.0, config);
    
    this.config = {
      calculators: [
        { type: 'weighted', weight: 0.35, enabled: true },
        { type: 'bayesian', weight: 0.35, enabled: true },
        { type: 'ml', weight: 0.3, enabled: true },
      ],
      votingStrategy: 'weighted',
      outlierDetection: {
        enabled: true,
        method: 'iqr',
        threshold: 1.5,
      },
      confidence: {
        method: 'variance',
        threshold: 0.1,
      },
      adaptiveWeights: true,
      performanceTracking: true,
      ...config,
    };

    this.calculators = new Map();
    this.calculatorWeights = new Map();
    this.performanceHistory = new Map();
    this.predictionHistory = [];
    
    this.initializeCalculators();
  }

  /**
   * Calculate ensemble confidence score
   */
  async calculate(task: BMadTask, context?: any): Promise<ConfidenceScore> {
    const individualPredictions = await this.collectPredictions(task, context);
    
    // Filter outliers if enabled
    const filteredPredictions = this.config.outlierDetection.enabled
      ? this.filterOutliers(individualPredictions)
      : individualPredictions;

    // Apply voting strategy
    const ensembleScore = this.applyVotingStrategy(filteredPredictions);
    
    // Calculate ensemble confidence
    const ensembleConfidence = this.calculateEnsembleConfidence(filteredPredictions);
    
    // Adapt weights if enabled
    if (this.config.adaptiveWeights && context?.actualResult !== undefined) {
      this.adaptWeights(individualPredictions, context.actualResult);
    }

    // Track performance if enabled
    if (this.config.performanceTracking) {
      this.trackPrediction(individualPredictions, ensembleScore, context?.actualResult);
    }

    // Apply confidence-based adjustment
    const adjustedScore = this.applyConfidenceAdjustment(ensembleScore, ensembleConfidence);

    return adjustedScore;
  }

  /**
   * Collect predictions from all calculators
   */
  private async collectPredictions(
    task: BMadTask,
    context?: any
  ): Promise<Map<string, ConfidenceScore>> {
    const predictions = new Map<string, ConfidenceScore>();
    
    const promises: Array<Promise<void>> = [];
    
    for (const calcConfig of this.config.calculators) {
      if (!calcConfig.enabled) continue;
      
      const calculator = this.calculators.get(calcConfig.type);
      if (!calculator) continue;
      
      promises.push(
        calculator.calculate(task, context).then(score => {
          predictions.set(calcConfig.type, score);
        }).catch(error => {
          console.error(`Calculator ${calcConfig.type} failed:`, error);
          // Use fallback score
          predictions.set(calcConfig.type, 0.5);
        })
      );
    }

    await Promise.all(promises);
    
    return predictions;
  }

  /**
   * Filter outlier predictions
   */
  private filterOutliers(
    predictions: Map<string, ConfidenceScore>
  ): Map<string, ConfidenceScore> {
    const scores = Array.from(predictions.values());
    
    if (scores.length < 3) {
      return predictions; // Not enough data to detect outliers
    }

    let outlierIndices: Set<number> = new Set();

    switch (this.config.outlierDetection.method) {
      case 'iqr':
        outlierIndices = this.detectOutliersIQR(scores);
        break;
      case 'zscore':
        outlierIndices = this.detectOutliersZScore(scores);
        break;
      case 'isolation':
        outlierIndices = this.detectOutliersIsolation(scores);
        break;
    }

    // Filter out outliers
    const filtered = new Map<string, ConfidenceScore>();
    let index = 0;
    
    for (const [name, score] of predictions) {
      if (!outlierIndices.has(index)) {
        filtered.set(name, score);
      }
      index++;
    }

    return filtered.size > 0 ? filtered : predictions; // Return original if all filtered
  }

  /**
   * Detect outliers using IQR method
   */
  private detectOutliersIQR(scores: number[]): Set<number> {
    const sorted = [...scores].sort((a, b) => a - b);
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const iqr = q3 - q1;
    const lowerBound = q1 - this.config.outlierDetection.threshold * iqr;
    const upperBound = q3 + this.config.outlierDetection.threshold * iqr;
    
    const outliers = new Set<number>();
    scores.forEach((score, index) => {
      if (score < lowerBound || score > upperBound) {
        outliers.add(index);
      }
    });
    
    return outliers;
  }

  /**
   * Detect outliers using Z-score method
   */
  private detectOutliersZScore(scores: number[]): Set<number> {
    const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    const stdDev = Math.sqrt(
      scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length
    );
    
    const outliers = new Set<number>();
    scores.forEach((score, index) => {
      const zScore = Math.abs((score - mean) / stdDev);
      if (zScore > this.config.outlierDetection.threshold) {
        outliers.add(index);
      }
    });
    
    return outliers;
  }

  /**
   * Detect outliers using Isolation Forest approach (simplified)
   */
  private detectOutliersIsolation(scores: number[]): Set<number> {
    // Simplified isolation score calculation
    const outliers = new Set<number>();
    const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    
    scores.forEach((score, index) => {
      // Calculate isolation score based on distance from mean
      const isolationScore = Math.abs(score - mean) / mean;
      if (isolationScore > this.config.outlierDetection.threshold) {
        outliers.add(index);
      }
    });
    
    return outliers;
  }

  /**
   * Apply voting strategy to combine predictions
   */
  private applyVotingStrategy(
    predictions: Map<string, ConfidenceScore>
  ): ConfidenceScore {
    const scores = Array.from(predictions.values());
    
    if (scores.length === 0) {
      return 0.5; // Default fallback
    }

    switch (this.config.votingStrategy) {
      case 'average':
        return scores.reduce((sum, s) => sum + s, 0) / scores.length;
      
      case 'weighted':
        return this.calculateWeightedAverage(predictions);
      
      case 'median':
        const sorted = [...scores].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 === 0
          ? (sorted[mid - 1] + sorted[mid]) / 2
          : sorted[mid];
      
      case 'max':
        return Math.max(...scores);
      
      case 'min':
        return Math.min(...scores);
      
      case 'trimmed_mean':
        return this.calculateTrimmedMean(scores, 0.2); // Trim 20% from each end
      
      default:
        return this.calculateWeightedAverage(predictions);
    }
  }

  /**
   * Calculate weighted average of predictions
   */
  private calculateWeightedAverage(
    predictions: Map<string, ConfidenceScore>
  ): ConfidenceScore {
    let weightedSum = 0;
    let totalWeight = 0;

    for (const [name, score] of predictions) {
      const weight = this.calculatorWeights.get(name) || 1;
      weightedSum += score * weight;
      totalWeight += weight;
    }

    return totalWeight > 0 ? weightedSum / totalWeight : 0.5;
  }

  /**
   * Calculate trimmed mean
   */
  private calculateTrimmedMean(scores: number[], trimPercent: number): number {
    const sorted = [...scores].sort((a, b) => a - b);
    const trimCount = Math.floor(sorted.length * trimPercent);
    const trimmed = sorted.slice(trimCount, sorted.length - trimCount);
    
    return trimmed.length > 0
      ? trimmed.reduce((sum, s) => sum + s, 0) / trimmed.length
      : 0.5;
  }

  /**
   * Calculate ensemble confidence level
   */
  private calculateEnsembleConfidence(
    predictions: Map<string, ConfidenceScore>
  ): number {
    const scores = Array.from(predictions.values());
    
    if (scores.length === 0) {
      return 0;
    }

    switch (this.config.confidence.method) {
      case 'variance':
        return this.calculateVarianceConfidence(scores);
      
      case 'agreement':
        return this.calculateAgreementConfidence(scores);
      
      case 'entropy':
        return this.calculateEntropyConfidence(scores);
      
      default:
        return this.calculateVarianceConfidence(scores);
    }
  }

  /**
   * Calculate confidence based on variance
   */
  private calculateVarianceConfidence(scores: number[]): number {
    const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length;
    
    // Lower variance = higher confidence
    return Math.exp(-variance * 10); // Exponential decay
  }

  /**
   * Calculate confidence based on agreement
   */
  private calculateAgreementConfidence(scores: number[]): number {
    if (scores.length < 2) {
      return 1.0;
    }

    // Calculate pairwise agreement
    let agreementSum = 0;
    let pairCount = 0;

    for (let i = 0; i < scores.length; i++) {
      for (let j = i + 1; j < scores.length; j++) {
        const agreement = 1 - Math.abs(scores[i] - scores[j]);
        agreementSum += agreement;
        pairCount++;
      }
    }

    return pairCount > 0 ? agreementSum / pairCount : 1.0;
  }

  /**
   * Calculate confidence based on entropy
   */
  private calculateEntropyConfidence(scores: number[]): number {
    // Discretize scores into bins
    const bins = 10;
    const histogram = new Array(bins).fill(0);
    
    for (const score of scores) {
      const bin = Math.min(Math.floor(score * bins), bins - 1);
      histogram[bin]++;
    }

    // Calculate entropy
    let entropy = 0;
    const total = scores.length;
    
    for (const count of histogram) {
      if (count > 0) {
        const p = count / total;
        entropy -= p * Math.log2(p);
      }
    }

    // Normalize and invert (lower entropy = higher confidence)
    const maxEntropy = Math.log2(bins);
    return 1 - (entropy / maxEntropy);
  }

  /**
   * Apply confidence-based adjustment to ensemble score
   */
  private applyConfidenceAdjustment(
    score: ConfidenceScore,
    confidence: number
  ): ConfidenceScore {
    // If confidence is low, move score toward 0.5 (uncertain)
    const adjustmentFactor = confidence;
    const adjusted = score * adjustmentFactor + 0.5 * (1 - adjustmentFactor);
    
    return Math.max(0, Math.min(1, adjusted));
  }

  /**
   * Adapt calculator weights based on performance
   */
  private adaptWeights(
    predictions: Map<string, ConfidenceScore>,
    actual: ConfidenceScore
  ): void {
    const learningRate = 0.1;

    for (const [name, predicted] of predictions) {
      const error = Math.abs(predicted - actual);
      const currentWeight = this.calculatorWeights.get(name) || 1;
      
      // Reduce weight for high error, increase for low error
      const performance = 1 - error;
      const newWeight = currentWeight * (1 - learningRate) + performance * learningRate;
      
      this.calculatorWeights.set(name, Math.max(0.1, Math.min(2, newWeight)));
      
      // Update performance history
      if (!this.performanceHistory.has(name)) {
        this.performanceHistory.set(name, []);
      }
      this.performanceHistory.get(name)!.push(performance);
      
      // Keep only last 100 performances
      const history = this.performanceHistory.get(name)!;
      if (history.length > 100) {
        history.shift();
      }
    }

    // Normalize weights
    this.normalizeWeights();
  }

  /**
   * Normalize calculator weights
   */
  private normalizeWeights(): void {
    const totalWeight = Array.from(this.calculatorWeights.values())
      .reduce((sum, w) => sum + w, 0);
    
    if (totalWeight > 0) {
      for (const [name, weight] of this.calculatorWeights) {
        this.calculatorWeights.set(name, weight / totalWeight);
      }
    }
  }

  /**
   * Track prediction for analysis
   */
  private trackPrediction(
    predictions: Map<string, ConfidenceScore>,
    ensemble: ConfidenceScore,
    actual?: ConfidenceScore
  ): void {
    this.predictionHistory.push({
      timestamp: Date.now(),
      predictions: new Map(predictions),
      ensemble,
      actual,
    });

    // Keep only last 1000 predictions
    if (this.predictionHistory.length > 1000) {
      this.predictionHistory.shift();
    }
  }

  /**
   * Initialize calculators
   */
  private initializeCalculators(): void {
    for (const config of this.config.calculators) {
      let calculator: BaseCalculator | null = null;
      
      switch (config.type) {
        case 'weighted':
          calculator = new WeightedCalculator(config.config);
          break;
        case 'bayesian':
          calculator = new BayesianCalculator(config.config);
          break;
        case 'ml':
          calculator = new MLCalculator(config.config);
          break;
        case 'custom':
          // Would be provided externally
          break;
      }

      if (calculator) {
        this.calculators.set(config.type, calculator);
        this.calculatorWeights.set(config.type, config.weight);
      }
    }

    // Normalize initial weights
    this.normalizeWeights();
  }

  /**
   * Get ensemble prediction with detailed information
   */
  async getDetailedPrediction(task: BMadTask, context?: any): Promise<EnsemblePrediction> {
    const individualPredictions = await this.collectPredictions(task, context);
    const filteredPredictions = this.config.outlierDetection.enabled
      ? this.filterOutliers(individualPredictions)
      : individualPredictions;
    
    const ensembleScore = this.applyVotingStrategy(filteredPredictions);
    const confidence = this.calculateEnsembleConfidence(filteredPredictions);
    const agreement = this.calculateAgreementConfidence(Array.from(filteredPredictions.values()));
    const variance = this.calculateVariance(Array.from(filteredPredictions.values()));
    
    return {
      score: ensembleScore,
      confidence,
      individualScores: individualPredictions,
      agreementLevel: agreement,
      variance,
      metadata: {
        votingStrategy: this.config.votingStrategy,
        outlierFiltered: individualPredictions.size !== filteredPredictions.size,
        calculatorsUsed: Array.from(individualPredictions.keys()),
        weights: Object.fromEntries(this.calculatorWeights),
      },
    };
  }

  /**
   * Calculate variance of scores
   */
  private calculateVariance(scores: number[]): number {
    if (scores.length === 0) return 0;
    
    const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    return scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length;
  }

  /**
   * Get calculator performance metrics
   */
  getPerformanceMetrics(): Map<string, {
    averagePerformance: number;
    weight: number;
    recentTrend: number;
  }> {
    const metrics = new Map();

    for (const [name, history] of this.performanceHistory) {
      if (history.length === 0) continue;
      
      const avgPerformance = history.reduce((sum, p) => sum + p, 0) / history.length;
      const weight = this.calculatorWeights.get(name) || 0;
      
      // Calculate recent trend (last 10 vs previous 10)
      let trend = 0;
      if (history.length >= 20) {
        const recent = history.slice(-10);
        const previous = history.slice(-20, -10);
        const recentAvg = recent.reduce((sum, p) => sum + p, 0) / recent.length;
        const previousAvg = previous.reduce((sum, p) => sum + p, 0) / previous.length;
        trend = recentAvg - previousAvg;
      }

      metrics.set(name, {
        averagePerformance: avgPerformance,
        weight,
        recentTrend: trend,
      });
    }

    return metrics;
  }

  /**
   * Register custom calculator
   */
  registerCalculator(name: string, calculator: BaseCalculator, weight: number = 1): void {
    this.calculators.set(name, calculator);
    this.calculatorWeights.set(name, weight);
    this.normalizeWeights();
  }

  /**
   * Update calculator configuration
   */
  updateCalculatorConfig(name: string, enabled: boolean, weight?: number): void {
    const configIndex = this.config.calculators.findIndex(c => c.type === name);
    
    if (configIndex !== -1) {
      this.config.calculators[configIndex].enabled = enabled;
      if (weight !== undefined) {
        this.config.calculators[configIndex].weight = weight;
        this.calculatorWeights.set(name, weight);
        this.normalizeWeights();
      }
    }
  }

  /**
   * Reset adaptive weights to initial values
   */
  resetWeights(): void {
    for (const config of this.config.calculators) {
      this.calculatorWeights.set(config.type, config.weight);
    }
    this.normalizeWeights();
    this.performanceHistory.clear();
  }
}
