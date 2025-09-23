/**
 * @fileoverview Task Management System Type Definitions
 * @module @forge/agent-tasks/types
 * @version 1.0.0
 * 
 * Comprehensive type system for task orchestration, execution, and monitoring.
 * Provides strong typing for all task-related operations with full TypeScript support.
 */

import { EventEmitter } from 'events';

// ============================================================================
// Core Task Types
// ============================================================================

/**
 * Unique identifier for tasks using UUID v4
 */
export type TaskId = string;

/**
 * Task priority levels for queue management
 */
export enum TaskPriority {
  CRITICAL = 0,    // Immediate execution required
  HIGH = 1,        // High priority tasks
  NORMAL = 2,      // Standard priority
  LOW = 3,         // Low priority background tasks
  DEFERRED = 4     // Can be deferred until resources available
}

/**
 * Task execution status
 */
export enum TaskStatus {
  CREATED = 'created',         // Task created but not queued
  QUEUED = 'queued',          // In queue waiting for execution
  SCHEDULED = 'scheduled',     // Scheduled for future execution
  RUNNING = 'running',        // Currently executing
  PAUSED = 'paused',          // Execution paused
  COMPLETED = 'completed',     // Successfully completed
  FAILED = 'failed',          // Failed with error
  CANCELLED = 'cancelled',     // Cancelled by user or system
  RETRYING = 'retrying'       // Retrying after failure
}

/**
 * Task types for different execution patterns
 */
export enum TaskType {
  SEQUENTIAL = 'sequential',   // Must run in sequence
  PARALLEL = 'parallel',       // Can run in parallel
  BATCH = 'batch',            // Batch processing
  PIPELINE = 'pipeline',       // Pipeline execution
  RECURSIVE = 'recursive',     // Recursive decomposition
  COMPOSITE = 'composite'      // Composite of multiple tasks
}

// ============================================================================
// Task Definition Interfaces
// ============================================================================

/**
 * Core task metadata
 */
export interface TaskMetadata {
  id: TaskId;
  name: string;
  description?: string;
  type: TaskType;
  priority: TaskPriority;
  tags?: string[];
  labels?: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  version: string;
}

/**
 * Task execution context
 */
export interface TaskContext {
  correlationId: string;
  parentTaskId?: TaskId;
  agentId?: string;
  environment?: Record<string, any>;
  variables?: Map<string, any>;
  secrets?: Map<string, string>;
  timeout?: number;
  retryPolicy?: RetryPolicy;
}

/**
 * Retry policy configuration
 */
export interface RetryPolicy {
  maxAttempts: number;
  backoffType: 'fixed' | 'exponential' | 'linear';
  initialDelay: number;
  maxDelay?: number;
  backoffMultiplier?: number;
  retryableErrors?: string[];
}

/**
 * Task execution options
 */
export interface TaskOptions {
  async?: boolean;
  timeout?: number;
  retries?: number;
  parallel?: boolean;
  maxConcurrency?: number;
  continueOnError?: boolean;
  rollbackOnFailure?: boolean;
  checkpointEnabled?: boolean;
}

/**
 * Task dependencies configuration
 */
export interface TaskDependencies {
  requires?: TaskId[];         // Tasks that must complete before this
  requiredBy?: TaskId[];       // Tasks that depend on this
  blocks?: TaskId[];           // Tasks blocked by this
  optional?: TaskId[];         // Optional dependencies
  conditional?: ConditionalDependency[];
}

/**
 * Conditional dependency definition
 */
export interface ConditionalDependency {
  taskId: TaskId;
  condition: string;           // Expression to evaluate
  onTrue?: TaskId[];          // Tasks to execute if true
  onFalse?: TaskId[];         // Tasks to execute if false
}

// ============================================================================
// Task Definition
// ============================================================================

/**
 * Complete task definition
 */
export interface Task {
  metadata: TaskMetadata;
  context: TaskContext;
  options: TaskOptions;
  dependencies: TaskDependencies;
  payload: any;                // Task-specific payload
  handler?: TaskHandler;        // Execution handler
  validators?: TaskValidator[]; // Input validators
  transformers?: TaskTransformer[]; // Output transformers
  hooks?: TaskHooks;           // Lifecycle hooks
}

/**
 * Task handler function type
 */
export type TaskHandler = (
  task: Task,
  context: TaskContext
) => Promise<TaskResult>;

/**
 * Task validator function type
 */
export type TaskValidator = (
  task: Task
) => Promise<ValidationResult>;

/**
 * Task transformer function type
 */
export type TaskTransformer = (
  result: TaskResult
) => Promise<TaskResult>;

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors?: ValidationError[];
  warnings?: string[];
}

/**
 * Validation error
 */
export interface ValidationError {
  field: string;
  message: string;
  code?: string;
  severity: 'error' | 'warning' | 'info';
}

// ============================================================================
// Task Lifecycle Hooks
// ============================================================================

/**
 * Task lifecycle hooks
 */
export interface TaskHooks {
  onBeforeCreate?: (task: Task) => Promise<void>;
  onAfterCreate?: (task: Task) => Promise<void>;
  onBeforeQueue?: (task: Task) => Promise<void>;
  onAfterQueue?: (task: Task) => Promise<void>;
  onBeforeExecute?: (task: Task) => Promise<void>;
  onAfterExecute?: (task: Task, result: TaskResult) => Promise<void>;
  onBeforeRetry?: (task: Task, attempt: number) => Promise<void>;
  onAfterRetry?: (task: Task, attempt: number, result: TaskResult) => Promise<void>;
  onError?: (task: Task, error: TaskError) => Promise<void>;
  onCancel?: (task: Task, reason?: string) => Promise<void>;
  onTimeout?: (task: Task) => Promise<void>;
  onComplete?: (task: Task, result: TaskResult) => Promise<void>;
}

// ============================================================================
// Task Execution Results
// ============================================================================

/**
 * Task execution result
 */
export interface TaskResult {
  taskId: TaskId;
  status: TaskStatus;
  data?: any;
  error?: TaskError;
  metrics?: TaskMetrics;
  logs?: TaskLog[];
  artifacts?: TaskArtifact[];
  checkpoint?: TaskCheckpoint;
  startedAt?: Date;
  completedAt?: Date;
  duration?: number;
}

/**
 * Task error information
 */
export interface TaskError {
  code: string;
  message: string;
  details?: any;
  stack?: string;
  retriable?: boolean;
  timestamp: Date;
}

/**
 * Task execution metrics
 */
export interface TaskMetrics {
  cpuUsage?: number;
  memoryUsage?: number;
  diskIO?: number;
  networkIO?: number;
  executionTime: number;
  queueTime?: number;
  retries?: number;
  customMetrics?: Record<string, number>;
}

/**
 * Task log entry
 */
export interface TaskLog {
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  timestamp: Date;
  context?: any;
}

/**
 * Task artifact (generated files, reports, etc.)
 */
export interface TaskArtifact {
  name: string;
  type: string;
  path?: string;
  content?: Buffer | string;
  size?: number;
  checksum?: string;
  metadata?: Record<string, any>;
}

/**
 * Task checkpoint for resumable execution
 */
export interface TaskCheckpoint {
  id: string;
  taskId: TaskId;
  state: any;
  progress: number;
  timestamp: Date;
  resumable: boolean;
}

// ============================================================================
// Task Queue Interfaces
// ============================================================================

/**
 * Task queue interface
 */
export interface TaskQueue {
  name: string;
  size: number;
  maxSize?: number;
  priority: boolean;
  
  enqueue(task: Task): Promise<void>;
  dequeue(): Promise<Task | null>;
  peek(): Promise<Task | null>;
  remove(taskId: TaskId): Promise<boolean>;
  clear(): Promise<void>;
  getSize(): number;
  isEmpty(): boolean;
  isFull(): boolean;
  getTasks(): Task[];
  getPriorityTasks(priority: TaskPriority): Task[];
}

/**
 * Queue statistics
 */
export interface QueueStats {
  totalEnqueued: number;
  totalDequeued: number;
  totalProcessed: number;
  totalFailed: number;
  averageWaitTime: number;
  averageProcessingTime: number;
  currentSize: number;
  maxSizeReached: number;
}

// ============================================================================
// Task Scheduler Interfaces
// ============================================================================

/**
 * Task scheduler interface
 */
export interface TaskScheduler {
  schedule(task: Task, time?: Date): Promise<TaskId>;
  reschedule(taskId: TaskId, time: Date): Promise<boolean>;
  cancel(taskId: TaskId): Promise<boolean>;
  pause(taskId: TaskId): Promise<boolean>;
  resume(taskId: TaskId): Promise<boolean>;
  getScheduledTasks(): Promise<Task[]>;
  getNextTask(): Promise<Task | null>;
}

/**
 * Schedule configuration
 */
export interface ScheduleConfig {
  cron?: string;              // Cron expression
  interval?: number;          // Interval in milliseconds
  startTime?: Date;           // Start time
  endTime?: Date;            // End time
  maxRuns?: number;          // Maximum number of runs
  timezone?: string;         // Timezone
}

// ============================================================================
// Task Executor Interfaces
// ============================================================================

/**
 * Task executor interface
 */
export interface TaskExecutor {
  execute(task: Task): Promise<TaskResult>;
  executeParallel(tasks: Task[], maxConcurrency?: number): Promise<TaskResult[]>;
  executePipeline(tasks: Task[]): Promise<TaskResult>;
  executeBatch(tasks: Task[], batchSize: number): Promise<TaskResult[]>;
  stop(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
}

/**
 * Executor configuration
 */
export interface ExecutorConfig {
  maxConcurrency: number;
  timeout: number;
  retryPolicy: RetryPolicy;
  monitoring: boolean;
  checkpointing: boolean;
  resourceLimits?: ResourceLimits;
}

/**
 * Resource limits for task execution
 */
export interface ResourceLimits {
  maxCpu?: number;           // Maximum CPU percentage
  maxMemory?: number;        // Maximum memory in MB
  maxDisk?: number;          // Maximum disk usage in MB
  maxNetworkBandwidth?: number; // Maximum network bandwidth in Mbps
}

// ============================================================================
// Task Graph Interfaces
// ============================================================================

/**
 * Task graph for dependency management
 */
export interface TaskGraph {
  addTask(task: Task): void;
  removeTask(taskId: TaskId): boolean;
  addDependency(fromId: TaskId, toId: TaskId): void;
  removeDependency(fromId: TaskId, toId: TaskId): boolean;
  getTask(taskId: TaskId): Task | undefined;
  getTasks(): Task[];
  getDependencies(taskId: TaskId): TaskId[];
  getDependents(taskId: TaskId): TaskId[];
  getExecutionOrder(): TaskId[];
  hasCycle(): boolean;
  isAcyclic(): boolean;
  getSubgraph(rootId: TaskId): TaskGraph;
  merge(other: TaskGraph): void;
  clone(): TaskGraph;
}

/**
 * Graph traversal options
 */
export interface TraversalOptions {
  direction: 'forward' | 'backward';
  depth?: number;
  filter?: (task: Task) => boolean;
}

// ============================================================================
// Task State Machine
// ============================================================================

/**
 * Task state machine interface
 */
export interface TaskStateMachine {
  currentState: TaskStatus;
  
  transition(to: TaskStatus): Promise<boolean>;
  canTransition(to: TaskStatus): boolean;
  getValidTransitions(): TaskStatus[];
  onStateChange(callback: StateChangeCallback): void;
  getHistory(): StateTransition[];
}

/**
 * State transition record
 */
export interface StateTransition {
  from: TaskStatus;
  to: TaskStatus;
  timestamp: Date;
  reason?: string;
  triggeredBy?: string;
}

/**
 * State change callback
 */
export type StateChangeCallback = (
  transition: StateTransition
) => void | Promise<void>;

// ============================================================================
// Task Monitoring
// ============================================================================

/**
 * Task monitor interface
 */
export interface TaskMonitor {
  startMonitoring(task: Task): void;
  stopMonitoring(taskId: TaskId): void;
  getMetrics(taskId: TaskId): TaskMetrics | undefined;
  getAllMetrics(): Map<TaskId, TaskMetrics>;
  getHealthStatus(): HealthStatus;
  getPerformanceReport(): PerformanceReport;
}

/**
 * Health status
 */
export interface HealthStatus {
  healthy: boolean;
  activeTasks: number;
  queuedTasks: number;
  failedTasks: number;
  averageLatency: number;
  errorRate: number;
  throughput: number;
}

/**
 * Performance report
 */
export interface PerformanceReport {
  period: {
    start: Date;
    end: Date;
  };
  tasksProcessed: number;
  successRate: number;
  averageExecutionTime: number;
  p50Latency: number;
  p95Latency: number;
  p99Latency: number;
  topErrors: Array<{
    error: string;
    count: number;
  }>;
  resourceUtilization: {
    cpu: number;
    memory: number;
    disk: number;
  };
}

// ============================================================================
// Task Persistence
// ============================================================================

/**
 * Task persistence interface
 */
export interface TaskPersistence {
  save(task: Task): Promise<void>;
  load(taskId: TaskId): Promise<Task | null>;
  update(taskId: TaskId, updates: Partial<Task>): Promise<boolean>;
  delete(taskId: TaskId): Promise<boolean>;
  findByStatus(status: TaskStatus): Promise<Task[]>;
  findByPriority(priority: TaskPriority): Promise<Task[]>;
  findByTags(tags: string[]): Promise<Task[]>;
  search(query: TaskQuery): Promise<Task[]>;
  createBackup(): Promise<string>;
  restoreBackup(backupId: string): Promise<boolean>;
}

/**
 * Task query for searching
 */
export interface TaskQuery {
  status?: TaskStatus | TaskStatus[];
  priority?: TaskPriority | TaskPriority[];
  type?: TaskType | TaskType[];
  tags?: string[];
  createdAfter?: Date;
  createdBefore?: Date;
  namePattern?: string;
  limit?: number;
  offset?: number;
  sortBy?: 'createdAt' | 'updatedAt' | 'priority' | 'name';
  sortOrder?: 'asc' | 'desc';
}

// ============================================================================
// Task Aggregation
// ============================================================================

/**
 * Task aggregator interface
 */
export interface TaskAggregator {
  aggregate(results: TaskResult[]): Promise<AggregatedResult>;
  aggregateByStatus(results: TaskResult[]): Map<TaskStatus, TaskResult[]>;
  aggregateByError(results: TaskResult[]): Map<string, TaskResult[]>;
  calculateStatistics(results: TaskResult[]): TaskStatistics;
  generateReport(results: TaskResult[]): TaskReport;
}

/**
 * Aggregated task result
 */
export interface AggregatedResult {
  totalTasks: number;
  successful: number;
  failed: number;
  cancelled: number;
  averageDuration: number;
  totalDuration: number;
  results: TaskResult[];
  errors: TaskError[];
  summary: Record<string, any>;
}

/**
 * Task statistics
 */
export interface TaskStatistics {
  count: number;
  successRate: number;
  failureRate: number;
  averageDuration: number;
  medianDuration: number;
  minDuration: number;
  maxDuration: number;
  standardDeviation: number;
  throughput: number;
}

/**
 * Task execution report
 */
export interface TaskReport {
  id: string;
  generatedAt: Date;
  period: {
    start: Date;
    end: Date;
  };
  statistics: TaskStatistics;
  tasksByStatus: Record<TaskStatus, number>;
  tasksByPriority: Record<TaskPriority, number>;
  tasksByType: Record<TaskType, number>;
  topErrors: Array<{
    error: string;
    count: number;
    tasks: TaskId[];
  }>;
  performanceMetrics: PerformanceReport;
  recommendations: string[];
}

// ============================================================================
// Event Types
// ============================================================================

/**
 * Task event types
 */
export enum TaskEventType {
  CREATED = 'task:created',
  QUEUED = 'task:queued',
  SCHEDULED = 'task:scheduled',
  STARTED = 'task:started',
  PROGRESS = 'task:progress',
  PAUSED = 'task:paused',
  RESUMED = 'task:resumed',
  COMPLETED = 'task:completed',
  FAILED = 'task:failed',
  CANCELLED = 'task:cancelled',
  RETRYING = 'task:retrying',
  TIMEOUT = 'task:timeout'
}

/**
 * Task event
 */
export interface TaskEvent {
  type: TaskEventType;
  taskId: TaskId;
  timestamp: Date;
  data?: any;
  source?: string;
}

/**
 * Task event emitter
 */
export interface TaskEventEmitter extends EventEmitter {
  emit(event: TaskEventType, data: TaskEvent): boolean;
  on(event: TaskEventType, listener: (data: TaskEvent) => void): this;
  once(event: TaskEventType, listener: (data: TaskEvent) => void): this;
  off(event: TaskEventType, listener: (data: TaskEvent) => void): this;
}

// ============================================================================
// Factory Interfaces
// ============================================================================

/**
 * Task factory for creating tasks
 */
export interface TaskFactory {
  createTask(config: TaskConfig): Task;
  createBatchTasks(configs: TaskConfig[]): Task[];
  createPipelineTasks(configs: TaskConfig[]): Task[];
  createCompositeTask(tasks: Task[]): Task;
  validateConfig(config: TaskConfig): ValidationResult;
}

/**
 * Task configuration for factory
 */
export interface TaskConfig {
  name: string;
  type?: TaskType;
  priority?: TaskPriority;
  handler?: TaskHandler | string;
  payload?: any;
  options?: TaskOptions;
  dependencies?: string[];
  tags?: string[];
  metadata?: Record<string, any>;
}

// ============================================================================
// Export Task Manager Interface
// ============================================================================

/**
 * Complete task manager interface combining all subsystems
 */
export interface TaskManager {
  // Core operations
  createTask(config: TaskConfig): Promise<Task>;
  submitTask(task: Task): Promise<TaskId>;
  cancelTask(taskId: TaskId): Promise<boolean>;
  pauseTask(taskId: TaskId): Promise<boolean>;
  resumeTask(taskId: TaskId): Promise<boolean>;
  getTask(taskId: TaskId): Promise<Task | null>;
  getTaskResult(taskId: TaskId): Promise<TaskResult | null>;
  
  // Batch operations
  submitBatch(tasks: Task[]): Promise<TaskId[]>;
  cancelBatch(taskIds: TaskId[]): Promise<boolean[]>;
  
  // Query operations
  getTasksByStatus(status: TaskStatus): Promise<Task[]>;
  getTasksByPriority(priority: TaskPriority): Promise<Task[]>;
  searchTasks(query: TaskQuery): Promise<Task[]>;
  
  // Monitoring
  getHealthStatus(): HealthStatus;
  getStatistics(): TaskStatistics;
  generateReport(period?: { start: Date; end: Date }): Promise<TaskReport>;
  
  // Lifecycle
  start(): Promise<void>;
  stop(): Promise<void>;
  reset(): Promise<void>;
}

// Export type guards
export function isTask(obj: any): obj is Task {
  return obj && 
    typeof obj === 'object' &&
    'metadata' in obj &&
    'context' in obj &&
    'options' in obj;
}

export function isTaskResult(obj: any): obj is TaskResult {
  return obj &&
    typeof obj === 'object' &&
    'taskId' in obj &&
    'status' in obj;
}

export function isTaskError(obj: any): obj is TaskError {
  return obj &&
    typeof obj === 'object' &&
    'code' in obj &&
    'message' in obj;
}
