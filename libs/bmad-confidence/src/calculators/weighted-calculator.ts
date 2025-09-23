/**
 * Weighted Calculator for Confidence Scoring
 * Calculates confidence using weighted average of multiple factors
 */

import { BaseCalculator } from './base-calculator';
import { ConfidenceScore, ConfidenceFactor } from '../types/confidence-types';
import { BMadTask } from '../core/confidence-engine';

export interface WeightedCalculatorConfig {
  weights: {
    clarification: number;
    validation: number;
    complexity: number;
    dependencies: number;
    historical: number;
    time: number;
  };
  thresholds: {
    minClarification: number;
    minValidation: number;
    maxComplexity: number;
    maxDependencies: number;
  };
  useCache: boolean;
}

export class WeightedCalculator extends BaseCalculator {
  private weights: WeightedCalculatorConfig['weights'];
  private thresholds: WeightedCalculatorConfig['thresholds'];

  constructor(config?: Partial<WeightedCalculatorConfig>) {
    super('weighted', 1.0, config);
    
    this.weights = {
      clarification: 0.25,
      validation: 0.25,
      complexity: 0.2,
      dependencies: 0.15,
      historical: 0.1,
      time: 0.05,
      ...config?.weights,
    };

    this.thresholds = {
      minClarification: 0.3,
      minValidation: 0.4,
      maxComplexity: 8,
      maxDependencies: 10,
      ...config?.thresholds,
    };
  }

  /**
   * Calculate weighted confidence score
   */
  async calculate(task: BMadTask, context?: any): Promise<ConfidenceScore> {
    // Check cache
    const cacheKey = this.getCacheKey(task);
    const cached = this.getFromCache(cacheKey);
    if (cached !== null && this.config.useCache !== false) {
      return cached;
    }

    // Calculate individual factor scores
    const factors: ConfidenceFactor[] = [];
    
    // Clarification factor
    const clarificationScore = this.calculateClarificationScore(task);
    factors.push(this.createFactor(
      'clarification',
      clarificationScore,
      this.weights.clarification
    ));

    // Validation factor
    const validationScore = this.calculateValidationScore(task);
    factors.push(this.createFactor(
      'validation',
      validationScore,
      this.weights.validation
    ));

    // Complexity factor
    const complexityScore = this.calculateComplexityScore(task);
    factors.push(this.createFactor(
      'complexity',
      complexityScore,
      this.weights.complexity
    ));

    // Dependencies factor
    const dependenciesScore = this.calculateDependenciesScore(task);
    factors.push(this.createFactor(
      'dependencies',
      dependenciesScore,
      this.weights.dependencies
    ));

    // Historical factor (if context provided)
    if (context?.historical) {
      const historicalScore = this.calculateHistoricalScore(context.historical);
      factors.push(this.createFactor(
        'historical',
        historicalScore,
        this.weights.historical
      ));
    }

    // Time factor (if context provided)
    if (context?.elapsedTime && task.metadata?.estimatedTime) {
      const timeScore = this.calculateTimeScore(
        context.elapsedTime,
        task.metadata.estimatedTime
      );
      factors.push(this.createFactor(
        'time',
        timeScore,
        this.weights.time
      ));
    }

    // Calculate weighted average
    const weightedScore = this.calculateWeightedAverage(
      factors.map(f => ({ value: f.value, weight: f.weight }))
    );

    // Apply thresholds
    const finalScore = this.applyThresholds(weightedScore, task);

    // Cache result
    if (this.config.useCache !== false) {
      this.addToCache(cacheKey, finalScore);
    }

    return finalScore;
  }

  /**
   * Calculate clarification score
   */
  private calculateClarificationScore(task: BMadTask): ConfidenceScore {
    if (!task.clarificationResult) {
      return this.thresholds.minClarification;
    }

    const { completeness, questionsAnswered, questionsAsked, confidence } = 
      task.clarificationResult;

    // Weighted components
    let score = 0;
    score += completeness * 0.4;  // Completeness is most important
    
    if (questionsAsked > 0) {
      const answerRate = questionsAnswered / questionsAsked;
      score += answerRate * 0.3;
    } else {
      score += 0.3; // Full score if no questions needed
    }

    score += confidence * 0.3;  // Include clarifier's own confidence

    return Math.max(this.thresholds.minClarification, score);
  }

  /**
   * Calculate validation score
   */
  private calculateValidationScore(task: BMadTask): ConfidenceScore {
    if (!task.validationResults || task.validationResults.length === 0) {
      return this.thresholds.minValidation;
    }

    const results = task.validationResults;
    const totalResults = results.length;
    const passedResults = results.filter(r => r.passed).length;
    const averageScore = results.reduce((sum, r) => sum + r.score, 0) / totalResults;

    // Pass rate contributes 60%
    const passRate = passedResults / totalResults;
    // Average score contributes 40%
    const score = passRate * 0.6 + averageScore * 0.4;

    return Math.max(this.thresholds.minValidation, score);
  }

  /**
   * Calculate complexity score (inverse relationship)
   */
  private calculateComplexityScore(task: BMadTask): ConfidenceScore {
    const complexity = task.complexity || 5;
    const maxComplexity = this.thresholds.maxComplexity;

    // Use exponential decay for complexity impact
    // Higher complexity = lower confidence
    const normalized = Math.min(complexity / maxComplexity, 1);
    const score = Math.exp(-normalized * 2); // e^(-2x) decay

    return Math.max(0.1, score); // Minimum 10% confidence
  }

  /**
   * Calculate dependencies score (inverse relationship)
   */
  private calculateDependenciesScore(task: BMadTask): ConfidenceScore {
    const depCount = task.dependencies?.length || 0;
    const maxDeps = this.thresholds.maxDependencies;

    if (depCount === 0) {
      return 1.0; // Perfect score for no dependencies
    }

    // Linear decay based on dependency count
    const normalized = Math.min(depCount / maxDeps, 1);
    const score = 1 - (normalized * 0.7); // Max 70% penalty

    return Math.max(0.3, score); // Minimum 30% confidence
  }

  /**
   * Calculate historical score
   */
  private calculateHistoricalScore(historical: any): ConfidenceScore {
    if (!historical || !historical.successRate) {
      return 0.5; // Neutral score
    }

    // Success rate is primary factor
    let score = historical.successRate * 0.7;

    // Average confidence contributes
    if (historical.averageConfidence) {
      score += historical.averageConfidence * 0.3;
    }

    return score;
  }

  /**
   * Calculate time score
   */
  private calculateTimeScore(elapsed: number, estimated: number): ConfidenceScore {
    if (elapsed <= estimated) {
      return 1.0; // On track or ahead of schedule
    }

    // Calculate overtime ratio
    const overtimeRatio = (elapsed - estimated) / estimated;

    // Exponential decay for overtime
    const score = Math.exp(-overtimeRatio);

    return Math.max(0.1, score); // Minimum 10% confidence
  }

  /**
   * Apply threshold constraints
   */
  private applyThresholds(score: ConfidenceScore, task: BMadTask): ConfidenceScore {
    let adjustedScore = score;

    // Boost for high priority tasks
    if (task.metadata?.priority && task.metadata.priority >= 8) {
      adjustedScore = this.applyBoost(adjustedScore, 0.5, 0.1);
    }

    // Penalty for retries
    if (task.metadata?.retryCount && task.metadata.retryCount > 0) {
      adjustedScore = this.applyDecay(adjustedScore, task.metadata.retryCount, 0.1);
    }

    // Ensure minimum confidence based on status
    const statusMinimums: Record<string, number> = {
      'pending': 0.1,
      'clarifying': 0.2,
      'decomposing': 0.3,
      'mapping': 0.4,
      'validating': 0.5,
      'executing': 0.6,
      'aggregating': 0.7,
      'complete': 0.8,
    };

    const statusMin = statusMinimums[task.status || 'pending'] || 0.1;
    adjustedScore = Math.max(statusMin, adjustedScore);

    return adjustedScore;
  }

  /**
   * Update weights dynamically
   */
  updateWeights(newWeights: Partial<WeightedCalculatorConfig['weights']>): void {
    this.weights = { ...this.weights, ...newWeights };
    
    // Normalize weights to sum to 1
    const sum = Object.values(this.weights).reduce((a, b) => a + b, 0);
    if (sum > 0) {
      for (const key in this.weights) {
        this.weights[key as keyof typeof this.weights] /= sum;
      }
    }
    
    // Clear cache as weights changed
    this.clearCache();
  }

  /**
   * Get current weights
   */
  getWeights(): WeightedCalculatorConfig['weights'] {
    return { ...this.weights };
  }

  /**
   * Get weight for specific factor
   */
  getFactorWeight(factor: keyof WeightedCalculatorConfig['weights']): number {
    return this.weights[factor];
  }

  /**
   * Set weight for specific factor
   */
  setFactorWeight(factor: keyof WeightedCalculatorConfig['weights'], weight: number): void {
    this.weights[factor] = Math.max(0, Math.min(1, weight));
    this.clearCache();
  }
}
