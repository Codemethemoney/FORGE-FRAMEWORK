/**
 * @fileoverview Main entry point for B-Mad Recursive Validation System
 * @module @forge/bmad-validator
 * @version 1.0.0
 * @license MIT
 */

// Core exports
export { RecursiveValidator } from './core/recursive-validator';

// Type exports
export * from './types';

// Checkpoint exports
export { CheckpointManager } from './checkpoints/checkpoint-manager';

// Confidence exports
export { ConfidenceCalculator } from './confidence/confidence-calculator';

// Strategy exports
export { SchemaValidationStrategy } from './strategies/schema-validation';
export { BusinessRuleValidationStrategy } from './strategies/business-rule-validation';
export { DependencyValidationStrategy } from './strategies/dependency-validation';
export { PerformanceValidationStrategy } from './strategies/performance-validation';

// Utility exports
export { ValidationProfiler } from './utils/profiler';

// Re-export commonly used types for convenience
export type {
  ValidationPhase,
  ValidationSeverity,
  ValidationType,
  ValidationStatus,
  ValidationCheckpoint,
  ValidationCriterion,
  ValidationReport,
  ValidationContext,
  ValidationStrategy,
  ValidationConfig,
  ValidationMetrics,
  ValidationCallbacks,
  ValidationEvent,
  ValidationEventType
} from './types';

// Create default validator instance factory
import { RecursiveValidator } from './core/recursive-validator';
import { ValidationConfig } from './types';

/**
 * Create a new recursive validator with default configuration
 */
export function createValidator(config?: Partial<ValidationConfig>): RecursiveValidator {
  return new RecursiveValidator(config);
}

// Export version
export const VERSION = '1.0.0';

// Export default validator instance
export default RecursiveValidator;
