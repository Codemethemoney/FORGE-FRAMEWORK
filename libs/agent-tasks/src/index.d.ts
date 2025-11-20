/**
 * @fileoverview Task Manager Implementation
 * @module @forge/agent-tasks
 * @version 1.0.0
 *
 * Complete task management system orchestrating all subsystems.
 */
import { Task, TaskId, TaskManager, TaskConfig, TaskStatus, TaskPriority, TaskResult, TaskQuery, HealthStatus, TaskStatistics, TaskReport, TaskEventType, TaskEvent } from './types';
export interface TaskManagerConfig {
    name?: string;
    maxConcurrency?: number;
    defaultPriority?: TaskPriority;
    enablePersistence?: boolean;
    persistenceDir?: string;
    enableMonitoring?: boolean;
    enableScheduling?: boolean;
    queueConfig?: {
        maxSize?: number;
        enablePriority?: boolean;
        deadLetterQueueEnabled?: boolean;
    };
    executorConfig?: {
        timeout?: number;
        retryPolicy?: any;
    };
}
/**
 * Complete task management system
 */
export declare class TaskManagerImpl implements TaskManager {
    private config;
    private factory;
    private queueManager;
    private scheduler;
    private executor;
    private stateMachineManager;
    private taskGraph;
    private monitor;
    private persistence;
    private aggregator;
    private eventEmitter;
    private isRunning;
    private tasks;
    private results;
    constructor(config?: TaskManagerConfig);
    /**
     * Normalize configuration
     */
    private normalizeConfig;
    /**
     * Setup event handlers
     */
    private setupEventHandlers;
    /**
     * Start the task manager
     */
    start(): Promise<void>;
    /**
     * Stop the task manager
     */
    stop(): Promise<void>;
    /**
     * Reset the task manager
     */
    reset(): Promise<void>;
    /**
     * Create a task
     */
    createTask(config: TaskConfig): Promise<Task>;
    /**
     * Submit a task for execution
     */
    submitTask(task: Task): Promise<TaskId>;
    /**
     * Submit multiple tasks
     */
    submitBatch(tasks: Task[]): Promise<TaskId[]>;
    /**
     * Cancel a task
     */
    cancelTask(taskId: TaskId): Promise<boolean>;
    /**
     * Cancel multiple tasks
     */
    cancelBatch(taskIds: TaskId[]): Promise<boolean[]>;
    /**
     * Pause a task
     */
    pauseTask(taskId: TaskId): Promise<boolean>;
    /**
     * Resume a task
     */
    resumeTask(taskId: TaskId): Promise<boolean>;
    /**
     * Get a task
     */
    getTask(taskId: TaskId): Promise<Task | null>;
    /**
     * Get task result
     */
    getTaskResult(taskId: TaskId): Promise<TaskResult | null>;
    /**
     * Get tasks by status
     */
    getTasksByStatus(status: TaskStatus): Promise<Task[]>;
    /**
     * Get tasks by priority
     */
    getTasksByPriority(priority: TaskPriority): Promise<Task[]>;
    /**
     * Search tasks
     */
    searchTasks(query: TaskQuery): Promise<Task[]>;
    /**
     * Get health status
     */
    getHealthStatus(): HealthStatus;
    /**
     * Get statistics
     */
    getStatistics(): TaskStatistics;
    /**
     * Generate report
     */
    generateReport(period?: {
        start: Date;
        end: Date;
    }): Promise<TaskReport>;
    /**
     * Process the queue
     */
    private processQueue;
    /**
     * Execute a task
     */
    private executeTask;
    /**
     * Check task dependencies
     */
    private checkDependencies;
    /**
     * Handle task completion
     */
    private handleTaskCompletion;
    /**
     * Handle task failure
     */
    private handleTaskFailure;
    /**
     * Handle task events
     */
    private handleTaskEvent;
    /**
     * Emit task event
     */
    private emitEvent;
    /**
     * Subscribe to task events
     */
    on(event: TaskEventType | string, listener: (data: TaskEvent) => void): void;
    /**
     * Unsubscribe from task events
     */
    off(event: TaskEventType | string, listener: (data: TaskEvent) => void): void;
}
/**
 * Create a new task manager
 */
export declare function createTaskManager(config?: TaskManagerConfig): TaskManager;
export * from './types';
export { TaskBuilder, DefaultTaskFactory, TaskTemplates } from './definition/task-definition';
export { PriorityTaskQueue, FIFOTaskQueue, QueueManager } from './queue/task-queue';
export { AdvancedTaskScheduler } from './scheduler/task-scheduler';
export { AdvancedTaskExecutor } from './executor/task-executor';
export { TaskStateMachineImpl, StateMachineManager } from './state/task-state-machine';
export { TaskGraphImpl } from './graph/task-graph';
export { AdvancedTaskMonitor } from './monitoring/task-monitor';
export { FileBasedTaskPersistence, InMemoryTaskPersistence } from './persistence/task-persistence';
export { AdvancedTaskAggregator } from './aggregation/task-aggregator';
export * from './errors';
//# sourceMappingURL=index.d.ts.map