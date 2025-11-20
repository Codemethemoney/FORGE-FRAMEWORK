/**
 * @fileoverview Comprehensive type definitions for the Agent Orchestrator system
 * @module @forge/agent-orchestrator/types
 * @version 1.0.0
 * @license MIT
 */
// ============================================================================
// Task Decomposition Types
// ============================================================================
/**
 * Decomposition strategy for breaking down complex tasks
 */
export var DecompositionStrategy;
(function (DecompositionStrategy) {
    DecompositionStrategy["BMAD"] = "bmad";
    DecompositionStrategy["HIERARCHICAL"] = "hierarchical";
    DecompositionStrategy["FUNCTIONAL"] = "functional";
    DecompositionStrategy["TEMPORAL"] = "temporal";
    DecompositionStrategy["DATA_FLOW"] = "data-flow";
    DecompositionStrategy["HYBRID"] = "hybrid";
})(DecompositionStrategy || (DecompositionStrategy = {}));
// ============================================================================
// Execution Planning Types
// ============================================================================
/**
 * Planning algorithm for task execution
 */
export var PlanningAlgorithm;
(function (PlanningAlgorithm) {
    PlanningAlgorithm["CRITICAL_PATH"] = "critical-path";
    PlanningAlgorithm["SHORTEST_JOB_FIRST"] = "sjf";
    PlanningAlgorithm["ROUND_ROBIN"] = "round-robin";
    PlanningAlgorithm["PRIORITY_BASED"] = "priority";
    PlanningAlgorithm["ADAPTIVE"] = "adaptive";
    PlanningAlgorithm["GENETIC"] = "genetic";
})(PlanningAlgorithm || (PlanningAlgorithm = {}));
// ============================================================================
// Resource Allocation Types
// ============================================================================
/**
 * Resource allocation strategy
 */
export var AllocationStrategy;
(function (AllocationStrategy) {
    AllocationStrategy["BEST_FIT"] = "best-fit";
    AllocationStrategy["FIRST_FIT"] = "first-fit";
    AllocationStrategy["WORST_FIT"] = "worst-fit";
    AllocationStrategy["ROUND_ROBIN"] = "round-robin";
    AllocationStrategy["PRIORITY_BASED"] = "priority";
    AllocationStrategy["DYNAMIC"] = "dynamic";
})(AllocationStrategy || (AllocationStrategy = {}));
/**
 * Resource types
 */
export var ResourceType;
(function (ResourceType) {
    ResourceType["CPU"] = "cpu";
    ResourceType["MEMORY"] = "memory";
    ResourceType["DISK"] = "disk";
    ResourceType["NETWORK"] = "network";
    ResourceType["GPU"] = "gpu";
    ResourceType["AGENT"] = "agent";
    ResourceType["API_QUOTA"] = "api-quota";
})(ResourceType || (ResourceType = {}));
// ============================================================================
// Agent Coordination Types
// ============================================================================
/**
 * Coordination protocol for agent communication
 */
export var CoordinationProtocol;
(function (CoordinationProtocol) {
    CoordinationProtocol["CENTRALIZED"] = "centralized";
    CoordinationProtocol["DECENTRALIZED"] = "decentralized";
    CoordinationProtocol["HIERARCHICAL"] = "hierarchical";
    CoordinationProtocol["PEER_TO_PEER"] = "p2p";
    CoordinationProtocol["CONSENSUS"] = "consensus";
    CoordinationProtocol["CONTRACT_NET"] = "contract-net";
})(CoordinationProtocol || (CoordinationProtocol = {}));
/**
 * Channel types
 */
export var ChannelType;
(function (ChannelType) {
    ChannelType["BROADCAST"] = "broadcast";
    ChannelType["UNICAST"] = "unicast";
    ChannelType["MULTICAST"] = "multicast";
    ChannelType["REQUEST_RESPONSE"] = "request-response";
    ChannelType["PUBSUB"] = "pubsub";
})(ChannelType || (ChannelType = {}));
/**
 * Channel state
 */
export var ChannelState;
(function (ChannelState) {
    ChannelState["OPEN"] = "open";
    ChannelState["CLOSED"] = "closed";
    ChannelState["BLOCKED"] = "blocked";
    ChannelState["THROTTLED"] = "throttled";
})(ChannelState || (ChannelState = {}));
/**
 * Monitoring metrics
 */
export var MonitoringMetric;
(function (MonitoringMetric) {
    MonitoringMetric["TASK_PROGRESS"] = "task-progress";
    MonitoringMetric["RESOURCE_USAGE"] = "resource-usage";
    MonitoringMetric["ERROR_RATE"] = "error-rate";
    MonitoringMetric["THROUGHPUT"] = "throughput";
    MonitoringMetric["LATENCY"] = "latency";
    MonitoringMetric["QUEUE_SIZE"] = "queue-size";
    MonitoringMetric["AGENT_HEALTH"] = "agent-health";
})(MonitoringMetric || (MonitoringMetric = {}));
/**
 * Comparison operators
 */
export var ComparisonOperator;
(function (ComparisonOperator) {
    ComparisonOperator["GREATER_THAN"] = ">";
    ComparisonOperator["LESS_THAN"] = "<";
    ComparisonOperator["GREATER_THAN_OR_EQUAL"] = ">=";
    ComparisonOperator["LESS_THAN_OR_EQUAL"] = "<=";
    ComparisonOperator["EQUAL"] = "=";
    ComparisonOperator["NOT_EQUAL"] = "!=";
})(ComparisonOperator || (ComparisonOperator = {}));
/**
 * Alert severity levels
 */
export var AlertSeverity;
(function (AlertSeverity) {
    AlertSeverity["INFO"] = "info";
    AlertSeverity["WARNING"] = "warning";
    AlertSeverity["ERROR"] = "error";
    AlertSeverity["CRITICAL"] = "critical";
})(AlertSeverity || (AlertSeverity = {}));
/**
 * Recovery strategies
 */
export var RecoveryStrategy;
(function (RecoveryStrategy) {
    RecoveryStrategy["RETRY"] = "retry";
    RecoveryStrategy["ROLLBACK"] = "rollback";
    RecoveryStrategy["COMPENSATE"] = "compensate";
    RecoveryStrategy["CHECKPOINT"] = "checkpoint";
    RecoveryStrategy["CIRCUIT_BREAKER"] = "circuit-breaker";
    RecoveryStrategy["FAILOVER"] = "failover";
    RecoveryStrategy["GRACEFUL_DEGRADATION"] = "graceful-degradation";
})(RecoveryStrategy || (RecoveryStrategy = {}));
/**
 * Recovery state
 */
export var RecoveryState;
(function (RecoveryState) {
    RecoveryState["PENDING"] = "pending";
    RecoveryState["IN_PROGRESS"] = "in-progress";
    RecoveryState["SUCCEEDED"] = "succeeded";
    RecoveryState["FAILED"] = "failed";
    RecoveryState["ROLLED_BACK"] = "rolled-back";
})(RecoveryState || (RecoveryState = {}));
// ============================================================================
// Orchestrator Events
// ============================================================================
/**
 * Orchestrator event types
 */
export var OrchestratorEvent;
(function (OrchestratorEvent) {
    OrchestratorEvent["TASK_RECEIVED"] = "task:received";
    OrchestratorEvent["TASK_DECOMPOSED"] = "task:decomposed";
    OrchestratorEvent["PLAN_CREATED"] = "plan:created";
    OrchestratorEvent["PLAN_OPTIMIZED"] = "plan:optimized";
    OrchestratorEvent["RESOURCES_ALLOCATED"] = "resources:allocated";
    OrchestratorEvent["TASK_ASSIGNED"] = "task:assigned";
    OrchestratorEvent["TASK_STARTED"] = "task:started";
    OrchestratorEvent["TASK_PROGRESS"] = "task:progress";
    OrchestratorEvent["TASK_COMPLETED"] = "task:completed";
    OrchestratorEvent["TASK_FAILED"] = "task:failed";
    OrchestratorEvent["RECOVERY_STARTED"] = "recovery:started";
    OrchestratorEvent["RECOVERY_COMPLETED"] = "recovery:completed";
    OrchestratorEvent["AGENT_CONNECTED"] = "agent:connected";
    OrchestratorEvent["AGENT_DISCONNECTED"] = "agent:disconnected";
    OrchestratorEvent["ALERT_TRIGGERED"] = "alert:triggered";
    OrchestratorEvent["CHECKPOINT_CREATED"] = "checkpoint:created";
})(OrchestratorEvent || (OrchestratorEvent = {}));
/**
 * Orchestrator status
 */
export var OrchestratorStatus;
(function (OrchestratorStatus) {
    OrchestratorStatus["INITIALIZING"] = "initializing";
    OrchestratorStatus["READY"] = "ready";
    OrchestratorStatus["BUSY"] = "busy";
    OrchestratorStatus["RECOVERING"] = "recovering";
    OrchestratorStatus["PAUSED"] = "paused";
    OrchestratorStatus["SHUTTING_DOWN"] = "shutting-down";
    OrchestratorStatus["ERROR"] = "error";
})(OrchestratorStatus || (OrchestratorStatus = {}));
// ============================================================================
// Export all types
// ============================================================================
export * from './decomposition';
export * from './planning';
export * from './allocation';
export * from './coordination';
export * from './monitoring';
export * from './recovery';
//# sourceMappingURL=index.js.map