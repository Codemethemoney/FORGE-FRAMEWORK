/**
 * @fileoverview B-Mad Validator System Interface Definitions
 * @module @forge/bmad-interfaces/validator
 * @version 1.0.0
 * @license MIT
 */
/**
 * Validation phases in the B-Mad pipeline
 */
export declare enum ValidationPhase {
    PRE_CLARIFICATION = "pre_clarification",
    POST_CLARIFICATION = "post_clarification",
    PRE_DECOMPOSITION = "pre_decomposition",
    POST_DECOMPOSITION = "post_decomposition",
    PRE_MAPPING = "pre_mapping",
    POST_MAPPING = "post_mapping",
    PRE_EXECUTION = "pre_execution",
    POST_EXECUTION = "post_execution",
    PRE_AGGREGATION = "pre_aggregation",
    POST_AGGREGATION = "post_aggregation"
}
/**
 * Severity levels for validation issues
 */
export declare enum ValidationSeverity {
    CRITICAL = "critical",
    ERROR = "error",
    WARNING = "warning",
    INFO = "info",
    DEBUG = "debug"
}
/**
 * Validation rule types
 */
export declare enum ValidationType {
    SCHEMA = "schema",
    BUSINESS_RULE = "business_rule",
    DEPENDENCY = "dependency",
    PERFORMANCE = "performance",
    SECURITY = "security",
    COMPLIANCE = "compliance",
    COMPLETENESS = "completeness",
    CONSISTENCY = "consistency",
    CUSTOM = "custom"
}
/**
 * Validation status
 */
export declare enum ValidationStatus {
    PENDING = "pending",
    RUNNING = "running",
    PASSED = "passed",
    FAILED = "failed",
    SKIPPED = "skipped",
    TIMEOUT = "timeout",
    ERROR = "error"
}
/**
 * Validation event types
 */
export declare enum ValidationEventType {
    VALIDATION_STARTED = "validation:started",
    VALIDATION_COMPLETED = "validation:completed",
    VALIDATION_FAILED = "validation:failed",
    CHECKPOINT_STARTED = "checkpoint:started",
    CHECKPOINT_COMPLETED = "checkpoint:completed",
    CHECKPOINT_FAILED = "checkpoint:failed",
    CRITERION_PASSED = "criterion:passed",
    CRITERION_FAILED = "criterion:failed",
    RECURSION_STARTED = "recursion:started",
    RECURSION_COMPLETED = "recursion:completed",
    CONFIDENCE_CALCULATED = "confidence:calculated",
    CACHE_HIT = "cache:hit",
    CACHE_MISS = "cache:miss",
    RETRY_ATTEMPTED = "retry:attempted",
    TIMEOUT_OCCURRED = "timeout:occurred"
}
/**
 * Base validation event
 */
export interface BaseValidationEvent {
    timestamp: number;
    source: string;
    correlationId?: string;
    metadata?: Record<string, any>;
}
/**
 * Task validation started event
 */
export interface ValidationStartedEvent extends BaseValidationEvent {
    taskId: string;
    taskName: string;
    phase: ValidationPhase;
    level: number;
    depth: number;
}
/**
 * Task validation completed event
 */
export interface ValidationCompletedEvent extends BaseValidationEvent {
    taskId: string;
    taskName: string;
    phase: ValidationPhase;
    passed: boolean;
    confidence: number;
    duration: number;
    errors: number;
    warnings: number;
}
/**
 * Checkpoint validation event
 */
export interface CheckpointValidationEvent extends BaseValidationEvent {
    taskId: string;
    checkpointId: string;
    checkpointName: string;
    phase: ValidationPhase;
    type: ValidationType;
    passed: boolean;
    duration: number;
}
/**
 * Criterion validation event
 */
export interface CriterionValidationEvent extends BaseValidationEvent {
    taskId: string;
    checkpointId: string;
    criterionId: string;
    criterionName: string;
    passed: boolean;
    severity: ValidationSeverity;
    message?: string;
    error?: Error;
}
/**
 * Confidence update event
 */
export interface ConfidenceUpdateEvent extends BaseValidationEvent {
    taskId: string;
    previousConfidence: number;
    newConfidence: number;
    reason: string;
    factors: Record<string, number>;
}
/**
 * Validation retry event
 */
export interface ValidationRetryEvent extends BaseValidationEvent {
    taskId: string;
    checkpointId?: string;
    criterionId?: string;
    attemptNumber: number;
    maxAttempts: number;
    reason: string;
    delay: number;
}
/**
 * Validation event payload
 */
export interface ValidationEvent<T = any> {
    type: ValidationEventType;
    timestamp: number;
    taskId: string;
    phase?: ValidationPhase;
    checkpointId?: string;
    criterionId?: string;
    data?: T;
    error?: Error;
    metadata?: Record<string, any>;
}
//# sourceMappingURL=validator.interface.d.ts.map