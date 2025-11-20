/**
 * @fileoverview Recovery mechanism specific types
 * @module @forge/agent-orchestrator/types/recovery
 * @version 1.0.0
 * @license MIT
 */
import type { Task, TaskStatus } from '@forge/agent-tasks';
/**
 * Recovery manager configuration
 */
export interface RecoveryManagerConfig {
    /** Enable automatic recovery */
    autoRecover: boolean;
    /** Recovery strategies */
    strategies: RecoveryStrategyConfig[];
    /** Maximum recovery attempts */
    maxAttempts: number;
    /** Recovery timeout in ms */
    timeout: number;
    /** Checkpoint interval in ms */
    checkpointInterval: number;
    /** Enable rollback */
    enableRollback: boolean;
    /** State persistence */
    statePersistence: StatePersistenceConfig;
    /** Recovery hooks */
    hooks?: RecoveryHooks;
}
/**
 * Recovery strategy configuration
 */
export interface RecoveryStrategyConfig {
    /** Strategy type */
    type: RecoveryStrategyType;
    /** Strategy priority */
    priority: number;
    /** Enabled conditions */
    enabledFor: ErrorCondition[];
    /** Strategy options */
    options: RecoveryStrategyOptions;
    /** Max attempts for this strategy */
    maxAttempts?: number;
}
/**
 * Recovery strategy types
 */
export declare enum RecoveryStrategyType {
    RETRY = "retry",
    ROLLBACK = "rollback",
    COMPENSATE = "compensate",
    CHECKPOINT_RESTORE = "checkpoint-restore",
    CIRCUIT_BREAKER = "circuit-breaker",
    FAILOVER = "failover",
    GRACEFUL_DEGRADATION = "graceful-degradation",
    SAGA = "saga",
    BULKHEAD = "bulkhead"
}
/**
 * Error condition
 */
export interface ErrorCondition {
    /** Error type */
    type: string;
    /** Error pattern */
    pattern?: RegExp;
    /** Severity threshold */
    severity?: ErrorSeverity;
    /** Occurrence threshold */
    occurrenceThreshold?: number;
}
/**
 * Error severity
 */
export declare enum ErrorSeverity {
    LOW = "low",
    MEDIUM = "medium",
    HIGH = "high",
    CRITICAL = "critical"
}
/**
 * Recovery strategy options
 */
export interface RecoveryStrategyOptions {
    /** Retry options */
    retry?: RetryOptions;
    /** Rollback options */
    rollback?: RollbackOptions;
    /** Compensation options */
    compensation?: CompensationOptions;
    /** Circuit breaker options */
    circuitBreaker?: CircuitBreakerOptions;
    /** Failover options */
    failover?: FailoverOptions;
    /** Degradation options */
    degradation?: DegradationOptions;
}
/**
 * Retry options
 */
export interface RetryOptions {
    /** Maximum attempts */
    maxAttempts: number;
    /** Initial delay in ms */
    initialDelay: number;
    /** Maximum delay in ms */
    maxDelay: number;
    /** Backoff multiplier */
    backoffMultiplier: number;
    /** Backoff type */
    backoffType: BackoffType;
    /** Jitter factor */
    jitter?: number;
    /** Retryable errors */
    retryableErrors?: string[];
    /** Non-retryable errors */
    nonRetryableErrors?: string[];
}
/**
 * Backoff types
 */
export declare enum BackoffType {
    LINEAR = "linear",
    EXPONENTIAL = "exponential",
    FIBONACCI = "fibonacci",
    CONSTANT = "constant",
    RANDOM = "random"
}
/**
 * Rollback options
 */
export interface RollbackOptions {
    /** Rollback strategy */
    strategy: RollbackStrategy;
    /** Checkpoint selection */
    checkpointSelection: CheckpointSelection;
    /** Preserve partial results */
    preservePartialResults: boolean;
    /** Rollback timeout */
    timeout: number;
    /** Cascade rollback */
    cascade: boolean;
}
/**
 * Rollback strategies
 */
export declare enum RollbackStrategy {
    FULL = "full",
    PARTIAL = "partial",
    CHECKPOINT = "checkpoint",
    COMPENSATING = "compensating",
    SAVEPOINT = "savepoint"
}
/**
 * Checkpoint selection
 */
export declare enum CheckpointSelection {
    LATEST = "latest",
    LAST_SUCCESSFUL = "last-successful",
    SPECIFIC = "specific",
    OLDEST = "oldest"
}
/**
 * Compensation options
 */
export interface CompensationOptions {
    /** Compensation actions */
    actions: CompensationAction[];
    /** Compensation order */
    order: CompensationOrder;
    /** Parallel execution */
    parallel: boolean;
    /** Timeout per action */
    actionTimeout: number;
}
/**
 * Compensation action
 */
export interface CompensationAction {
    /** Action ID */
    id: string;
    /** Action type */
    type: string;
    /** Target component */
    target: string;
    /** Action handler */
    handler: string;
    /** Action parameters */
    parameters?: Record<string, any>;
    /** Is critical */
    critical: boolean;
}
/**
 * Compensation order
 */
export declare enum CompensationOrder {
    REVERSE = "reverse",
    FORWARD = "forward",
    PRIORITY = "priority",
    CUSTOM = "custom"
}
/**
 * Circuit breaker options
 */
export interface CircuitBreakerOptions {
    /** Failure threshold */
    failureThreshold: number;
    /** Success threshold */
    successThreshold: number;
    /** Timeout in ms */
    timeout: number;
    /** Reset timeout in ms */
    resetTimeout: number;
    /** Half-open max calls */
    halfOpenMaxCalls: number;
    /** Monitoring window */
    monitoringWindow: number;
}
/**
 * Failover options
 */
export interface FailoverOptions {
    /** Failover targets */
    targets: FailoverTarget[];
    /** Selection strategy */
    selectionStrategy: FailoverSelection;
    /** Health check interval */
    healthCheckInterval: number;
    /** Failback enabled */
    failbackEnabled: boolean;
    /** Failback delay */
    failbackDelay?: number;
}
/**
 * Failover target
 */
export interface FailoverTarget {
    /** Target ID */
    id: string;
    /** Target type */
    type: string;
    /** Target endpoint */
    endpoint: string;
    /** Target priority */
    priority: number;
    /** Target weight */
    weight?: number;
    /** Health check */
    healthCheck?: HealthCheckConfig;
}
/**
 * Failover selection
 */
export declare enum FailoverSelection {
    PRIORITY = "priority",
    ROUND_ROBIN = "round-robin",
    RANDOM = "random",
    WEIGHTED = "weighted",
    LEAST_LOADED = "least-loaded"
}
/**
 * Health check configuration
 */
export interface HealthCheckConfig {
    /** Check type */
    type: string;
    /** Check endpoint */
    endpoint: string;
    /** Check interval */
    interval: number;
    /** Check timeout */
    timeout: number;
    /** Healthy threshold */
    healthyThreshold: number;
    /** Unhealthy threshold */
    unhealthyThreshold: number;
}
/**
 * Degradation options
 */
export interface DegradationOptions {
    /** Degradation levels */
    levels: DegradationLevel[];
    /** Current level */
    currentLevel?: number;
    /** Auto-recovery */
    autoRecover: boolean;
    /** Recovery check interval */
    recoveryCheckInterval: number;
}
/**
 * Degradation level
 */
export interface DegradationLevel {
    /** Level number */
    level: number;
    /** Level name */
    name: string;
    /** Features disabled */
    disabledFeatures: string[];
    /** Resource limits */
    resourceLimits: ResourceLimitConfig;
    /** Trigger condition */
    triggerCondition: TriggerCondition;
}
/**
 * Resource limit configuration
 */
export interface ResourceLimitConfig {
    /** CPU limit */
    cpu?: number;
    /** Memory limit */
    memory?: number;
    /** Concurrent requests */
    concurrentRequests?: number;
    /** Rate limit */
    rateLimit?: number;
}
/**
 * Trigger condition
 */
export interface TriggerCondition {
    /** Metric name */
    metric: string;
    /** Threshold value */
    threshold: number;
    /** Operator */
    operator: 'gt' | 'lt' | 'gte' | 'lte';
    /** Duration */
    duration: number;
}
/**
 * State persistence configuration
 */
export interface StatePersistenceConfig {
    /** Storage type */
    storageType: StorageType;
    /** Storage options */
    storageOptions: StorageOptions;
    /** Persistence interval */
    interval: number;
    /** Compression enabled */
    compression: boolean;
    /** Encryption enabled */
    encryption: boolean;
}
/**
 * Storage types
 */
export declare enum StorageType {
    MEMORY = "memory",
    FILE = "file",
    DATABASE = "database",
    REDIS = "redis",
    S3 = "s3"
}
/**
 * Storage options
 */
export interface StorageOptions {
    /** Storage path or connection string */
    path?: string;
    /** Storage credentials */
    credentials?: Record<string, any>;
    /** TTL in seconds */
    ttl?: number;
    /** Max size in bytes */
    maxSize?: number;
}
/**
 * Recovery hooks
 */
export interface RecoveryHooks {
    /** Before recovery */
    beforeRecover?: (context: RecoveryContext) => Promise<void>;
    /** After recovery */
    afterRecover?: (context: RecoveryContext, result: RecoveryResult) => Promise<void>;
    /** On recovery failure */
    onRecoveryFailure?: (context: RecoveryContext, error: Error) => Promise<void>;
    /** Before rollback */
    beforeRollback?: (context: RollbackContext) => Promise<void>;
    /** After rollback */
    afterRollback?: (context: RollbackContext) => Promise<void>;
}
/**
 * Recovery context
 */
export interface RecoveryContext {
    /** Recovery ID */
    id: string;
    /** Failed task */
    failedTask: Task;
    /** Failure error */
    error: RecoveryError;
    /** Recovery strategy */
    strategy: RecoveryStrategyType;
    /** Attempt number */
    attempt: number;
    /** Max attempts */
    maxAttempts: number;
    /** Recovery state */
    state: RecoveryState;
    /** Recovery metadata */
    metadata: RecoveryMetadata;
    /** Available checkpoints */
    checkpoints: TaskCheckpoint[];
}
/**
 * Recovery error
 */
export interface RecoveryError {
    /** Error code */
    code: string;
    /** Error message */
    message: string;
    /** Error stack */
    stack?: string;
    /** Error severity */
    severity: ErrorSeverity;
    /** Error timestamp */
    timestamp: number;
    /** Error context */
    context?: Record<string, any>;
    /** Is retryable */
    retryable: boolean;
    /** Recovery suggestions */
    suggestions?: string[];
}
/**
 * Recovery states
 */
export declare enum RecoveryState {
    PENDING = "pending",
    ANALYZING = "analyzing",
    RECOVERING = "recovering",
    VALIDATING = "validating",
    SUCCEEDED = "succeeded",
    FAILED = "failed",
    ROLLED_BACK = "rolled-back",
    COMPENSATED = "compensated"
}
/**
 * Recovery metadata
 */
export interface RecoveryMetadata {
    /** Start time */
    startTime: number;
    /** End time */
    endTime?: number;
    /** Duration */
    duration?: number;
    /** Actions taken */
    actions: RecoveryActionRecord[];
    /** Resources affected */
    affectedResources: string[];
    /** State changes */
    stateChanges: StateChange[];
    /** Performance impact */
    performanceImpact?: PerformanceImpact;
}
/**
 * Recovery action record
 */
export interface RecoveryActionRecord {
    /** Action ID */
    id: string;
    /** Action type */
    type: string;
    /** Action timestamp */
    timestamp: number;
    /** Action description */
    description: string;
    /** Action result */
    result: ActionResult;
    /** Action duration */
    duration: number;
    /** Action metadata */
    metadata?: Record<string, any>;
}
/**
 * Action result
 */
export declare enum ActionResult {
    SUCCESS = "success",
    FAILURE = "failure",
    PARTIAL = "partial",
    SKIPPED = "skipped"
}
/**
 * State change
 */
export interface StateChange {
    /** Change timestamp */
    timestamp: number;
    /** Previous state */
    previousState: RecoveryState;
    /** New state */
    newState: RecoveryState;
    /** Change reason */
    reason: string;
}
/**
 * Performance impact
 */
export interface PerformanceImpact {
    /** Latency increase */
    latencyIncrease: number;
    /** Throughput decrease */
    throughputDecrease: number;
    /** Resource overhead */
    resourceOverhead: ResourceOverhead;
    /** Service degradation */
    serviceDegradation?: number;
}
/**
 * Resource overhead
 */
export interface ResourceOverhead {
    /** CPU overhead percentage */
    cpu: number;
    /** Memory overhead in MB */
    memory: number;
    /** Network overhead in Mbps */
    network?: number;
}
/**
 * Task checkpoint
 */
export interface TaskCheckpoint {
    /** Checkpoint ID */
    id: string;
    /** Task ID */
    taskId: string;
    /** Checkpoint timestamp */
    timestamp: number;
    /** Checkpoint type */
    type: CheckpointType;
    /** Task state */
    state: TaskStateSnapshot;
    /** Checkpoint metadata */
    metadata: CheckpointMetadata;
    /** Is valid */
    isValid: boolean;
}
/**
 * Checkpoint types
 */
export declare enum CheckpointType {
    AUTOMATIC = "automatic",
    MANUAL = "manual",
    MILESTONE = "milestone",
    RECOVERY = "recovery",
    SAVEPOINT = "savepoint"
}
/**
 * Task state snapshot
 */
export interface TaskStateSnapshot {
    /** Task status */
    status: TaskStatus;
    /** Task progress */
    progress: number;
    /** Task data */
    data: any;
    /** Task context */
    context: Record<string, any>;
    /** Subtasks completed */
    subtasksCompleted?: string[];
    /** Resources allocated */
    resourcesAllocated?: Record<string, any>;
}
/**
 * Checkpoint metadata
 */
export interface CheckpointMetadata {
    /** Created by */
    createdBy: string;
    /** Creation reason */
    reason: string;
    /** Checkpoint size */
    size: number;
    /** Compression ratio */
    compressionRatio?: number;
    /** Verification hash */
    hash: string;
    /** Expiration time */
    expiresAt?: number;
}
/**
 * Recovery result
 */
export interface RecoveryResult {
    /** Recovery successful */
    success: boolean;
    /** Recovery strategy used */
    strategy: RecoveryStrategyType;
    /** Recovery duration */
    duration: number;
    /** Tasks recovered */
    tasksRecovered: string[];
    /** Tasks failed */
    tasksFailed?: string[];
    /** New task state */
    newTaskState?: TaskStatus;
    /** Side effects */
    sideEffects?: SideEffect[];
    /** Recommendations */
    recommendations?: string[];
}
/**
 * Side effect
 */
export interface SideEffect {
    /** Effect type */
    type: string;
    /** Effect description */
    description: string;
    /** Affected components */
    affectedComponents: string[];
    /** Is reversible */
    reversible: boolean;
    /** Reversal action */
    reversalAction?: string;
}
/**
 * Rollback context
 */
export interface RollbackContext {
    /** Rollback ID */
    id: string;
    /** Target checkpoint */
    targetCheckpoint: TaskCheckpoint;
    /** Tasks to rollback */
    tasks: string[];
    /** Rollback reason */
    reason: string;
    /** Rollback state */
    state: RollbackState;
    /** Rollback progress */
    progress: RollbackProgress;
}
/**
 * Rollback states
 */
export declare enum RollbackState {
    PREPARING = "preparing",
    ROLLING_BACK = "rolling-back",
    VERIFYING = "verifying",
    COMPLETED = "completed",
    FAILED = "failed",
    PARTIAL = "partial"
}
/**
 * Rollback progress
 */
export interface RollbackProgress {
    /** Total steps */
    totalSteps: number;
    /** Completed steps */
    completedSteps: number;
    /** Current step */
    currentStep: string;
    /** Progress percentage */
    percentage: number;
    /** Estimated time remaining */
    estimatedTimeRemaining?: number;
}
/**
 * Saga orchestration
 */
export interface SagaOrchestration {
    /** Saga ID */
    id: string;
    /** Saga steps */
    steps: SagaStep[];
    /** Current step */
    currentStep: number;
    /** Saga state */
    state: SagaState;
    /** Compensation stack */
    compensationStack: CompensationStep[];
}
/**
 * Saga step
 */
export interface SagaStep {
    /** Step ID */
    id: string;
    /** Step name */
    name: string;
    /** Forward action */
    forwardAction: string;
    /** Compensation action */
    compensationAction: string;
    /** Step state */
    state: StepState;
    /** Step result */
    result?: any;
    /** Error if failed */
    error?: Error;
}
/**
 * Saga states
 */
export declare enum SagaState {
    EXECUTING = "executing",
    COMPENSATING = "compensating",
    COMPLETED = "completed",
    FAILED = "failed",
    COMPENSATED = "compensated"
}
/**
 * Step states
 */
export declare enum StepState {
    PENDING = "pending",
    EXECUTING = "executing",
    COMPLETED = "completed",
    FAILED = "failed",
    COMPENSATING = "compensating",
    COMPENSATED = "compensated"
}
/**
 * Compensation step
 */
export interface CompensationStep {
    /** Step ID */
    stepId: string;
    /** Compensation action */
    action: string;
    /** Action parameters */
    parameters: Record<string, any>;
    /** Compensation state */
    state: 'pending' | 'executing' | 'completed' | 'failed';
}
/**
 * Circuit breaker state
 */
export interface CircuitBreakerState {
    /** Breaker name */
    name: string;
    /** Current state */
    state: BreakerState;
    /** Failure count */
    failureCount: number;
    /** Success count */
    successCount: number;
    /** Last failure time */
    lastFailureTime?: number;
    /** Next retry time */
    nextRetryTime?: number;
    /** Statistics */
    statistics: BreakerStatistics;
}
/**
 * Breaker states
 */
export declare enum BreakerState {
    CLOSED = "closed",
    OPEN = "open",
    HALF_OPEN = "half-open"
}
/**
 * Breaker statistics
 */
export interface BreakerStatistics {
    /** Total calls */
    totalCalls: number;
    /** Successful calls */
    successfulCalls: number;
    /** Failed calls */
    failedCalls: number;
    /** Rejected calls */
    rejectedCalls: number;
    /** Average response time */
    avgResponseTime: number;
    /** Error rate */
    errorRate: number;
}
/**
 * Bulkhead isolation
 */
export interface BulkheadIsolation {
    /** Bulkhead name */
    name: string;
    /** Max concurrent calls */
    maxConcurrentCalls: number;
    /** Max wait duration */
    maxWaitDuration: number;
    /** Current concurrent calls */
    currentConcurrentCalls: number;
    /** Queue size */
    queueSize: number;
    /** Rejected calls */
    rejectedCalls: number;
}
/**
 * Recovery report
 */
export interface RecoveryReport {
    /** Report ID */
    id: string;
    /** Report timestamp */
    timestamp: number;
    /** Recovery attempts */
    attempts: RecoveryAttempt[];
    /** Overall success */
    overallSuccess: boolean;
    /** Total duration */
    totalDuration: number;
    /** Impact analysis */
    impactAnalysis: ImpactAnalysis;
    /** Lessons learned */
    lessonsLearned: string[];
}
/**
 * Recovery attempt
 */
export interface RecoveryAttempt {
    /** Attempt number */
    attemptNumber: number;
    /** Strategy used */
    strategy: RecoveryStrategyType;
    /** Attempt timestamp */
    timestamp: number;
    /** Attempt duration */
    duration: number;
    /** Attempt result */
    result: 'success' | 'failure' | 'partial';
    /** Error if failed */
    error?: RecoveryError;
}
/**
 * Impact analysis
 */
export interface ImpactAnalysis {
    /** Service availability impact */
    availabilityImpact: number;
    /** Performance impact */
    performanceImpact: PerformanceImpact;
    /** Data loss */
    dataLoss?: DataLossInfo;
    /** User impact */
    userImpact: UserImpact;
    /** Business impact */
    businessImpact?: BusinessImpact;
}
/**
 * Data loss information
 */
export interface DataLossInfo {
    /** Data lost */
    dataLost: boolean;
    /** Amount of data */
    amount?: number;
    /** Data type */
    dataType?: string;
    /** Recovery possible */
    recoverable: boolean;
}
/**
 * User impact
 */
export interface UserImpact {
    /** Users affected */
    usersAffected: number;
    /** Impact duration */
    duration: number;
    /** Impact severity */
    severity: 'minimal' | 'moderate' | 'severe';
}
/**
 * Business impact
 */
export interface BusinessImpact {
    /** Revenue loss */
    revenueLoss?: number;
    /** SLA violations */
    slaViolations: number;
    /** Reputation impact */
    reputationImpact: 'low' | 'medium' | 'high';
}
//# sourceMappingURL=recovery.d.ts.map