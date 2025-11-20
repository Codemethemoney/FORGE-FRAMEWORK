/**
 * @fileoverview Task Queue Implementation
 * @module @forge/agent-tasks/queue
 * @version 1.0.0
 *
 * Priority-based task queue with advanced queue management features including
 * dead letter queues, queue statistics, and batch operations.
 */
import { Task, TaskId, TaskQueue, TaskPriority, QueueStats, TaskEventType, TaskEvent } from '../types';
/**
 * Priority queue node
 */
interface QueueNode {
    task: Task;
    priority: number;
    enqueuedAt: Date;
    attempts: number;
}
/**
 * Priority task queue implementation with heap-based priority management
 */
export declare class PriorityTaskQueue implements TaskQueue {
    readonly name: string;
    readonly maxSize: number;
    readonly priority: boolean;
    private heap;
    private taskMap;
    private stats;
    private eventEmitter;
    private deadLetterQueue;
    private maxRetries;
    constructor(name: string, maxSize?: number, maxRetries?: number);
    /**
     * Initialize queue statistics
     */
    private initializeStats;
    /**
     * Get current queue size
     */
    get size(): number;
    /**
     * Enqueue a task
     */
    enqueue(task: Task): Promise<void>;
    /**
     * Dequeue the highest priority task
     */
    dequeue(): Promise<Task | null>;
    /**
     * Peek at the highest priority task without removing it
     */
    peek(): Promise<Task | null>;
    /**
     * Remove a specific task from the queue
     */
    remove(taskId: TaskId): Promise<boolean>;
    /**
     * Clear all tasks from the queue
     */
    clear(): Promise<void>;
    /**
     * Get current queue size
     */
    getSize(): number;
    /**
     * Check if queue is empty
     */
    isEmpty(): boolean;
    /**
     * Check if queue is full
     */
    isFull(): boolean;
    /**
     * Get all tasks in the queue
     */
    getTasks(): Task[];
    /**
     * Get tasks by priority
     */
    getPriorityTasks(priority: TaskPriority): Task[];
    /**
     * Get queue statistics
     */
    getStats(): QueueStats;
    /**
     * Get dead letter queue
     */
    getDeadLetterQueue(): Task[];
    /**
     * Requeue task from dead letter queue
     */
    requeueFromDeadLetter(taskId: TaskId): Promise<boolean>;
    /**
     * Calculate task priority (lower number = higher priority)
     */
    private calculatePriority;
    /**
     * Bubble up operation for heap
     */
    private bubbleUp;
    /**
     * Bubble down operation for heap
     */
    private bubbleDown;
    /**
     * Update average wait time
     */
    private updateAverageWaitTime;
    /**
     * Emit queue event
     */
    private emitEvent;
    /**
     * Subscribe to queue events
     */
    on(event: TaskEventType, listener: (data: TaskEvent) => void): void;
    /**
     * Unsubscribe from queue events
     */
    off(event: TaskEventType, listener: (data: TaskEvent) => void): void;
}
/**
 * First-In-First-Out task queue
 */
export declare class FIFOTaskQueue implements TaskQueue {
    readonly name: string;
    readonly maxSize: number;
    readonly priority: boolean;
    private queue;
    private stats;
    private eventEmitter;
    constructor(name: string, maxSize?: number);
    get size(): number;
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
    getStats(): QueueStats;
    private emitEvent;
    on(event: TaskEventType, listener: (data: TaskEvent) => void): void;
    off(event: TaskEventType, listener: (data: TaskEvent) => void): void;
}
/**
 * Manages multiple task queues
 */
export declare class QueueManager {
    private queues;
    private defaultQueue;
    constructor(defaultQueueName?: string);
    /**
     * Create a new queue
     */
    createQueue(name: string, type?: 'priority' | 'fifo', maxSize?: number): TaskQueue;
    /**
     * Get a queue
     */
    getQueue(name?: string): TaskQueue;
    /**
     * Delete a queue
     */
    deleteQueue(name: string): Promise<boolean>;
    /**
     * List all queues
     */
    listQueues(): string[];
    /**
     * Get statistics for all queues
     */
    getAllStats(): Map<string, QueueStats>;
    /**
     * Route task to appropriate queue based on priority
     */
    routeTask(task: Task, queueName?: string): Promise<void>;
    /**
     * Get next task from any queue (round-robin)
     */
    getNextTask(): Promise<Task | null>;
    /**
     * Get total size across all queues
     */
    getTotalSize(): number;
    /**
     * Clear all queues
     */
    clearAll(): Promise<void>;
}
export { QueueNode, QueueManager };
//# sourceMappingURL=task-queue.d.ts.map