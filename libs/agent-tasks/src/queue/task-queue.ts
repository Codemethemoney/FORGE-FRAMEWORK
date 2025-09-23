/**
 * @fileoverview Task Queue Implementation
 * @module @forge/agent-tasks/queue
 * @version 1.0.0
 * 
 * Priority-based task queue with advanced queue management features including
 * dead letter queues, queue statistics, and batch operations.
 */

import { EventEmitter } from 'events';
import {
  Task,
  TaskId,
  TaskQueue,
  TaskPriority,
  TaskStatus,
  QueueStats,
  TaskEventType,
  TaskEvent
} from '../types';

// ============================================================================
// Priority Queue Implementation
// ============================================================================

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
export class PriorityTaskQueue implements TaskQueue {
  public readonly name: string;
  public readonly maxSize: number;
  public readonly priority: boolean = true;
  
  private heap: QueueNode[];
  private taskMap: Map<TaskId, QueueNode>;
  private stats: QueueStats;
  private eventEmitter: EventEmitter;
  private deadLetterQueue: QueueNode[];
  private maxRetries: number;

  constructor(name: string, maxSize = 10000, maxRetries = 3) {
    this.name = name;
    this.maxSize = maxSize;
    this.maxRetries = maxRetries;
    this.heap = [];
    this.taskMap = new Map();
    this.deadLetterQueue = [];
    this.eventEmitter = new EventEmitter();
    this.stats = this.initializeStats();
  }

  /**
   * Initialize queue statistics
   */
  private initializeStats(): QueueStats {
    return {
      totalEnqueued: 0,
      totalDequeued: 0,
      totalProcessed: 0,
      totalFailed: 0,
      averageWaitTime: 0,
      averageProcessingTime: 0,
      currentSize: 0,
      maxSizeReached: 0
    };
  }

  /**
   * Get current queue size
   */
  get size(): number {
    return this.heap.length;
  }

  /**
   * Enqueue a task
   */
  async enqueue(task: Task): Promise<void> {
    if (this.isFull()) {
      throw new Error(`Queue ${this.name} is full (max size: ${this.maxSize})`);
    }

    // Check if task already exists
    if (this.taskMap.has(task.metadata.id)) {
      throw new Error(`Task ${task.metadata.id} already in queue`);
    }

    const node: QueueNode = {
      task,
      priority: this.calculatePriority(task),
      enqueuedAt: new Date(),
      attempts: 0
    };

    // Add to heap
    this.heap.push(node);
    this.taskMap.set(task.metadata.id, node);
    this.bubbleUp(this.heap.length - 1);

    // Update stats
    this.stats.totalEnqueued++;
    this.stats.currentSize = this.heap.length;
    if (this.stats.currentSize > this.stats.maxSizeReached) {
      this.stats.maxSizeReached = this.stats.currentSize;
    }

    // Emit event
    this.emitEvent(TaskEventType.QUEUED, task.metadata.id);
  }

  /**
   * Dequeue the highest priority task
   */
  async dequeue(): Promise<Task | null> {
    if (this.isEmpty()) {
      return null;
    }

    // Get the root (highest priority)
    const node = this.heap[0];

    // Remove from heap
    const last = this.heap.pop()!;
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.bubbleDown(0);
    }

    // Remove from map
    this.taskMap.delete(node.task.metadata.id);

    // Update wait time stats
    const waitTime = Date.now() - node.enqueuedAt.getTime();
    this.updateAverageWaitTime(waitTime);

    // Update stats
    this.stats.totalDequeued++;
    this.stats.currentSize = this.heap.length;

    // Update attempts
    node.attempts++;

    // Check if should go to dead letter queue
    if (node.attempts > this.maxRetries) {
      this.deadLetterQueue.push(node);
      this.stats.totalFailed++;
      this.emitEvent(TaskEventType.FAILED, node.task.metadata.id, {
        reason: 'Max retries exceeded',
        attempts: node.attempts
      });
      return null;
    }

    return node.task;
  }

  /**
   * Peek at the highest priority task without removing it
   */
  async peek(): Promise<Task | null> {
    if (this.isEmpty()) {
      return null;
    }
    return this.heap[0].task;
  }

  /**
   * Remove a specific task from the queue
   */
  async remove(taskId: TaskId): Promise<boolean> {
    const node = this.taskMap.get(taskId);
    if (!node) {
      return false;
    }

    // Find index in heap
    const index = this.heap.indexOf(node);
    if (index === -1) {
      return false;
    }

    // Remove from heap
    const last = this.heap.pop()!;
    if (index !== this.heap.length) {
      this.heap[index] = last;
      this.bubbleUp(index);
      this.bubbleDown(index);
    }

    // Remove from map
    this.taskMap.delete(taskId);

    // Update stats
    this.stats.currentSize = this.heap.length;

    // Emit event
    this.emitEvent(TaskEventType.CANCELLED, taskId);

    return true;
  }

  /**
   * Clear all tasks from the queue
   */
  async clear(): Promise<void> {
    const count = this.heap.length;
    this.heap = [];
    this.taskMap.clear();
    this.stats.currentSize = 0;

    // Emit events for all cleared tasks
    for (let i = 0; i < count; i++) {
      this.emitEvent(TaskEventType.CANCELLED, 'bulk-clear');
    }
  }

  /**
   * Get current queue size
   */
  getSize(): number {
    return this.heap.length;
  }

  /**
   * Check if queue is empty
   */
  isEmpty(): boolean {
    return this.heap.length === 0;
  }

  /**
   * Check if queue is full
   */
  isFull(): boolean {
    return this.heap.length >= this.maxSize;
  }

  /**
   * Get all tasks in the queue
   */
  getTasks(): Task[] {
    return this.heap
      .slice()
      .sort((a, b) => a.priority - b.priority)
      .map(node => node.task);
  }

  /**
   * Get tasks by priority
   */
  getPriorityTasks(priority: TaskPriority): Task[] {
    return this.heap
      .filter(node => node.task.metadata.priority === priority)
      .sort((a, b) => a.enqueuedAt.getTime() - b.enqueuedAt.getTime())
      .map(node => node.task);
  }

  /**
   * Get queue statistics
   */
  getStats(): QueueStats {
    return { ...this.stats };
  }

  /**
   * Get dead letter queue
   */
  getDeadLetterQueue(): Task[] {
    return this.deadLetterQueue.map(node => node.task);
  }

  /**
   * Requeue task from dead letter queue
   */
  async requeueFromDeadLetter(taskId: TaskId): Promise<boolean> {
    const index = this.deadLetterQueue.findIndex(
      node => node.task.metadata.id === taskId
    );

    if (index === -1) {
      return false;
    }

    const node = this.deadLetterQueue.splice(index, 1)[0];
    node.attempts = 0; // Reset attempts
    node.enqueuedAt = new Date();

    // Add back to main queue
    this.heap.push(node);
    this.taskMap.set(taskId, node);
    this.bubbleUp(this.heap.length - 1);

    this.stats.currentSize = this.heap.length;

    return true;
  }

  /**
   * Calculate task priority (lower number = higher priority)
   */
  private calculatePriority(task: Task): number {
    const basePriority = task.metadata.priority;
    const ageFactor = Date.now() - task.metadata.createdAt.getTime();
    
    // Age-based priority boost (older tasks get slight priority boost)
    const ageBoost = Math.min(ageFactor / (1000 * 60 * 60), 1); // Max 1 point boost per hour
    
    return basePriority - ageBoost;
  }

  /**
   * Bubble up operation for heap
   */
  private bubbleUp(index: number): void {
    const node = this.heap[index];

    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      const parent = this.heap[parentIndex];

      if (node.priority >= parent.priority) {
        break;
      }

      this.heap[index] = parent;
      index = parentIndex;
    }

    this.heap[index] = node;
  }

  /**
   * Bubble down operation for heap
   */
  private bubbleDown(index: number): void {
    const node = this.heap[index];
    const length = this.heap.length;

    while (true) {
      const leftIndex = 2 * index + 1;
      const rightIndex = 2 * index + 2;
      let smallestIndex = index;

      if (leftIndex < length && 
          this.heap[leftIndex].priority < this.heap[smallestIndex].priority) {
        smallestIndex = leftIndex;
      }

      if (rightIndex < length && 
          this.heap[rightIndex].priority < this.heap[smallestIndex].priority) {
        smallestIndex = rightIndex;
      }

      if (smallestIndex === index) {
        break;
      }

      this.heap[index] = this.heap[smallestIndex];
      index = smallestIndex;
    }

    this.heap[index] = node;
  }

  /**
   * Update average wait time
   */
  private updateAverageWaitTime(waitTime: number): void {
    const total = this.stats.averageWaitTime * (this.stats.totalDequeued - 1);
    this.stats.averageWaitTime = (total + waitTime) / this.stats.totalDequeued;
  }

  /**
   * Emit queue event
   */
  private emitEvent(type: TaskEventType, taskId: TaskId, data?: any): void {
    const event: TaskEvent = {
      type,
      taskId,
      timestamp: new Date(),
      data,
      source: this.name
    };
    this.eventEmitter.emit(type, event);
  }

  /**
   * Subscribe to queue events
   */
  on(event: TaskEventType, listener: (data: TaskEvent) => void): void {
    this.eventEmitter.on(event, listener);
  }

  /**
   * Unsubscribe from queue events
   */
  off(event: TaskEventType, listener: (data: TaskEvent) => void): void {
    this.eventEmitter.off(event, listener);
  }
}

// ============================================================================
// FIFO Queue Implementation
// ============================================================================

/**
 * First-In-First-Out task queue
 */
export class FIFOTaskQueue implements TaskQueue {
  public readonly name: string;
  public readonly maxSize: number;
  public readonly priority: boolean = false;
  
  private queue: Task[];
  private stats: QueueStats;
  private eventEmitter: EventEmitter;

  constructor(name: string, maxSize = 10000) {
    this.name = name;
    this.maxSize = maxSize;
    this.queue = [];
    this.eventEmitter = new EventEmitter();
    this.stats = {
      totalEnqueued: 0,
      totalDequeued: 0,
      totalProcessed: 0,
      totalFailed: 0,
      averageWaitTime: 0,
      averageProcessingTime: 0,
      currentSize: 0,
      maxSizeReached: 0
    };
  }

  get size(): number {
    return this.queue.length;
  }

  async enqueue(task: Task): Promise<void> {
    if (this.isFull()) {
      throw new Error(`Queue ${this.name} is full`);
    }

    this.queue.push(task);
    this.stats.totalEnqueued++;
    this.stats.currentSize = this.queue.length;

    if (this.stats.currentSize > this.stats.maxSizeReached) {
      this.stats.maxSizeReached = this.stats.currentSize;
    }

    this.emitEvent(TaskEventType.QUEUED, task.metadata.id);
  }

  async dequeue(): Promise<Task | null> {
    if (this.isEmpty()) {
      return null;
    }

    const task = this.queue.shift()!;
    this.stats.totalDequeued++;
    this.stats.currentSize = this.queue.length;

    return task;
  }

  async peek(): Promise<Task | null> {
    return this.queue[0] || null;
  }

  async remove(taskId: TaskId): Promise<boolean> {
    const index = this.queue.findIndex(t => t.metadata.id === taskId);
    if (index === -1) {
      return false;
    }

    this.queue.splice(index, 1);
    this.stats.currentSize = this.queue.length;
    this.emitEvent(TaskEventType.CANCELLED, taskId);

    return true;
  }

  async clear(): Promise<void> {
    const count = this.queue.length;
    this.queue = [];
    this.stats.currentSize = 0;

    for (let i = 0; i < count; i++) {
      this.emitEvent(TaskEventType.CANCELLED, 'bulk-clear');
    }
  }

  getSize(): number {
    return this.queue.length;
  }

  isEmpty(): boolean {
    return this.queue.length === 0;
  }

  isFull(): boolean {
    return this.queue.length >= this.maxSize;
  }

  getTasks(): Task[] {
    return [...this.queue];
  }

  getPriorityTasks(priority: TaskPriority): Task[] {
    return this.queue.filter(t => t.metadata.priority === priority);
  }

  getStats(): QueueStats {
    return { ...this.stats };
  }

  private emitEvent(type: TaskEventType, taskId: TaskId, data?: any): void {
    const event: TaskEvent = {
      type,
      taskId,
      timestamp: new Date(),
      data,
      source: this.name
    };
    this.eventEmitter.emit(type, event);
  }

  on(event: TaskEventType, listener: (data: TaskEvent) => void): void {
    this.eventEmitter.on(event, listener);
  }

  off(event: TaskEventType, listener: (data: TaskEvent) => void): void {
    this.eventEmitter.off(event, listener);
  }
}

// ============================================================================
// Queue Manager
// ============================================================================

/**
 * Manages multiple task queues
 */
export class QueueManager {
  private queues: Map<string, TaskQueue>;
  private defaultQueue: string;

  constructor(defaultQueueName = 'default') {
    this.queues = new Map();
    this.defaultQueue = defaultQueueName;
    
    // Create default queue
    this.createQueue(defaultQueueName, 'priority');
  }

  /**
   * Create a new queue
   */
  createQueue(
    name: string, 
    type: 'priority' | 'fifo' = 'priority',
    maxSize = 10000
  ): TaskQueue {
    if (this.queues.has(name)) {
      throw new Error(`Queue ${name} already exists`);
    }

    const queue = type === 'priority' 
      ? new PriorityTaskQueue(name, maxSize)
      : new FIFOTaskQueue(name, maxSize);

    this.queues.set(name, queue);
    return queue;
  }

  /**
   * Get a queue
   */
  getQueue(name?: string): TaskQueue {
    const queueName = name || this.defaultQueue;
    const queue = this.queues.get(queueName);

    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    return queue;
  }

  /**
   * Delete a queue
   */
  async deleteQueue(name: string): Promise<boolean> {
    if (name === this.defaultQueue) {
      throw new Error('Cannot delete default queue');
    }

    const queue = this.queues.get(name);
    if (!queue) {
      return false;
    }

    await queue.clear();
    this.queues.delete(name);
    return true;
  }

  /**
   * List all queues
   */
  listQueues(): string[] {
    return Array.from(this.queues.keys());
  }

  /**
   * Get statistics for all queues
   */
  getAllStats(): Map<string, QueueStats> {
    const stats = new Map<string, QueueStats>();

    for (const [name, queue] of this.queues) {
      if ('getStats' in queue) {
        stats.set(name, (queue as any).getStats());
      }
    }

    return stats;
  }

  /**
   * Route task to appropriate queue based on priority
   */
  async routeTask(task: Task, queueName?: string): Promise<void> {
    let targetQueue = queueName;

    if (!targetQueue) {
      // Route based on priority
      switch (task.metadata.priority) {
        case TaskPriority.CRITICAL:
        case TaskPriority.HIGH:
          targetQueue = 'high-priority';
          break;
        case TaskPriority.LOW:
        case TaskPriority.DEFERRED:
          targetQueue = 'low-priority';
          break;
        default:
          targetQueue = this.defaultQueue;
      }
    }

    // Create queue if it doesn't exist
    if (!this.queues.has(targetQueue)) {
      this.createQueue(targetQueue);
    }

    const queue = this.getQueue(targetQueue);
    await queue.enqueue(task);
  }

  /**
   * Get next task from any queue (round-robin)
   */
  async getNextTask(): Promise<Task | null> {
    const queues = Array.from(this.queues.values());

    for (const queue of queues) {
      const task = await queue.dequeue();
      if (task) {
        return task;
      }
    }

    return null;
  }

  /**
   * Get total size across all queues
   */
  getTotalSize(): number {
    let total = 0;
    for (const queue of this.queues.values()) {
      total += queue.getSize();
    }
    return total;
  }

  /**
   * Clear all queues
   */
  async clearAll(): Promise<void> {
    for (const queue of this.queues.values()) {
      await queue.clear();
    }
  }
}

// ============================================================================
// Export
// ============================================================================

export {
  QueueNode,
  QueueManager
};
