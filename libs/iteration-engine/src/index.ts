/**
 * Iteration Engine - Main exports
 * Continuous improvement engine for FORGE Framework
 */

// Main engine
export { IterationEngine } from './iteration-engine';

// Types
export * from './types';

// Re-export commonly used types for convenience
export type {
  IterationConfig,
  IterationPlan,
  IterationType,
  IterationPhase,
  IterationPriority,
  IterationResult,
  FeedbackData,
  MetricsSnapshot,
  OptimizationSuggestion,
  ProposedChange,
  SuccessCriteria,
  ExperimentConfig,
  PerformanceImprovement,
  Learning,
} from './types';
