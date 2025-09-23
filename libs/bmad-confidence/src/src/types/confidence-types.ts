/**
 * Core type definitions for the confidence scoring system
 */

import { BMadTask, BMadResult } from '@forge/bmad-interfaces';

// Confidence score range: 0.0 to 1.0
export type ConfidenceScore = number;

// Confidence level categories
export enum ConfidenceLevel {
  VERY_LOW = 'very_low',      // 0.0 - 0.2
  LOW = 'low',                 // 0.2 - 0.4
  MODERATE = 'moderate',       // 0.4 - 0.6
  HIGH = 'high',               // 0.6 - 0.8
  VERY_HIGH = 'very_high',     // 0.8 - 1.0
}

// Confidence calculation context
export interface ConfidenceContext {
  taskId: string;
  taskType: string;
  timestamp: number;
  parentConfidence?: ConfidenceScore;
  dependencies?: string[];
  metadata?: Record<string, any>;
}

// Confidence factor interface
export interface ConfidenceFactor {
  name: string;
  weight: number;
  value: ConfidenceScore;
  boost?: number;
  decay?: number;
  metadata?: Record<string, any>;
}

// Confidence calculation result
export interface ConfidenceResult {
  score: ConfidenceScore;
  level: ConfidenceLevel;
  factors: ConfidenceFactor[];
  timestamp: number;
  calculationTime: number;
  metadata?: {
    method?: string;
    confidence?: number;
    iterations?: number;
    convergence?: boolean;
  };
}

// Historical confidence data
export interface HistoricalConfidence {
  taskType: string;
  scores: ConfidenceScore[];
  successRate: number;
  averageScore: ConfidenceScore;
  trend: 'improving' | 'stable' | 'declining';
  lastUpdated: number;
  sampleSize: number;
}

// Confidence threshold configuration
export interface ConfidenceThresholds {
  minimum: ConfidenceScore;
  warning: ConfidenceScore;
  target: ConfidenceScore;
  optimal: ConfidenceScore;
}

// Confidence calculation strategy
export interface ConfidenceStrategy {
  name: string;
  calculate(task: BMadTask, context: ConfidenceContext): Promise<ConfidenceResult>;
  validate(result: ConfidenceResult): boolean;
  optimize?(historical: HistoricalConfidence): void;
}

// Confidence propagation rules
export interface PropagationRules {
  mode: 'cascade' | 'weighted' | 'average' | 'minimum';
  parentWeight: number;
  siblingInfluence: number;
  childrenImpact: number;
  maxDepth: number;
  cutoffThreshold: ConfidenceScore;
}

// Confidence monitoring configuration
export interface ConfidenceMonitorConfig {
  enabled: boolean;
  interval: number;
  thresholds: ConfidenceThresholds;
  alerting: {
    enabled: boolean;
    channels: string[];
    conditions: AlertCondition[];
  };
  retention: {
    raw: number;        // days
    aggregated: number; // days
    archived: number;   // days
  };
}

// Alert condition for confidence monitoring
export interface AlertCondition {
  name: string;
  condition: 'below' | 'above' | 'equals' | 'change';
  threshold: ConfidenceScore;
  duration?: number; // seconds
  severity: 'info' | 'warning' | 'error' | 'critical';
}

// Confidence trend analysis
export interface ConfidenceTrend {
  period: 'hourly' | 'daily' | 'weekly' | 'monthly';
  data: TrendDataPoint[];
  statistics: {
    mean: ConfidenceScore;
    median: ConfidenceScore;
    stdDev: number;
    min: ConfidenceScore;
    max: ConfidenceScore;
    trend: number; // slope
  };
}

// Trend data point
export interface TrendDataPoint {
  timestamp: number;
  score: ConfidenceScore;
  level: ConfidenceLevel;
  taskCount: number;
  successRate: number;
}

// Confidence optimization parameters
export interface OptimizationParams {
  learningRate: number;
  momentum: number;
  regularization: number;
  batchSize: number;
  epochs: number;
  convergenceThreshold: number;
}

// Confidence model interface
export interface ConfidenceModel {
  id: string;
  name: string;
  version: string;
  type: 'statistical' | 'ml' | 'hybrid';
  parameters: Record<string, any>;
  performance: ModelPerformance;
  train(data: ConfidenceResult[]): Promise<void>;
  predict(task: BMadTask): Promise<ConfidenceScore>;
  evaluate(actual: ConfidenceResult[]): ModelPerformance;
}

// Model performance metrics
export interface ModelPerformance {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  mse: number;
  mae: number;
  r2: number;
}

// Confidence decay function
export type DecayFunction = (
  initial: ConfidenceScore,
  complexity: number,
  time: number
) => ConfidenceScore;

// Confidence boost function
export type BoostFunction = (
  current: ConfidenceScore,
  factor: ConfidenceFactor
) => ConfidenceScore;

// Aggregation strategy for multiple confidence scores
export type AggregationStrategy = (scores: ConfidenceScore[]) => ConfidenceScore;

// Export utility type guards
export function isValidConfidenceScore(score: any): score is ConfidenceScore {
  return typeof score === 'number' && score >= 0 && score <= 1;
}

export function getConfidenceLevel(score: ConfidenceScore): ConfidenceLevel {
  if (score < 0.2) return ConfidenceLevel.VERY_LOW;
  if (score < 0.4) return ConfidenceLevel.LOW;
  if (score < 0.6) return ConfidenceLevel.MODERATE;
  if (score < 0.8) return ConfidenceLevel.HIGH;
  return ConfidenceLevel.VERY_HIGH;
}

export function normalizeConfidenceScore(score: number): ConfidenceScore {
  return Math.max(0, Math.min(1, score));
}
