/**
 * @fileoverview Main export for B-Mad Aggregation Engine
 * @module @forge/bmad-aggregator
 * @version 1.0.0
 */

// Core
export { AggregationEngine } from './core/aggregation-engine';

// Types
export * from './types';

// Strategies
export { MergeStrategy } from './strategies/merge-strategy';
export { WeightedStrategy } from './strategies/weighted-strategy';
export { ConsensusStrategy } from './strategies/consensus-strategy';
export { PriorityStrategy } from './strategies/priority-strategy';
export { HierarchicalStrategy } from './strategies/hierarchical-strategy';

// Resolvers
export { ConflictResolver } from './resolvers/conflict-resolver';

// Utils
export { MetricsCollector } from './utils/metrics-collector';
export { CacheManager } from './utils/cache-manager';
export { ValidationHelper } from './utils/validation-helper';

// Re-export commonly used interfaces
export type {
  AggregatedResult,
  AggregationConfig,
  AggregationConflict,
  AggregationItem,
  AggregationMetrics,
  IAggregationStrategy,
  IConflictResolver
} from './types';
