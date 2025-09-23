/**
 * @fileoverview Type definitions for the B-Mad Rollup Aggregation Engine
 * @module @forge/bmad-aggregator/types
 * @version 1.0.0
 * @license MIT
 */

import { BMadTask, BMadResult, ValidationCheckpoint } from '@forge/bmad-core';

/**
 * Aggregation strategy types
 */
export enum AggregationStrategyType {
  MERGE = 'merge',
  WEIGHTED = 'weighted',
  CONSENSUS = 'consensus',
  PRIORITY = 'priority',
  CUSTOM = 'custom',
  HIERARCHICAL = 'hierarchical',
  TEMPORAL = 'temporal',
  CONFIDENCE_BASED = 'confidence_based'
}

/**
 * Conflict resolution modes
 */
export enum ConflictResolutionMode {
  AUTOMATIC = 'automatic',
  MANUAL = 'manual',
  CONFIDENCE_BASED = 'confidence_based',
  PRIORITY_BASED = 'priority_based',
  CONSENSUS = 'consensus',
  HYBRID = 'hybrid'
}

/**
 * Aggregation result status
 */
export enum AggregationStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  PARTIAL = 'partial',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CONFLICT_DETECTED = 'conflict_detected',
  REQUIRES_MANUAL_REVIEW = 'requires_manual_review'
}

/**
 * Conflict types
 */
export enum ConflictType {
  DATA_MISMATCH = 'data_mismatch',
  TYPE_MISMATCH = 'type_mismatch',
  DEPENDENCY_CONFLICT = 'dependency_conflict',
  TIMING_CONFLICT = 'timing_conflict',
  RESOURCE_CONFLICT = 'resource_conflict',
  SEMANTIC_CONFLICT = 'semantic_conflict',
  VERSION_CONFLICT = 'version_conflict'
}

/**
 * Represents a conflict during aggregation
 */
export interface AggregationConflict {
  id: string;
  type: ConflictType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  sources: string[];
  description: string;
  possibleResolutions: ResolutionOption[];
  autoResolvable: boolean;
  metadata?: Record<string, any>;
}

/**
 * Resolution option for conflicts
 */
export interface ResolutionOption {
  id: string;
  strategy: string;
  confidence: number;
  description: string;
  impact: string[];
  apply: () => Promise<any>;
}

/**
 * Individual aggregation result item
 */
export interface AggregationItem {
  id: string;
  sourceId: string;
  type: string;
  data: any;
  confidence: number;
  weight?: number;
  timestamp: Date;
  metadata?: Record<string, any>;
}

/**
 * Aggregated result structure
 */
export interface AggregatedResult {
  id: string;
  status: AggregationStatus;
  strategy: AggregationStrategyType;
  items: AggregationItem[];
  conflicts: AggregationConflict[];
  resolvedConflicts: ResolvedConflict[];
  finalOutput: any;
  confidence: number;
  metrics: AggregationMetrics;
  metadata: AggregationMetadata;
}

/**
 * Resolved conflict record
 */
export interface ResolvedConflict {
  conflict: AggregationConflict;
  resolution: ResolutionOption;
  resolvedAt: Date;
  resolvedBy: 'automatic' | 'manual' | 'ai';
  success: boolean;
  impact?: string[];
}

/**
 * Aggregation metrics
 */
export interface AggregationMetrics {
  totalItems: number;
  processedItems: number;
  conflictsDetected: number;
  conflictsResolved: number;
  averageConfidence: number;
  processingTime: number;
  memoryUsage: number;
  strategyEfficiency: number;
  qualityScore: number;
}

/**
 * Aggregation metadata
 */
export interface AggregationMetadata {
  startTime: Date;
  endTime?: Date;
  version: string;
  parentTaskId?: string;
  depth: number;
  tags?: string[];
  history: AggregationHistoryEntry[];
  configuration: AggregationConfig;
}

/**
 * History entry for aggregation
 */
export interface AggregationHistoryEntry {
  timestamp: Date;
  action: string;
  details: string;
  actor?: string;
  impact?: string;
}

/**
 * Aggregation configuration
 */
export interface AggregationConfig {
  strategy: AggregationStrategyType;
  conflictResolution: ConflictResolutionMode;
  maxDepth: number;
  parallelism: number;
  timeout: number;
  retryPolicy: RetryPolicy;
  weights?: WeightConfiguration;
  thresholds: ThresholdConfiguration;
  enableCaching: boolean;
  enableMetrics: boolean;
}

/**
 * Retry policy configuration
 */
export interface RetryPolicy {
  maxRetries: number;
  backoff: 'linear' | 'exponential';
  initialDelay: number;
  maxDelay: number;
}

/**
 * Weight configuration for weighted strategies
 */
export interface WeightConfiguration {
  confidence: number;
  recency: number;
  source: number;
  quality: number;
  custom?: Record<string, number>;
}

/**
 * Threshold configuration
 */
export interface ThresholdConfiguration {
  minConfidence: number;
  maxConflicts: number;
  consensusThreshold: number;
  qualityThreshold: number;
  timeoutThreshold: number;
}

/**
 * Strategy interface for aggregation
 */
export interface IAggregationStrategy {
  type: AggregationStrategyType;
  name: string;
  
  /**
   * Aggregate multiple results
   */
  aggregate(results: BMadResult[], config?: AggregationConfig): Promise<AggregatedResult>;
  
  /**
   * Validate if strategy is applicable
   */
  canApply(results: BMadResult[]): boolean;
  
  /**
   * Calculate strategy efficiency
   */
  calculateEfficiency(results: BMadResult[]): number;
  
  /**
   * Get strategy metadata
   */
  getMetadata(): Record<string, any>;
}

/**
 * Conflict resolver interface
 */
export interface IConflictResolver {
  /**
   * Detect conflicts in results
   */
  detectConflicts(items: AggregationItem[]): AggregationConflict[];
  
  /**
   * Resolve conflicts
   */
  resolveConflicts(
    conflicts: AggregationConflict[],
    mode: ConflictResolutionMode
  ): Promise<ResolvedConflict[]>;
  
  /**
   * Generate resolution options
   */
  generateResolutions(conflict: AggregationConflict): ResolutionOption[];
  
  /**
   * Validate resolution
   */
  validateResolution(conflict: AggregationConflict, resolution: ResolutionOption): boolean;
}

/**
 * Aggregation event types
 */
export enum AggregationEventType {
  STARTED = 'aggregation:started',
  PROGRESS = 'aggregation:progress',
  CONFLICT_DETECTED = 'aggregation:conflict:detected',
  CONFLICT_RESOLVED = 'aggregation:conflict:resolved',
  STRATEGY_SELECTED = 'aggregation:strategy:selected',
  COMPLETED = 'aggregation:completed',
  FAILED = 'aggregation:failed'
}

/**
 * Aggregation event
 */
export interface AggregationEvent {
  type: AggregationEventType;
  timestamp: Date;
  data: any;
  metadata?: Record<string, any>;
}

/**
 * Historical success data for weighting
 */
export interface HistoricalSuccess {
  strategyType: AggregationStrategyType;
  taskType: string;
  successRate: number;
  averageConfidence: number;
  averageProcessingTime: number;
  sampleSize: number;
  lastUpdated: Date;
}

/**
 * Export all types
 */
export type {
  BMadTask,
  BMadResult,
  ValidationCheckpoint
};
