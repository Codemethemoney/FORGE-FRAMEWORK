/**
 * @fileoverview B-Mad Confidence System Interface Definitions
 * @module @forge/bmad-interfaces/confidence
 * @version 1.0.0
 * @license MIT
 */

/**
 * Confidence score range: 0.0 to 1.0
 */
export type ConfidenceScore = number;

/**
 * Confidence level categories
 */
export enum ConfidenceLevel {
  VERY_LOW = 'very_low',      // 0.0 - 0.2
  LOW = 'low',                 // 0.2 - 0.4
  MODERATE = 'moderate',       // 0.4 - 0.6
  HIGH = 'high',               // 0.6 - 0.8
  VERY_HIGH = 'very_high',     // 0.8 - 1.0
}

/**
 * B-Mad task interface for confidence engine
 */
export interface BMadTask {
  id: string;
  name: string;
  type: string;
  description: string;
  complexity: number; // 1-10 scale
  dependencies?: string[];
  status?: 'pending' | 'clarifying' | 'decomposing' | 'mapping' | 'validating' | 'executing' | 'aggregating' | 'complete';
  parentId?: string;
  children?: string[];
  metadata?: {
    estimatedTime?: number;
    priority?: number;
    retryCount?: number;
    tags?: string[];
  };
  clarificationResult?: {
    completeness: number;
    questionsAsked: number;
    questionsAnswered: number;
    confidence: number;
  };
  validationResults?: Array<{
    checkpointId: string;
    passed: boolean;
    score: number;
    timestamp: number;
  }>;
}

/**
 * B-Mad result interface for confidence engine
 */
export interface BMadResult {
  taskId: string;
  success: boolean;
  confidence: ConfidenceScore;
  duration: number;
  timestamp: number;
  errors?: string[];
  warnings?: string[];
}

/**
 * Confidence calculation context
 */
export interface ConfidenceContext {
  taskId: string;
  taskType: string;
  timestamp: number;
  parentConfidence?: ConfidenceScore;
  dependencies?: string[];
  metadata?: Record<string, any>;
}

/**
 * Confidence factor interface
 */
export interface ConfidenceFactor {
  name: string;
  weight: number;
  value: ConfidenceScore;
  boost?: number;
  decay?: number;
  metadata?: Record<string, any>;
}

/**
 * Confidence calculation result
 */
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

/**
 * Confidence threshold configuration
 */
export interface ConfidenceThresholds {
  minimum: ConfidenceScore;
  warning: ConfidenceScore;
  target: ConfidenceScore;
  optimal: ConfidenceScore;
}

/**
 * Confidence calculation strategy
 */
export interface ConfidenceStrategy {
  name: string;
  calculate(task: BMadTask, context: ConfidenceContext): Promise<ConfidenceResult>;
  validate(result: ConfidenceResult): boolean;
  optimize?(historical: any): void;
}

/**
 * Historical confidence data
 */
export interface HistoricalConfidence {
  taskType: string;
  scores: ConfidenceScore[];
  successRate: number;
  averageScore: ConfidenceScore;
  trend: 'improving' | 'stable' | 'declining';
  lastUpdated: number;
  sampleSize: number;
}

/**
 * Utility functions
 */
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