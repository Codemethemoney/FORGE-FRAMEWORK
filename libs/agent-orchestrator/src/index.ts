/**
 * @fileoverview Main Agent Orchestrator implementation
 * @module @forge/agent-orchestrator
 * @version 1.0.0
 * @license MIT
 */

import type {
  OrchestratorConfig,
  OrchestratorState,
  DecompositionStrategy,
  PlanningAlgorithm,
  AllocationStrategyType,
  CoordinationProtocolType,
  RecoveryStrategyType,
  ExecutionPlan,
  ResourceAllocation,
  CoordinationSession,
  RecoveryResult,
  ProgressReport,
  OrchestratorOptions,
  WorkflowEngine,
  ConflictResolution,
} from './types';
import type { Task, TaskStatus, TaskPriority } from '@forge/agent-tasks';
import type { Agent, AgentType } from '@forge/agent-core';
import { TaskDecomposer } from './decomposition/task-decomposer';
import { ExecutionPlanner } from './planning/execution-planner';
import { ResourceAllocator } from './allocation/resource-allocator';
import { AgentCoordinator } from './coordination/agent-coordinator';
import { ProgressMonitor } from './monitoring/progress-monitor';
import { RecoveryManager } from './recovery/recovery-manager';
import { EventEmitter } from 'events';
import { OrchestratorError, ValidationError, StateError } from './errors';

/**
 * Main Agent Orchestrator class
 */
export class AgentOrchestrator extends EventEmitter {
  private readonly config: OrchestratorConfig;
  private readonly decomposer: TaskDecomposer;
  private readonly planner: ExecutionPlanner;
  private readonly allocator: ResourceAllocator;
  private readonly coordinator: AgentCoordinator;
  private readonly monitor: ProgressMonitor;
  private readonly recovery: RecoveryManager;
  private readonly workflow: WorkflowEngine | null = null;
  private state: OrchestratorState = OrchestratorState.IDLE;
  private readonly activeTasks: Map<string, Task>;
  private readonly executionPlans: Map<string, ExecutionPlan>;
  private readonly sessions: Map<string, CoordinationSession>;
  private isShuttingDown = false;

  constructor(config: Partial<OrchestratorConfig> = {}) {
    super();

    // Initialize configuration
    this.config = this.initializeConfig(config);
    
    // Initialize components
    this.decomposer = new TaskDecomposer(this.config.decomposer);
    this.planner = new ExecutionPlanner(this.config.planner);
    this.allocator = new ResourceAllocator(this.config.allocator);
    this.coordinator = new AgentCoordinator(this.config.coordinator);
    this.monitor = new ProgressMonitor(this.config.monitor);
    this.recovery = new RecoveryManager(this.config.recovery);
    
    // Initialize state
    this.activeTasks = new Map();
    this.executionPlans = new Map();
    this.sessions = new Map();
    
    // Set up event handlers
    this.setupEventHandlers();
    
    // Start monitoring if enabled
    if (this.config.monitor?.realTime) {
      this.monitor.startMonitoring();
    }
    
    this.emit('orchestrator:initialized', { config: this.config });
  }

  /**
   * Initialize configuration with defaults
   */
  private initializeConfig(config: Partial<OrchestratorConfig>): OrchestratorConfig {
    return {
      maxConcurrentTasks: config.maxConcurrentTasks ?? 100,
      taskTimeout: config.taskTimeout ?? 300000,
      enableAutoRecovery: config.enableAutoRecovery ?? true,
      enableMetrics: config.enableMetrics ?? true,
      decomposer: config.decomposer ?? {
        enableBreak: true,
        enableMake: true,
        enableAssemble: true,
        enableDeliver: true,
        maxDepth: 5,
        minTaskSize: 1,
        parallelThreshold: 3,
        optimizationPasses: 3,
      },
      planner: config.planner ?? {
        algorithm: PlanningAlgorithm.CRITICAL_PATH,
        maxIterations: 1000,
        convergenceThreshold: 0.01,
        timeLimit: 5000,
        enableHeuristics: true,
        parallelOptimization: false,
      },
      allocator: config.allocator ?? {
        strategy: AllocationStrategyType.BEST_FIT,
        enablePreemption: false,
        enableOvercommit: false,
        overcommitRatio: 1.2,
        pools: [],
        timeout: 5000,
        retryAttempts: 3,
      },
      coordinator: config.coordinator ?? {
        protocol: CoordinationProtocolType.CENTRALIZED,
        enableConsensus: false,
        heartbeatInterval: 5000,
        responseTimeout: 10000,
        maxAgents: 100,
        enableFaultTolerance: true,
      },
      monitor: config.monitor ?? {
        interval: 5000,
        realTime: false,
        metrics: [],
        alerts: [],
        retentionDays: 7,
        enableAnomalyDetection: false,
      },
      recovery: config.recovery ?? {
        autoRecover: true,
        strategies: [],
        maxAttempts: 3,
        timeout: 30000,
        checkpointInterval: 60000,
        enableRollback: true,
        statePersistence: {
          storageType: 'memory' as any,
          storageOptions: {},
          interval: 60000,
          compression: false,
          encryption: false,
        },
      },
      ...config,
    };
  }

  /**
   * Set up event handlers
   */
  private setupEventHandlers(): void {
    // Handle task failures
    this.on('task:failed', async (task: Task, error: Error) => {
      if (this.config.enableAutoRecovery) {
        try {
          await this.recovery.recover(task, error);
        } catch (recoveryError) {
          this.emit('recovery:failed', task, recoveryError);
        }
      }
    });

    // Handle resource exhaustion
    this.on('resources:exhausted', () => {
      this.emit('alert', {
        type: 'resource-exhaustion',
        severity: 'critical',
        message: 'Resource pool exhausted',
      });
    });

    // Handle agent failures
    this.on('agent:failed', async (agentId: string) => {
      this.emit('alert', {
        type: 'agent-failure',
        severity: 'warning',
        message: `Agent ${agentId} failed`,
      });
    });
  }

  /**
   * Start the orchestrator
   */
  public async start(): Promise<void> {
    if (this.state !== OrchestratorState.IDLE) {
      throw new StateError(
        this.state.toString(),
        OrchestratorState.IDLE,
        'start'
      );
    }

    try {
      this.state = OrchestratorState.STARTING;
      
      // Start monitoring
      this.monitor.startMonitoring();
      
      // Initialize workflow if configured
      if (this.config.workflow) {
        await this.initializeWorkflow();
      }
      
      this.state = OrchestratorState.RUNNING;
      this.emit('orchestrator:started');
    } catch (error) {
      this.state = OrchestratorState.ERROR;
      throw new OrchestratorError(
        `Failed to start orchestrator: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Stop the orchestrator
   */
  public async stop(): Promise<void> {
    if (this.state !== OrchestratorState.RUNNING) {
      return;
    }

    try {
      this.state = OrchestratorState.STOPPING;
      this.isShuttingDown = true;
      
      // Stop monitoring
      this.monitor.stopMonitoring();
      
      // Wait for active tasks to complete
      await this.waitForActiveTasks();
      
      // Clean up resources
      await this.cleanup();
      
      this.state = OrchestratorState.IDLE;
      this.emit('orchestrator:stopped');
    } catch (error) {
      this.state = OrchestratorState.ERROR;
      throw new OrchestratorError(
        `Failed to stop orchestrator: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Execute a task
   */
  public async executeTask(task: Task): Promise<void> {
    if (this.state !== OrchestratorState.RUNNING) {
      throw new StateError(
        this.state.toString(),
        OrchestratorState.RUNNING,
        'executeTask'
      );
    }

    if (this.activeTasks.size >= this.config.maxConcurrentTasks) {
      throw new OrchestratorError('Maximum concurrent tasks reached');
    }

    try {
      // Validate task
      this.validateTask(task);
      
      // Store active task
      this.activeTasks.set(task.id, task);
      
      // Emit task started event
      this.emit('task:started', task);
      
      // Phase 1: Decompose task
      const decomposed = await this.decomposer.decompose(
        task,
        this.config.decomposer?.strategy || DecompositionStrategy.BMAD
      );
      
      // Phase 2: Plan execution
      const plan = await this.planner.createPlan(
        decomposed.subtasks as Task[],
        this.config.planner?.algorithm || PlanningAlgorithm.CRITICAL_PATH
      );
      this.executionPlans.set(task.id, plan);
      
      // Phase 3: Allocate resources
      const allocations: ResourceAllocation[] = [];
      for (const stage of plan.stages) {
        for (const taskId of stage.tasks) {
          const allocation = await this.allocator.allocate({
            id: `alloc-${taskId}`,
            taskId,
            resources: {
              minimum: { cpu: 1, memory: 256 },
              optimal: { cpu: 2, memory: 512 },
              maximum: { cpu: 4, memory: 1024 },
            },
            priority: TaskPriority.MEDIUM,
            duration: stage.estimatedDuration,
          });
          
          if (allocation.success && allocation.allocation) {
            allocations.push(allocation.allocation);
          }
        }
      }
      
      // Phase 4: Coordinate agents
      const agents = await this.getAvailableAgents();
      const session = await this.coordinator.createSession(
        'execution' as any,
        agents.map(a => a.id)
      );
      this.sessions.set(task.id, session);
      
      // Phase 5: Execute plan
      await this.executePlan(plan, session, allocations);
      
      // Phase 6: Complete task
      task.status = TaskStatus.COMPLETED;
      this.activeTasks.delete(task.id);
      
      // Clean up
      await this.cleanupTask(task.id);
      
      // Emit task completed event
      this.emit('task:completed', task);
    } catch (error) {
      task.status = TaskStatus.FAILED;
      this.activeTasks.delete(task.id);
      
      // Emit task failed event
      this.emit('task:failed', task, error);
      
      throw new OrchestratorError(
        `Task execution failed: ${error instanceof Error ? error.message : String(error)}`,
        { taskId: task.id }
      );
    }
  }

  /**
   * Execute multiple tasks
   */
  public async executeTasks(tasks: Task[]): Promise<void> {
    const promises = tasks.map(task => this.executeTask(task));
    await Promise.allSettled(promises);
  }

  /**
   * Register an agent
   */
  public async registerAgent(agent: Agent): Promise<void> {
    await this.coordinator.registerAgent({
      id: agent.id,
      type: agent.type,
      name: agent.name,
      state: agent.state,
      capabilities: agent.capabilities,
      metadata: {
        registeredAt: Date.now(),
        lastHeartbeat: Date.now(),
      },
    });
    
    this.emit('agent:registered', agent.id);
  }

  /**
   * Unregister an agent
   */
  public async unregisterAgent(agentId: string): Promise<void> {
    await this.coordinator.unregisterAgent(agentId);
    this.emit('agent:unregistered', agentId);
  }

  /**
   * Get progress report
   */
  public getProgressReport(): ProgressReport {
    return this.monitor.getProgressReport(this.activeTasks);
  }

  /**
   * Get orchestrator state
   */
  public getState(): OrchestratorState {
    return this.state;
  }

  /**
   * Get active tasks
   */
  public getActiveTasks(): Task[] {
    return Array.from(this.activeTasks.values());
  }

  /**
   * Get execution plan for a task
   */
  public getExecutionPlan(taskId: string): ExecutionPlan | undefined {
    return this.executionPlans.get(taskId);
  }

  /**
   * Create checkpoint for a task
   */
  public async createCheckpoint(taskId: string): Promise<void> {
    const task = this.activeTasks.get(taskId);
    if (!task) {
      throw new OrchestratorError(`Task ${taskId} not found`);
    }

    await this.recovery.createCheckpoint(taskId, {
      status: task.status,
      progress: task.progress || 0,
      data: task.result,
      context: task.context || {},
    });
  }

  /**
   * Rollback task to checkpoint
   */
  public async rollbackTask(taskId: string, checkpointId?: string): Promise<void> {
    await this.recovery.rollback(taskId, checkpointId);
  }

  /**
   * Validate task
   */
  private validateTask(task: Task): void {
    if (!task.id) {
      throw new ValidationError('Task must have an ID');
    }
    if (!task.type) {
      throw new ValidationError('Task must have a type');
    }
    if (!task.name) {
      throw new ValidationError('Task must have a name');
    }
  }

  /**
   * Get available agents
   */
  private async getAvailableAgents(): Promise<Agent[]> {
    const descriptors = this.coordinator.getAgents();
    return descriptors.map(d => ({
      id: d.id,
      type: d.type,
      name: d.name,
      state: d.state,
      capabilities: d.capabilities,
      execute: async () => {},
      initialize: async () => {},
      shutdown: async () => {},
    }));
  }

  /**
   * Execute plan
   */
  private async executePlan(
    plan: ExecutionPlan,
    session: CoordinationSession,
    allocations: ResourceAllocation[]
  ): Promise<void> {
    for (const stage of plan.stages) {
      // Execute tasks in stage (can be parallel)
      const stagePromises = stage.tasks.map(async taskId => {
        // Find allocation for task
        const allocation = allocations.find(a => a.taskId === taskId);
        if (!allocation) {
          throw new OrchestratorError(`No allocation for task ${taskId}`);
        }

        // Execute task with allocated resources
        await this.executeSubtask(taskId, allocation, session);
      });

      // Wait for stage to complete
      await Promise.all(stagePromises);
    }
  }

  /**
   * Execute subtask
   */
  private async executeSubtask(
    taskId: string,
    allocation: ResourceAllocation,
    session: CoordinationSession
  ): Promise<void> {
    // Simulate task execution
    await new Promise(resolve => setTimeout(resolve, Math.random() * 1000));
    
    // Release resources
    await this.allocator.release(allocation.id);
  }

  /**
   * Initialize workflow engine
   */
  private async initializeWorkflow(): Promise<void> {
    // Initialize workflow engine if configured
  }

  /**
   * Wait for active tasks to complete
   */
  private async waitForActiveTasks(timeout = 60000): Promise<void> {
    const startTime = Date.now();
    
    while (this.activeTasks.size > 0) {
      if (Date.now() - startTime > timeout) {
        throw new OrchestratorError('Timeout waiting for active tasks');
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  /**
   * Clean up task resources
   */
  private async cleanupTask(taskId: string): Promise<void> {
    // Clean up execution plan
    this.executionPlans.delete(taskId);
    
    // End coordination session
    const session = this.sessions.get(taskId);
    if (session) {
      await this.coordinator.endSession(session.id);
      this.sessions.delete(taskId);
    }
  }

  /**
   * Clean up all resources
   */
  private async cleanup(): Promise<void> {
    // Clean up all active tasks
    for (const taskId of this.activeTasks.keys()) {
      await this.cleanupTask(taskId);
    }
    
    // Clear all maps
    this.activeTasks.clear();
    this.executionPlans.clear();
    this.sessions.clear();
  }

  /**
   * Handle conflict resolution
   */
  public async resolveConflict(
    taskId: string,
    conflictType: string,
    resolution: ConflictResolution
  ): Promise<void> {
    const task = this.activeTasks.get(taskId);
    if (!task) {
      throw new OrchestratorError(`Task ${taskId} not found`);
    }

    switch (resolution.strategy) {
      case 'retry':
        await this.retryTask(task);
        break;
      case 'skip':
        await this.skipTask(task);
        break;
      case 'manual':
        await this.pauseTask(task);
        break;
      default:
        throw new OrchestratorError(`Unknown resolution strategy: ${resolution.strategy}`);
    }
  }

  /**
   * Retry a task
   */
  private async retryTask(task: Task): Promise<void> {
    task.status = TaskStatus.PENDING;
    await this.executeTask(task);
  }

  /**
   * Skip a task
   */
  private async skipTask(task: Task): Promise<void> {
    task.status = TaskStatus.SKIPPED;
    this.activeTasks.delete(task.id);
    this.emit('task:skipped', task);
  }

  /**
   * Pause a task
   */
  private async pauseTask(task: Task): Promise<void> {
    task.status = TaskStatus.PAUSED;
    this.emit('task:paused', task);
  }

  /**
   * Resume a paused task
   */
  public async resumeTask(taskId: string): Promise<void> {
    const task = this.activeTasks.get(taskId);
    if (!task) {
      throw new OrchestratorError(`Task ${taskId} not found`);
    }

    if (task.status !== TaskStatus.PAUSED) {
      throw new StateError(
        task.status.toString(),
        TaskStatus.PAUSED,
        'resumeTask'
      );
    }

    task.status = TaskStatus.RUNNING;
    this.emit('task:resumed', task);
  }

  /**
   * Cancel a task
   */
  public async cancelTask(taskId: string): Promise<void> {
    const task = this.activeTasks.get(taskId);
    if (!task) {
      throw new OrchestratorError(`Task ${taskId} not found`);
    }

    task.status = TaskStatus.CANCELLED;
    this.activeTasks.delete(taskId);
    await this.cleanupTask(taskId);
    this.emit('task:cancelled', task);
  }

  /**
   * Get orchestrator metrics
   */
  public getMetrics(): Record<string, any> {
    return {
      state: this.state,
      activeTasks: this.activeTasks.size,
      totalAgents: this.coordinator.getAgents().length,
      resourceUtilization: this.allocator.getState().statistics.resourceUtilization,
      monitoring: this.monitor.getLatestSnapshot(),
      recoveryHistory: this.recovery.getRecoveryHistory().length,
    };
  }
}

// Export additional types
export type {
  OrchestratorConfig,
  OrchestratorState,
  OrchestratorOptions,
  ExecutionPlan,
  ResourceAllocation,
  CoordinationSession,
  RecoveryResult,
  ProgressReport,
};

// Export components for direct use
export {
  TaskDecomposer,
  ExecutionPlanner,
  ResourceAllocator,
  AgentCoordinator,
  ProgressMonitor,
  RecoveryManager,
};

// Export errors
export * from './errors';

// Export types
export * from './types';
