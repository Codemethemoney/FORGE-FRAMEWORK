/**
 * @fileoverview Type definitions for the B-Mad Confidence Scoring System
 * @module @forge/bmad-confidence
 */

import { EventEmitter } from 'eventemitter3';
import Decimal from 'decimal.js';

/**
 * Confidence score range (0.0 to 1.0)
 */
export type ConfidenceScore = number;

/**
 * Confidence level categories
 */
export enum ConfidenceLevel {
  VERY_LOW = 'very_low',    // 0.0 - 0.2
  LOW = 'low',               // 0.2 - 0.4
  MEDIUM = 'medium',         // 0.4 - 0.6
  HIGH = 'high',             // 0.6 - 0.8
  VERY_HIGH = 'very_high',   // 0.8 - 1.0
  CRITICAL = 'critical'      // Special case for critical tasks
}

/**
 * Factors that influence confidence calculation
 */
export interface ConfidenceFactor {
  name: string;
  weight: number;
  value: number;
  contribution: number;
  description?: string;
  metadata?: Record<string, any>;
}

/**
 * Task information for confidence calculation
 */
export interface TaskInfo {
  id: string;
  type: string;
  complexity: number;
  level: number;
  parentId?: string;
  dependencies: string[];
  estimatedTime: number;
  actualTime?: number;
  status: TaskStatus;
  metadata?: Record<string, any>;
}

/**
 * Task status enumeration
 */
export enum TaskStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

/**
 * Confidence calculation configuration
 */
export interface ConfidenceConfig {
  /** Base confidence level for new tasks */
  baseConfidence: number;
  
  /** Factor weights for calculation */
  factorWeights: {
    clarification: number;
    validation: number;
    complexity: number;
    historical: number;
    expertise: number;
    time: number;
  };
  
  /** Decay rates for various factors */
  decayRates: {
    complexity: number;
    time: number;
    depth: number;
  };
  
  /** Thresholds for confidence levels */
  thresholds: {
    veryLow: number;
    low: number;
    medium: number;
    high: number;
    veryHigh: number;
  };
  
  /** Propagation configuration */
  propagation: {
    enabled: boolean;
    parentWeight: number;
    childWeight: number;
    siblingWeight: number;
    maxDepth: number;
  };
  
  /** Historical tracking configuration */
  historical: {
    enabled: boolean;
    windowSize: number;
    minSamples: number;
    adaptiveRate: number;
  };
}

/**
 * Clarification result for confidence boost
 */
export interface ClarificationResult {
  questionCount: number;
  answeredCount: number;
  completeness: number;
  quality: number;
  ambiguityReduction: number;
  metadata?: Record<string, any>;
}

/**
 * Validation result for confidence calculation
 */
export interface ValidationResult {
  passed: boolean;
  score: number;
  checkpointId: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  details?: Record<string, any>;
}

/**
 * Historical performance data
 */
export interface HistoricalData {
  taskType: string;
  successRate: number;
  averageConfidence: number;
  sampleCount: number;
  lastUpdated: Date;
  trends: TrendData[];
}

/**
 * Trend data for historical analysis
 */
export interface TrendData {
  timestamp: Date;
  confidence: number;
  outcome: 'success' | 'failure' | 'partial';
  duration: number;
  metadata?: Record<string, any>;
}

/**
 * Confidence report for a task
 */
export interface ConfidenceReport {
  taskId: string;
  timestamp: Date;
  baseScore: number;
  adjustedScore: number;
  finalScore: number;
  level: ConfidenceLevel;
  factors: ConfidenceFactor[];
  propagationImpact: number;
  historicalImpact: number;
  recommendations: string[];
  confidence: {
    overall: number;
    breakdown: {
      clarification: number;
      validation: number;
      complexity: number;
      historical: number;
      expertise: number;
      time: number;
    };
  };
  visualization?: ConfidenceVisualization;
}

/**
 * Confidence visualization data
 */
export interface ConfidenceVisualization {
  type: 'line' | 'bar' | 'radar' | 'heatmap';
  data: any;
  options?: Record<string, any>;
}

/**
 * Confidence tracking entry
 */
export interface ConfidenceEntry {
  id: string;
  taskId: string;
  timestamp: Date;
  score: number;
  level: ConfidenceLevel;
  factors: ConfidenceFactor[];
  event: ConfidenceEvent;
  metadata?: Record<string, any>;
}

/**
 * Confidence-related events
 */
export enum ConfidenceEvent {
  CALCULATED = 'calculated',
  BOOSTED = 'boosted',
  REDUCED = 'reduced',
  PROPAGATED = 'propagated',
  ADJUSTED = 'adjusted',
  FINALIZED = 'finalized'
}

/**
 * Confidence optimization suggestion
 */
export interface OptimizationSuggestion {
  type: 'improve' | 'maintain' | 'investigate';
  factor: string;
  currentValue: number;
  targetValue: number;
  impact: number;
  action: string;
  priority: 'low' | 'medium' | 'high';
}

/**
 * Confidence model for prediction
 */
export interface ConfidenceModel {
  id: string;
  name: string;
  version: string;
  type: 'linear' | 'exponential' | 'logarithmic' | 'polynomial' | 'custom';
  parameters: Record<string, any>;
  accuracy: number;
  lastTrained: Date;
}

/**
 * Confidence propagation result
 */
export interface PropagationResult {
  affectedTasks: string[];
  originalScores: Map<string, number>;
  newScores: Map<string, number>;
  totalImpact: number;
  propagationPath: string[];
}

/**
 * Confidence scorer interface
 */
export interface IConfidenceScorer extends EventEmitter {
  /**
   * Calculate confidence score for a task
   */
  calculateConfidence(
    task: TaskInfo,
    clarification?: ClarificationResult,
    validations?: ValidationResult[]
  ): Promise<ConfidenceReport>;
  
  /**
   * Update confidence based on new information
   */
  updateConfidence(
    taskId: string,
    factor: ConfidenceFactor
  ): Promise<ConfidenceReport>;
  
  /**
   * Get historical confidence data
   */
  getHistoricalConfidence(taskType: string): Promise<HistoricalData | null>;
  
  /**
   * Propagate confidence changes through task hierarchy
   */
  propagateConfidence(
    taskId: string,
    newScore: number
  ): Promise<PropagationResult>;
  
  /**
   * Get optimization suggestions
   */
  getOptimizationSuggestions(
    taskId: string
  ): Promise<OptimizationSuggestion[]>;
  
  /**
   * Track confidence entry
   */
  trackConfidence(entry: ConfidenceEntry): Promise<void>;
  
  /**
   * Get confidence level from score
   */
  getConfidenceLevel(score: number): ConfidenceLevel;
  
  /**
   * Initialize the scorer
   */
  initialize(config?: Partial<ConfidenceConfig>): Promise<void>;
  
  /**
   * Dispose resources
   */
  dispose(): Promise<void>;
}

/**
 * Confidence cache entry
 */
export interface CacheEntry<T> {
  value: T;
  timestamp: Date;
  ttl: number;
  hits: number;
}

/**
 * Performance metrics for confidence system
 */
export interface ConfidenceMetrics {
  calculationCount: number;
  averageCalculationTime: number;
  cacheHitRate: number;
  propagationCount: number;
  averagePropagationTime: number;
  optimizationSuggestionCount: number;
  averageConfidenceScore: number;
  confidenceDistribution: Map<ConfidenceLevel, number>;
}

/**
 * Export all types
 */
export {
  EventEmitter,
  Decimal
};
