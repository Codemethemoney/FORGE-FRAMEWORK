/**
 * B-Mad Decomposition Types
 * @module bmad-decomposer/types
 * @description Type definitions for the task decomposition engine
 */

import { 
  BMadTask, 
  ComplexityLevel, 
  TaskType,
  PerformanceMetrics 
} from '@forge/bmad-core';

/**
 * Decomposition strategy interface
 */
export interface DecompositionStrategy {
  name: string;
  canDecompose(task: BMadTask): boolean;
  decompose(task: BMadTask): Promise<BMadTask[]>;
  estimateComplexity(task: BMadTask): ComplexityLevel;
  maxDepth: number;
}

/**
 * Decomposition result with metadata
 */
export interface DecompositionResult {
  originalTask: BMadTask;
  subtasks: BMadTask[];
  strategy: string;
  depth: number;
  metrics: DecompositionMetrics;
  validationResults?: ValidationResult[];
  confidence: number;
}

/**
 * Decomposition metrics for performance tracking
 */
export interface DecompositionMetrics {
  startTime: number;
  endTime: number;
  totalTasks: number;
  maxDepth: number;
  avgComplexity: number;
  strategyUsage: Map<string, number>;
  memoryUsed: number;
  cacheHitRate: number;
}

/**
 * Validation result for decomposed tasks
 */
export interface ValidationResult {
  taskId: string;
  isValid: boolean;
  completeness: number;
  coverage: number;
  issues: ValidationIssue[];
}

/**
 * Validation issues found during decomposition
 */
export interface ValidationIssue {
  type: 'missing_dependency' | 'circular_dependency' | 'incomplete_coverage' | 'complexity_exceeded';
  severity: 'critical' | 'warning' | 'info';
  message: string;
  suggestion?: string;
}

/**
 * Strategy selection criteria
 */
export interface StrategySelectionCriteria {
  taskType: TaskType;
  complexity: ComplexityLevel;
  hasDeadline: boolean;
  hasDataDependencies: boolean;
  requiresParallelization: boolean;
  domain?: string;
  customPreferences?: Map<string, any>;
}

/**
 * Decomposition configuration
 */
export interface DecompositionConfig {
  maxRecursionDepth: number;
  maxParallelTasks: number;
  complexityThreshold: ComplexityLevel;
  enableCaching: boolean;
  cacheSize: number;
  timeoutMs: number;
  memoryLimitMB: number;
  strategies: string[];
  enableValidation: boolean;
  minConfidenceThreshold: number;
}

/**
 * Task phase for temporal decomposition
 */
export interface TaskPhase {
  order: number;
  name: string;
  description: string;
  duration: number;
  dependencies?: string[];
  criticalPath: boolean;
}

/**
 * Function signature for functional decomposition
 */
export interface TaskFunction {
  id: string;
  name: string;
  description: string;
  inputs: string[];
  outputs: string[];
  complexity: ComplexityLevel;
  estimatedTime: number;
  dependencies?: string[];
  confidence: number;
}

/**
 * Data partition for data-driven decomposition
 */
export interface DataPartition {
  id: string;
  name: string;
  dataSource: string;
  size: number;
  processingStrategy: 'batch' | 'stream' | 'parallel';
  dependencies: string[];
  estimatedTime: number;
}

/**
 * Risk factor for risk-based decomposition
 */
export interface RiskFactor {
  id: string;
  type: 'technical' | 'business' | 'security' | 'performance';
  description: string;
  probability: number;
  impact: number;
  mitigation?: string;
}

/**
 * Domain pattern for domain-specific decomposition
 */
export interface DomainPattern {
  id: string;
  domain: string;
  pattern: string;
  applicability: (task: BMadTask) => boolean;
  decompose: (task: BMadTask) => BMadTask[];
  confidence: number;
}

/**
 * Decomposition cache entry
 */
export interface CacheEntry {
  key: string;
  result: DecompositionResult;
  timestamp: number;
  hits: number;
  size: number;
}

/**
 * Strategy registry interface
 */
export interface StrategyRegistry {
  register(strategy: DecompositionStrategy): void;
  unregister(name: string): void;
  get(name: string): DecompositionStrategy | undefined;
  getAll(): Map<string, DecompositionStrategy>;
  selectBest(task: BMadTask, criteria?: StrategySelectionCriteria): DecompositionStrategy;
}

/**
 * Decomposition events
 */
export enum DecompositionEvent {
  STARTED = 'decomposition.started',
  STRATEGY_SELECTED = 'decomposition.strategy_selected',
  LEVEL_COMPLETED = 'decomposition.level_completed',
  CACHE_HIT = 'decomposition.cache_hit',
  CACHE_MISS = 'decomposition.cache_miss',
  VALIDATION_FAILED = 'decomposition.validation_failed',
  COMPLETED = 'decomposition.completed',
  FAILED = 'decomposition.failed'
}

/**
 * Complexity analyzer interface
 */
export interface ComplexityAnalyzer {
  analyze(task: BMadTask): ComplexityAnalysis;
  estimateTime(complexity: ComplexityLevel): number;
  suggestStrategy(analysis: ComplexityAnalysis): string;
}

/**
 * Complexity analysis result
 */
export interface ComplexityAnalysis {
  score: number;
  level: ComplexityLevel;
  factors: ComplexityFactor[];
  recommendations: string[];
  estimatedTime: number;
  confidence: number;
}

/**
 * Complexity contributing factors
 */
export interface ComplexityFactor {
  name: string;
  weight: number;
  value: number;
  contribution: number;
  description: string;
}
