/**
 * @fileoverview Agent coordination specific types
 * @module @forge/agent-orchestrator/types/coordination
 * @version 1.0.0
 * @license MIT
 */
import type { AgentType, AgentState } from '@forge/agent-core';
/**
 * Coordinator configuration
 */
export interface CoordinatorConfig {
    /** Coordination protocol */
    protocol: CoordinationProtocolType;
    /** Enable consensus */
    enableConsensus: boolean;
    /** Consensus algorithm */
    consensusAlgorithm?: ConsensusAlgorithm;
    /** Heartbeat interval */
    heartbeatInterval: number;
    /** Timeout for agent responses */
    responseTimeout: number;
    /** Maximum agents */
    maxAgents: number;
    /** Enable fault tolerance */
    enableFaultTolerance: boolean;
    /** Quorum size */
    quorumSize?: number;
}
/**
 * Coordination protocol types
 */
export declare enum CoordinationProtocolType {
    CENTRALIZED = "centralized",
    DECENTRALIZED = "decentralized",
    HIERARCHICAL = "hierarchical",
    PEER_TO_PEER = "p2p",
    CONTRACT_NET = "contract-net",
    BLACKBOARD = "blackboard",
    PUBLISH_SUBSCRIBE = "pubsub",
    CONSENSUS_BASED = "consensus"
}
/**
 * Consensus algorithms
 */
export declare enum ConsensusAlgorithm {
    RAFT = "raft",
    PAXOS = "paxos",
    PBFT = "pbft",
    POW = "pow",
    POS = "pos",
    VOTING = "voting"
}
/**
 * Agent descriptor
 */
export interface AgentDescriptor {
    /** Agent ID */
    id: string;
    /** Agent type */
    type: AgentType;
    /** Agent name */
    name: string;
    /** Agent version */
    version: string;
    /** Agent capabilities */
    capabilities: AgentCapability[];
    /** Agent state */
    state: AgentState;
    /** Agent metadata */
    metadata: AgentMetadata;
    /** Connection info */
    connection: ConnectionInfo;
}
/**
 * Agent capability
 */
export interface AgentCapability {
    /** Capability name */
    name: string;
    /** Capability version */
    version: string;
    /** Supported operations */
    operations: string[];
    /** Performance characteristics */
    performance: CapabilityPerformance;
    /** Constraints */
    constraints?: CapabilityConstraints;
}
/**
 * Capability performance
 */
export interface CapabilityPerformance {
    /** Average execution time */
    avgExecutionTime: number;
    /** Throughput */
    throughput: number;
    /** Success rate */
    successRate: number;
    /** Resource consumption */
    resourceConsumption: ResourceConsumption;
}
/**
 * Resource consumption
 */
export interface ResourceConsumption {
    /** CPU usage percentage */
    cpu: number;
    /** Memory usage in MB */
    memory: number;
    /** Network usage in Mbps */
    network?: number;
}
/**
 * Capability constraints
 */
export interface CapabilityConstraints {
    /** Maximum concurrent executions */
    maxConcurrent?: number;
    /** Required resources */
    requiredResources?: string[];
    /** Incompatible capabilities */
    incompatibleWith?: string[];
}
/**
 * Agent metadata
 */
export interface AgentMetadata {
    /** Registration time */
    registeredAt: number;
    /** Last heartbeat */
    lastHeartbeat: number;
    /** Total tasks handled */
    totalTasks: number;
    /** Success rate */
    successRate: number;
    /** Average response time */
    avgResponseTime: number;
    /** Current load */
    currentLoad: number;
    /** Tags */
    tags?: string[];
}
/**
 * Connection information
 */
export interface ConnectionInfo {
    /** Connection protocol */
    protocol: 'http' | 'https' | 'ws' | 'wss' | 'grpc';
    /** Host address */
    host: string;
    /** Port number */
    port: number;
    /** Connection state */
    state: ConnectionState;
    /** Latency in ms */
    latency?: number;
    /** Bandwidth in Mbps */
    bandwidth?: number;
}
/**
 * Connection states
 */
export declare enum ConnectionState {
    CONNECTING = "connecting",
    CONNECTED = "connected",
    DISCONNECTED = "disconnected",
    RECONNECTING = "reconnecting",
    FAILED = "failed"
}
/**
 * Coordination session
 */
export interface CoordinationSession {
    /** Session ID */
    id: string;
    /** Session type */
    type: SessionType;
    /** Participating agents */
    participants: Map<string, ParticipantInfo>;
    /** Session state */
    state: SessionState;
    /** Session leader */
    leader?: string;
    /** Session metadata */
    metadata: SessionMetadata;
}
/**
 * Session types
 */
export declare enum SessionType {
    TASK_ASSIGNMENT = "task-assignment",
    NEGOTIATION = "negotiation",
    CONSENSUS = "consensus",
    BROADCAST = "broadcast",
    COLLABORATION = "collaboration",
    ELECTION = "election"
}
/**
 * Participant information
 */
export interface ParticipantInfo {
    /** Agent ID */
    agentId: string;
    /** Join time */
    joinedAt: number;
    /** Participant role */
    role: ParticipantRole;
    /** Participant state */
    state: ParticipantState;
    /** Contribution */
    contribution?: any;
}
/**
 * Participant roles
 */
export declare enum ParticipantRole {
    LEADER = "leader",
    FOLLOWER = "follower",
    OBSERVER = "observer",
    VOTER = "voter",
    WORKER = "worker"
}
/**
 * Participant states
 */
export declare enum ParticipantState {
    ACTIVE = "active",
    IDLE = "idle",
    BUSY = "busy",
    VOTING = "voting",
    DISCONNECTED = "disconnected"
}
/**
 * Session states
 */
export declare enum SessionState {
    INITIALIZING = "initializing",
    ACTIVE = "active",
    VOTING = "voting",
    COMMITTING = "committing",
    COMPLETED = "completed",
    FAILED = "failed",
    CANCELLED = "cancelled"
}
/**
 * Session metadata
 */
export interface SessionMetadata {
    /** Session start time */
    startTime: number;
    /** Session end time */
    endTime?: number;
    /** Session duration */
    duration?: number;
    /** Messages exchanged */
    messageCount: number;
    /** Decisions made */
    decisions: Decision[];
    /** Session result */
    result?: any;
}
/**
 * Decision record
 */
export interface Decision {
    /** Decision ID */
    id: string;
    /** Decision type */
    type: string;
    /** Decision maker */
    maker: string;
    /** Decision timestamp */
    timestamp: number;
    /** Decision value */
    value: any;
    /** Supporting votes */
    votes?: Vote[];
}
/**
 * Vote record
 */
export interface Vote {
    /** Voter ID */
    voterId: string;
    /** Vote value */
    value: boolean | string | number;
    /** Vote timestamp */
    timestamp: number;
    /** Vote weight */
    weight?: number;
}
/**
 * Contract net protocol
 */
export interface ContractNetProtocol {
    /** Contract announcements */
    announcements: ContractAnnouncement[];
    /** Submitted bids */
    bids: Map<string, ContractBid[]>;
    /** Awarded contracts */
    awards: ContractAward[];
    /** Protocol state */
    state: ContractNetState;
}
/**
 * Contract announcement
 */
export interface ContractAnnouncement {
    /** Announcement ID */
    id: string;
    /** Task description */
    task: TaskSpecification;
    /** Eligibility criteria */
    eligibility: EligibilityCriteria;
    /** Bid deadline */
    deadline: number;
    /** Evaluation criteria */
    evaluationCriteria: EvaluationCriteria;
}
/**
 * Task specification
 */
export interface TaskSpecification {
    /** Task type */
    type: string;
    /** Task requirements */
    requirements: Record<string, any>;
    /** Expected output */
    expectedOutput: any;
    /** Performance requirements */
    performanceRequirements?: PerformanceRequirements;
    /** Resource limits */
    resourceLimits?: ResourceLimits;
}
/**
 * Performance requirements
 */
export interface PerformanceRequirements {
    /** Maximum execution time */
    maxExecutionTime?: number;
    /** Minimum throughput */
    minThroughput?: number;
    /** Maximum error rate */
    maxErrorRate?: number;
}
/**
 * Resource limits
 */
export interface ResourceLimits {
    /** CPU limit */
    cpu?: number;
    /** Memory limit */
    memory?: number;
    /** Cost limit */
    cost?: number;
}
/**
 * Eligibility criteria
 */
export interface EligibilityCriteria {
    /** Required capabilities */
    requiredCapabilities: string[];
    /** Minimum performance score */
    minPerformanceScore?: number;
    /** Maximum current load */
    maxCurrentLoad?: number;
    /** Required certifications */
    requiredCertifications?: string[];
}
/**
 * Evaluation criteria
 */
export interface EvaluationCriteria {
    /** Cost weight */
    costWeight: number;
    /** Performance weight */
    performanceWeight: number;
    /** Reliability weight */
    reliabilityWeight: number;
    /** Custom criteria */
    customCriteria?: CustomCriterion[];
}
/**
 * Custom criterion
 */
export interface CustomCriterion {
    /** Criterion name */
    name: string;
    /** Criterion weight */
    weight: number;
    /** Evaluation function */
    evaluationFunction: string;
}
/**
 * Contract bid
 */
export interface ContractBid {
    /** Bid ID */
    id: string;
    /** Bidder agent ID */
    bidderId: string;
    /** Announcement ID */
    announcementId: string;
    /** Proposed cost */
    cost: number;
    /** Estimated completion time */
    estimatedTime: number;
    /** Confidence score */
    confidence: number;
    /** Bid details */
    details: BidDetails;
}
/**
 * Bid details
 */
export interface BidDetails {
    /** Execution plan */
    executionPlan: string;
    /** Resource requirements */
    resourceRequirements: Record<string, number>;
    /** Performance guarantees */
    performanceGuarantees: Record<string, any>;
    /** Previous experience */
    experience?: ExperienceRecord[];
}
/**
 * Experience record
 */
export interface ExperienceRecord {
    /** Task type */
    taskType: string;
    /** Completion count */
    completions: number;
    /** Success rate */
    successRate: number;
    /** Average time */
    avgTime: number;
}
/**
 * Contract award
 */
export interface ContractAward {
    /** Award ID */
    id: string;
    /** Announcement ID */
    announcementId: string;
    /** Winning bid ID */
    winningBidId: string;
    /** Winner agent ID */
    winnerId: string;
    /** Award timestamp */
    timestamp: number;
    /** Contract terms */
    terms: ContractTerms;
}
/**
 * Contract terms
 */
export interface ContractTerms {
    /** Agreed cost */
    cost: number;
    /** Deadline */
    deadline: number;
    /** Performance SLA */
    performanceSLA: Record<string, any>;
    /** Penalties */
    penalties?: Penalty[];
    /** Incentives */
    incentives?: Incentive[];
}
/**
 * Penalty specification
 */
export interface Penalty {
    /** Penalty condition */
    condition: string;
    /** Penalty amount */
    amount: number;
    /** Penalty type */
    type: 'fixed' | 'percentage';
}
/**
 * Incentive specification
 */
export interface Incentive {
    /** Incentive condition */
    condition: string;
    /** Incentive amount */
    amount: number;
    /** Incentive type */
    type: 'fixed' | 'percentage' | 'bonus';
}
/**
 * Contract net state
 */
export declare enum ContractNetState {
    ANNOUNCING = "announcing",
    BIDDING = "bidding",
    EVALUATING = "evaluating",
    AWARDING = "awarding",
    EXECUTING = "executing",
    COMPLETED = "completed"
}
/**
 * Blackboard system
 */
export interface BlackboardSystem {
    /** Blackboard ID */
    id: string;
    /** Knowledge sources */
    knowledgeSources: Map<string, KnowledgeSource>;
    /** Blackboard state */
    state: BlackboardState;
    /** Control component */
    control: BlackboardControl;
    /** Blackboard data */
    data: BlackboardData;
}
/**
 * Knowledge source
 */
export interface KnowledgeSource {
    /** Source ID */
    id: string;
    /** Source agent */
    agentId: string;
    /** Expertise area */
    expertise: string[];
    /** Trigger conditions */
    triggers: TriggerCondition[];
    /** Contribution history */
    contributions: Contribution[];
}
/**
 * Trigger condition
 */
export interface TriggerCondition {
    /** Condition type */
    type: 'data-available' | 'pattern-match' | 'request' | 'schedule';
    /** Condition expression */
    expression: string;
    /** Priority */
    priority: number;
}
/**
 * Contribution
 */
export interface Contribution {
    /** Contribution ID */
    id: string;
    /** Contributor ID */
    contributorId: string;
    /** Contribution type */
    type: string;
    /** Contribution data */
    data: any;
    /** Contribution timestamp */
    timestamp: number;
    /** Contribution score */
    score?: number;
}
/**
 * Blackboard state
 */
export interface BlackboardState {
    /** Current problem */
    problem: ProblemSpecification;
    /** Solution state */
    solution: SolutionState;
    /** Active knowledge sources */
    activeKnowledgeSources: string[];
    /** Pending contributions */
    pendingContributions: Contribution[];
}
/**
 * Problem specification
 */
export interface ProblemSpecification {
    /** Problem ID */
    id: string;
    /** Problem type */
    type: string;
    /** Problem description */
    description: string;
    /** Problem constraints */
    constraints: Record<string, any>;
    /** Solution criteria */
    solutionCriteria: SolutionCriteria;
}
/**
 * Solution criteria
 */
export interface SolutionCriteria {
    /** Completeness threshold */
    completenessThreshold: number;
    /** Quality threshold */
    qualityThreshold: number;
    /** Time limit */
    timeLimit?: number;
    /** Custom criteria */
    customCriteria?: Record<string, any>;
}
/**
 * Solution state
 */
export interface SolutionState {
    /** Partial solutions */
    partialSolutions: PartialSolution[];
    /** Current best solution */
    bestSolution?: any;
    /** Solution completeness */
    completeness: number;
    /** Solution quality */
    quality: number;
    /** Solution valid */
    isValid: boolean;
}
/**
 * Partial solution
 */
export interface PartialSolution {
    /** Solution ID */
    id: string;
    /** Contributor ID */
    contributorId: string;
    /** Solution component */
    component: string;
    /** Solution data */
    data: any;
    /** Confidence score */
    confidence: number;
    /** Dependencies */
    dependencies?: string[];
}
/**
 * Blackboard control
 */
export interface BlackboardControl {
    /** Control strategy */
    strategy: ControlStrategy;
    /** Scheduling policy */
    schedulingPolicy: SchedulingPolicy;
    /** Conflict resolution */
    conflictResolution: ConflictResolutionPolicy;
}
/**
 * Control strategies
 */
export declare enum ControlStrategy {
    OPPORTUNISTIC = "opportunistic",
    DIRECTED = "directed",
    HIERARCHICAL = "hierarchical",
    HYBRID = "hybrid"
}
/**
 * Scheduling policies
 */
export declare enum SchedulingPolicy {
    PRIORITY_BASED = "priority",
    ROUND_ROBIN = "round-robin",
    RANDOM = "random",
    DEADLINE_DRIVEN = "deadline"
}
/**
 * Conflict resolution policies
 */
export declare enum ConflictResolutionPolicy {
    FIRST_WRITE_WINS = "first-write",
    LAST_WRITE_WINS = "last-write",
    VOTING = "voting",
    CONSENSUS = "consensus",
    MERGE = "merge"
}
/**
 * Blackboard data
 */
export interface BlackboardData {
    /** Facts */
    facts: Map<string, Fact>;
    /** Hypotheses */
    hypotheses: Map<string, Hypothesis>;
    /** Constraints */
    constraints: Map<string, Constraint>;
    /** Goals */
    goals: Map<string, Goal>;
}
/**
 * Fact
 */
export interface Fact {
    /** Fact ID */
    id: string;
    /** Fact type */
    type: string;
    /** Fact value */
    value: any;
    /** Confidence level */
    confidence: number;
    /** Source */
    source: string;
    /** Timestamp */
    timestamp: number;
}
/**
 * Hypothesis
 */
export interface Hypothesis {
    /** Hypothesis ID */
    id: string;
    /** Hypothesis statement */
    statement: string;
    /** Supporting evidence */
    evidence: string[];
    /** Confidence score */
    confidence: number;
    /** Status */
    status: 'proposed' | 'testing' | 'confirmed' | 'rejected';
}
/**
 * Constraint
 */
export interface Constraint {
    /** Constraint ID */
    id: string;
    /** Constraint type */
    type: string;
    /** Constraint expression */
    expression: string;
    /** Is hard constraint */
    isHard: boolean;
    /** Violation penalty */
    violationPenalty?: number;
}
/**
 * Goal
 */
export interface Goal {
    /** Goal ID */
    id: string;
    /** Goal description */
    description: string;
    /** Goal priority */
    priority: number;
    /** Achievement status */
    status: 'pending' | 'active' | 'achieved' | 'failed';
    /** Progress */
    progress: number;
}
/**
 * Message routing
 */
export interface MessageRouting {
    /** Routing strategy */
    strategy: RoutingStrategy;
    /** Routing table */
    routingTable: Map<string, RoutingEntry>;
    /** Message queues */
    queues: Map<string, MessageQueue>;
    /** Routing metrics */
    metrics: RoutingMetrics;
}
/**
 * Routing strategies
 */
export declare enum RoutingStrategy {
    DIRECT = "direct",
    BROADCAST = "broadcast",
    MULTICAST = "multicast",
    ANYCAST = "anycast",
    CONTENT_BASED = "content-based"
}
/**
 * Routing entry
 */
export interface RoutingEntry {
    /** Destination agent */
    destination: string;
    /** Next hop */
    nextHop: string;
    /** Route cost */
    cost: number;
    /** Route priority */
    priority: number;
    /** Route state */
    state: 'active' | 'backup' | 'failed';
}
/**
 * Message queue
 */
export interface MessageQueue {
    /** Queue ID */
    id: string;
    /** Queue size */
    size: number;
    /** Maximum size */
    maxSize: number;
    /** Messages */
    messages: QueuedMessage[];
    /** Processing rate */
    processingRate: number;
}
/**
 * Queued message
 */
export interface QueuedMessage {
    /** Message ID */
    id: string;
    /** Source agent */
    source: string;
    /** Destination agent */
    destination: string;
    /** Message priority */
    priority: number;
    /** Enqueue time */
    enqueuedAt: number;
    /** Retry count */
    retryCount: number;
    /** Message payload */
    payload: any;
}
/**
 * Routing metrics
 */
export interface RoutingMetrics {
    /** Messages routed */
    messagesRouted: number;
    /** Average latency */
    avgLatency: number;
    /** Failed routes */
    failedRoutes: number;
    /** Queue overflow count */
    queueOverflows: number;
}
//# sourceMappingURL=coordination.d.ts.map