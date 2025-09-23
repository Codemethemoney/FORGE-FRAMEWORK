/**
 * Confidence Scorer - Core scoring algorithms
 * Implements various confidence calculation strategies
 */

import {
  ConfidenceScore,
  ConfidenceResult,
  ConfidenceFactor,
  ConfidenceLevel,
  normalizeConfidenceScore,
  getConfidenceLevel,
} from '../types/confidence-types';
import { BMadTask, BMadResult } from './confidence-engine';

export interface ScoringAlgorithm {
  name: string;
  description: string;
  calculate(input: ScoringInput): ConfidenceScore;
}

export interface ScoringInput {
  task: BMadTask;
  factors: ConfidenceFactor[];
  historical?: HistoricalData;
  context?: Record<string, any>;
}

export interface HistoricalData {
  taskType: string;
  previousScores: ConfidenceScore[];
  successRate: number;
  averageCompletionTime: number;
  failureReasons?: string[];
}

export class ConfidenceScorer {
  private algorithms: Map<string, ScoringAlgorithm>;
  private weights: Map<string, number>;
  private cache: Map<string, ConfidenceScore>;
  
  constructor() {
    this.algorithms = new Map();
    this.weights = new Map();
    this.cache = new Map();
    
    this.initializeAlgorithms();
    this.initializeWeights();
  }

  /**
   * Calculate confidence score using multiple algorithms
   */
  calculateScore(input: ScoringInput): ConfidenceScore {
    const cacheKey = this.getCacheKey(input);
    const cached = this.cache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    const scores: Array<{ name: string; score: ConfidenceScore; weight: number }> = [];

    // Run each algorithm
    for (const [name, algorithm] of this.algorithms) {
      try {
        const score = algorithm.calculate(input);
        const weight = this.weights.get(name) || 1.0;
        scores.push({ name, score, weight });
      } catch (error) {
        console.error(`Algorithm ${name} failed:`, error);
      }
    }

    // Calculate weighted average
    const weightedScore = this.calculateWeightedAverage(scores);
    const finalScore = normalizeConfidenceScore(weightedScore);

    // Cache the result
    this.cache.set(cacheKey, finalScore);
    
    return finalScore;
  }

  /**
   * Calculate confidence based on clarification completeness
   */
  calculateClarificationConfidence(task: BMadTask): ConfidenceScore {
    if (!task.clarificationResult) {
      return 0.3; // Low confidence without clarification
    }

    const { completeness, questionsAnswered, questionsAsked, confidence } = 
      task.clarificationResult;

    // Base score from completeness
    let score = completeness * 0.4;

    // Boost for answered questions
    if (questionsAsked > 0) {
      const answerRate = questionsAnswered / questionsAsked;
      score += answerRate * 0.3;
    }

    // Include clarification's own confidence
    score += confidence * 0.3;

    return normalizeConfidenceScore(score);
  }

  /**
   * Calculate confidence based on validation results
   */
  calculateValidationConfidence(task: BMadTask): ConfidenceScore {
    if (!task.validationResults || task.validationResults.length === 0) {
      return 0.5; // Neutral confidence without validation
    }

    const results = task.validationResults;
    const passedCount = results.filter(r => r.passed).length;
    const totalCount = results.length;
    
    // Base score from pass rate
    let score = (passedCount / totalCount) * 0.6;

    // Boost for high validation scores
    const avgScore = results.reduce((sum, r) => sum + r.score, 0) / totalCount;
    score += avgScore * 0.4;

    return normalizeConfidenceScore(score);
  }

  /**
   * Calculate confidence based on task complexity
   */
  calculateComplexityConfidence(task: BMadTask): ConfidenceScore {
    const complexity = task.complexity || 5;
    
    // Use exponential decay for complexity
    // Higher complexity = lower confidence
    const decayRate = 0.15;
    const baseConfidence = 0.95;
    const score = baseConfidence * Math.exp(-decayRate * complexity);

    return normalizeConfidenceScore(score);
  }

  /**
   * Calculate confidence based on historical performance
   */
  calculateHistoricalConfidence(
    taskType: string,
    historical?: HistoricalData
  ): ConfidenceScore {
    if (!historical || historical.previousScores.length === 0) {
      return 0.5; // Neutral confidence without history
    }

    // Calculate weighted average with recent scores having more weight
    const scores = historical.previousScores;
    const weights = scores.map((_, index) => Math.exp(index / scores.length));
    const weightedSum = scores.reduce((sum, score, index) => 
      sum + score * weights[index], 0
    );
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    
    let score = weightedSum / totalWeight;

    // Adjust based on success rate
    score *= historical.successRate;

    return normalizeConfidenceScore(score);
  }

  /**
   * Calculate confidence based on dependencies
   */
  calculateDependencyConfidence(
    task: BMadTask,
    dependencyResults?: Map<string, BMadResult>
  ): ConfidenceScore {
    if (!task.dependencies || task.dependencies.length === 0) {
      return 0.9; // High confidence with no dependencies
    }

    if (!dependencyResults || dependencyResults.size === 0) {
      return 0.3; // Low confidence if dependencies not resolved
    }

    // Calculate average confidence of dependencies
    let totalConfidence = 0;
    let resolvedCount = 0;

    for (const depId of task.dependencies) {
      const result = dependencyResults.get(depId);
      if (result) {
        totalConfidence += result.confidence;
        resolvedCount++;
      }
    }

    if (resolvedCount === 0) {
      return 0.3;
    }

    // Base score from dependency confidence
    let score = totalConfidence / resolvedCount;

    // Penalty for unresolved dependencies
    const resolutionRate = resolvedCount / task.dependencies.length;
    score *= resolutionRate;

    return normalizeConfidenceScore(score);
  }

  /**
   * Calculate time-based confidence decay
   */
  calculateTimeDecay(
    baseConfidence: ConfidenceScore,
    elapsedTime: number,
    expectedTime: number
  ): ConfidenceScore {
    if (elapsedTime <= expectedTime) {
      return baseConfidence; // No decay if within expected time
    }

    // Exponential decay after expected time
    const overtime = elapsedTime - expectedTime;
    const decayRate = 0.001; // Decay per millisecond
    const decayFactor = Math.exp(-decayRate * overtime);
    
    return normalizeConfidenceScore(baseConfidence * decayFactor);
  }

  /**
   * Calculate confidence boost from positive factors
   */
  calculateBoost(
    baseConfidence: ConfidenceScore,
    boostFactors: Array<{ name: string; value: number }>
  ): ConfidenceScore {
    let boostedScore = baseConfidence;

    for (const factor of boostFactors) {
      // Apply diminishing returns for multiple boosts
      const effectiveBoost = factor.value * (1 - boostedScore);
      boostedScore += effectiveBoost * 0.5; // 50% effectiveness
    }

    return normalizeConfidenceScore(boostedScore);
  }

  /**
   * Calculate ensemble confidence from multiple models
   */
  calculateEnsembleConfidence(
    predictions: Array<{ model: string; confidence: ConfidenceScore; weight: number }>
  ): ConfidenceScore {
    // Weighted voting with variance consideration
    let weightedSum = 0;
    let totalWeight = 0;
    const scores: ConfidenceScore[] = [];

    for (const pred of predictions) {
      weightedSum += pred.confidence * pred.weight;
      totalWeight += pred.weight;
      scores.push(pred.confidence);
    }

    if (totalWeight === 0) {
      return 0.5;
    }

    // Calculate weighted average
    const weightedAvg = weightedSum / totalWeight;

    // Calculate variance to adjust confidence
    const variance = this.calculateVariance(scores);
    const variancePenalty = Math.min(variance * 0.5, 0.2); // Max 20% penalty

    // Final score with variance adjustment
    const finalScore = weightedAvg * (1 - variancePenalty);

    return normalizeConfidenceScore(finalScore);
  }

  /**
   * Calculate adaptive confidence based on feedback
   */
  calculateAdaptiveConfidence(
    task: BMadTask,
    feedback: Array<{ expected: ConfidenceScore; actual: ConfidenceScore }>
  ): ConfidenceScore {
    // Start with base calculation
    const baseScore = this.calculateComplexityConfidence(task);

    if (feedback.length === 0) {
      return baseScore;
    }

    // Calculate error from feedback
    const errors = feedback.map(f => Math.abs(f.expected - f.actual));
    const avgError = errors.reduce((sum, e) => sum + e, 0) / errors.length;

    // Adjust confidence based on historical accuracy
    const accuracy = 1 - avgError;
    const adjustedScore = baseScore * accuracy;

    return normalizeConfidenceScore(adjustedScore);
  }

  // Private helper methods

  private initializeAlgorithms(): void {
    // Weighted algorithm
    this.algorithms.set('weighted', {
      name: 'weighted',
      description: 'Weighted average of multiple factors',
      calculate: (input) => {
        const clarification = this.calculateClarificationConfidence(input.task);
        const validation = this.calculateValidationConfidence(input.task);
        const complexity = this.calculateComplexityConfidence(input.task);
        const historical = this.calculateHistoricalConfidence(
          input.task.type,
          input.historical
        );

        return (clarification * 0.3 + validation * 0.3 + 
                complexity * 0.2 + historical * 0.2);
      },
    });

    // Pessimistic algorithm (takes minimum)
    this.algorithms.set('pessimistic', {
      name: 'pessimistic',
      description: 'Conservative approach taking minimum confidence',
      calculate: (input) => {
        const scores = [
          this.calculateClarificationConfidence(input.task),
          this.calculateValidationConfidence(input.task),
          this.calculateComplexityConfidence(input.task),
        ];
        return Math.min(...scores);
      },
    });

    // Optimistic algorithm (takes maximum)
    this.algorithms.set('optimistic', {
      name: 'optimistic',
      description: 'Optimistic approach taking maximum confidence',
      calculate: (input) => {
        const scores = [
          this.calculateClarificationConfidence(input.task),
          this.calculateValidationConfidence(input.task),
          this.calculateComplexityConfidence(input.task),
        ];
        return Math.max(...scores);
      },
    });

    // Bayesian algorithm
    this.algorithms.set('bayesian', {
      name: 'bayesian',
      description: 'Bayesian inference based on prior and likelihood',
      calculate: (input) => {
        const prior = input.historical?.successRate || 0.5;
        const likelihood = this.calculateValidationConfidence(input.task);
        const evidence = 0.5; // Simplified

        // Bayes' theorem: P(A|B) = P(B|A) * P(A) / P(B)
        const posterior = (likelihood * prior) / evidence;
        return normalizeConfidenceScore(posterior);
      },
    });
  }

  private initializeWeights(): void {
    // Default weights for algorithms
    this.weights.set('weighted', 1.0);
    this.weights.set('pessimistic', 0.8);
    this.weights.set('optimistic', 0.6);
    this.weights.set('bayesian', 0.9);
  }

  private calculateWeightedAverage(
    scores: Array<{ name: string; score: ConfidenceScore; weight: number }>
  ): ConfidenceScore {
    if (scores.length === 0) {
      return 0.5;
    }

    let weightedSum = 0;
    let totalWeight = 0;

    for (const item of scores) {
      weightedSum += item.score * item.weight;
      totalWeight += item.weight;
    }

    return totalWeight > 0 ? weightedSum / totalWeight : 0.5;
  }

  private calculateVariance(scores: ConfidenceScore[]): number {
    if (scores.length === 0) {
      return 0;
    }

    const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    const squaredDiffs = scores.map(s => Math.pow(s - mean, 2));
    const variance = squaredDiffs.reduce((sum, d) => sum + d, 0) / scores.length;

    return variance;
  }

  private getCacheKey(input: ScoringInput): string {
    const task = input.task;
    return `${task.id}:${task.status}:${task.complexity}`;
  }

  // Public configuration methods

  setAlgorithmWeight(name: string, weight: number): void {
    if (!this.algorithms.has(name)) {
      throw new Error(`Algorithm '${name}' not found`);
    }
    this.weights.set(name, Math.max(0, weight));
  }

  registerAlgorithm(algorithm: ScoringAlgorithm): void {
    this.algorithms.set(algorithm.name, algorithm);
    if (!this.weights.has(algorithm.name)) {
      this.weights.set(algorithm.name, 1.0);
    }
  }

  clearCache(): void {
    this.cache.clear();
  }

  getAlgorithms(): string[] {
    return Array.from(this.algorithms.keys());
  }

  getWeights(): Map<string, number> {
    return new Map(this.weights);
  }
}
