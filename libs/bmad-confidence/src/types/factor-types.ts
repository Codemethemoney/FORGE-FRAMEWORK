/**
 * Factor type definitions for confidence scoring
 */

import { ConfidenceScore } from './confidence-types';

export interface FactorDefinition {
  id: string;
  name: string;
  description: string;
  category: FactorCategory;
  weight: number;
  enabled: boolean;
  config?: Record<string, any>;
}

export enum FactorCategory {
  CLARIFICATION = 'clarification',
  VALIDATION = 'validation',
  COMPLEXITY = 'complexity',
  HISTORICAL = 'historical',
  TEMPORAL = 'temporal',
  DEPENDENCY = 'dependency',
  RESOURCE = 'resource',
  EXPERTISE = 'expertise',
  ENVIRONMENTAL = 'environmental',
}

export interface FactorCalculator {
  calculate(input: FactorInput): FactorOutput;
  validate(output: FactorOutput): boolean;
  getWeight(): number;
  setWeight(weight: number): void;
}

export interface FactorInput {
  taskId: string;
  taskType: string;
  complexity: number;
  timestamp: number;
  metadata?: Record<string, any>;
}

export interface FactorOutput {
  value: ConfidenceScore;
  confidence: number;
  explanation?: string;
  metadata?: Record<string, any>;
}

export interface FactorWeight {
  base: number;
  adjusted: number;
  modifier: number;
  reason?: string;
}

export interface FactorHistory {
  factorId: string;
  values: Array<{
    timestamp: number;
    value: ConfidenceScore;
    weight: number;
  }>;
  statistics: {
    mean: number;
    median: number;
    stdDev: number;
    trend: number;
  };
}

export interface FactorOptimization {
  factorId: string;
  currentWeight: number;
  suggestedWeight: number;
  impact: number;
  confidence: number;
}
