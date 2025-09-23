/**
 * Validation Factor for Confidence Scoring
 * Calculates confidence based on validation results and coverage
 */

import { 
  FactorCalculator,
  FactorInput,
  FactorOutput,
  FactorCategory 
} from '../types/factor-types';
import { ConfidenceScore } from '../types/confidence-types';
import { BMadTask } from '../core/confidence-engine';

export interface ValidationFactorConfig {
  weights: {
    passRate: number;
    averageScore: number;
    coverage: number;
    consistency: number;
  };
  thresholds: {
    minPassRate: number;
    minAverageScore: number;
    minValidations: number;
    targetValidations: number;
  };
  checkpointWeights: Map<string, number>;
}

export class ValidationFactor implements FactorCalculator {
  private weight: number;
  private config: ValidationFactorConfig;

  constructor(weight: number = 0.3, config?: Partial<ValidationFactorConfig>) {
    this.weight = weight;
    this.config = {
      weights: {
        passRate: 0.4,
        averageScore: 0.3,
        coverage: 0.2,
        consistency: 0.1,
        ...config?.weights,
      },
      thresholds: {
        minPassRate: 0.7,
        minAverageScore: 0.6,
        minValidations: 3,
        targetValidations: 10,
        ...config?.thresholds,
      },
      checkpointWeights: config?.checkpointWeights || this.getDefaultCheckpointWeights(),
    };
  }

  /**
   * Calculate validation factor value
   */
  calculate(input: FactorInput & { task?: BMadTask }): FactorOutput {
    if (!input.task || !input.task.validationResults || input.task.validationResults.length === 0) {
      return {
        value: 0.4, // Low confidence without validation
        confidence: 0.3,
        explanation: 'No validation results available',
        metadata: {
          category: FactorCategory.VALIDATION,
          validationCount: 0,
        },
      };
    }

    const validations = input.task.validationResults;
    const scores: Array<{ component: string; score: number; weight: number }> = [];

    // Pass rate score
    const passRateScore = this.calculatePassRateScore(validations);
    scores.push({
      component: 'passRate',
      score: passRateScore,
      weight: this.config.weights.passRate,
    });

    // Average score
    const avgScore = this.calculateAverageScore(validations);
    scores.push({
      component: 'averageScore',
      score: avgScore,
      weight: this.config.weights.averageScore,
    });

    // Coverage score
    const coverageScore = this.calculateCoverageScore(validations);
    scores.push({
      component: 'coverage',
      score: coverageScore,
      weight: this.config.weights.coverage,
    });

    // Consistency score
    const consistencyScore = this.calculateConsistencyScore(validations);
    scores.push({
      component: 'consistency',
      score: consistencyScore,
      weight: this.config.weights.consistency,
    });

    // Calculate weighted average
    const weightedSum = scores.reduce((sum, s) => sum + s.score * s.weight, 0);
    const totalWeight = scores.reduce((sum, s) => sum + s.weight, 0);
    const finalScore = totalWeight > 0 ? weightedSum / totalWeight : 0.5;

    // Apply checkpoint weighting
    const adjustedScore = this.applyCheckpointWeights(finalScore, validations);

    // Calculate factor confidence
    const factorConfidence = this.calculateFactorConfidence(validations, scores);

    return {
      value: adjustedScore,
      confidence: factorConfidence,
      explanation: this.generateExplanation(validations, scores),
      metadata: {
        category: FactorCategory.VALIDATION,
        scores: Object.fromEntries(scores.map(s => [s.component, s.score])),
        validation: {
          total: validations.length,
          passed: validations.filter(v => v.passed).length,
          failed: validations.filter(v => !v.passed).length,
          averageScore: avgScore,
        },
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
      output.metadata?.category === FactorCategory.VALIDATION
    );
  }

  /**
   * Get factor weight
   */
  getWeight(): number {
    return this.weight;
  }

  /**
   * Set factor weight
   */
  setWeight(weight: number): void {
    this.weight = Math.max(0, Math.min(1, weight));
  }

  // Private helper methods

  private calculatePassRateScore(validations: any[]): ConfidenceScore {
    const passed = validations.filter(v => v.passed).length;
    const total = validations.length;
    const passRate = passed / total;

    if (passRate >= this.config.thresholds.minPassRate) {
      return passRate;
    } else {
      // Apply penalty for low pass rate
      return passRate * 0.7;
    }
  }

  private calculateAverageScore(validations: any[]): ConfidenceScore {
    const sum = validations.reduce((acc, v) => acc + v.score, 0);
    const avg = sum / validations.length;

    if (avg >= this.config.thresholds.minAverageScore) {
      return avg;
    } else {
      // Apply sigmoid for smooth penalty
      return 1 / (1 + Math.exp(-10 * (avg - 0.5)));
    }
  }

  private calculateCoverageScore(validations: any[]): ConfidenceScore {
    const count = validations.length;
    const min = this.config.thresholds.minValidations;
    const target = this.config.thresholds.targetValidations;

    if (count >= target) {
      return 1.0;
    } else if (count >= min) {
      // Linear interpolation between min and target
      return 0.7 + (count - min) / (target - min) * 0.3;
    } else {
      // Penalty for insufficient validations
      return (count / min) * 0.7;
    }
  }

  private calculateConsistencyScore(validations: any[]): ConfidenceScore {
    if (validations.length < 2) {
      return 1.0; // Not enough data to measure consistency
    }

    // Calculate variance in scores
    const scores = validations.map(v => v.score);
    const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length;

    // Lower variance = higher consistency
    return Math.exp(-variance * 5);
  }

  private applyCheckpointWeights(baseScore: ConfidenceScore, validations: any[]): ConfidenceScore {
    let weightedSum = 0;
    let totalWeight = 0;

    for (const validation of validations) {
      const checkpointWeight = this.config.checkpointWeights.get(validation.checkpointId) || 1.0;
      const score = validation.passed ? validation.score : validation.score * 0.5;
      weightedSum += score * checkpointWeight;
      totalWeight += checkpointWeight;
    }

    if (totalWeight === 0) {
      return baseScore;
    }

    const checkpointScore = weightedSum / totalWeight;
    
    // Blend with base score
    return baseScore * 0.7 + checkpointScore * 0.3;
  }

  private calculateFactorConfidence(
    validations: any[],
    scores: Array<{ score: number }>
  ): number {
    // Base confidence on number of validations
    const countConfidence = Math.min(validations.length / this.config.thresholds.targetValidations, 1);

    // Factor in consistency
    const consistencyConfidence = this.calculateConsistencyScore(validations);

    // Factor in pass rate
    const passRate = validations.filter(v => v.passed).length / validations.length;

    return (countConfidence * 0.3 + consistencyConfidence * 0.3 + passRate * 0.4);
  }

  private generateExplanation(validations: any[], scores: any[]): string {
    const components: string[] = [];
    const passed = validations.filter(v => v.passed).length;
    const total = validations.length;
    const passRate = passed / total;

    if (passRate === 1) {
      components.push('All validations passed');
    } else if (passRate >= this.config.thresholds.minPassRate) {
      components.push(`${(passRate * 100).toFixed(0)}% validations passed`);
    } else {
      components.push(`Only ${passed}/${total} validations passed`);
    }

    if (total < this.config.thresholds.minValidations) {
      components.push('Insufficient validation coverage');
    } else if (total >= this.config.thresholds.targetValidations) {
      components.push('Comprehensive validation coverage');
    }

    const avgScore = validations.reduce((sum, v) => sum + v.score, 0) / total;
    if (avgScore >= 0.9) {
      components.push('High validation scores');
    } else if (avgScore < 0.5) {
      components.push('Low validation scores');
    }

    return components.join('; ');
  }

  private getDefaultCheckpointWeights(): Map<string, number> {
    return new Map([
      ['pre_execution', 1.2],
      ['post_execution', 1.0],
      ['integration', 1.1],
      ['performance', 0.9],
      ['security', 1.3],
      ['compliance', 1.2],
    ]);
  }
}
