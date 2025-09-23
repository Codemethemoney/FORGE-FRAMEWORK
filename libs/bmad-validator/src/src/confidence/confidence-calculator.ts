/**
 * @fileoverview Confidence calculator for validation reports
 * @module @forge/bmad-validator/confidence
 */

import { Decimal } from 'decimal.js';
import * as math from 'mathjs';
import {
  ValidationReport,
  CheckpointResult,
  ValidationSeverity,
  ValidationPhase,
  ValidationType
} from '../types';

/**
 * Confidence factor weights
 */
interface ConfidenceFactors {
  checkpointSuccess: number;
  criterionSuccess: number;
  childSuccess: number;
  depthPenalty: number;
  phaseBonuses: Record<ValidationPhase, number>;
  typeBonuses: Record<ValidationType, number>;
  severityPenalties: Record<ValidationSeverity, number>;
}

/**
 * Calculates confidence scores for validation reports
 */
export class ConfidenceCalculator {
  private readonly factors: ConfidenceFactors;
  private readonly decimalPrecision = 10;

  constructor(customFactors?: Partial<ConfidenceFactors>) {
    this.factors = {
      checkpointSuccess: 0.4,
      criterionSuccess: 0.3,
      childSuccess: 0.3,
      depthPenalty: 0.05,
      phaseBonuses: {
        [ValidationPhase.PRE_CLARIFICATION]: 0.05,
        [ValidationPhase.POST_CLARIFICATION]: 0.1,
        [ValidationPhase.PRE_DECOMPOSITION]: 0.05,
        [ValidationPhase.POST_DECOMPOSITION]: 0.1,
        [ValidationPhase.PRE_MAPPING]: 0.05,
        [ValidationPhase.POST_MAPPING]: 0.1,
        [ValidationPhase.PRE_EXECUTION]: 0.05,
        [ValidationPhase.POST_EXECUTION]: 0.15,
        [ValidationPhase.PRE_AGGREGATION]: 0.05,
        [ValidationPhase.POST_AGGREGATION]: 0.1
      },
      typeBonuses: {
        [ValidationType.SCHEMA]: 0.15,
        [ValidationType.BUSINESS_RULE]: 0.2,
        [ValidationType.DEPENDENCY]: 0.15,
        [ValidationType.PERFORMANCE]: 0.1,
        [ValidationType.SECURITY]: 0.15,
        [ValidationType.COMPLIANCE]: 0.15,
        [ValidationType.COMPLETENESS]: 0.2,
        [ValidationType.CONSISTENCY]: 0.15,
        [ValidationType.CUSTOM]: 0.05
      },
      severityPenalties: {
        [ValidationSeverity.CRITICAL]: 0.5,
        [ValidationSeverity.ERROR]: 0.3,
        [ValidationSeverity.WARNING]: 0.15,
        [ValidationSeverity.INFO]: 0.05,
        [ValidationSeverity.DEBUG]: 0.0
      },
      ...customFactors
    };

    // Normalize weights
    this.normalizeFactors();
  }

  /**
   * Calculate confidence for a validation report
   */
  calculate(report: ValidationReport): number {
    const decimal = new Decimal(1.0);
    
    // Base confidence from checkpoints
    const checkpointConfidence = this.calculateCheckpointConfidence(report);
    
    // Child validation confidence
    const childConfidence = this.calculateChildConfidence(report);
    
    // Apply depth penalty
    const depthPenalty = this.calculateDepthPenalty(report.depth);
    
    // Apply phase bonus
    const phaseBonus = this.factors.phaseBonuses[report.phase] || 0;
    
    // Calculate weighted confidence
    let confidence = decimal
      .mul(checkpointConfidence)
      .mul(this.factors.checkpointSuccess)
      .add(new Decimal(childConfidence).mul(this.factors.childSuccess))
      .sub(depthPenalty)
      .add(phaseBonus);

    // Apply severity penalties
    confidence = confidence.sub(this.calculateSeverityPenalty(report));

    // Ensure confidence is between 0 and 1
    confidence = Decimal.min(Decimal.max(confidence, 0), 1);

    return confidence.toNumber();
  }

  /**
   * Calculate checkpoint-based confidence
   */
  private calculateCheckpointConfidence(report: ValidationReport): number {
    if (report.checkpoints.length === 0) return 1.0;

    let totalWeight = 0;
    let weightedScore = 0;

    for (const checkpoint of report.checkpoints) {
      const weight = this.getCheckpointWeight(checkpoint);
      totalWeight += weight;
      
      if (checkpoint.passed) {
        weightedScore += weight;
      } else {
        // Partial credit for partially passed checkpoints
        const passRate = this.calculateCheckpointPassRate(checkpoint);
        weightedScore += weight * passRate;
      }
    }

    return totalWeight > 0 ? weightedScore / totalWeight : 0;
  }

  /**
   * Calculate child validation confidence
   */
  private calculateChildConfidence(report: ValidationReport): number {
    if (report.childReports.length === 0) return 1.0;

    // Use geometric mean for child confidence
    const childConfidences = report.childReports.map(r => r.confidence);
    const product = childConfidences.reduce((acc, conf) => acc * conf, 1);
    const geometricMean = Math.pow(product, 1 / childConfidences.length);

    // Apply progressive depth weighting
    const depthWeight = Math.exp(-0.1 * report.depth);
    
    return geometricMean * depthWeight;
  }

  /**
   * Calculate depth penalty
   */
  private calculateDepthPenalty(depth: number): number {
    // Exponential penalty for deep recursion
    return this.factors.depthPenalty * Math.pow(1.1, depth);
  }

  /**
   * Calculate severity penalty
   */
  private calculateSeverityPenalty(report: ValidationReport): number {
    let penalty = 0;

    // Critical failures have severe impact
    if (report.criticalFailures > 0) {
      penalty += this.factors.severityPenalties[ValidationSeverity.CRITICAL] * 
                 report.criticalFailures;
    }

    // Errors have moderate impact
    if (report.errors > 0) {
      penalty += this.factors.severityPenalties[ValidationSeverity.ERROR] * 
                 Math.log1p(report.errors) / 10;
    }

    // Warnings have minor impact
    if (report.warnings > 0) {
      penalty += this.factors.severityPenalties[ValidationSeverity.WARNING] * 
                 Math.log1p(report.warnings) / 20;
    }

    return Math.min(penalty, 0.9); // Cap penalty at 90%
  }

  /**
   * Get checkpoint weight based on type
   */
  private getCheckpointWeight(checkpoint: CheckpointResult): number {
    const typeBonus = this.factors.typeBonuses[checkpoint.type] || 0.1;
    const phaseMultiplier = checkpoint.phase.includes('post') ? 1.2 : 1.0;
    
    return typeBonus * phaseMultiplier;
  }

  /**
   * Calculate checkpoint pass rate
   */
  private calculateCheckpointPassRate(checkpoint: CheckpointResult): number {
    if (checkpoint.criteria.length === 0) return 1.0;

    const passedCount = checkpoint.criteria.filter(c => c.passed).length;
    return passedCount / checkpoint.criteria.length;
  }

  /**
   * Normalize factor weights to sum to 1
   */
  private normalizeFactors(): void {
    const sum = this.factors.checkpointSuccess + 
                this.factors.criterionSuccess + 
                this.factors.childSuccess;

    if (sum > 0) {
      this.factors.checkpointSuccess /= sum;
      this.factors.criterionSuccess /= sum;
      this.factors.childSuccess /= sum;
    }
  }

  /**
   * Calculate confidence with explanation
   */
  calculateWithExplanation(report: ValidationReport): {
    confidence: number;
    factors: Record<string, number>;
    explanation: string[];
  } {
    const checkpointConfidence = this.calculateCheckpointConfidence(report);
    const childConfidence = this.calculateChildConfidence(report);
    const depthPenalty = this.calculateDepthPenalty(report.depth);
    const severityPenalty = this.calculateSeverityPenalty(report);
    const phaseBonus = this.factors.phaseBonuses[report.phase] || 0;

    const confidence = this.calculate(report);

    const factors = {
      checkpointConfidence,
      childConfidence,
      depthPenalty,
      severityPenalty,
      phaseBonus,
      final: confidence
    };

    const explanation = [
      `Checkpoint confidence: ${(checkpointConfidence * 100).toFixed(1)}%`,
      `Child validation confidence: ${(childConfidence * 100).toFixed(1)}%`,
      `Depth penalty: -${(depthPenalty * 100).toFixed(1)}%`,
      `Severity penalty: -${(severityPenalty * 100).toFixed(1)}%`,
      `Phase bonus: +${(phaseBonus * 100).toFixed(1)}%`,
      `Final confidence: ${(confidence * 100).toFixed(1)}%`
    ];

    return { confidence, factors, explanation };
  }

  /**
   * Calculate confidence trend
   */
  calculateTrend(reports: ValidationReport[]): {
    trend: 'improving' | 'declining' | 'stable';
    slope: number;
    averageConfidence: number;
  } {
    if (reports.length < 2) {
      return {
        trend: 'stable',
        slope: 0,
        averageConfidence: reports[0]?.confidence || 0
      };
    }

    // Calculate linear regression
    const x = reports.map((_, i) => i);
    const y = reports.map(r => r.confidence);
    
    const n = reports.length;
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const averageConfidence = sumY / n;

    // Determine trend
    let trend: 'improving' | 'declining' | 'stable';
    if (Math.abs(slope) < 0.01) {
      trend = 'stable';
    } else if (slope > 0) {
      trend = 'improving';
    } else {
      trend = 'declining';
    }

    return { trend, slope, averageConfidence };
  }

  /**
   * Calculate confidence distribution
   */
  calculateDistribution(reports: ValidationReport[]): {
    mean: number;
    median: number;
    standardDeviation: number;
    percentiles: Record<number, number>;
  } {
    const confidences = reports.map(r => r.confidence);
    
    // Calculate mean
    const mean = math.mean(confidences);
    
    // Calculate median
    const median = math.median(confidences);
    
    // Calculate standard deviation
    const standardDeviation = math.std(confidences) as number;
    
    // Calculate percentiles
    const sortedConfidences = [...confidences].sort((a, b) => a - b);
    const percentiles: Record<number, number> = {};
    
    [25, 50, 75, 90, 95, 99].forEach(p => {
      const index = Math.ceil((p / 100) * sortedConfidences.length) - 1;
      percentiles[p] = sortedConfidences[Math.max(0, index)];
    });

    return {
      mean,
      median,
      standardDeviation,
      percentiles
    };
  }

  /**
   * Predict confidence based on historical data
   */
  predictConfidence(
    historicalReports: ValidationReport[],
    taskCharacteristics: {
      depth: number;
      checkpointCount: number;
      childCount: number;
    }
  ): number {
    if (historicalReports.length < 3) {
      // Not enough data for prediction
      return 0.5;
    }

    // Simple linear model based on characteristics
    const features = [
      taskCharacteristics.depth,
      taskCharacteristics.checkpointCount,
      taskCharacteristics.childCount
    ];

    // Calculate average confidence for similar tasks
    const similarReports = historicalReports.filter(r => 
      Math.abs(r.depth - taskCharacteristics.depth) <= 1 &&
      Math.abs(r.checkpoints.length - taskCharacteristics.checkpointCount) <= 2
    );

    if (similarReports.length > 0) {
      return math.mean(similarReports.map(r => r.confidence));
    }

    // Fallback to overall average
    return math.mean(historicalReports.map(r => r.confidence));
  }

  /**
   * Adjust confidence based on context
   */
  adjustForContext(
    baseConfidence: number,
    context: {
      environment?: 'development' | 'staging' | 'production';
      isRetry?: boolean;
      previousFailures?: number;
      timeConstraint?: boolean;
    }
  ): number {
    let adjusted = baseConfidence;

    // Environment adjustments
    if (context.environment === 'production') {
      adjusted *= 0.95; // More conservative in production
    } else if (context.environment === 'development') {
      adjusted *= 1.05; // More lenient in development
    }

    // Retry adjustments
    if (context.isRetry) {
      adjusted *= 0.9; // Lower confidence on retries
    }

    // Previous failures adjustment
    if (context.previousFailures) {
      adjusted *= Math.pow(0.95, context.previousFailures);
    }

    // Time constraint adjustment
    if (context.timeConstraint) {
      adjusted *= 0.92; // Lower confidence under time pressure
    }

    return Math.max(0, Math.min(1, adjusted));
  }
}
