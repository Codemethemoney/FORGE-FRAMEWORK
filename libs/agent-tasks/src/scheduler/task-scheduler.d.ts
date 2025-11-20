/**
 * @fileoverview Task Scheduler Implementation
 * @module @forge/agent-tasks/scheduler
 * @version 1.0.0
 *
 * Advanced task scheduling with cron support, dependency resolution,
 * and intelligent scheduling algorithms.
 */
import { Task, TaskId, TaskScheduler, ScheduleConfig, TaskEventType, TaskEvent, TaskGraph } from '../types';
interface ScheduleEntry {
    task: Task;
    scheduledTime: Date;
    config?: ScheduleConfig;
    status: 'pending' | 'running' | 'completed' | 'failed' | 'paused';
    runCount: number;
    lastRun?: Date;
    nextRun?: Date;
    timerId?: NodeJS.Timeout;
}
/**
 * Advanced task scheduler with dependency resolution and cron support
 */
export declare class AdvancedTaskScheduler implements TaskScheduler {
    private scheduleMap;
    private eventEmitter;
    private isRunning;
    private checkInterval;
    private schedulerTickInterval;
    private maxConcurrentTasks;
    private runningTasks;
    private taskGraph;
    constructor(tickInterval?: number, maxConcurrentTasks?: number, taskGraph?: TaskGraph);
    /**
     * Start the scheduler
     */
    start(): void;
    /**
     * Stop the scheduler
     */
    stop(): void;
    /**
     * Schedule a task
     */
    schedule(task: Task, time?: Date): Promise<TaskId>;
    /**
     * Schedule a recurring task
     */
    scheduleRecurring(task: Task, config: ScheduleConfig): Promise<TaskId>;
    /**
     * Reschedule a task
     */
    reschedule(taskId: TaskId, time: Date): Promise<boolean>;
    /**
     * Cancel a scheduled task
     */
    cancel(taskId: TaskId): Promise<boolean>;
    /**
     * Pause a scheduled task
     */
    pause(taskId: TaskId): Promise<boolean>;
    /**
     * Resume a paused task
     */
    resume(taskId: TaskId): Promise<boolean>;
    /**
     * Get all scheduled tasks
     */
    getScheduledTasks(): Promise<Task[]>;
    /**
     * Get the next task to execute
     */
    getNextTask(): Promise<Task | null>;
    /**
     * Get schedule status
     */
    getScheduleStatus(): Map<TaskId, ScheduleEntry>;
    /**
     * Scheduler tick - check for tasks to execute
     */
    private tick;
    /**
     * Check if can execute a task now
     */
    private canExecuteNow;
    /**
     * Execute a task
     */
    private executeTask;
    /**
     * Execute a recurring task
     */
    private executeRecurringTask;
    /**
     * Check task dependencies
     */
    private checkDependencies;
    /**
     * Calculate next run time for recurring task
     */
    private calculateNextRun;
    /**
     * Check if recurring task should continue
     */
    private shouldContinueRecurring;
    /**
     * Parse cron expression (simplified implementation)
     */
    private parseCronExpression;
    /**
     * Emit scheduler event
     */
    private emitEvent;
    /**
     * Subscribe to scheduler events
     */
    on(event: TaskEventType, listener: (data: TaskEvent) => void): void;
    /**
     * Unsubscribe from scheduler events
     */
    off(event: TaskEventType, listener: (data: TaskEvent) => void): void;
}
/**
 * Round-robin scheduler
 */
export declare class RoundRobinScheduler {
    private queues;
    private currentQueue;
    private queueOrder;
    constructor();
    addQueue(name: string): void;
    addTask(task: Task, queueName?: string): void;
    getNextTask(): Task | null;
    private moveToNextQueue;
}
/**
 * Weighted fair queue scheduler
 */
export declare class WeightedFairScheduler {
    private queues;
    constructor();
    addQueue(name: string, weight: number): void;
    addTask(task: Task, queueName: string): void;
    getNextTask(): Task | null;
    private resetCredits;
}
export { ScheduleEntry, RoundRobinScheduler, WeightedFairScheduler };
//# sourceMappingURL=task-scheduler.d.ts.map