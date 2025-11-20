/**
 * @fileoverview Agent coordination specific types
 * @module @forge/agent-orchestrator/types/coordination
 * @version 1.0.0
 * @license MIT
 */
/**
 * Coordination protocol types
 */
export var CoordinationProtocolType;
(function (CoordinationProtocolType) {
    CoordinationProtocolType["CENTRALIZED"] = "centralized";
    CoordinationProtocolType["DECENTRALIZED"] = "decentralized";
    CoordinationProtocolType["HIERARCHICAL"] = "hierarchical";
    CoordinationProtocolType["PEER_TO_PEER"] = "p2p";
    CoordinationProtocolType["CONTRACT_NET"] = "contract-net";
    CoordinationProtocolType["BLACKBOARD"] = "blackboard";
    CoordinationProtocolType["PUBLISH_SUBSCRIBE"] = "pubsub";
    CoordinationProtocolType["CONSENSUS_BASED"] = "consensus";
})(CoordinationProtocolType || (CoordinationProtocolType = {}));
/**
 * Consensus algorithms
 */
export var ConsensusAlgorithm;
(function (ConsensusAlgorithm) {
    ConsensusAlgorithm["RAFT"] = "raft";
    ConsensusAlgorithm["PAXOS"] = "paxos";
    ConsensusAlgorithm["PBFT"] = "pbft";
    ConsensusAlgorithm["POW"] = "pow";
    ConsensusAlgorithm["POS"] = "pos";
    ConsensusAlgorithm["VOTING"] = "voting";
})(ConsensusAlgorithm || (ConsensusAlgorithm = {}));
/**
 * Connection states
 */
export var ConnectionState;
(function (ConnectionState) {
    ConnectionState["CONNECTING"] = "connecting";
    ConnectionState["CONNECTED"] = "connected";
    ConnectionState["DISCONNECTED"] = "disconnected";
    ConnectionState["RECONNECTING"] = "reconnecting";
    ConnectionState["FAILED"] = "failed";
})(ConnectionState || (ConnectionState = {}));
/**
 * Session types
 */
export var SessionType;
(function (SessionType) {
    SessionType["TASK_ASSIGNMENT"] = "task-assignment";
    SessionType["NEGOTIATION"] = "negotiation";
    SessionType["CONSENSUS"] = "consensus";
    SessionType["BROADCAST"] = "broadcast";
    SessionType["COLLABORATION"] = "collaboration";
    SessionType["ELECTION"] = "election";
})(SessionType || (SessionType = {}));
/**
 * Participant roles
 */
export var ParticipantRole;
(function (ParticipantRole) {
    ParticipantRole["LEADER"] = "leader";
    ParticipantRole["FOLLOWER"] = "follower";
    ParticipantRole["OBSERVER"] = "observer";
    ParticipantRole["VOTER"] = "voter";
    ParticipantRole["WORKER"] = "worker";
})(ParticipantRole || (ParticipantRole = {}));
/**
 * Participant states
 */
export var ParticipantState;
(function (ParticipantState) {
    ParticipantState["ACTIVE"] = "active";
    ParticipantState["IDLE"] = "idle";
    ParticipantState["BUSY"] = "busy";
    ParticipantState["VOTING"] = "voting";
    ParticipantState["DISCONNECTED"] = "disconnected";
})(ParticipantState || (ParticipantState = {}));
/**
 * Session states
 */
export var SessionState;
(function (SessionState) {
    SessionState["INITIALIZING"] = "initializing";
    SessionState["ACTIVE"] = "active";
    SessionState["VOTING"] = "voting";
    SessionState["COMMITTING"] = "committing";
    SessionState["COMPLETED"] = "completed";
    SessionState["FAILED"] = "failed";
    SessionState["CANCELLED"] = "cancelled";
})(SessionState || (SessionState = {}));
/**
 * Contract net state
 */
export var ContractNetState;
(function (ContractNetState) {
    ContractNetState["ANNOUNCING"] = "announcing";
    ContractNetState["BIDDING"] = "bidding";
    ContractNetState["EVALUATING"] = "evaluating";
    ContractNetState["AWARDING"] = "awarding";
    ContractNetState["EXECUTING"] = "executing";
    ContractNetState["COMPLETED"] = "completed";
})(ContractNetState || (ContractNetState = {}));
/**
 * Control strategies
 */
export var ControlStrategy;
(function (ControlStrategy) {
    ControlStrategy["OPPORTUNISTIC"] = "opportunistic";
    ControlStrategy["DIRECTED"] = "directed";
    ControlStrategy["HIERARCHICAL"] = "hierarchical";
    ControlStrategy["HYBRID"] = "hybrid";
})(ControlStrategy || (ControlStrategy = {}));
/**
 * Scheduling policies
 */
export var SchedulingPolicy;
(function (SchedulingPolicy) {
    SchedulingPolicy["PRIORITY_BASED"] = "priority";
    SchedulingPolicy["ROUND_ROBIN"] = "round-robin";
    SchedulingPolicy["RANDOM"] = "random";
    SchedulingPolicy["DEADLINE_DRIVEN"] = "deadline";
})(SchedulingPolicy || (SchedulingPolicy = {}));
/**
 * Conflict resolution policies
 */
export var ConflictResolutionPolicy;
(function (ConflictResolutionPolicy) {
    ConflictResolutionPolicy["FIRST_WRITE_WINS"] = "first-write";
    ConflictResolutionPolicy["LAST_WRITE_WINS"] = "last-write";
    ConflictResolutionPolicy["VOTING"] = "voting";
    ConflictResolutionPolicy["CONSENSUS"] = "consensus";
    ConflictResolutionPolicy["MERGE"] = "merge";
})(ConflictResolutionPolicy || (ConflictResolutionPolicy = {}));
/**
 * Routing strategies
 */
export var RoutingStrategy;
(function (RoutingStrategy) {
    RoutingStrategy["DIRECT"] = "direct";
    RoutingStrategy["BROADCAST"] = "broadcast";
    RoutingStrategy["MULTICAST"] = "multicast";
    RoutingStrategy["ANYCAST"] = "anycast";
    RoutingStrategy["CONTENT_BASED"] = "content-based";
})(RoutingStrategy || (RoutingStrategy = {}));
//# sourceMappingURL=coordination.js.map