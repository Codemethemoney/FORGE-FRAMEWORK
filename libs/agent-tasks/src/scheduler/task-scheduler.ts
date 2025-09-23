/**
 * @fileoverview Task Scheduler Implementation
 * @module @forge/agent-tasks/scheduler
 * @version 1.0.0
 * 
 * Advanced task scheduling with cron support, dependency resolution,
 * and intelligent scheduling algorithms.
 */

import { EventEmitter } from 'events';
import {
  Task,
  TaskId,
  TaskScheduler,
  ScheduleConfig,
  TaskStatus,
  TaskEventType,
  TaskEvent,
  TaskGraph
} from '../types';

// ============================================================================
// Schedule Entry
// ============================================================================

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

// ============================================================================
// Task Scheduler Implementation
// ============================================================================

/**
 * Advanced task scheduler with dependency resolution and cron support
 */
export class AdvancedTaskScheduler implements TaskScheduler {
  private scheduleMap: Map<TaskId, ScheduleEntry>;
  private eventEmitter: EventEmitter;
  private isRunning: boolean;
  private checkInterval: NodeJS.Timeout | null;
  private schedulerTickInterval: number;
  private maxConcurrentTasks: number;
  private runningTasks: Set<TaskId>;
  private taskGraph: TaskGraph | null;

  constructor(
    tickInterval = 1000,
    maxConcurrentTasks = 10,
    taskGraph?: TaskGraph
  ) {
    this.scheduleMap = new Map();
    this.eventEmitter = new EventEmitter();
    this.isRunning = false;
    this.checkInterval = null;
    this.schedulerTickInterval = tickInterval;
    this.maxConcurrentTasks = maxConcurrentTasks;
    this.runningTasks = new Set();
    this.taskGraph = taskGraph || null;
  }

  /**
   * Start the scheduler
   */
  start(): void {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    this.checkInterval = setInterval(() => {
      this.tick();
    }, this.schedulerTickInterval);
  }

  /**
   * Stop the scheduler
   */
  stop(): void {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }

    // Clear all timers
    for (const entry of this.scheduleMap.values()) {
      if (entry.timerId) {
        clearTimeout(entry.timerId);
      }
    }
  }

  /**
   * Schedule a task
   */
  async schedule(task: Task, time?: Date): Promise<TaskId> {
    const scheduledTime = time || new Date();

    // Check if task is already scheduled
    if (this.scheduleMap.has(task.metadata.id)) {
      throw new Error(`Task ${task.metadata.id} is already scheduled`);
    }

    // Check dependencies if task graph is available
    if (this.taskGraph && task.dependencies.requires) {
      const canSchedule = await this.checkDependencies(task);
      if (!canSchedule) {
        throw new Error(`Task ${task.metadata.id} has unmet dependencies`);
      }
    }

    const entry: ScheduleEntry = {
      task,
      scheduledTime,
      status: 'pending',
      runCount: 0
    };

    // If scheduled for immediate execution
    if (scheduledTime <= new Date()) {
      entry.status = 'pending';
      this.scheduleMap.set(task.metadata.id, entry);
      
      // Execute immediately if possible
      if (this.canExecuteNow()) {
        await this.executeTask(entry);
      }
    } else {
      // Schedule for future execution
      const delay = scheduledTime.getTime() - Date.now();
      entry.timerId = setTimeout(async () => {
        await this.executeTask(entry);
      }, delay);

      this.scheduleMap.set(task.metadata.id, entry);
    }

    this.emitEvent(TaskEventType.SCHEDULED, task.metadata.id, {
      scheduledTime
    });

    return task.metadata.id;
  }

  /**
   * Schedule a recurring task
   */
  async scheduleRecurring(
    task: Task,
    config: ScheduleConfig
  ): Promise<TaskId> {
    // Validate config
    if (!config.interval && !config.cron) {
      throw new Error('Either interval or cron expression is required');
    }

    const entry: ScheduleEntry = {
      task,
      scheduledTime: config.startTime || new Date(),
      config,
      status: 'pending',
      runCount: 0
    };

    // Calculate next run time
    entry.nextRun = this.calculateNextRun(entry);

    // Schedule first execution
    if (entry.nextRun) {
      const delay = entry.nextRun.getTime() - Date.now();
      
      if (delay > 0) {
        entry.timerId = setTimeout(async () => {
          await this.executeRecurringTask(entry);
        }, delay);
      } else {
        // Execute immediately
        await this.executeRecurringTask(entry);
      }
    }

    this.scheduleMap.set(task.metadata.id, entry);

    this.emitEvent(TaskEventType.SCHEDULED, task.metadata.id, {
      config,
      nextRun: entry.nextRun
    });

    return task.metadata.id;
  }

  /**
   * Reschedule a task
   */
  async reschedule(taskId: TaskId, time: Date): Promise<boolean> {
    const entry = this.scheduleMap.get(taskId);
    if (!entry) {
      return false;
    }

    // Cancel existing timer
    if (entry.timerId) {
      clearTimeout(entry.timerId);
      entry.timerId = undefined;
    }

    // Update scheduled time
    entry.scheduledTime = time;
    entry.status = 'pending';

    // Schedule new execution
    const delay = time.getTime() - Date.now();
    
    if (delay > 0) {
      entry.timerId = setTimeout(async () => {
        await this.executeTask(entry);
      }, delay);
    } else {
      // Execute immediately if possible
      if (this.canExecuteNow()) {
        await this.executeTask(entry);
      }
    }

    this.emitEvent(TaskEventType.SCHEDULED, taskId, {
      rescheduled: true,
      newTime: time
    });

    return true;
  }

  /**
   * Cancel a scheduled task
   */
  async cancel(taskId: TaskId): Promise<boolean> {
    const entry = this.scheduleMap.get(taskId);
    if (!entry) {
      return false;
    }

    // Cancel timer
    if (entry.timerId) {
      clearTimeout(entry.timerId);
    }

    // Remove from running tasks
    this.runningTasks.delete(taskId);

    // Remove from schedule
    this.scheduleMap.delete(taskId);

    this.emitEvent(TaskEventType.CANCELLED, taskId);

    return true;
  }

  /**
   * Pause a scheduled task
   */
  async pause(taskId: TaskId): Promise<boolean> {
    const entry = this.scheduleMap.get(taskId);
    if (!entry || entry.status === 'paused') {
      return false;
    }

    // Cancel timer
    if (entry.timerId) {
      clearTimeout(entry.timerId);
      entry.timerId = undefined;
    }

    entry.status = 'paused';

    this.emitEvent(TaskEventType.PAUSED, taskId);

    return true;
  }

  /**
   * Resume a paused task
   */
  async resume(taskId: TaskId): Promise<boolean> {
    const entry = this.scheduleMap.get(taskId);
    if (!entry || entry.status !== 'paused') {
      return false;
    }

    entry.status = 'pending';

    // Reschedule if needed
    const delay = entry.scheduledTime.getTime() - Date.now();
    
    if (delay > 0) {
      entry.timerId = setTimeout(async () => {
        await this.executeTask(entry);
      }, delay);
    } else {
      // Execute immediately if possible
      if (this.canExecuteNow()) {
        await this.executeTask(entry);
      }
    }

    this.emitEvent(TaskEventType.RESUMED, taskId);

    return true;
  }

  /**
   * Get all scheduled tasks
   */
  async getScheduledTasks(): Promise<Task[]> {
    const tasks: Task[] = [];
    
    for (const entry of this.scheduleMap.values()) {
      if (entry.status === 'pending' || entry.status === 'paused') {
        tasks.push(entry.task);
      }
    }

    return tasks;
  }

  /**
   * Get the next task to execute
   */
  async getNextTask(): Promise<Task | null> {
    let nextEntry: ScheduleEntry | null = null;
    let earliestTime = Infinity;

    for (const entry of this.scheduleMap.values()) {
      if (entry.status === 'pending' && 
          entry.scheduledTime.getTime() < earliestTime) {
        nextEntry = entry;
        earliestTime = entry.scheduledTime.getTime();
      }
    }

    return nextEntry ? nextEntry.task : null;
  }

  /**
   * Get schedule status
   */
  getScheduleStatus(): Map<TaskId, ScheduleEntry> {
    return new Map(this.scheduleMap);
  }

  /**
   * Scheduler tick - check for tasks to execute
   */
  private tick(): void {
    const now = new Date();

    for (const entry of this.scheduleMap.values()) {
      if (entry.status === 'pending' && 
          entry.scheduledTime <= now &&
          !entry.timerId &&
          this.canExecuteNow()) {
        this.executeTask(entry);
      }
    }
  }

  /**
   * Check if can execute a task now
   */
  private canExecuteNow(): boolean {
    return this.runningTasks.size < this.maxConcurrentTasks;
  }

  /**
   * Execute a task
   */
  private async executeTask(entry: ScheduleEntry): Promise<void> {
    const taskId = entry.task.metadata.id;

    // Check if already running
    if (this.runningTasks.has(taskId)) {
      return;
    }

    // Check dependencies
    if (this.taskGraph && entry.task.dependencies.requires) {
      const canExecute = await this.checkDependencies(entry.task);
      if (!canExecute) {
        // Reschedule for later
        const delay = 5000; // Retry after 5 seconds
        entry.scheduledTime = new Date(Date.now() + delay);
        return;
      }
    }

    // Mark as running
    entry.status = 'running';
    entry.lastRun = new Date();
    entry.runCount++;
    this.runningTasks.add(taskId);

    this.emitEvent(TaskEventType.STARTED, taskId);

    try {
      // Execute task handler if present
      if (entry.task.handler) {
        await entry.task.handler(entry.task, entry.task.context);
      }

      // Mark as completed
      entry.status = 'completed';
      this.runningTasks.delete(taskId);

      this.emitEvent(TaskEventType.COMPLETED, taskId);

      // Remove from schedule if not recurring
      if (!entry.config) {
        this.scheduleMap.delete(taskId);
      }
    } catch (error) {
      // Mark as failed
      entry.status = 'failed';
      this.runningTasks.delete(taskId);

      this.emitEvent(TaskEventType.FAILED, taskId, { error });

      // Retry if configured
      if (entry.task.options.retries && 
          entry.runCount <= entry.task.options.retries) {
        // Reschedule with backoff
        const backoff = Math.pow(2, entry.runCount) * 1000;
        entry.scheduledTime = new Date(Date.now() + backoff);
        entry.status = 'pending';
        
        this.emitEvent(TaskEventType.RETRYING, taskId, {
          attempt: entry.runCount,
          nextRetry: entry.scheduledTime
        });
      }
    }
  }

  /**
   * Execute a recurring task
   */
  private async executeRecurringTask(entry: ScheduleEntry): Promise<void> {
    // Execute the task
    await this.executeTask(entry);

    // Check if should continue recurring
    if (entry.config) {
      const shouldContinue = this.shouldContinueRecurring(entry);
      
      if (shouldContinue) {
        // Calculate next run
        entry.nextRun = this.calculateNextRun(entry);
        
        if (entry.nextRun) {
          const delay = entry.nextRun.getTime() - Date.now();
          
          entry.timerId = setTimeout(async () => {
            await this.executeRecurringTask(entry);
          }, Math.max(0, delay));
          
          entry.status = 'pending';
        }
      } else {
        // Remove from schedule
        this.scheduleMap.delete(entry.task.metadata.id);
      }
    }
  }

  /**
   * Check task dependencies
   */
  private async checkDependencies(task: Task): Promise<boolean> {
    if (!this.taskGraph || !task.dependencies.requires) {
      return true;
    }

    for (const depId of task.dependencies.requires) {
      const depTask = this.taskGraph.getTask(depId);
      if (!depTask) {
        continue;
      }

      const depEntry = this.scheduleMap.get(depId);
      if (!depEntry || depEntry.status !== 'completed') {
        return false;
      }
    }

    return true;
  }

  /**
   * Calculate next run time for recurring task
   */
  private calculateNextRun(entry: ScheduleEntry): Date | null {
    if (!entry.config) {
      return null;
    }

    const now = new Date();
    let nextRun: Date;

    if (entry.config.interval) {
      // Simple interval-based scheduling
      nextRun = new Date(
        (entry.lastRun || entry.scheduledTime).getTime() + 
        entry.config.interval
      );
    } else if (entry.config.cron) {
      // Parse cron expression (simplified)
      nextRun = this.parseCronExpression(
        entry.config.cron,
        entry.lastRun || now
      );
    } else {
      return null;
    }

    // Check end time
    if (entry.config.endTime && nextRun > entry.config.endTime) {
      return null;
    }

    return nextRun;
  }

  /**
   * Check if recurring task should continue
   */
  private shouldContinueRecurring(entry: ScheduleEntry): boolean {
    if (!entry.config) {
      return false;
    }

    // Check max runs
    if (entry.config.maxRuns && entry.runCount >= entry.config.maxRuns) {
      return false;
    }

    // Check end time
    if (entry.config.endTime && new Date() > entry.config.endTime) {
      return false;
    }

    return true;
  }

  /**
   * Parse cron expression (simplified implementation)
   */
  private parseCronExpression(cron: string, lastRun: Date): Date {
    // This is a simplified cron parser
    // In production, use a library like node-cron
    const parts = cron.split(' ');
    
    if (parts.length !== 5) {
      throw new Error('Invalid cron expression');
    }

    const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;
    const next = new Date(lastRun);

    // Simple implementation: if all are *, add 1 minute
    if (minute === '*' && hour === '*' && dayOfMonth === '*' && 
        month === '*' && dayOfWeek === '*') {
      next.setMinutes(next.getMinutes() + 1);
    } else {
      // More complex cron parsing would go here
      // For now, default to next day at same time
      next.setDate(next.getDate() + 1);
    }

    return next;
  }

  /**
   * Emit scheduler event
   */
  private emitEvent(type: TaskEventType, taskId: TaskId, data?: any): void {
    const event: TaskEvent = {
      type,
      taskId,
      timestamp: new Date(),
      data,
      source: 'scheduler'
    };
    this.eventEmitter.emit(type, event);
  }

  /**
   * Subscribe to scheduler events
   */
  on(event: TaskEventType, listener: (data: TaskEvent) => void): void {
    this.eventEmitter.on(event, listener);
  }

  /**
   * Unsubscribe from scheduler events
   */
  off(event: TaskEventType, listener: (data: TaskEvent) => void): void {
    this.eventEmitter.off(event, listener);
  }
}

// ============================================================================
// Scheduling Algorithms
// ============================================================================

/**
 * Round-robin scheduler
 */
export class RoundRobinScheduler {
  private queues: Map<string, Task[]>;
  private currentQueue: string;
  private queueOrder: string[];

  constructor() {
    this.queues = new Map();
    this.queueOrder = [];
    this.currentQueue = '';
  }

  addQueue(name: string): void {
    if (!this.queues.has(name)) {
      this.queues.set(name, []);
      this.queueOrder.push(name);
      
      if (!this.currentQueue) {
        this.currentQueue = name;
      }
    }
  }

  addTask(task: Task, queueName?: string): void {
    const queue = queueName || this.currentQueue || 'default';
    
    if (!this.queues.has(queue)) {
      this.addQueue(queue);
    }

    this.queues.get(queue)!.push(task);
  }

  getNextTask(): Task | null {
    if (this.queueOrder.length === 0) {
      return null;
    }

    // Try current queue
    const currentTasks = this.queues.get(this.currentQueue);
    if (currentTasks && currentTasks.length > 0) {
      const task = currentTasks.shift()!;
      this.moveToNextQueue();
      return task;
    }

    // Try other queues
    for (let i = 0; i < this.queueOrder.length; i++) {
      this.moveToNextQueue();
      const tasks = this.queues.get(this.currentQueue);
      
      if (tasks && tasks.length > 0) {
        return tasks.shift()!;
      }
    }

    return null;
  }

  private moveToNextQueue(): void {
    const currentIndex = this.queueOrder.indexOf(this.currentQueue);
    const nextIndex = (currentIndex + 1) % this.queueOrder.length;
    this.currentQueue = this.queueOrder[nextIndex];
  }
}

/**
 * Weighted fair queue scheduler
 */
export class WeightedFairScheduler {
  private queues: Map<string, { tasks: Task[]; weight: number; credits: number }>;

  constructor() {
    this.queues = new Map();
  }

  addQueue(name: string, weight: number): void {
    if (!this.queues.has(name)) {
      this.queues.set(name, {
        tasks: [],
        weight,
        credits: weight
      });
    }
  }

  addTask(task: Task, queueName: string): void {
    const queue = this.queues.get(queueName);
    
    if (!queue) {
      this.addQueue(queueName, 1);
    }

    this.queues.get(queueName)!.tasks.push(task);
  }

  getNextTask(): Task | null {
    // Find queue with most credits and available tasks
    let selectedQueue: string | null = null;
    let maxCredits = 0;

    for (const [name, queue] of this.queues) {
      if (queue.tasks.length > 0 && queue.credits > maxCredits) {
        selectedQueue = name;
        maxCredits = queue.credits;
      }
    }

    if (!selectedQueue) {
      // Reset credits if all queues are empty or have no credits
      this.resetCredits();
      return null;
    }

    const queue = this.queues.get(selectedQueue)!;
    const task = queue.tasks.shift()!;
    
    // Deduct credit
    queue.credits--;
    
    // Reset credits if all are zero
    if (Array.from(this.queues.values()).every(q => q.credits <= 0)) {
      this.resetCredits();
    }

    return task;
  }

  private resetCredits(): void {
    for (const queue of this.queues.values()) {
      queue.credits = queue.weight;
    }
  }
}

// ============================================================================
// Export
// ============================================================================

export {
  ScheduleEntry,
  RoundRobinScheduler,
  WeightedFairScheduler
};
