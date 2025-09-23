/**
 * @fileoverview Comprehensive type definitions for the Agent Orchestrator system
 * @module @forge/agent-orchestrator/types
 * @version 1.0.0
 * @license MIT
 */

import type {
  AgentMessage,
  AgentType,
  AgentState,
  BaseAgent,
  MessageType,
  Priority,
} from '@forge/agent-core';

import type {
  Task,
  TaskStatus,
  TaskType,
  TaskContext,
  TaskDependency,
  ExecutionStrategy,
  TaskResult,
  TaskPriority,
} from '@forge/agent-tasks';

// ============================================================================
// Core Orchestrator Types
// ============================================================================

/**
 * Main orchestrator configuration
 */
export interface OrchestratorConfig {
  /** Unique orchestrator instance ID */
  instanceId: string;
  /** Maximum concurrent tasks */
  maxConcurrency: number;
  /** Task timeout in milliseconds */
  taskTimeout: number;
  /** Maximum retry attempts */
  maxRetries: number;
  /** Retry backoff multiplier */
  retryBackoff: number;
  /** Resource allocation strategy */
  allocationStrategy: AllocationStrategy;
  /** Execution planning algorithm */
  planningAlgorithm: PlanningAlgorithm;
  /** Enable performance monitoring */
  enableMonitoring: boolean;
  /** Enable automatic recovery */
  enableAutoRecovery: boolean;
  /** Memory limit in bytes */
  memoryLimit: number;
  /** CPU core allocation */
  cpuCores: number;
  /** Coordination protocol */
  coordinationProtocol: CoordinationProtocol;
  /** Progress update interval in ms */
  progressInterval: number;
  /** Enable task decomposition */
  enableDecomposition: boolean;
  /** Decomposition strategy */
  decompositionStrategy: DecompositionStrategy;
}

// ============================================================================
// Task Decomposition Types
// ============================================================================

/**
 * Decomposition strategy for breaking down complex tasks
 */
export enum DecompositionStrategy {
  BMAD = 'bmad',
  HIERARCHICAL = 'hierarchical',
  FUNCTIONAL = 'functional',
  TEMPORAL = 'temporal',
  DATA_FLOW = 'data-flow',
  HYBRID = 'hybrid',
}

/**
 * Decomposed task structure
 */
export interface DecomposedTask {
  /** Original task ID */
  originalTaskId: string;
  /** Decomposition strategy used */
  strategy: DecompositionStrategy;
  /** Subtasks created from decomposition */
  subtasks: SubTask[];
  /** Dependencies between subtasks */
  dependencies: TaskDependency[];
  /** Estimated total execution time */
  estimatedTime: number;
  /** Required resources */
  requiredResources: ResourceRequirement[];
  /** Decomposition metadata */
  metadata: DecompositionMetadata;
}

/**
 * Subtask created from decomposition
 */
export interface SubTask extends Task {
  /** Parent task ID */
  parentId: string;
  /** Subtask sequence number */
  sequence: number;
  /** Can execute in parallel */
  parallelizable: boolean;
  /** Estimated complexity score */
  complexity: number;
  /** Required agent type */
  requiredAgent: AgentType;
  /** Input from previous subtasks */
  inputs?: Record<string, any>;
  /** Expected output schema */
  outputSchema?: object;
}

/**
 * Decomposition metadata
 */
export interface DecompositionMetadata {
  /** Decomposition timestamp */
  timestamp: number;
  /** Decomposition duration in ms */
  duration: number;
  /** Number of levels in hierarchy */
  levels: number;
  /** Total subtasks created */
  totalSubtasks: number;
  /** Optimization applied */
  optimizations: string[];
  /** Decomposition score */
  score: number;
}

// ============================================================================
// Execution Planning Types
// ============================================================================

/**
 * Planning algorithm for task execution
 */
export enum PlanningAlgorithm {
  CRITICAL_PATH = 'critical-path',
  SHORTEST_JOB_FIRST = 'sjf',
  ROUND_ROBIN = 'round-robin',
  PRIORITY_BASED = 'priority',
  ADAPTIVE = 'adaptive',
  GENETIC = 'genetic',
}

/**
 * Execution plan for a set of tasks
 */
export interface ExecutionPlan {
  /** Plan ID */
  id: string;
  /** Algorithm used for planning */
  algorithm: PlanningAlgorithm;
  /** Ordered execution stages */
  stages: ExecutionStage[];
  /** Total estimated time */
  estimatedTime: number;
  /** Critical path tasks */
  criticalPath: string[];
  /** Resource allocation map */
  resourceAllocation: ResourceAllocationMap;
  /** Optimization metrics */
  optimization: OptimizationMetrics;
  /** Plan constraints */
  constraints: PlanConstraints;
}

/**
 * Execution stage containing parallel tasks
 */
export interface ExecutionStage {
  /** Stage number */
  stageNumber: number;
  /** Tasks to execute in parallel */
  tasks: string[];
  /** Stage dependencies */
  dependencies: string[];
  /** Estimated stage duration */
  estimatedDuration: number;
  /** Required resources */
  requiredResources: ResourceRequirement[];
  /** Stage metadata */
  metadata: StageMetadata;
}

/**
 * Stage metadata
 */
export interface StageMetadata {
  /** Maximum parallelism */
  maxParallelism: number;
  /** Resource utilization percentage */
  resourceUtilization: number;
  /** Risk score */
  riskScore: number;
  /** Bottleneck tasks */
  bottlenecks: string[];
}

/**
 * Plan constraints
 */
export interface PlanConstraints {
  /** Maximum execution time */
  maxExecutionTime?: number;
  /** Maximum memory usage */
  maxMemoryUsage?: number;
  /** Maximum CPU usage */
  maxCpuUsage?: number;
  /** Required completion time */
  deadline?: number;
  /** Priority constraints */
  priorities: PriorityConstraint[];
}

/**
 * Priority constraint
 */
export interface PriorityConstraint {
  /** Task ID */
  taskId: string;
  /** Priority level */
  priority: TaskPriority;
  /** Must complete before */
  mustCompleteBefore?: string[];
}

/**
 * Optimization metrics
 */
export interface OptimizationMetrics {
  /** Makespan (total execution time) */
  makespan: number;
  /** Resource efficiency score */
  resourceEfficiency: number;
  /** Parallelization ratio */
  parallelizationRatio: number;
  /** Load balance score */
  loadBalance: number;
  /** Optimization iterations performed */
  iterations: number;
}

// ============================================================================
// Resource Allocation Types
// ============================================================================

/**
 * Resource allocation strategy
 */
export enum AllocationStrategy {
  BEST_FIT = 'best-fit',
  FIRST_FIT = 'first-fit',
  WORST_FIT = 'worst-fit',
  ROUND_ROBIN = 'round-robin',
  PRIORITY_BASED = 'priority',
  DYNAMIC = 'dynamic',
}

/**
 * Resource requirement specification
 */
export interface ResourceRequirement {
  /** Resource type */
  type: ResourceType;
  /** Amount required */
  amount: number;
  /** Unit of measurement */
  unit: string;
  /** Is this requirement mandatory */
  mandatory: boolean;
  /** Duration needed in ms */
  duration?: number;
}

/**
 * Resource types
 */
export enum ResourceType {
  CPU = 'cpu',
  MEMORY = 'memory',
  DISK = 'disk',
  NETWORK = 'network',
  GPU = 'gpu',
  AGENT = 'agent',
  API_QUOTA = 'api-quota',
}

/**
 * Resource allocation map
 */
export interface ResourceAllocationMap {
  /** Task to resources mapping */
  allocations: Map<string, AllocatedResource[]>;
  /** Total resources allocated */
  totalAllocated: ResourceSummary;
  /** Available resources */
  available: ResourceSummary;
  /** Allocation timestamp */
  timestamp: number;
}

/**
 * Allocated resource
 */
export interface AllocatedResource {
  /** Resource type */
  type: ResourceType;
  /** Amount allocated */
  amount: number;
  /** Allocation start time */
  startTime: number;
  /** Allocation end time */
  endTime?: number;
  /** Agent holding the resource */
  agentId?: string;
  /** Allocation metadata */
  metadata: Record<string, any>;
}

/**
 * Resource summary
 */
export interface ResourceSummary {
  cpu: number;
  memory: number;
  disk: number;
  network: number;
  agents: number;
  custom: Map<string, number>;
}

// ============================================================================
// Agent Coordination Types
// ============================================================================

/**
 * Coordination protocol for agent communication
 */
export enum CoordinationProtocol {
  CENTRALIZED = 'centralized',
  DECENTRALIZED = 'decentralized',
  HIERARCHICAL = 'hierarchical',
  PEER_TO_PEER = 'p2p',
  CONSENSUS = 'consensus',
  CONTRACT_NET = 'contract-net',
}

/**
 * Agent coordination context
 */
export interface CoordinationContext {
  /** Active agents */
  agents: Map<string, AgentInfo>;
  /** Communication channels */
  channels: Map<string, CommunicationChannel>;
  /** Coordination protocol */
  protocol: CoordinationProtocol;
  /** Current leader (if applicable) */
  leader?: string;
  /** Consensus state */
  consensus?: ConsensusState;
  /** Coordination metadata */
  metadata: CoordinationMetadata;
}

/**
 * Agent information
 */
export interface AgentInfo {
  /** Agent ID */
  id: string;
  /** Agent type */
  type: AgentType;
  /** Agent state */
  state: AgentState;
  /** Current workload */
  workload: number;
  /** Capabilities */
  capabilities: string[];
  /** Performance metrics */
  performance: AgentPerformance;
  /** Last heartbeat */
  lastHeartbeat: number;
}

/**
 * Agent performance metrics
 */
export interface AgentPerformance {
  /** Tasks completed */
  tasksCompleted: number;
  /** Tasks failed */
  tasksFailed: number;
  /** Average response time */
  avgResponseTime: number;
  /** Success rate */
  successRate: number;
  /** Current load */
  currentLoad: number;
  /** Memory usage */
  memoryUsage: number;
  /** CPU usage */
  cpuUsage: number;
}

/**
 * Communication channel
 */
export interface CommunicationChannel {
  /** Channel ID */
  id: string;
  /** Channel type */
  type: ChannelType;
  /** Connected agents */
  agents: string[];
  /** Message queue size */
  queueSize: number;
  /** Channel state */
  state: ChannelState;
  /** Channel metrics */
  metrics: ChannelMetrics;
}

/**
 * Channel types
 */
export enum ChannelType {
  BROADCAST = 'broadcast',
  UNICAST = 'unicast',
  MULTICAST = 'multicast',
  REQUEST_RESPONSE = 'request-response',
  PUBSUB = 'pubsub',
}

/**
 * Channel state
 */
export enum ChannelState {
  OPEN = 'open',
  CLOSED = 'closed',
  BLOCKED = 'blocked',
  THROTTLED = 'throttled',
}

/**
 * Channel metrics
 */
export interface ChannelMetrics {
  /** Messages sent */
  messagesSent: number;
  /** Messages received */
  messagesReceived: number;
  /** Average latency */
  avgLatency: number;
  /** Throughput */
  throughput: number;
  /** Error rate */
  errorRate: number;
}

/**
 * Consensus state
 */
export interface ConsensusState {
  /** Current term/epoch */
  term: number;
  /** Leader ID */
  leader: string;
  /** Voting members */
  members: string[];
  /** Current votes */
  votes: Map<string, string>;
  /** Consensus achieved */
  achieved: boolean;
  /** Consensus timestamp */
  timestamp?: number;
}

/**
 * Coordination metadata
 */
export interface CoordinationMetadata {
  /** Protocol version */
  version: string;
  /** Start time */
  startTime: number;
  /** Total coordinations */
  totalCoordinations: number;
  /** Failed coordinations */
  failedCoordinations: number;
  /** Average coordination time */
  avgCoordinationTime: number;
}

// ============================================================================
// Progress Monitoring Types
// ============================================================================

/**
 * Progress monitoring configuration
 */
export interface MonitoringConfig {
  /** Update interval in ms */
  updateInterval: number;
  /** Enable real-time updates */
  realTimeUpdates: boolean;
  /** Metrics to track */
  metrics: MonitoringMetric[];
  /** Alert thresholds */
  alerts: AlertThreshold[];
  /** History retention period */
  historyRetention: number;
}

/**
 * Monitoring metrics
 */
export enum MonitoringMetric {
  TASK_PROGRESS = 'task-progress',
  RESOURCE_USAGE = 'resource-usage',
  ERROR_RATE = 'error-rate',
  THROUGHPUT = 'throughput',
  LATENCY = 'latency',
  QUEUE_SIZE = 'queue-size',
  AGENT_HEALTH = 'agent-health',
}

/**
 * Progress report
 */
export interface ProgressReport {
  /** Report timestamp */
  timestamp: number;
  /** Overall progress percentage */
  overallProgress: number;
  /** Active tasks */
  activeTasks: TaskProgress[];
  /** Completed tasks */
  completedTasks: number;
  /** Failed tasks */
  failedTasks: number;
  /** Resource utilization */
  resourceUtilization: ResourceSummary;
  /** Performance metrics */
  performance: PerformanceMetrics;
  /** Alerts triggered */
  alerts: Alert[];
}

/**
 * Task progress
 */
export interface TaskProgress {
  /** Task ID */
  taskId: string;
  /** Task name */
  taskName: string;
  /** Progress percentage */
  progress: number;
  /** Current status */
  status: TaskStatus;
  /** Assigned agent */
  assignedAgent?: string;
  /** Start time */
  startTime: number;
  /** Estimated completion */
  estimatedCompletion?: number;
  /** Current stage */
  currentStage?: string;
  /** Error message if failed */
  error?: string;
}

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
  /** Tasks per second */
  throughput: number;
  /** Average task duration */
  avgDuration: number;
  /** 95th percentile duration */
  p95Duration: number;
  /** Success rate */
  successRate: number;
  /** Queue wait time */
  queueWaitTime: number;
  /** Resource efficiency */
  resourceEfficiency: number;
}

/**
 * Alert threshold configuration
 */
export interface AlertThreshold {
  /** Metric to monitor */
  metric: MonitoringMetric;
  /** Threshold value */
  threshold: number;
  /** Comparison operator */
  operator: ComparisonOperator;
  /** Alert severity */
  severity: AlertSeverity;
  /** Alert message */
  message: string;
  /** Cooldown period in ms */
  cooldown: number;
}

/**
 * Comparison operators
 */
export enum ComparisonOperator {
  GREATER_THAN = '>',
  LESS_THAN = '<',
  GREATER_THAN_OR_EQUAL = '>=',
  LESS_THAN_OR_EQUAL = '<=',
  EQUAL = '=',
  NOT_EQUAL = '!=',
}

/**
 * Alert severity levels
 */
export enum AlertSeverity {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical',
}

/**
 * Alert instance
 */
export interface Alert {
  /** Alert ID */
  id: string;
  /** Timestamp */
  timestamp: number;
  /** Severity */
  severity: AlertSeverity;
  /** Metric that triggered alert */
  metric: MonitoringMetric;
  /** Current value */
  value: number;
  /** Threshold value */
  threshold: number;
  /** Alert message */
  message: string;
  /** Additional context */
  context?: Record<string, any>;
}

// ============================================================================
// Recovery Types
// ============================================================================

/**
 * Recovery configuration
 */
export interface RecoveryConfig {
  /** Enable automatic recovery */
  autoRecover: boolean;
  /** Recovery strategies to use */
  strategies: RecoveryStrategy[];
  /** Maximum recovery attempts */
  maxAttempts: number;
  /** Recovery timeout */
  timeout: number;
  /** Checkpoint interval */
  checkpointInterval: number;
  /** Rollback on failure */
  rollbackOnFailure: boolean;
}

/**
 * Recovery strategies
 */
export enum RecoveryStrategy {
  RETRY = 'retry',
  ROLLBACK = 'rollback',
  COMPENSATE = 'compensate',
  CHECKPOINT = 'checkpoint',
  CIRCUIT_BREAKER = 'circuit-breaker',
  FAILOVER = 'failover',
  GRACEFUL_DEGRADATION = 'graceful-degradation',
}

/**
 * Recovery context
 */
export interface RecoveryContext {
  /** Failed task */
  failedTask: Task;
  /** Error that caused failure */
  error: Error;
  /** Recovery strategy to use */
  strategy: RecoveryStrategy;
  /** Recovery attempt number */
  attempt: number;
  /** Recovery state */
  state: RecoveryState;
  /** Recovery metadata */
  metadata: RecoveryMetadata;
}

/**
 * Recovery state
 */
export enum RecoveryState {
  PENDING = 'pending',
  IN_PROGRESS = 'in-progress',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
  ROLLED_BACK = 'rolled-back',
}

/**
 * Recovery metadata
 */
export interface RecoveryMetadata {
  /** Recovery start time */
  startTime: number;
  /** Recovery end time */
  endTime?: number;
  /** Actions taken */
  actions: RecoveryAction[];
  /** Checkpoints used */
  checkpoints?: Checkpoint[];
  /** Resources affected */
  affectedResources: string[];
  /** Recovery result */
  result?: RecoveryResult;
}

/**
 * Recovery action
 */
export interface RecoveryAction {
  /** Action type */
  type: string;
  /** Action timestamp */
  timestamp: number;
  /** Action description */
  description: string;
  /** Action result */
  result: 'success' | 'failure';
  /** Action metadata */
  metadata?: Record<string, any>;
}

/**
 * Checkpoint for recovery
 */
export interface Checkpoint {
  /** Checkpoint ID */
  id: string;
  /** Task ID */
  taskId: string;
  /** Checkpoint timestamp */
  timestamp: number;
  /** Task state at checkpoint */
  state: any;
  /** Checkpoint metadata */
  metadata: Record<string, any>;
}

/**
 * Recovery result
 */
export interface RecoveryResult {
  /** Recovery successful */
  success: boolean;
  /** Recovery strategy used */
  strategy: RecoveryStrategy;
  /** Recovery duration */
  duration: number;
  /** Tasks recovered */
  tasksRecovered: string[];
  /** Tasks rolled back */
  tasksRolledBack?: string[];
  /** New execution plan */
  newPlan?: ExecutionPlan;
}

// ============================================================================
// Orchestrator Events
// ============================================================================

/**
 * Orchestrator event types
 */
export enum OrchestratorEvent {
  TASK_RECEIVED = 'task:received',
  TASK_DECOMPOSED = 'task:decomposed',
  PLAN_CREATED = 'plan:created',
  PLAN_OPTIMIZED = 'plan:optimized',
  RESOURCES_ALLOCATED = 'resources:allocated',
  TASK_ASSIGNED = 'task:assigned',
  TASK_STARTED = 'task:started',
  TASK_PROGRESS = 'task:progress',
  TASK_COMPLETED = 'task:completed',
  TASK_FAILED = 'task:failed',
  RECOVERY_STARTED = 'recovery:started',
  RECOVERY_COMPLETED = 'recovery:completed',
  AGENT_CONNECTED = 'agent:connected',
  AGENT_DISCONNECTED = 'agent:disconnected',
  ALERT_TRIGGERED = 'alert:triggered',
  CHECKPOINT_CREATED = 'checkpoint:created',
}

/**
 * Orchestrator event payload
 */
export interface OrchestratorEventPayload {
  /** Event type */
  type: OrchestratorEvent;
  /** Event timestamp */
  timestamp: number;
  /** Event source */
  source: string;
  /** Event data */
  data: any;
  /** Event metadata */
  metadata?: Record<string, any>;
}

// ============================================================================
// Orchestrator State
// ============================================================================

/**
 * Complete orchestrator state
 */
export interface OrchestratorState {
  /** Orchestrator ID */
  id: string;
  /** Current status */
  status: OrchestratorStatus;
  /** Active tasks */
  activeTasks: Map<string, Task>;
  /** Execution plans */
  executionPlans: Map<string, ExecutionPlan>;
  /** Resource allocations */
  resourceAllocations: ResourceAllocationMap;
  /** Agent coordination context */
  coordinationContext: CoordinationContext;
  /** Progress reports */
  progressReports: ProgressReport[];
  /** Recovery contexts */
  recoveryContexts: Map<string, RecoveryContext>;
  /** Performance metrics */
  metrics: PerformanceMetrics;
  /** Orchestrator metadata */
  metadata: OrchestratorMetadata;
}

/**
 * Orchestrator status
 */
export enum OrchestratorStatus {
  INITIALIZING = 'initializing',
  READY = 'ready',
  BUSY = 'busy',
  RECOVERING = 'recovering',
  PAUSED = 'paused',
  SHUTTING_DOWN = 'shutting-down',
  ERROR = 'error',
}

/**
 * Orchestrator metadata
 */
export interface OrchestratorMetadata {
  /** Version */
  version: string;
  /** Start time */
  startTime: number;
  /** Total tasks processed */
  totalTasksProcessed: number;
  /** Total tasks succeeded */
  totalTasksSucceeded: number;
  /** Total tasks failed */
  totalTasksFailed: number;
  /** Average task duration */
  avgTaskDuration: number;
  /** Uptime */
  uptime: number;
}

// ============================================================================
// Export all types
// ============================================================================

export * from './decomposition';
export * from './planning';
export * from './allocation';
export * from './coordination';
export * from './monitoring';
export * from './recovery';
