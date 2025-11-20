/**
 * @fileoverview Core types for B-Mad Task-to-Contract Mapper
 * @module @forge/bmad-mapper/types
 */
import { BMadTask, ClarificationResult } from '@forge/bmad-clarifier';
import { USAContract } from '@forge/usa-contracts';
/**
 * Mapping direction for bidirectional transformation
 */
export declare enum MappingDirection {
    TASK_TO_CONTRACT = "task_to_contract",
    CONTRACT_TO_TASK = "contract_to_task"
}
/**
 * Mapping mode for different strategies
 */
export declare enum MappingMode {
    STRICT = "strict",// All requirements must be satisfied
    LENIENT = "lenient",// Best effort mapping
    ADAPTIVE = "adaptive"
}
/**
 * Mapping confidence levels
 */
export declare enum ConfidenceLevel {
    VERY_LOW = 0.2,
    LOW = 0.4,
    MEDIUM = 0.6,
    HIGH = 0.8,
    VERY_HIGH = 0.95
}
/**
 * Template selection strategy
 */
export declare enum TemplateStrategy {
    PATTERN_BASED = "pattern_based",
    SIMILARITY = "similarity",
    RULE_BASED = "rule_based",
    HYBRID = "hybrid"
}
/**
 * Constraint propagation strategy
 */
export declare enum ConstraintStrategy {
    FORWARD = "forward",
    BACKWARD = "backward",
    BIDIRECTIONAL = "bidirectional"
}
/**
 * Mapping context with metadata
 */
export interface MappingContext {
    id: string;
    direction: MappingDirection;
    mode: MappingMode;
    strategy: TemplateStrategy;
    timestamp: number;
    metadata: Record<string, any>;
    clarification?: ClarificationResult;
    parentContext?: MappingContext;
}
/**
 * Mapping rule definition
 */
export interface MappingRule {
    id: string;
    name: string;
    description: string;
    priority: number;
    conditions: RuleCondition[];
    actions: RuleAction[];
    enabled: boolean;
    category: string;
    tags: string[];
}
/**
 * Rule condition for pattern matching
 */
export interface RuleCondition {
    field: string;
    operator: 'equals' | 'contains' | 'matches' | 'exists' | 'gt' | 'lt' | 'in';
    value: any;
    negate?: boolean;
}
/**
 * Rule action to perform
 */
export interface RuleAction {
    type: 'set' | 'append' | 'transform' | 'validate';
    target: string;
    value?: any;
    transformer?: string;
    validator?: string;
}
/**
 * Mapping template for common patterns
 */
export interface MappingTemplate {
    id: string;
    name: string;
    description: string;
    category: string;
    applicability: RuleCondition[];
    mappings: FieldMapping[];
    transformers: string[];
    validators: string[];
    priority: number;
    confidence: number;
}
/**
 * Field-level mapping configuration
 */
export interface FieldMapping {
    source: string;
    target: string;
    transformer?: string;
    validator?: string;
    required: boolean;
    defaultValue?: any;
    constraints?: FieldConstraint[];
}
/**
 * Field constraint definition
 */
export interface FieldConstraint {
    type: 'type' | 'range' | 'pattern' | 'enum' | 'custom';
    value: any;
    message?: string;
    severity: 'error' | 'warning' | 'info';
}
/**
 * Mapping result with traceability
 */
export interface MappingResult {
    success: boolean;
    contract?: USAContract;
    task?: BMadTask;
    confidence: number;
    mappings: MappingTrace[];
    validations: ValidationResult[];
    errors: MappingError[];
    warnings: MappingWarning[];
    metrics: MappingMetrics;
    context: MappingContext;
}
/**
 * Mapping trace for audit trail
 */
export interface MappingTrace {
    source: {
        field: string;
        value: any;
        type: string;
    };
    target: {
        field: string;
        value: any;
        type: string;
    };
    transformation?: {
        name: string;
        params: any[];
        duration: number;
    };
    validation?: {
        passed: boolean;
        validator: string;
        errors: string[];
    };
    timestamp: number;
}
/**
 * Validation result
 */
export interface ValidationResult {
    field: string;
    valid: boolean;
    validator: string;
    errors: string[];
    warnings: string[];
    severity: 'error' | 'warning' | 'info';
}
/**
 * Mapping error
 */
export interface MappingError {
    code: string;
    message: string;
    field?: string;
    value?: any;
    suggestion?: string;
    stack?: string;
}
/**
 * Mapping warning
 */
export interface MappingWarning {
    code: string;
    message: string;
    field?: string;
    suggestion?: string;
}
/**
 * Mapping performance metrics
 */
export interface MappingMetrics {
    totalFields: number;
    mappedFields: number;
    failedFields: number;
    transformations: number;
    validations: number;
    duration: number;
    memoryUsage: number;
    confidence: number;
}
/**
 * Requirement extraction result
 */
export interface RequirementExtraction {
    functional: string[];
    nonFunctional: string[];
    constraints: string[];
    acceptanceCriteria: string[];
    metadata: Record<string, any>;
}
/**
 * Intent formulation result
 */
export interface IntentFormulation {
    primary: string;
    secondary: string[];
    context: string;
    goals: string[];
    constraints: string[];
}
/**
 * Scope calculation result
 */
export interface ScopeCalculation {
    boundaries: string[];
    inclusions: string[];
    exclusions: string[];
    dependencies: string[];
    assumptions: string[];
    risks: string[];
}
/**
 * Compliance mapping result
 */
export interface ComplianceMapping {
    standards: string[];
    regulations: string[];
    policies: string[];
    requirements: ComplianceRequirement[];
    validations: ComplianceValidation[];
}
/**
 * Compliance requirement
 */
export interface ComplianceRequirement {
    id: string;
    standard: string;
    requirement: string;
    implementation: string;
    evidence: string[];
}
/**
 * Compliance validation
 */
export interface ComplianceValidation {
    requirement: string;
    validator: string;
    frequency: string;
    lastChecked?: number;
    status: 'compliant' | 'non_compliant' | 'pending';
}
/**
 * Pattern match result
 */
export interface PatternMatch {
    pattern: string;
    confidence: number;
    matches: string[];
    metadata: Record<string, any>;
}
/**
 * Template selection result
 */
export interface TemplateSelection {
    template: MappingTemplate;
    confidence: number;
    reason: string;
    alternatives: Array<{
        template: MappingTemplate;
        confidence: number;
    }>;
}
/**
 * Optimization suggestion
 */
export interface OptimizationSuggestion {
    type: 'boundary' | 'constraint' | 'requirement' | 'validation';
    current: any;
    suggested: any;
    impact: string;
    confidence: number;
}
/**
 * Traceability matrix entry
 */
export interface TraceabilityEntry {
    requirementId: string;
    taskId: string;
    contractId: string;
    coverage: number;
    status: 'traced' | 'partial' | 'missing';
    evidence: string[];
    timestamp: number;
}
/**
 * Mapper configuration
 */
export interface MapperConfig {
    mode: MappingMode;
    strategy: TemplateStrategy;
    constraintStrategy: ConstraintStrategy;
    maxDepth: number;
    timeout: number;
    retries: number;
    cache: boolean;
    validateOutput: boolean;
    traceability: boolean;
    optimization: boolean;
    learning: boolean;
    telemetry: boolean;
}
/**
 * Mapper statistics
 */
export interface MapperStats {
    totalMappings: number;
    successfulMappings: number;
    failedMappings: number;
    averageConfidence: number;
    averageDuration: number;
    cacheHits: number;
    cacheMisses: number;
    optimizationsApplied: number;
    patternsLearned: number;
}
//# sourceMappingURL=mapper.types.d.ts.map