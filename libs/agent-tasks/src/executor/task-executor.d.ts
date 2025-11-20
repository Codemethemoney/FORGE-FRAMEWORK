/**
 * @fileoverview Task Executor Implementation
 * @module @forge/agent-tasks/executor
 * @version 1.0.0
 *
 * High-performance task execution engine with parallelization,
 * resource management, and comprehensive error handling.
 */
import { Task, TaskExecutor, TaskResult, TaskMetrics, TaskEventType, TaskEvent, ExecutorConfig, ResourceLimits, TaskCheckpoint } from '../types';
interface ExecutionContext {
    task: Task;
    startTime: Date;
    attempt: number;
    checkpoint?: TaskCheckpoint;
    metrics: TaskMetrics;
    abortController: AbortController;
}
/**
 * High-performance task executor with advanced execution strategies
 */
export declare class AdvancedTaskExecutor implements TaskExecutor {
    private config;
    private eventEmitter;
    private executionContexts;
    private activeExecutions;
    private isPaused;
    private isStopped;
    private workerPool;
    private resourceMonitor;
    constructor(config?: Partial<ExecutorConfig>);
    /**
     * Execute a single task
     */
    execute(task: Task): Promise<TaskResult>;
    /**
     * Execute multiple tasks in parallel
     */
    executeParallel(tasks: Task[], maxConcurrency?: number): Promise<TaskResult[]>;
    /**
     * Execute tasks in a pipeline
     */
    executePipeline(tasks: Task[]): Promise<TaskResult>;
    /**
     * Execute tasks in batches
     */
    executeBatch(tasks: Task[], batchSize: number): Promise<TaskResult[]>;
    /**
     * Stop the executor
     */
    stop(): Promise<void>;
    /**
     * Pause the executor
     */
    pause(): Promise<void>;
    /**
     * Resume the executor
     */
    resume(): Promise<void>;
    /**
     * Execute task with retry logic
     */
    private executeWithRetry;
    /**
     * Execute the actual task
     */
    private executeTask;
    /**
     * Wait for available execution slot
     */
    private waitForSlot;
    /**
     * Wait for resume if paused
     */
    private waitForResume;
    /**
     * Check if error is retryable
     */
    private isRetryableError;
    /**
     * Calculate backoff delay
     */
    private calculateBackoffDelay;
    /**
     * Create task error from any error
     */
    private createTaskError;
    /**
     * Emit executor event
     */
    private emitEvent;
    /**
     * Subscribe to executor events
     */
    on(event: TaskEventType, listener: (data: TaskEvent) => void): void;
    /**
     * Unsubscribe from executor events
     */
    off(event: TaskEventType, listener: (data: TaskEvent) => void): void;
}
/**
 * Monitors resource usage and enforces limits
 */
declare class ResourceMonitor {
    private limits?;
    private currentUsage;
    constructor(limits?: ResourceLimits);
    /**
     * Check if resource limits are exceeded
     */
    checkLimits(): Promise<void>;
    /**
     * Start resource monitoring
     */
    private startMonitoring;
    /**
     * Update current resource usage
     */
    private updateUsage;
    /**
     * Calculate CPU percentage
     */
    private calculateCpuPercentage;
}
export { ExecutionContext, ResourceMonitor };
//# sourceMappingURL=task-executor.d.ts.map