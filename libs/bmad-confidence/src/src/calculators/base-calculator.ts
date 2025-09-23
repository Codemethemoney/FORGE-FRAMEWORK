/**
 * Base Calculator for Confidence Scoring
 * Abstract base class for all confidence calculators
 */

import {
  ConfidenceScore,
  ConfidenceFactor,
  normalizeConfidenceScore,
} from '../types/confidence-types';
import { BMadTask } from '../core/confidence-engine';

export abstract class BaseCalculator {
  protected name: string;
  protected weight: number;
  protected config: Record<string, any>;
  protected cache: Map<string, ConfidenceScore>;

  constructor(name: string, weight: number = 1.0, config: Record<string, any> = {}) {
    this.name = name;
    this.weight = weight;
    this.config = config;
    this.cache = new Map();
  }

  /**
   * Calculate confidence score
   */
  abstract calculate(task: BMadTask, context?: any): Promise<ConfidenceScore>;

  /**
   * Validate the calculated score
   */
  validate(score: ConfidenceScore): boolean {
    return score >= 0 && score <= 1;
  }

  /**
   * Get calculator weight
   */
  getWeight(): number {
    return this.weight;
  }

  /**
   * Set calculator weight
   */
  setWeight(weight: number): void {
    this.weight = Math.max(0, Math.min(1, weight));
  }

  /**
   * Get calculator name
   */
  getName(): string {
    return this.name;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get cache key for task
   */
  protected getCacheKey(task: BMadTask): string {
    return `${task.id}:${task.status}:${task.complexity}`;
  }

  /**
   * Get from cache
   */
  protected getFromCache(key: string): ConfidenceScore | null {
    return this.cache.get(key) || null;
  }

  /**
   * Add to cache
   */
  protected addToCache(key: string, score: ConfidenceScore): void {
    // Limit cache size
    if (this.cache.size >= 1000) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    this.cache.set(key, score);
  }

  /**
   * Apply decay function
   */
  protected applyDecay(
    score: ConfidenceScore,
    factor: number,
    rate: number = 0.1
  ): ConfidenceScore {
    const decayed = score * Math.exp(-rate * factor);
    return normalizeConfidenceScore(decayed);
  }

  /**
   * Apply boost function
   */
  protected applyBoost(
    score: ConfidenceScore,
    factor: number,
    rate: number = 0.1
  ): ConfidenceScore {
    const boosted = score * (1 + rate * factor);
    return normalizeConfidenceScore(boosted);
  }

  /**
   * Calculate weighted average
   */
  protected calculateWeightedAverage(
    scores: Array<{ value: ConfidenceScore; weight: number }>
  ): ConfidenceScore {
    if (scores.length === 0) return 0.5;

    let weightedSum = 0;
    let totalWeight = 0;

    for (const item of scores) {
      weightedSum += item.value * item.weight;
      totalWeight += item.weight;
    }

    return totalWeight > 0 ? weightedSum / totalWeight : 0.5;
  }

  /**
   * Create confidence factor
   */
  protected createFactor(
    name: string,
    value: ConfidenceScore,
    weight?: number,
    metadata?: any
  ): ConfidenceFactor {
    return {
      name,
      value: normalizeConfidenceScore(value),
      weight: weight || this.weight,
      metadata,
    };
  }

  /**
   * Get task features for calculation
   */
  protected extractFeatures(task: BMadTask): Record<string, number> {
    return {
      complexity: task.complexity || 5,
      hasClarification: task.clarificationResult ? 1 : 0,
      clarificationCompleteness: task.clarificationResult?.completeness || 0,
      hasValidation: task.validationResults ? 1 : 0,
      validationCount: task.validationResults?.length || 0,
      validationPassRate: this.calculateValidationPassRate(task),
      dependencyCount: task.dependencies?.length || 0,
      childCount: task.children?.length || 0,
      priority: task.metadata?.priority || 5,
      retryCount: task.metadata?.retryCount || 0,
    };
  }

  /**
   * Calculate validation pass rate
   */
  private calculateValidationPassRate(task: BMadTask): number {
    if (!task.validationResults || task.validationResults.length === 0) {
      return 0;
    }
    const passed = task.validationResults.filter(v => v.passed).length;
    return passed / task.validationResults.length;
  }
}
