/**
 * @fileoverview Task Manager Implementation
 * @module @forge/agent-tasks
 * @version 1.0.0
 * 
 * Complete task management system orchestrating all subsystems.
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import {
  Task,
  TaskId,
  TaskManager,
  TaskConfig,
  TaskStatus,
  TaskPriority,
  TaskResult,
  TaskQuery,
  HealthStatus,
  TaskStatistics,
  TaskReport,
  TaskEventType,
  TaskEvent
} from './types';

// Import all subsystems
import { DefaultTaskFactory } from './definition/task-definition';
import { PriorityTaskQueue, QueueManager } from './queue/task-queue';
import { AdvancedTaskScheduler } from './scheduler/task-scheduler';
import { AdvancedTaskExecutor } from './executor/task-executor';
import { TaskStateMachineImpl, StateMachineManager } from './state/task-state-machine';
import { TaskGraphImpl } from './graph/task-graph';
import { AdvancedTaskMonitor } from './monitoring/task-monitor';
import { FileBasedTaskPersistence } from './persistence/task-persistence';
import { AdvancedTaskAggregator } from './aggregation/task-aggregator';
import { TaskManagementError, TaskNotFoundError } from './errors';

// ============================================================================
// Task Manager Configuration
// ============================================================================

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

// ============================================================================
// Task Manager Implementation
// ============================================================================

/**
 * Complete task management system
 */
export class TaskManagerImpl implements TaskManager {
  private config: Required<TaskManagerConfig>;
  private factory: DefaultTaskFactory;
  private queueManager: QueueManager;
  private scheduler: AdvancedTaskScheduler;
  private executor: AdvancedTaskExecutor;
  private stateMachineManager: StateMachineManager;
  private taskGraph: TaskGraphImpl;
  private monitor: AdvancedTaskMonitor;
  private persistence: FileBasedTaskPersistence | null;
  private aggregator: AdvancedTaskAggregator;
  private eventEmitter: EventEmitter;
  private isRunning: boolean;
  private tasks: Map<TaskId, Task>;
  private results: Map<TaskId, TaskResult>;

  constructor(config?: TaskManagerConfig) {
    this.config = this.normalizeConfig(config);
    this.eventEmitter = new EventEmitter();
    this.isRunning = false;
    this.tasks = new Map();
    this.results = new Map();

    // Initialize subsystems
    this.factory = new DefaultTaskFactory();
    this.queueManager = new QueueManager('main');
    this.taskGraph = new TaskGraphImpl();
    this.scheduler = new AdvancedTaskScheduler(1000, this.config.maxConcurrency, this.taskGraph);
    this.executor = new AdvancedTaskExecutor(this.config.executorConfig);
    this.stateMachineManager = new StateMachineManager();
    this.monitor = new AdvancedTaskMonitor();
    this.aggregator = new AdvancedTaskAggregator();
    
    // Initialize persistence if enabled
    this.persistence = this.config.enablePersistence
      ? new FileBasedTaskPersistence({ dataDir: this.config.persistenceDir })
      : null;

    // Setup event handlers
    this.setupEventHandlers();
  }

  /**
   * Normalize configuration
   */
  private normalizeConfig(config?: TaskManagerConfig): Required<TaskManagerConfig> {
    return {
      name: config?.name || 'TaskManager',
      maxConcurrency: config?.maxConcurrency || 10,
      defaultPriority: config?.defaultPriority || TaskPriority.NORMAL,
      enablePersistence: config?.enablePersistence ?? false,
      persistenceDir: config?.persistenceDir || './data/tasks',
      enableMonitoring: config?.enableMonitoring ?? true,
      enableScheduling: config?.enableScheduling ?? true,
      queueConfig: {
        maxSize: config?.queueConfig?.maxSize || 10000,
        enablePriority: config?.queueConfig?.enablePriority ?? true,
        deadLetterQueueEnabled: config?.queueConfig?.deadLetterQueueEnabled ?? true
      },
      executorConfig: {
        timeout: config?.executorConfig?.timeout || 30000,
        retryPolicy: config?.executorConfig?.retryPolicy || {
          maxAttempts: 3,
          backoffType: 'exponential',
          initialDelay: 1000
        }
      }
    };
  }

  /**
   * Setup event handlers
   */
  private setupEventHandlers(): void {
    // Queue events
    const queue = this.queueManager.getQueue();
    if ('on' in queue) {
      (queue as any).on(TaskEventType.QUEUED, (event: TaskEvent) => {
        this.handleTaskEvent(event);
      });
    }

    // Executor events
    this.executor.on(TaskEventType.STARTED, (event: TaskEvent) => {
      this.handleTaskEvent(event);
      if (this.config.enableMonitoring) {
        const task = this.tasks.get(event.taskId);
        if (task) {
          this.monitor.startMonitoring(task);
        }
      }
    });

    this.executor.on(TaskEventType.COMPLETED, (event: TaskEvent) => {
      this.handleTaskEvent(event);
      this.handleTaskCompletion(event.taskId, event.data as TaskResult);
    });

    this.executor.on(TaskEventType.FAILED, (event: TaskEvent) => {
      this.handleTaskEvent(event);
      this.handleTaskFailure(event.taskId, event.data as TaskResult);
    });

    // State machine events
    this.stateMachineManager.onStateChange(({ taskId, transition }) => {
      this.emitEvent(TaskEventType.STARTED, taskId, { transition });
    });

    // Monitor alerts
    if (this.config.enableMonitoring) {
      this.monitor.on('alert', (alert: any) => {
        console.warn('Task alert:', alert);
      });
    }
  }

  /**
   * Start the task manager
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    // Initialize persistence
    if (this.persistence) {
      await this.persistence.initialize();
      
      // Load existing tasks
      const savedTasks = await this.persistence.search({
        status: [
          TaskStatus.CREATED,
          TaskStatus.QUEUED,
          TaskStatus.SCHEDULED,
          TaskStatus.RUNNING,
          TaskStatus.PAUSED
        ]
      });

      for (const task of savedTasks) {
        this.tasks.set(task.metadata.id, task);
        this.taskGraph.addTask(task);
        this.stateMachineManager.createStateMachine(task.metadata.id);
      }
    }

    // Start scheduler
    if (this.config.enableScheduling) {
      this.scheduler.start();
    }

    this.isRunning = true;
    this.processQueue();

    console.log(`Task Manager '${this.config.name}' started`);
  }

  /**
   * Stop the task manager
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;

    // Stop scheduler
    if (this.config.enableScheduling) {
      this.scheduler.stop();
    }

    // Stop executor
    await this.executor.stop();

    // Save state if persistence is enabled
    if (this.persistence) {
      for (const task of this.tasks.values()) {
        await this.persistence.save(task);
      }
    }

    console.log(`Task Manager '${this.config.name}' stopped`);
  }

  /**
   * Reset the task manager
   */
  async reset(): Promise<void> {
    await this.stop();
    
    // Clear all data
    this.tasks.clear();
    this.results.clear();
    this.taskGraph = new TaskGraphImpl();
    this.stateMachineManager.clear();
    
    if (this.persistence) {
      await this.persistence.clear();
    }

    // Clear queues
    await this.queueManager.getQueue().clear();

    await this.start();
  }

  /**
   * Create a task
   */
  async createTask(config: TaskConfig): Promise<Task> {
    // Validate configuration
    const validation = await this.factory.validateConfig(config);
    if (!validation.valid) {
      throw new TaskManagementError(
        `Invalid task configuration: ${validation.errors?.map(e => e.message).join(', ')}`,
        'VALIDATION_ERROR'
      );
    }

    // Create task
    const task = this.factory.createTask(config);
    
    // Store task
    this.tasks.set(task.metadata.id, task);
    
    // Add to graph
    this.taskGraph.addTask(task);
    
    // Create state machine
    this.stateMachineManager.createStateMachine(task.metadata.id);
    
    // Save if persistence is enabled
    if (this.persistence) {
      await this.persistence.save(task);
    }

    // Emit event
    this.emitEvent(TaskEventType.CREATED, task.metadata.id);

    return task;
  }

  /**
   * Submit a task for execution
   */
  async submitTask(task: Task): Promise<TaskId> {
    // Validate task
    if (task.validators) {
      for (const validator of task.validators) {
        const validation = await validator(task);
        if (!validation.valid) {
          throw new TaskValidationError(
            `Task validation failed: ${validation.errors?.map(e => e.message).join(', ')}`,
            validation.errors
          );
        }
      }
    }

    // Store task
    this.tasks.set(task.metadata.id, task);
    
    // Add to graph
    if (!this.taskGraph.getTask(task.metadata.id)) {
      this.taskGraph.addTask(task);
    }
    
    // Create state machine
    if (!this.stateMachineManager.getStateMachine(task.metadata.id)) {
      this.stateMachineManager.createStateMachine(task.metadata.id);
    }

    // Check dependencies
    const canExecute = await this.checkDependencies(task);
    
    if (canExecute) {
      // Add to queue
      await this.queueManager.getQueue().enqueue(task);
      
      // Update state
      const stateMachine = this.stateMachineManager.getStateMachine(task.metadata.id);
      await stateMachine?.transition(TaskStatus.QUEUED);
    } else {
      // Schedule for later
      if (this.config.enableScheduling) {
        await this.scheduler.schedule(task);
        
        // Update state
        const stateMachine = this.stateMachineManager.getStateMachine(task.metadata.id);
        await stateMachine?.transition(TaskStatus.SCHEDULED);
      }
    }

    // Save if persistence is enabled
    if (this.persistence) {
      await this.persistence.save(task);
    }

    return task.metadata.id;
  }

  /**
   * Submit multiple tasks
   */
  async submitBatch(tasks: Task[]): Promise<TaskId[]> {
    const ids: TaskId[] = [];
    
    for (const task of tasks) {
      const id = await this.submitTask(task);
      ids.push(id);
    }
    
    return ids;
  }

  /**
   * Cancel a task
   */
  async cancelTask(taskId: TaskId): Promise<boolean> {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new TaskNotFoundError(taskId);
    }

    // Update state
    const stateMachine = this.stateMachineManager.getStateMachine(taskId);
    const transitioned = await stateMachine?.transition(TaskStatus.CANCELLED);
    
    if (!transitioned) {
      return false;
    }

    // Remove from queue
    await this.queueManager.getQueue().remove(taskId);
    
    // Cancel in scheduler
    if (this.config.enableScheduling) {
      await this.scheduler.cancel(taskId);
    }

    // Stop monitoring
    if (this.config.enableMonitoring) {
      this.monitor.stopMonitoring(taskId);
    }

    // Save if persistence is enabled
    if (this.persistence) {
      await this.persistence.update(taskId, { 
        metadata: { 
          ...task.metadata,
          status: TaskStatus.CANCELLED 
        } 
      });
    }

    // Emit event
    this.emitEvent(TaskEventType.CANCELLED, taskId);

    return true;
  }

  /**
   * Cancel multiple tasks
   */
  async cancelBatch(taskIds: TaskId[]): Promise<boolean[]> {
    const results: boolean[] = [];
    
    for (const taskId of taskIds) {
      try {
        const result = await this.cancelTask(taskId);
        results.push(result);
      } catch {
        results.push(false);
      }
    }
    
    return results;
  }

  /**
   * Pause a task
   */
  async pauseTask(taskId: TaskId): Promise<boolean> {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new TaskNotFoundError(taskId);
    }

    // Update state
    const stateMachine = this.stateMachineManager.getStateMachine(taskId);
    const transitioned = await stateMachine?.transition(TaskStatus.PAUSED);
    
    if (!transitioned) {
      return false;
    }

    // Pause in scheduler
    if (this.config.enableScheduling) {
      await this.scheduler.pause(taskId);
    }

    // Save if persistence is enabled
    if (this.persistence) {
      await this.persistence.update(taskId, { 
        metadata: { 
          ...task.metadata,
          status: TaskStatus.PAUSED 
        } 
      });
    }

    // Emit event
    this.emitEvent(TaskEventType.PAUSED, taskId);

    return true;
  }

  /**
   * Resume a task
   */
  async resumeTask(taskId: TaskId): Promise<boolean> {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new TaskNotFoundError(taskId);
    }

    // Resume in scheduler
    if (this.config.enableScheduling) {
      await this.scheduler.resume(taskId);
    }

    // Update state
    const stateMachine = this.stateMachineManager.getStateMachine(taskId);
    const transitioned = await stateMachine?.transition(TaskStatus.QUEUED);
    
    if (!transitioned) {
      return false;
    }

    // Re-queue task
    await this.queueManager.getQueue().enqueue(task);

    // Save if persistence is enabled
    if (this.persistence) {
      await this.persistence.update(taskId, { 
        metadata: { 
          ...task.metadata,
          status: TaskStatus.QUEUED 
        } 
      });
    }

    // Emit event
    this.emitEvent(TaskEventType.RESUMED, taskId);

    return true;
  }

  /**
   * Get a task
   */
  async getTask(taskId: TaskId): Promise<Task | null> {
    return this.tasks.get(taskId) || null;
  }

  /**
   * Get task result
   */
  async getTaskResult(taskId: TaskId): Promise<TaskResult | null> {
    return this.results.get(taskId) || null;
  }

  /**
   * Get tasks by status
   */
  async getTasksByStatus(status: TaskStatus): Promise<Task[]> {
    if (this.persistence) {
      return await this.persistence.findByStatus(status);
    }
    
    return Array.from(this.tasks.values())
      .filter(task => {
        const stateMachine = this.stateMachineManager.getStateMachine(task.metadata.id);
        return stateMachine?.currentState === status;
      });
  }

  /**
   * Get tasks by priority
   */
  async getTasksByPriority(priority: TaskPriority): Promise<Task[]> {
    if (this.persistence) {
      return await this.persistence.findByPriority(priority);
    }
    
    return Array.from(this.tasks.values())
      .filter(task => task.metadata.priority === priority);
  }

  /**
   * Search tasks
   */
  async searchTasks(query: TaskQuery): Promise<Task[]> {
    if (this.persistence) {
      return await this.persistence.search(query);
    }
    
    // Simple in-memory search
    let tasks = Array.from(this.tasks.values());
    
    if (query.status) {
      const statuses = Array.isArray(query.status) ? query.status : [query.status];
      tasks = tasks.filter(task => {
        const stateMachine = this.stateMachineManager.getStateMachine(task.metadata.id);
        return stateMachine && statuses.includes(stateMachine.currentState);
      });
    }
    
    if (query.priority) {
      const priorities = Array.isArray(query.priority) ? query.priority : [query.priority];
      tasks = tasks.filter(task => priorities.includes(task.metadata.priority));
    }
    
    if (query.limit) {
      tasks = tasks.slice(0, query.limit);
    }
    
    return tasks;
  }

  /**
   * Get health status
   */
  getHealthStatus(): HealthStatus {
    if (!this.config.enableMonitoring) {
      return {
        healthy: true,
        activeTasks: this.tasks.size,
        queuedTasks: this.queueManager.getQueue().getSize(),
        failedTasks: 0,
        averageLatency: 0,
        errorRate: 0,
        throughput: 0
      };
    }
    
    return this.monitor.getHealthStatus();
  }

  /**
   * Get statistics
   */
  getStatistics(): TaskStatistics {
    const results = Array.from(this.results.values());
    return this.aggregator.calculateStatistics(results);
  }

  /**
   * Generate report
   */
  async generateReport(period?: { start: Date; end: Date }): Promise<TaskReport> {
    const results = Array.from(this.results.values());
    
    if (period) {
      const filtered = results.filter(r => {
        if (!r.startedAt || !r.completedAt) return false;
        return r.startedAt >= period.start && r.completedAt <= period.end;
      });
      return this.aggregator.generateReport(filtered);
    }
    
    return this.aggregator.generateReport(results);
  }

  /**
   * Process the queue
   */
  private async processQueue(): Promise<void> {
    while (this.isRunning) {
      try {
        // Get next task from queue
        const task = await this.queueManager.getQueue().dequeue();
        
        if (task) {
          // Update state
          const stateMachine = this.stateMachineManager.getStateMachine(task.metadata.id);
          await stateMachine?.transition(TaskStatus.RUNNING);
          
          // Execute task
          this.executeTask(task);
        }
        
        // Small delay to prevent tight loop
        await new Promise(resolve => setTimeout(resolve, 10));
      } catch (error) {
        console.error('Error processing queue:', error);
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }

  /**
   * Execute a task
   */
  private async executeTask(task: Task): Promise<void> {
    try {
      const result = await this.executor.execute(task);
      this.results.set(task.metadata.id, result);
    } catch (error) {
      console.error(`Task ${task.metadata.id} execution error:`, error);
    }
  }

  /**
   * Check task dependencies
   */
  private async checkDependencies(task: Task): Promise<boolean> {
    if (!task.dependencies.requires || task.dependencies.requires.length === 0) {
      return true;
    }
    
    for (const depId of task.dependencies.requires) {
      const depResult = this.results.get(depId);
      if (!depResult || depResult.status !== TaskStatus.COMPLETED) {
        return false;
      }
    }
    
    return true;
  }

  /**
   * Handle task completion
   */
  private async handleTaskCompletion(taskId: TaskId, result: TaskResult): Promise<void> {
    // Update state
    const stateMachine = this.stateMachineManager.getStateMachine(taskId);
    await stateMachine?.transition(TaskStatus.COMPLETED);
    
    // Stop monitoring
    if (this.config.enableMonitoring) {
      this.monitor.stopMonitoring(taskId);
    }
    
    // Check for dependent tasks
    const dependents = this.taskGraph.getDependents(taskId);
    for (const depId of dependents) {
      const depTask = this.tasks.get(depId);
      if (depTask && await this.checkDependencies(depTask)) {
        await this.queueManager.getQueue().enqueue(depTask);
      }
    }
    
    // Save if persistence is enabled
    if (this.persistence) {
      const task = this.tasks.get(taskId);
      if (task) {
        await this.persistence.update(taskId, {
          metadata: {
            ...task.metadata,
            status: TaskStatus.COMPLETED
          }
        });
      }
    }
  }

  /**
   * Handle task failure
   */
  private async handleTaskFailure(taskId: TaskId, result: TaskResult): Promise<void> {
    // Update state
    const stateMachine = this.stateMachineManager.getStateMachine(taskId);
    await stateMachine?.transition(TaskStatus.FAILED);
    
    // Stop monitoring
    if (this.config.enableMonitoring) {
      this.monitor.stopMonitoring(taskId);
    }
    
    // Save if persistence is enabled
    if (this.persistence) {
      const task = this.tasks.get(taskId);
      if (task) {
        await this.persistence.update(taskId, {
          metadata: {
            ...task.metadata,
            status: TaskStatus.FAILED
          }
        });
      }
    }
  }

  /**
   * Handle task events
   */
  private handleTaskEvent(event: TaskEvent): void {
    // Record event in monitor
    if (this.config.enableMonitoring) {
      this.monitor.recordEvent(event.taskId, event.type, event.data);
    }
    
    // Forward event
    this.eventEmitter.emit(event.type, event);
  }

  /**
   * Emit task event
   */
  private emitEvent(type: TaskEventType, taskId: TaskId, data?: any): void {
    const event: TaskEvent = {
      type,
      taskId,
      timestamp: new Date(),
      data,
      source: 'task-manager'
    };
    
    this.handleTaskEvent(event);
  }

  /**
   * Subscribe to task events
   */
  on(event: TaskEventType | string, listener: (data: TaskEvent) => void): void {
    this.eventEmitter.on(event, listener);
  }

  /**
   * Unsubscribe from task events
   */
  off(event: TaskEventType | string, listener: (data: TaskEvent) => void): void {
    this.eventEmitter.off(event, listener);
  }
}

// ============================================================================
// Export Main Interface
// ============================================================================

/**
 * Create a new task manager
 */
export function createTaskManager(config?: TaskManagerConfig): TaskManager {
  return new TaskManagerImpl(config);
}

// Re-export important types and classes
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

// Validation error import fix
import { TaskValidationError } from './errors';
