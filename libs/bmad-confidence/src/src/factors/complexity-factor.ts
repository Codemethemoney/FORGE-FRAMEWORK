/**
 * Complexity Factor for Confidence Scoring
 * Calculates confidence based on task complexity
 */

import { 
  FactorCalculator,
  FactorInput,
  FactorOutput,
  FactorCategory 
} from '../types/factor-types';
import { ConfidenceScore } from '../types/confidence-types';
import { BMadTask } from '../core/confidence-engine';

export interface ComplexityFactorConfig {
  decayFunction: 'linear' | 'exponential' | 'logarithmic' | 'sigmoid';
  decayRate: number;
  baseConfidence: number;
  complexityBins: Array<{
    min: number;
    max: number;
    confidence: number;
    label: string;
  }>;
  adjustments: {
    dependencies: number;
    nesting: number;
    coupling: number;
  };
}

export class ComplexityFactor implements FactorCalculator {
  private weight: number;
  private config: ComplexityFactorConfig;

  constructor(weight: number = 0.2, config?: Partial<ComplexityFactorConfig>) {
    this.weight = weight;
    this.config = {
      decayFunction: 'exponential',
      decayRate: 0.15,
      baseConfidence: 0.95,
      complexityBins: this.getDefaultComplexityBins(),
      adjustments: {
        dependencies: 0.05,
        nesting: 0.03,
        coupling: 0.04,
        ...config?.adjustments,
      },
      ...config,
    };
  }

  /**
   * Calculate complexity factor value
   */
  calculate(input: FactorInput & { task?: BMadTask }): FactorOutput {
    if (!input.task) {
      return {
        value: 0.5,
        confidence: 0.5,
        explanation: 'No task data available',
        metadata: { category: FactorCategory.COMPLEXITY },
      };
    }

    const task = input.task;
    const baseComplexity = task.complexity || 5;
    
    // Calculate adjusted complexity
    const adjustedComplexity = this.calculateAdjustedComplexity(task);
    
    // Apply decay function
    const complexityScore = this.applyDecayFunction(adjustedComplexity);
    
    // Apply bin-based adjustments
    const binAdjusted = this.applyBinAdjustments(adjustedComplexity, complexityScore);
    
    // Calculate confidence in this assessment
    const factorConfidence = this.calculateFactorConfidence(task, adjustedComplexity);

    return {
      value: binAdjusted,
      confidence: factorConfidence,
      explanation: this.generateExplanation(task, adjustedComplexity, binAdjusted),
      metadata: {
        category: FactorCategory.COMPLEXITY,
        baseComplexity,
        adjustedComplexity,
        decayFunction: this.config.decayFunction,
        bin: this.getComplexityBin(adjustedComplexity),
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
      output.metadata?.category === FactorCategory.COMPLEXITY
    );
  }

  getWeight(): number {
    return this.weight;
  }

  setWeight(weight: number): void {
    this.weight = Math.max(0, Math.min(1, weight));
  }

  // Private helper methods

  private calculateAdjustedComplexity(task: BMadTask): number {
    let adjusted = task.complexity || 5;

    // Adjust for dependencies
    const depCount = task.dependencies?.length || 0;
    adjusted += depCount * this.config.adjustments.dependencies;

    // Adjust for nesting (children)
    const childCount = task.children?.length || 0;
    adjusted += childCount * this.config.adjustments.nesting;

    // Adjust for retry count (indicates difficulty)
    const retryCount = task.metadata?.retryCount || 0;
    adjusted += retryCount * 0.2;

    // Cap at 10
    return Math.min(10, adjusted);
  }

  private applyDecayFunction(complexity: number): ConfidenceScore {
    const normalized = complexity / 10; // Normalize to 0-1
    const rate = this.config.decayRate;
    const base = this.config.baseConfidence;

    switch (this.config.decayFunction) {
      case 'linear':
        return base * (1 - normalized * rate);
      
      case 'exponential':
        return base * Math.exp(-rate * complexity);
      
      case 'logarithmic':
        return base * (1 - Math.log(1 + complexity) / Math.log(11));
      
      case 'sigmoid':
        return base / (1 + Math.exp((complexity - 5) * rate * 2));
      
      default:
        return base * Math.exp(-rate * complexity);
    }
  }

  private applyBinAdjustments(complexity: number, baseScore: ConfidenceScore): ConfidenceScore {
    const bin = this.getComplexityBin(complexity);
    if (!bin) {
      return baseScore;
    }

    // Blend bin confidence with calculated score
    return baseScore * 0.7 + bin.confidence * 0.3;
  }

  private getComplexityBin(complexity: number) {
    return this.config.complexityBins.find(
      bin => complexity >= bin.min && complexity <= bin.max
    );
  }

  private calculateFactorConfidence(task: BMadTask, adjustedComplexity: number): number {
    // Higher confidence for well-understood complexity ranges
    const bin = this.getComplexityBin(adjustedComplexity);
    let binConfidence = bin ? 0.8 : 0.5;

    // Adjust based on available information
    if (task.clarificationResult) {
      binConfidence += 0.1;
    }
    if (task.validationResults && task.validationResults.length > 0) {
      binConfidence += 0.1;
    }

    return Math.min(1, binConfidence);
  }

  private generateExplanation(task: BMadTask, adjustedComplexity: number, score: ConfidenceScore): string {
    const bin = this.getComplexityBin(adjustedComplexity);
    const components: string[] = [];

    if (bin) {
      components.push(`${bin.label} complexity`);
    }

    if (adjustedComplexity <= 3) {
      components.push('Simple task');
    } else if (adjustedComplexity >= 8) {
      components.push('Highly complex task');
    }

    if (task.dependencies && task.dependencies.length > 5) {
      components.push('Many dependencies');
    }

    if (task.children && task.children.length > 10) {
      components.push('Deeply nested');
    }

    if (score < 0.5) {
      components.push('Complexity reduces confidence');
    }

    return components.join('; ') || 'Moderate complexity';
  }

  private getDefaultComplexityBins() {
    return [
      { min: 0, max: 2, confidence: 0.95, label: 'Trivial' },
      { min: 2, max: 4, confidence: 0.85, label: 'Simple' },
      { min: 4, max: 6, confidence: 0.70, label: 'Moderate' },
      { min: 6, max: 8, confidence: 0.55, label: 'Complex' },
      { min: 8, max: 10, confidence: 0.40, label: 'Very Complex' },
    ];
  }
}
