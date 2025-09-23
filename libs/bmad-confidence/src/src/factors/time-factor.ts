/**
 * Time Factor for Confidence Scoring
 * Calculates confidence based on time constraints and elapsed time
 */

import { 
  FactorCalculator,
  FactorInput,
  FactorOutput,
  FactorCategory 
} from '../types/factor-types';
import { ConfidenceScore } from '../types/confidence-types';

export interface TimeFactorConfig {
  decayRate: number; // Rate of confidence decay over time
  urgencyBoost: number; // Boost for urgent tasks
  overtimePenalty: number; // Penalty for exceeding time
  bufferRatio: number; // Acceptable buffer (e.g., 1.2 = 20% over is ok)
  timeWindows: Array<{
    label: string;
    maxHours: number;
    confidence: number;
  }>;
}

export class TimeFactor implements FactorCalculator {
  private weight: number;
  private config: TimeFactorConfig;

  constructor(weight: number = 0.1, config?: Partial<TimeFactorConfig>) {
    this.weight = weight;
    this.config = {
      decayRate: 0.001, // Per millisecond
      urgencyBoost: 0.15,
      overtimePenalty: 0.3,
      bufferRatio: 1.2,
      timeWindows: this.getDefaultTimeWindows(),
      ...config,
    };
  }

  /**
   * Calculate time factor value
   */
  calculate(input: FactorInput & { 
    elapsedTime?: number;
    estimatedTime?: number;
    deadline?: number;
    priority?: number;
  }): FactorOutput {
    const now = Date.now();
    
    // Calculate progress-based score
    let progressScore = 0.7; // Default neutral score
    if (input.elapsedTime !== undefined && input.estimatedTime) {
      progressScore = this.calculateProgressScore(input.elapsedTime, input.estimatedTime);
    }

    // Calculate deadline-based score
    let deadlineScore = 0.7;
    if (input.deadline) {
      deadlineScore = this.calculateDeadlineScore(now, input.deadline);
    }

    // Calculate urgency factor
    const urgencyFactor = this.calculateUrgencyFactor(input.priority);

    // Combine scores
    const baseScore = (progressScore * 0.6 + deadlineScore * 0.4) * (1 + urgencyFactor);
    const finalScore = Math.max(0, Math.min(1, baseScore));

    // Calculate confidence in time assessment
    const factorConfidence = this.calculateFactorConfidence(input);

    return {
      value: finalScore,
      confidence: factorConfidence,
      explanation: this.generateExplanation(input, progressScore, deadlineScore),
      metadata: {
        category: FactorCategory.TEMPORAL,
        elapsedTime: input.elapsedTime,
        estimatedTime: input.estimatedTime,
        deadline: input.deadline,
        progressScore,
        deadlineScore,
        urgencyFactor,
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
      output.metadata?.category === FactorCategory.TEMPORAL
    );
  }

  getWeight(): number {
    return this.weight;
  }

  setWeight(weight: number): void {
    this.weight = Math.max(0, Math.min(1, weight));
  }

  // Private helper methods

  private calculateProgressScore(elapsed: number, estimated: number): ConfidenceScore {
    if (estimated <= 0) {
      return 0.5; // No estimate available
    }

    const ratio = elapsed / estimated;
    
    if (ratio <= 1.0) {
      // On time or ahead - high confidence
      return 0.9 + (1 - ratio) * 0.1;
    } else if (ratio <= this.config.bufferRatio) {
      // Within acceptable buffer
      return 0.7 - (ratio - 1) * 0.5;
    } else {
      // Over time - apply decay
      const overtime = elapsed - (estimated * this.config.bufferRatio);
      return Math.max(0.2, 0.7 * Math.exp(-this.config.decayRate * overtime));
    }
  }

  private calculateDeadlineScore(now: number, deadline: number): ConfidenceScore {
    const timeRemaining = deadline - now;
    
    if (timeRemaining <= 0) {
      // Past deadline
      return 0.2;
    }

    // Find appropriate time window
    const hoursRemaining = timeRemaining / (1000 * 60 * 60);
    const window = this.config.timeWindows.find(w => hoursRemaining <= w.maxHours);
    
    if (window) {
      return window.confidence;
    }

    // Plenty of time
    return 0.95;
  }

  private calculateUrgencyFactor(priority?: number): number {
    if (!priority) {
      return 0;
    }

    // Priority scale 1-10, higher is more urgent
    if (priority >= 8) {
      return this.config.urgencyBoost;
    } else if (priority >= 6) {
      return this.config.urgencyBoost * 0.5;
    } else {
      return 0;
    }
  }

  private calculateFactorConfidence(input: any): number {
    let confidence = 0.5;

    // Higher confidence if we have actual timing data
    if (input.elapsedTime !== undefined && input.estimatedTime) {
      confidence += 0.3;
    }

    if (input.deadline) {
      confidence += 0.2;
    }

    return Math.min(1, confidence);
  }

  private generateExplanation(input: any, progressScore: number, deadlineScore: number): string {
    const components: string[] = [];

    if (input.elapsedTime && input.estimatedTime) {
      const ratio = input.elapsedTime / input.estimatedTime;
      if (ratio <= 0.5) {
        components.push('Well ahead of schedule');
      } else if (ratio <= 1.0) {
        components.push('On track');
      } else if (ratio <= this.config.bufferRatio) {
        components.push('Slightly behind schedule');
      } else {
        components.push('Significantly over time');
      }
    }

    if (input.deadline) {
      const hoursRemaining = (input.deadline - Date.now()) / (1000 * 60 * 60);
      if (hoursRemaining <= 0) {
        components.push('Past deadline');
      } else if (hoursRemaining <= 24) {
        components.push('Deadline approaching');
      }
    }

    if (input.priority >= 8) {
      components.push('High priority task');
    }

    return components.join('; ') || 'Normal time constraints';
  }

  private getDefaultTimeWindows() {
    return [
      { label: 'Critical', maxHours: 1, confidence: 0.4 },
      { label: 'Urgent', maxHours: 4, confidence: 0.5 },
      { label: 'Soon', maxHours: 24, confidence: 0.6 },
      { label: 'Normal', maxHours: 72, confidence: 0.7 },
      { label: 'Comfortable', maxHours: 168, confidence: 0.85 },
    ];
  }
}
