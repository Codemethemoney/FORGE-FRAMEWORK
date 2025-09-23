/**
 * Historical Factor for Confidence Scoring
 * Calculates confidence based on historical performance
 */

import { 
  FactorCalculator,
  FactorInput,
  FactorOutput,
  FactorCategory 
} from '../types/factor-types';
import { ConfidenceScore } from '../types/confidence-types';

export interface HistoricalData {
  taskType: string;
  successCount: number;
  failureCount: number;
  averageConfidence: number;
  recentScores: ConfidenceScore[];
  trend: 'improving' | 'stable' | 'declining';
  lastUpdated: number;
}

export interface HistoricalFactorConfig {
  minSamplesRequired: number;
  recentWindow: number; // Number of recent samples to consider
  trendWeight: number;
  successRateWeight: number;
  recencyBias: number; // How much to weight recent vs old data
  learningRate: number;
}

export class HistoricalFactor implements FactorCalculator {
  private weight: number;
  private config: HistoricalFactorConfig;
  private historicalData: Map<string, HistoricalData>;

  constructor(weight: number = 0.15, config?: Partial<HistoricalFactorConfig>) {
    this.weight = weight;
    this.config = {
      minSamplesRequired: 5,
      recentWindow: 20,
      trendWeight: 0.2,
      successRateWeight: 0.5,
      recencyBias: 0.7,
      learningRate: 0.1,
      ...config,
    };
    this.historicalData = new Map();
  }

  /**
   * Calculate historical factor value
   */
  calculate(input: FactorInput): FactorOutput {
    const history = this.historicalData.get(input.taskType);
    
    if (!history || history.successCount + history.failureCount < this.config.minSamplesRequired) {
      return {
        value: 0.5, // Neutral score for insufficient history
        confidence: 0.3,
        explanation: 'Insufficient historical data',
        metadata: {
          category: FactorCategory.HISTORICAL,
          samplesAvailable: history ? history.successCount + history.failureCount : 0,
          minRequired: this.config.minSamplesRequired,
        },
      };
    }

    // Calculate success rate
    const totalSamples = history.successCount + history.failureCount;
    const successRate = history.successCount / totalSamples;
    
    // Calculate recent performance
    const recentPerformance = this.calculateRecentPerformance(history);
    
    // Calculate trend impact
    const trendImpact = this.calculateTrendImpact(history);
    
    // Combine factors
    const historicalScore = 
      successRate * this.config.successRateWeight +
      recentPerformance * (1 - this.config.successRateWeight - this.config.trendWeight) +
      trendImpact * this.config.trendWeight;

    // Calculate confidence in historical assessment
    const factorConfidence = this.calculateFactorConfidence(history, totalSamples);

    return {
      value: Math.max(0, Math.min(1, historicalScore)),
      confidence: factorConfidence,
      explanation: this.generateExplanation(history, successRate, trendImpact),
      metadata: {
        category: FactorCategory.HISTORICAL,
        successRate,
        totalSamples,
        trend: history.trend,
        recentPerformance,
        averageConfidence: history.averageConfidence,
      },
    };
  }

  /**
   * Validate factor output
   */
  validate(output: FactorOutput): boolean {
    return (
      output.value >= 0 &&
      output.value <= 1 &&
      output.confidence >= 0 &&
      output.confidence <= 1 &&
      output.metadata?.category === FactorCategory.HISTORICAL
    );
  }

  getWeight(): number {
    return this.weight;
  }

  setWeight(weight: number): void {
    this.weight = Math.max(0, Math.min(1, weight));
  }

  /**
   * Update historical data with new result
   */
  updateHistory(taskType: string, success: boolean, confidence: ConfidenceScore): void {
    let history = this.historicalData.get(taskType);
    
    if (!history) {
      history = {
        taskType,
        successCount: 0,
        failureCount: 0,
        averageConfidence: confidence,
        recentScores: [],
        trend: 'stable',
        lastUpdated: Date.now(),
      };
      this.historicalData.set(taskType, history);
    }

    // Update counts
    if (success) {
      history.successCount++;
    } else {
      history.failureCount++;
    }

    // Update recent scores
    history.recentScores.push(confidence);
    if (history.recentScores.length > this.config.recentWindow) {
      history.recentScores.shift();
    }

    // Update average confidence (exponential moving average)
    history.averageConfidence = 
      history.averageConfidence * (1 - this.config.learningRate) +
      confidence * this.config.learningRate;

    // Update trend
    history.trend = this.calculateTrend(history.recentScores);
    history.lastUpdated = Date.now();
  }

  /**
   * Get historical data for task type
   */
  getHistory(taskType: string): HistoricalData | undefined {
    return this.historicalData.get(taskType);
  }

  /**
   * Clear historical data
   */
  clearHistory(taskType?: string): void {
    if (taskType) {
      this.historicalData.delete(taskType);
    } else {
      this.historicalData.clear();
    }
  }

  // Private helper methods

  private calculateRecentPerformance(history: HistoricalData): ConfidenceScore {
    if (history.recentScores.length === 0) {
      return history.averageConfidence;
    }

    // Weight recent scores more heavily
    const weights = history.recentScores.map((_, index) => 
      Math.exp(index * Math.log(this.config.recencyBias) / history.recentScores.length)
    );
    
    const weightedSum = history.recentScores.reduce((sum, score, index) => 
      sum + score * weights[index], 0
    );
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    
    return totalWeight > 0 ? weightedSum / totalWeight : history.averageConfidence;
  }

  private calculateTrendImpact(history: HistoricalData): number {
    switch (history.trend) {
      case 'improving':
        return 0.8; // Positive impact
      case 'declining':
        return 0.3; // Negative impact
      case 'stable':
      default:
        return 0.5; // Neutral impact
    }
  }

  private calculateTrend(scores: ConfidenceScore[]): 'improving' | 'stable' | 'declining' {
    if (scores.length < 3) {
      return 'stable';
    }

    // Simple linear regression to find trend
    const n = scores.length;
    const indices = Array.from({ length: n }, (_, i) => i);
    
    const sumX = indices.reduce((a, b) => a + b, 0);
    const sumY = scores.reduce((a, b) => a + b, 0);
    const sumXY = indices.reduce((sum, x, i) => sum + x * scores[i], 0);
    const sumX2 = indices.reduce((sum, x) => sum + x * x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);

    // Determine trend based on slope
    if (slope > 0.01) {
      return 'improving';
    } else if (slope < -0.01) {
      return 'declining';
    } else {
      return 'stable';
    }
  }

  private calculateFactorConfidence(history: HistoricalData, totalSamples: number): number {
    // Base confidence on sample size
    const sampleConfidence = Math.min(totalSamples / 50, 1); // Full confidence at 50+ samples
    
    // Factor in recency
    const daysSinceUpdate = (Date.now() - history.lastUpdated) / (1000 * 60 * 60 * 24);
    const recencyConfidence = Math.exp(-daysSinceUpdate / 30); // Decay over 30 days
    
    // Factor in consistency
    const consistencyConfidence = history.recentScores.length > 0
      ? 1 - this.calculateVariance(history.recentScores)
      : 0.5;

    return (sampleConfidence * 0.5 + recencyConfidence * 0.25 + consistencyConfidence * 0.25);
  }

  private calculateVariance(scores: number[]): number {
    if (scores.length === 0) return 0;
    const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    return scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length;
  }

  private generateExplanation(history: HistoricalData, successRate: number, trendImpact: number): string {
    const components: string[] = [];

    if (successRate >= 0.8) {
      components.push('Strong historical performance');
    } else if (successRate < 0.5) {
      components.push('Poor historical performance');
    }

    switch (history.trend) {
      case 'improving':
        components.push('Performance trending up');
        break;
      case 'declining':
        components.push('Performance trending down');
        break;
      case 'stable':
        components.push('Stable performance');
        break;
    }

    const totalSamples = history.successCount + history.failureCount;
    if (totalSamples < 10) {
      components.push('Limited historical data');
    } else if (totalSamples > 100) {
      components.push('Extensive historical data');
    }

    return components.join('; ');
  }
}
