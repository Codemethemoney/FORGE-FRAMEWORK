/**
 * @fileoverview Recovery mechanism specific types
 * @module @forge/agent-orchestrator/types/recovery
 * @version 1.0.0
 * @license MIT
 */
/**
 * Recovery strategy types
 */
export var RecoveryStrategyType;
(function (RecoveryStrategyType) {
    RecoveryStrategyType["RETRY"] = "retry";
    RecoveryStrategyType["ROLLBACK"] = "rollback";
    RecoveryStrategyType["COMPENSATE"] = "compensate";
    RecoveryStrategyType["CHECKPOINT_RESTORE"] = "checkpoint-restore";
    RecoveryStrategyType["CIRCUIT_BREAKER"] = "circuit-breaker";
    RecoveryStrategyType["FAILOVER"] = "failover";
    RecoveryStrategyType["GRACEFUL_DEGRADATION"] = "graceful-degradation";
    RecoveryStrategyType["SAGA"] = "saga";
    RecoveryStrategyType["BULKHEAD"] = "bulkhead";
})(RecoveryStrategyType || (RecoveryStrategyType = {}));
/**
 * Error severity
 */
export var ErrorSeverity;
(function (ErrorSeverity) {
    ErrorSeverity["LOW"] = "low";
    ErrorSeverity["MEDIUM"] = "medium";
    ErrorSeverity["HIGH"] = "high";
    ErrorSeverity["CRITICAL"] = "critical";
})(ErrorSeverity || (ErrorSeverity = {}));
/**
 * Backoff types
 */
export var BackoffType;
(function (BackoffType) {
    BackoffType["LINEAR"] = "linear";
    BackoffType["EXPONENTIAL"] = "exponential";
    BackoffType["FIBONACCI"] = "fibonacci";
    BackoffType["CONSTANT"] = "constant";
    BackoffType["RANDOM"] = "random";
})(BackoffType || (BackoffType = {}));
/**
 * Rollback strategies
 */
export var RollbackStrategy;
(function (RollbackStrategy) {
    RollbackStrategy["FULL"] = "full";
    RollbackStrategy["PARTIAL"] = "partial";
    RollbackStrategy["CHECKPOINT"] = "checkpoint";
    RollbackStrategy["COMPENSATING"] = "compensating";
    RollbackStrategy["SAVEPOINT"] = "savepoint";
})(RollbackStrategy || (RollbackStrategy = {}));
/**
 * Checkpoint selection
 */
export var CheckpointSelection;
(function (CheckpointSelection) {
    CheckpointSelection["LATEST"] = "latest";
    CheckpointSelection["LAST_SUCCESSFUL"] = "last-successful";
    CheckpointSelection["SPECIFIC"] = "specific";
    CheckpointSelection["OLDEST"] = "oldest";
})(CheckpointSelection || (CheckpointSelection = {}));
/**
 * Compensation order
 */
export var CompensationOrder;
(function (CompensationOrder) {
    CompensationOrder["REVERSE"] = "reverse";
    CompensationOrder["FORWARD"] = "forward";
    CompensationOrder["PRIORITY"] = "priority";
    CompensationOrder["CUSTOM"] = "custom";
})(CompensationOrder || (CompensationOrder = {}));
/**
 * Failover selection
 */
export var FailoverSelection;
(function (FailoverSelection) {
    FailoverSelection["PRIORITY"] = "priority";
    FailoverSelection["ROUND_ROBIN"] = "round-robin";
    FailoverSelection["RANDOM"] = "random";
    FailoverSelection["WEIGHTED"] = "weighted";
    FailoverSelection["LEAST_LOADED"] = "least-loaded";
})(FailoverSelection || (FailoverSelection = {}));
/**
 * Storage types
 */
export var StorageType;
(function (StorageType) {
    StorageType["MEMORY"] = "memory";
    StorageType["FILE"] = "file";
    StorageType["DATABASE"] = "database";
    StorageType["REDIS"] = "redis";
    StorageType["S3"] = "s3";
})(StorageType || (StorageType = {}));
/**
 * Recovery states
 */
export var RecoveryState;
(function (RecoveryState) {
    RecoveryState["PENDING"] = "pending";
    RecoveryState["ANALYZING"] = "analyzing";
    RecoveryState["RECOVERING"] = "recovering";
    RecoveryState["VALIDATING"] = "validating";
    RecoveryState["SUCCEEDED"] = "succeeded";
    RecoveryState["FAILED"] = "failed";
    RecoveryState["ROLLED_BACK"] = "rolled-back";
    RecoveryState["COMPENSATED"] = "compensated";
})(RecoveryState || (RecoveryState = {}));
/**
 * Action result
 */
export var ActionResult;
(function (ActionResult) {
    ActionResult["SUCCESS"] = "success";
    ActionResult["FAILURE"] = "failure";
    ActionResult["PARTIAL"] = "partial";
    ActionResult["SKIPPED"] = "skipped";
})(ActionResult || (ActionResult = {}));
/**
 * Checkpoint types
 */
export var CheckpointType;
(function (CheckpointType) {
    CheckpointType["AUTOMATIC"] = "automatic";
    CheckpointType["MANUAL"] = "manual";
    CheckpointType["MILESTONE"] = "milestone";
    CheckpointType["RECOVERY"] = "recovery";
    CheckpointType["SAVEPOINT"] = "savepoint";
})(CheckpointType || (CheckpointType = {}));
/**
 * Rollback states
 */
export var RollbackState;
(function (RollbackState) {
    RollbackState["PREPARING"] = "preparing";
    RollbackState["ROLLING_BACK"] = "rolling-back";
    RollbackState["VERIFYING"] = "verifying";
    RollbackState["COMPLETED"] = "completed";
    RollbackState["FAILED"] = "failed";
    RollbackState["PARTIAL"] = "partial";
})(RollbackState || (RollbackState = {}));
/**
 * Saga states
 */
export var SagaState;
(function (SagaState) {
    SagaState["EXECUTING"] = "executing";
    SagaState["COMPENSATING"] = "compensating";
    SagaState["COMPLETED"] = "completed";
    SagaState["FAILED"] = "failed";
    SagaState["COMPENSATED"] = "compensated";
})(SagaState || (SagaState = {}));
/**
 * Step states
 */
export var StepState;
(function (StepState) {
    StepState["PENDING"] = "pending";
    StepState["EXECUTING"] = "executing";
    StepState["COMPLETED"] = "completed";
    StepState["FAILED"] = "failed";
    StepState["COMPENSATING"] = "compensating";
    StepState["COMPENSATED"] = "compensated";
})(StepState || (StepState = {}));
/**
 * Breaker states
 */
export var BreakerState;
(function (BreakerState) {
    BreakerState["CLOSED"] = "closed";
    BreakerState["OPEN"] = "open";
    BreakerState["HALF_OPEN"] = "half-open";
})(BreakerState || (BreakerState = {}));
//# sourceMappingURL=recovery.js.map