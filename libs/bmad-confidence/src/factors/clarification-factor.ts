/**
 * Clarification Factor for Confidence Scoring
 * Calculates confidence based on clarification quality and completeness
 */

import { 
  FactorCalculator,
  FactorInput,
  FactorOutput,
  FactorCategory 
} from '../types/factor-types';
import { ConfidenceScore } from '../types/confidence-types';
import { BMadTask } from '../core/confidence-engine';

export interface ClarificationFactorConfig {
  weights: {
    completeness: number;
    answerRate: number;
    confidence: number;
    questionCount: number;
  };
  thresholds: {
    minCompleteness: number;
    minAnswerRate: number;
    optimalQuestionCount: number;
    maxQuestionCount: number;
  };
  penalties: {
    noClarification: number;
    tooManyQuestions: number;
    unansweredQuestions: number;
  };
}

export class ClarificationFactor implements FactorCalculator {
  private weight: number;
  private config: ClarificationFactorConfig;

  constructor(weight: number = 0.3, config?: Partial<ClarificationFactorConfig>) {
    this.weight = weight;
    this.config = {
      weights: {
        completeness: 0.4,
        answerRate: 0.3,
        confidence: 0.2,
        questionCount: 0.1,
        ...config?.weights,
      },
      thresholds: {
        minCompleteness: 0.5,
        minAnswerRate: 0.7,
        optimalQuestionCount: 5,
        maxQuestionCount: 15,
        ...config?.thresholds,
      },
      penalties: {
        noClarification: 0.3,
        tooManyQuestions: 0.1,
        unansweredQuestions: 0.15,
        ...config?.penalties,
      },
    };
  }

  /**
   * Calculate clarification factor value
   */
  calculate(input: FactorInput & { task?: BMadTask }): FactorOutput {
    if (!input.task || !input.task.clarificationResult) {
      // No clarification performed
      return {
        value: 1 - this.config.penalties.noClarification,
        confidence: 0.5,
        explanation: 'No clarification data available',
        metadata: {
          category: FactorCategory.CLARIFICATION,
          penalty: this.config.penalties.noClarification,
        },
      };
    }

    const clarification = input.task.clarificationResult;
    const scores: Array<{ component: string; score: number; weight: number }> = [];

    // Completeness score
    const completenessScore = this.calculateCompletenessScore(clarification.completeness);
    scores.push({
      component: 'completeness',
      score: completenessScore,
      weight: this.config.weights.completeness,
    });

    // Answer rate score
    const answerRateScore = this.calculateAnswerRateScore(
      clarification.questionsAnswered,
      clarification.questionsAsked
    );
    scores.push({
      component: 'answerRate',
      score: answerRateScore,
      weight: this.config.weights.answerRate,
    });

    // Confidence score
    const confidenceScore = clarification.confidence;
    scores.push({
      component: 'confidence',
      score: confidenceScore,
      weight: this.config.weights.confidence,
    });

    // Question count score
    const questionCountScore = this.calculateQuestionCountScore(clarification.questionsAsked);
    scores.push({
      component: 'questionCount',
      score: questionCountScore,
      weight: this.config.weights.questionCount,
    });

    // Calculate weighted average
    const weightedSum = scores.reduce((sum, s) => sum + s.score * s.weight, 0);
    const totalWeight = scores.reduce((sum, s) => sum + s.weight, 0);
    const finalScore = totalWeight > 0 ? weightedSum / totalWeight : 0.5;

    // Calculate factor confidence
    const factorConfidence = this.calculateFactorConfidence(clarification, scores);

    return {
      value: finalScore,
      confidence: factorConfidence,
      explanation: this.generateExplanation(scores, clarification),
      metadata: {
        category: FactorCategory.CLARIFICATION,
        scores: Object.fromEntries(scores.map(s => [s.component, s.score])),
        clarification: {
          completeness: clarification.completeness,
          questionsAsked: clarification.questionsAsked,
          questionsAnswered: clarification.questionsAnswered,
          confidence: clarification.confidence,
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
      output.metadata?.category === FactorCategory.CLARIFICATION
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

  private calculateCompletenessScore(completeness: number): ConfidenceScore {
    if (completeness >= this.config.thresholds.minCompleteness) {
      // Apply sigmoid curve for smooth scaling
      return 1 / (1 + Math.exp(-10 * (completeness - 0.7)));
    } else {
      // Penalize low completeness
      return completeness * 0.5;
    }
  }

  private calculateAnswerRateScore(answered: number, asked: number): ConfidenceScore {
    if (asked === 0) {
      return 1.0; // No questions needed is good
    }

    const answerRate = answered / asked;
    
    if (answerRate >= this.config.thresholds.minAnswerRate) {
      return answerRate;
    } else {
      // Apply penalty for unanswered questions
      return answerRate * (1 - this.config.penalties.unansweredQuestions);
    }
  }

  private calculateQuestionCountScore(questionCount: number): ConfidenceScore {
    const optimal = this.config.thresholds.optimalQuestionCount;
    const max = this.config.thresholds.maxQuestionCount;

    if (questionCount <= optimal) {
      return 1.0;
    } else if (questionCount <= max) {
      // Linear decay between optimal and max
      return 1 - ((questionCount - optimal) / (max - optimal)) * 0.5;
    } else {
      // Too many questions penalty
      return 0.5 * (1 - this.config.penalties.tooManyQuestions);
    }
  }

  private calculateFactorConfidence(
    clarification: any,
    scores: Array<{ score: number; weight: number }>
  ): number {
    // Base confidence on variance of component scores
    const scoreValues = scores.map(s => s.score);
    const mean = scoreValues.reduce((sum, v) => sum + v, 0) / scoreValues.length;
    const variance = scoreValues.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / scoreValues.length;
    
    // Lower variance = higher confidence
    const varianceConfidence = Math.exp(-variance * 2);
    
    // Factor in clarification's own confidence
    const clarificationConfidence = clarification.confidence;
    
    // Weighted average
    return varianceConfidence * 0.6 + clarificationConfidence * 0.4;
  }

  private generateExplanation(scores: any[], clarification: any): string {
    const components: string[] = [];
    
    // Find strongest and weakest components
    const sorted = [...scores].sort((a, b) => b.score - a.score);
    const strongest = sorted[0];
    const weakest = sorted[sorted.length - 1];
    
    if (clarification.completeness >= 0.8) {
      components.push('High clarification completeness');
    } else if (clarification.completeness < 0.5) {
      components.push('Low clarification completeness');
    }

    if (clarification.questionsAsked > 0) {
      const answerRate = clarification.questionsAnswered / clarification.questionsAsked;
      if (answerRate >= 0.9) {
        components.push('Most questions answered');
      } else if (answerRate < 0.5) {
        components.push('Many unanswered questions');
      }
    }

    if (clarification.questionsAsked > this.config.thresholds.maxQuestionCount) {
      components.push('Excessive questions asked');
    }

    return components.length > 0 
      ? components.join('; ')
      : 'Clarification factor within normal range';
  }
}
