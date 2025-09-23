/**
 * @fileoverview Main entry point for B-Mad Task-to-Contract Mapper
 * @module @forge/bmad-mapper
 */

// Export main engine
export { TaskContractMapper } from './engine/task-contract-mapper';

// Export types
export * from './types/mapper.types';

// Export patterns
export { TemplateSelector } from './patterns/template-selector';

// Export rules
export { RuleEngine } from './rules/rule-engine';

// Export transformers
export { RequirementExtractor } from './transformers/requirement-extractor';
export { IntentFormulator } from './transformers/intent-formulator';
export { ScopeCalculator } from './transformers/scope-calculator';
export { ComplianceMapper } from './transformers/compliance-mapper';

// Export validators
export { MappingValidator } from './validators/mapping-validator';

// Export traceability
export { TraceabilityManager } from './traceability/traceability-manager';

// Export optimization
export { ScopeOptimizer } from './optimization/scope-optimizer';

// Export utilities
export { MappingCache } from './utils/mapping-cache';
export { createLogger } from './utils/logger';
export { PerformanceMonitor } from './utils/performance-monitor';

// Re-export external types for convenience
export type { BMadTask } from '@forge/bmad-core';
export type { ClarificationResult } from '@forge/bmad-clarifier';
export type { USAContract } from '@forge/usa-contracts';
