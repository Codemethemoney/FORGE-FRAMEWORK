/**
 * @fileoverview Main entry point for B-Mad Task-to-Contract Mapper
 * @module @forge/bmad-mapper
 */
export { TaskContractMapper } from './engine/task-contract-mapper';
export { DependencyMapper } from './engine/dependency-mapper';
export type { DependencyNode, DependencyEdge, DependencyGraph, DependencyAnalysis, VisualizationOptions } from './engine/dependency-mapper';
export * from './types/mapper.types';
export { TemplateSelector } from './patterns/template-selector';
export { RuleEngine } from './rules/rule-engine';
export { RequirementExtractor } from './transformers/requirement-extractor';
export { IntentFormulator } from './transformers/intent-formulator';
export { ScopeCalculator } from './transformers/scope-calculator';
export { ComplianceMapper } from './transformers/compliance-mapper';
export { MappingValidator } from './validators/mapping-validator';
export { TraceabilityManager } from './traceability/traceability-manager';
export { ScopeOptimizer } from './optimization/scope-optimizer';
export { MappingCache } from './utils/mapping-cache';
export { createLogger } from './utils/logger';
export { PerformanceMonitor } from './utils/performance-monitor';
export type { BMadTask } from '@forge/bmad-core';
export type { ClarificationResult } from '@forge/bmad-clarifier';
export type { USAContract } from '@forge/usa-contracts';
//# sourceMappingURL=index.d.ts.map