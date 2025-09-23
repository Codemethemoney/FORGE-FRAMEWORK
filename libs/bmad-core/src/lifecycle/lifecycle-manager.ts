/**
 * B-Mad Task Lifecycle Manager
 * @module bmad-core/lifecycle
 * @description Manages task state transitions and lifecycle events
 */

import { BMadTask, TaskStatus, BMadEventType, ValidationCheckpoint } from '../types/bmad.types';
import { BMadEventBus } from '../events/event-bus';
import { PerformanceMonitor } from '../performance/performance-monitor';
import { StateManager } from '../state/state-manager';
import { BMadError } from '../errors/bmad-errors';

/**
 * Valid state transitions in the task lifecycle
 */
const VALID_TRANSITIONS: Map<TaskStatus, TaskStatus[]> = new Map([
  [TaskStatus.PENDING, [TaskStatus.DECOMPOSING, TaskStatus.CANCELLED]],
  [TaskStatus.DECOMPOSING, [TaskStatus.MAPPED, TaskStatus.FAILED, TaskStatus.CANCELLED]],
  [TaskStatus.MAPPED, [TaskStatus.VALIDATING, TaskStatus.FAILED, TaskStatus.CANCELLED]],
  [TaskStatus.VALIDATING, [TaskStatus.EXECUTING, TaskStatus.FAILED, TaskStatus.CANCELLED]],
  [TaskStatus.EXECUTING, [TaskStatus.ASSEMBLING, TaskStatus.FAILED, TaskStatus.CANCELLED]],
  [TaskStatus.ASSEMBLING, [TaskStatus.DELIVERED, TaskStatus.FAILED, TaskStatus.CANCELLED]],
  [TaskStatus.DELIVERED, []],
  [TaskStatus.FAILED, [TaskStatus.PENDING]], // Allow retry
  [TaskStatus.CANCELLED, []]
]);

/**
 * Task lifecycle manager
 */
export class TaskLifecycleManager {
  private static instance: TaskLifecycleManager;
  private eventBus: BMadEventBus;
  private stateManager: StateManager;
  private performanceMonitor: PerformanceMonitor;
  private transitionHandlers: Map<string, TransitionHandler[]> = new Map();
  private taskMetrics: Map<string, TaskMetrics> = new Map();

  private constructor() {
    this.eventBus = BMadEventBus.getInstance();
    this.stateManager = StateManager.getInstance();
    this.performanceMonitor = PerformanceMonitor.getInstance();
    this.setupDefaultHandlers();
  }

  /**
   * Get singleton instance
   */
  static getInstance(): TaskLifecycleManager {
    if (!TaskLifecycleManager.instance) {
      TaskLifecycleManager.instance = new TaskLifecycleManager();
    }
    return TaskLifecycleManager.instance;
  }

  /**
   * Transition task to new status with validation
   */
  async transitionTask(
    task: BMadTask,
    newStatus: TaskStatus,
    context?: TransitionContext
  ): Promise<BMadTask> {
    const startTime = performance.now();

    try {
      // Validate transition
      if (!this.isValidTransition(task.status, newStatus)) {
        throw new BMadError(
          `Invalid transition from ${task.status} to ${newStatus}`,
          'INVALID_TRANSITION',
          { taskId: task.id, currentStatus: task.status, targetStatus: newStatus }
        );
      }

      // Create transition record
      const transition: StateTransition = {
        taskId: task.id,
        fromStatus: task.status,
        toStatus: newStatus,
        timestamp: Date.now(),
        context
      };

      // Execute pre-transition handlers
      await this.executeHandlers('pre', transition, task);

      // Update task status
      const oldStatus = task.status;
      task.status = newStatus;
      task.metadata.updatedAt = Date.now();

      // Persist state
      await this.stateManager.saveTaskState(task);

      // Track metrics
      this.updateTaskMetrics(task.id, oldStatus, newStatus);

      // Emit lifecycle event
      this.emitLifecycleEvent(task, oldStatus, newStatus, context);

      // Execute post-transition handlers
      await this.executeHandlers('post', transition, task);

      // Record performance
      const duration = performance.now() - startTime;
      this.performanceMonitor.recordMetric('state_transition_ms', duration);

      // Check performance threshold
      if (duration > 5) { // > 5ms threshold
        this.eventBus.emitEvent(
          BMadEventType.PERFORMANCE_DEGRADED,
          'TaskLifecycleManager',
          {
            metric: 'state_transition',
            duration,
            threshold: 5,
            taskId: task.id,
            transition: `${oldStatus} -> ${newStatus}`
          }
        );
      }

      return task;

    } catch (error) {
      // Handle transition failure
      await this.handleTransitionFailure(task, newStatus, error as Error);
      throw error;
    }
  }

  /**
   * Batch transition multiple tasks
   */
  async batchTransition(
    tasks: BMadTask[],
    newStatus: TaskStatus,
    context?: TransitionContext
  ): Promise<TransitionResult[]> {
    const results: TransitionResult[] = [];
    const startTime = performance.now();

    for (const task of tasks) {
      try {
        const updatedTask = await this.transitionTask(task, newStatus, context);
        results.push({
          taskId: task.id,
          success: true,
          task: updatedTask
        });
      } catch (error) {
        results.push({
          taskId: task.id,
          success: false,
          error: error as Error
        });
      }
    }

    const duration = performance.now() - startTime;
    this.performanceMonitor.recordMetric('batch_transition_ms', duration);

    return results;
  }

  /**
   * Register transition handler
   */
  registerHandler(
    phase: 'pre' | 'post',
    fromStatus: TaskStatus,
    toStatus: TaskStatus,
    handler: TransitionHandler
  ): void {
    const key = `${phase}:${fromStatus}:${toStatus}`;
    
    if (!this.transitionHandlers.has(key)) {
      this.transitionHandlers.set(key, []);
    }
    
    this.transitionHandlers.get(key)!.push(handler);
  }

  /**
   * Check if transition is valid
   */
  isValidTransition(from: TaskStatus, to: TaskStatus): boolean {
    const validTransitions = VALID_TRANSITIONS.get(from);
    return validTransitions ? validTransitions.includes(to) : false;
  }

  /**
   * Get task lifecycle metrics
   */
  getTaskMetrics(taskId: string): TaskMetrics | undefined {
    return this.taskMetrics.get(taskId);
  }

  /**
   * Get all valid next states for a task
   */
  getValidNextStates(currentStatus: TaskStatus): TaskStatus[] {
    return VALID_TRANSITIONS.get(currentStatus) || [];
  }

  /**
   * Force transition (bypass validation) - use with caution
   */
  async forceTransition(
    task: BMadTask,
    newStatus: TaskStatus,
    reason: string
  ): Promise<BMadTask> {
    console.warn(`Force transitioning task ${task.id} from ${task.status} to ${newStatus}. Reason: ${reason}`);
    
    const oldStatus = task.status;
    task.status = newStatus;
    task.metadata.updatedAt = Date.now();
    
    await this.stateManager.saveTaskState(task);
    
    this.eventBus.emitEvent(
      BMadEventType.TASK_UPDATED,
      'TaskLifecycleManager',
      {
        forced: true,
        reason,
        oldStatus,
        newStatus
      },
      task.id
    );
    
    return task;
  }

  /**
   * Setup default transition handlers
   */
  private setupDefaultHandlers(): void {
    // Log all transitions
    this.registerHandler('post', TaskStatus.PENDING, TaskStatus.DECOMPOSING, async (transition, task) => {
      console.log(`Task ${task.id} started decomposition`);
    });

    this.registerHandler('post', TaskStatus.DECOMPOSING, TaskStatus.MAPPED, async (transition, task) => {
      console.log(`Task ${task.id} successfully decomposed and mapped`);
    });

    this.registerHandler('post', TaskStatus.VALIDATING, TaskStatus.EXECUTING, async (transition, task) => {
      console.log(`Task ${task.id} passed validation and started execution`);
    });

    this.registerHandler('post', TaskStatus.EXECUTING, TaskStatus.ASSEMBLING, async (transition, task) => {
      console.log(`Task ${task.id} completed execution, starting assembly`);
    });

    this.registerHandler('post', TaskStatus.ASSEMBLING, TaskStatus.DELIVERED, async (transition, task) => {
      console.log(`Task ${task.id} successfully delivered`);
    });

    // Handle failures
    Object.values(TaskStatus).forEach(status => {
      if (status !== TaskStatus.FAILED && status !== TaskStatus.CANCELLED) {
        this.registerHandler('post', status, TaskStatus.FAILED, async (transition, task) => {
          console.error(`Task ${task.id} failed during ${status}`, transition.context?.error);
        });
      }
    });
  }

  /**
   * Execute transition handlers
   */
  private async executeHandlers(
    phase: 'pre' | 'post',
    transition: StateTransition,
    task: BMadTask
  ): Promise<void> {
    const key = `${phase}:${transition.fromStatus}:${transition.toStatus}`;
    const handlers = this.transitionHandlers.get(key) || [];
    
    for (const handler of handlers) {
      try {
        await handler(transition, task);
      } catch (error) {
        console.error(`Error in ${phase} transition handler:`, error);
        // Don't fail the transition due to handler errors
      }
    }
  }

  /**
   * Emit lifecycle event
   */
  private emitLifecycleEvent(
    task: BMadTask,
    oldStatus: TaskStatus,
    newStatus: TaskStatus,
    context?: TransitionContext
  ): void {
    const eventTypeMap: Map<TaskStatus, BMadEventType> = new Map([
      [TaskStatus.DECOMPOSING, BMadEventType.TASK_DECOMPOSED],
      [TaskStatus.MAPPED, BMadEventType.TASK_MAPPED],
      [TaskStatus.VALIDATING, BMadEventType.TASK_VALIDATED],
      [TaskStatus.EXECUTING, BMadEventType.TASK_EXECUTING],
      [TaskStatus.DELIVERED, BMadEventType.TASK_COMPLETED],
      [TaskStatus.FAILED, BMadEventType.TASK_FAILED],
      [TaskStatus.CANCELLED, BMadEventType.TASK_CANCELLED]
    ]);

    const eventType = eventTypeMap.get(newStatus) || BMadEventType.TASK_UPDATED;
    
    this.eventBus.emitEvent(
      eventType,
      'TaskLifecycleManager',
      {
        taskId: task.id,
        oldStatus,
        newStatus,
        context
      },
      task.id
    );
  }

  /**
   * Update task metrics
   */
  private updateTaskMetrics(taskId: string, oldStatus: TaskStatus, newStatus: TaskStatus): void {
    if (!this.taskMetrics.has(taskId)) {
      this.taskMetrics.set(taskId, {
        taskId,
        transitions: [],
        totalTransitions: 0,
        failureCount: 0,
        retryCount: 0,
        firstStatusTime: Date.now(),
        lastStatusTime: Date.now(),
        timeInStatus: new Map()
      });
    }
    
    const metrics = this.taskMetrics.get(taskId)!;
    metrics.transitions.push({
      from: oldStatus,
      to: newStatus,
      timestamp: Date.now()
    });
    metrics.totalTransitions++;
    metrics.lastStatusTime = Date.now();
    
    if (newStatus === TaskStatus.FAILED) {
      metrics.failureCount++;
    }
    
    if (oldStatus === TaskStatus.FAILED && newStatus === TaskStatus.PENDING) {
      metrics.retryCount++;
    }
    
    // Track time in status
    const timeInOldStatus = Date.now() - (metrics.lastStatusTime || metrics.firstStatusTime);
    metrics.timeInStatus.set(
      oldStatus,
      (metrics.timeInStatus.get(oldStatus) || 0) + timeInOldStatus
    );
  }

  /**
   * Handle transition failure
   */
  private async handleTransitionFailure(
    task: BMadTask,
    targetStatus: TaskStatus,
    error: Error
  ): Promise<void> {
    this.eventBus.emitEvent(
      BMadEventType.ERROR_OCCURRED,
      'TaskLifecycleManager',
      {
        error: error.message,
        taskId: task.id,
        currentStatus: task.status,
        targetStatus,
        stack: error.stack
      },
      task.id
    );
    
    // Update task metrics
    if (this.taskMetrics.has(task.id)) {
      const metrics = this.taskMetrics.get(task.id)!;
      metrics.failureCount++;
    }
  }
}

/**
 * Transition context
 */
export interface TransitionContext {
  reason?: string;
  triggeredBy?: string;
  validation?: ValidationCheckpoint;
  error?: Error;
  metadata?: Record<string, any>;
}

/**
 * State transition record
 */
export interface StateTransition {
  taskId: string;
  fromStatus: TaskStatus;
  toStatus: TaskStatus;
  timestamp: number;
  context?: TransitionContext;
}

/**
 * Transition handler function
 */
export type TransitionHandler = (transition: StateTransition, task: BMadTask) => Promise<void>;

/**
 * Transition result
 */
export interface TransitionResult {
  taskId: string;
  success: boolean;
  task?: BMadTask;
  error?: Error;
}

/**
 * Task metrics
 */
export interface TaskMetrics {
  taskId: string;
  transitions: Array<{ from: TaskStatus; to: TaskStatus; timestamp: number }>;
  totalTransitions: number;
  failureCount: number;
  retryCount: number;
  firstStatusTime: number;
  lastStatusTime: number;
  timeInStatus: Map<TaskStatus, number>;
}