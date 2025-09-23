/**
 * @fileoverview Core types for the B-Mad Recursive Validation System
 * @module @forge/bmad-validator/types
 * @version 1.0.0
 * @license MIT
 */

import { BMadTask, USAContract } from '@forge/bmad-core';
import {
  ValidationPhase,
  ValidationSeverity,
  ValidationType,
  ValidationStatus,
  ValidationEventType,
  ValidationEvent
} from '@forge/bmad-interfaces';

// Re-export for convenience
export {
  ValidationPhase,
  ValidationSeverity,
  ValidationType,
  ValidationStatus,
  ValidationEventType,
  ValidationEvent
};

/**
 * Validation criterion for checkpoint
 */
export interface ValidationCriterion {
  id: string;
  name: string;
  description?: string;
  check: (task: BMadTask, context?: ValidationContext) => Promise<boolean> | boolean;
  errorMessage: string;
  severity: ValidationSeverity;
  weight?: number;
  timeout?: number;
  retryable?: boolean;
  metadata?: Record<string, any>;
}

/**
 * Validation checkpoint definition
 */
export interface ValidationCheckpoint {
  id: string;
  name: string;
  description?: string;
  phase: ValidationPhase;
  type: ValidationType;
  criteria: ValidationCriterion[];
  required: boolean;
  autoValidate: boolean;
  order?: number;
  dependencies?: string[];
  timeout?: number;
  skipCondition?: (task: BMadTask) => boolean;
  metadata?: Record<string, any>;
}

/**
 * Validation result for a single criterion
 */
export interface CriterionResult {
  criterionId: string;
  passed: boolean;
  message?: string;
  error?: Error;
  duration: number;
  retries?: number;
  details?: Record<string, any>;
}

/**
 * Validation result for a checkpoint
 */
export interface CheckpointResult {
  checkpointId: string;
  phase: ValidationPhase;
  type: ValidationType;
  status: ValidationStatus;
  passed: boolean;
  criteria: CriterionResult[];
  startTime: number;
  endTime: number;
  duration: number;
  confidence: number;
  errors?: Error[];
  warnings?: string[];
  metadata?: Record<string, any>;
}

/**
 * Recursive validation report
 */
export interface ValidationReport {
  taskId: string;
  taskName: string;
  level: number;
  depth: number;
  timestamp: number;
  phase: ValidationPhase;
  status: ValidationStatus;
  passed: boolean;
  checkpoints: CheckpointResult[];
  childReports: ValidationReport[];
  aggregatedResults?: AggregatedValidationResult;
  confidence: number;
  criticalFailures: number;
  errors: number;
  warnings: number;
  duration: number;
  metadata?: Record<string, any>;
}

/**
 * Aggregated validation result
 */
export interface AggregatedValidationResult {
  totalTasks: number;
  passedTasks: number;
  failedTasks: number;
  skippedTasks: number;
  totalCheckpoints: number;
  passedCheckpoints: number;
  failedCheckpoints: number;
  totalCriteria: number;
  passedCriteria: number;
  failedCriteria: number;
  averageConfidence: number;
  totalDuration: number;
  criticalFailures: number;
  errors: number;
  warnings: number;
  byPhase: Record<ValidationPhase, PhaseValidationSummary>;
  byType: Record<ValidationType, TypeValidationSummary>;
}

/**
 * Phase validation summary
 */
export interface PhaseValidationSummary {
  phase: ValidationPhase;
  totalCheckpoints: number;
  passedCheckpoints: number;
  failedCheckpoints: number;
  averageConfidence: number;
  duration: number;
}

/**
 * Type validation summary
 */
export interface TypeValidationSummary {
  type: ValidationType;
  totalCriteria: number;
  passedCriteria: number;
  failedCriteria: number;
  averageConfidence: number;
  mostCommonFailures: string[];
}

/**
 * Validation context for runtime information
 */
export interface ValidationContext {
  taskId: string;
  phase: ValidationPhase;
  parentContext?: ValidationContext;
  environment?: string;
  user?: string;
  session?: string;
  variables: Record<string, any>;
  history: ValidationHistory[];
  cache?: Map<string, any>;
  metadata?: Record<string, any>;
}

/**
 * Validation history entry
 */
export interface ValidationHistory {
  taskId: string;
  phase: ValidationPhase;
  checkpointId: string;
  status: ValidationStatus;
  timestamp: number;
  duration: number;
  confidence: number;
}

/**
 * Validation strategy interface
 */
export interface ValidationStrategy {
  name: string;
  description: string;
  supports: (task: BMadTask, phase: ValidationPhase) => boolean;
  validate: (task: BMadTask, context: ValidationContext) => Promise<ValidationReport>;
  getCheckpoints: (phase: ValidationPhase) => ValidationCheckpoint[];
  calculateConfidence: (report: ValidationReport) => number;
}

/**
 * Validation rule builder interface
 */
export interface ValidationRuleBuilder {
  withId(id: string): ValidationRuleBuilder;
  withName(name: string): ValidationRuleBuilder;
  withDescription(description: string): ValidationRuleBuilder;
  withCheck(check: (task: BMadTask) => Promise<boolean> | boolean): ValidationRuleBuilder;
  withErrorMessage(message: string): ValidationRuleBuilder;
  withSeverity(severity: ValidationSeverity): ValidationRuleBuilder;
  withWeight(weight: number): ValidationRuleBuilder;
  withTimeout(timeout: number): ValidationRuleBuilder;
  withRetryable(retryable: boolean): ValidationRuleBuilder;
  withMetadata(metadata: Record<string, any>): ValidationRuleBuilder;
  build(): ValidationCriterion;
}

/**
 * Checkpoint builder interface
 */
export interface CheckpointBuilder {
  withId(id: string): CheckpointBuilder;
  withName(name: string): CheckpointBuilder;
  withDescription(description: string): CheckpointBuilder;
  withPhase(phase: ValidationPhase): CheckpointBuilder;
  withType(type: ValidationType): CheckpointBuilder;
  withCriteria(criteria: ValidationCriterion[]): CheckpointBuilder;
  addCriterion(criterion: ValidationCriterion): CheckpointBuilder;
  withRequired(required: boolean): CheckpointBuilder;
  withAutoValidate(autoValidate: boolean): CheckpointBuilder;
  withOrder(order: number): CheckpointBuilder;
  withDependencies(dependencies: string[]): CheckpointBuilder;
  withTimeout(timeout: number): CheckpointBuilder;
  withSkipCondition(condition: (task: BMadTask) => boolean): CheckpointBuilder;
  withMetadata(metadata: Record<string, any>): CheckpointBuilder;
  build(): ValidationCheckpoint;
}

/**
 * Validation configuration
 */
export interface ValidationConfig {
  maxRecursionDepth: number;
  defaultTimeout: number;
  retryAttempts: number;
  retryDelay: number;
  parallelValidation: boolean;
  maxParallelValidations: number;
  cacheResults: boolean;
  cacheTTL: number;
  strictMode: boolean;
  failFast: boolean;
  enableProfiling: boolean;
  logLevel: string;
  customStrategies?: ValidationStrategy[];
  customCheckpoints?: ValidationCheckpoint[];
  excludedPhases?: ValidationPhase[];
  excludedTypes?: ValidationType[];
}

/**
 * Validation metrics
 */
export interface ValidationMetrics {
  totalValidations: number;
  successfulValidations: number;
  failedValidations: number;
  averageDuration: number;
  averageConfidence: number;
  criticalFailureRate: number;
  errorRate: number;
  warningRate: number;
  retryRate: number;
  timeoutRate: number;
  cacheHitRate: number;
  throughput: number;
  p50Duration: number;
  p95Duration: number;
  p99Duration: number;
}


/**
 * Validation callback functions
 */
export interface ValidationCallbacks {
  onValidationStart?: (task: BMadTask, context: ValidationContext) => void;
  onValidationComplete?: (report: ValidationReport) => void;
  onValidationError?: (error: Error, task: BMadTask) => void;
  onCheckpointStart?: (checkpoint: ValidationCheckpoint, task: BMadTask) => void;
  onCheckpointComplete?: (result: CheckpointResult) => void;
  onCriterionPass?: (criterion: ValidationCriterion, task: BMadTask) => void;
  onCriterionFail?: (criterion: ValidationCriterion, error: Error, task: BMadTask) => void;
  onConfidenceUpdate?: (confidence: number, taskId: string) => void;
}

export * from './errors';
export * from './events';
