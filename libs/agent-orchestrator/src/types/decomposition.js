/**
 * @fileoverview Task decomposition specific types
 * @module @forge/agent-orchestrator/types/decomposition
 * @version 1.0.0
 * @license MIT
 */
/**
 * B-Mad phases
 */
export var BMadPhase;
(function (BMadPhase) {
    BMadPhase["BREAK"] = "break";
    BMadPhase["MAKE"] = "make";
    BMadPhase["ASSEMBLE"] = "assemble";
    BMadPhase["DELIVER"] = "deliver";
})(BMadPhase || (BMadPhase = {}));
/**
 * Component types
 */
export var ComponentType;
(function (ComponentType) {
    ComponentType["DATA_PROCESSING"] = "data-processing";
    ComponentType["COMPUTATION"] = "computation";
    ComponentType["IO_OPERATION"] = "io-operation";
    ComponentType["VALIDATION"] = "validation";
    ComponentType["TRANSFORMATION"] = "transformation";
    ComponentType["AGGREGATION"] = "aggregation";
    ComponentType["COORDINATION"] = "coordination";
})(ComponentType || (ComponentType = {}));
/**
 * Backoff strategies
 */
export var BackoffStrategy;
(function (BackoffStrategy) {
    BackoffStrategy["LINEAR"] = "linear";
    BackoffStrategy["EXPONENTIAL"] = "exponential";
    BackoffStrategy["FIBONACCI"] = "fibonacci";
    BackoffStrategy["CONSTANT"] = "constant";
})(BackoffStrategy || (BackoffStrategy = {}));
/**
 * Data flow types
 */
export var DataFlowType;
(function (DataFlowType) {
    DataFlowType["STREAM"] = "stream";
    DataFlowType["BATCH"] = "batch";
    DataFlowType["DIRECT"] = "direct";
    DataFlowType["BUFFERED"] = "buffered";
})(DataFlowType || (DataFlowType = {}));
/**
 * Integration types
 */
export var IntegrationType;
(function (IntegrationType) {
    IntegrationType["MERGE"] = "merge";
    IntegrationType["JOIN"] = "join";
    IntegrationType["AGGREGATE"] = "aggregate";
    IntegrationType["TRANSFORM"] = "transform";
    IntegrationType["FILTER"] = "filter";
})(IntegrationType || (IntegrationType = {}));
/**
 * Validation types
 */
export var ValidationType;
(function (ValidationType) {
    ValidationType["SCHEMA"] = "schema";
    ValidationType["BUSINESS_LOGIC"] = "business-logic";
    ValidationType["PERFORMANCE"] = "performance";
    ValidationType["SECURITY"] = "security";
    ValidationType["INTEGRITY"] = "integrity";
})(ValidationType || (ValidationType = {}));
/**
 * Synchronization types
 */
export var SyncType;
(function (SyncType) {
    SyncType["BARRIER"] = "barrier";
    SyncType["RENDEZVOUS"] = "rendezvous";
    SyncType["MILESTONE"] = "milestone";
    SyncType["CHECKPOINT"] = "checkpoint";
})(SyncType || (SyncType = {}));
/**
 * Delivery methods
 */
export var DeliveryMethod;
(function (DeliveryMethod) {
    DeliveryMethod["DIRECT"] = "direct";
    DeliveryMethod["STAGED"] = "staged";
    DeliveryMethod["INCREMENTAL"] = "incremental";
    DeliveryMethod["BLUE_GREEN"] = "blue-green";
    DeliveryMethod["CANARY"] = "canary";
})(DeliveryMethod || (DeliveryMethod = {}));
/**
 * Edge types
 */
export var EdgeType;
(function (EdgeType) {
    EdgeType["DEPENDENCY"] = "dependency";
    EdgeType["DATA_FLOW"] = "data-flow";
    EdgeType["CONTROL_FLOW"] = "control-flow";
    EdgeType["TEMPORAL"] = "temporal";
})(EdgeType || (EdgeType = {}));
//# sourceMappingURL=decomposition.js.map