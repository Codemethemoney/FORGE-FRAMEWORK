/**
 * @fileoverview Main Agent Orchestrator implementation
 * @module @forge/agent-orchestrator
 * @version 1.0.0
 * @license MIT
 */
import type { OrchestratorConfig, OrchestratorState, ExecutionPlan, ResourceAllocation, CoordinationSession, RecoveryResult, ProgressReport, OrchestratorOptions, ConflictResolution } from './types';
import type { Task } from '@forge/agent-tasks';
import type { Agent } from '@forge/agent-core';
import { TaskDecomposer } from './decomposition/task-decomposer';
import { ExecutionPlanner } from './planning/execution-planner';
import { ResourceAllocator } from './allocation/resource-allocator';
import { AgentCoordinator } from './coordination/agent-coordinator';
import { ProgressMonitor } from './monitoring/progress-monitor';
import { RecoveryManager } from './recovery/recovery-manager';
import { EventEmitter } from 'events';
/**
 * Main Agent Orchestrator class
 */
export declare class AgentOrchestrator extends EventEmitter {
    private readonly config;
    private readonly decomposer;
    private readonly planner;
    private readonly allocator;
    private readonly coordinator;
    private readonly monitor;
    private readonly recovery;
    private readonly workflow;
    private state;
    private readonly activeTasks;
    private readonly executionPlans;
    private readonly sessions;
    private isShuttingDown;
    constructor(config?: Partial<OrchestratorConfig>);
    /**
     * Initialize configuration with defaults
     */
    private initializeConfig;
    /**
     * Set up event handlers
     */
    private setupEventHandlers;
    /**
     * Start the orchestrator
     */
    start(): Promise<void>;
    /**
     * Stop the orchestrator
     */
    stop(): Promise<void>;
    /**
     * Execute a task
     */
    executeTask(task: Task): Promise<void>;
    /**
     * Execute multiple tasks
     */
    executeTasks(tasks: Task[]): Promise<void>;
    /**
     * Register an agent
     */
    registerAgent(agent: Agent): Promise<void>;
    /**
     * Unregister an agent
     */
    unregisterAgent(agentId: string): Promise<void>;
    /**
     * Get progress report
     */
    getProgressReport(): ProgressReport;
    /**
     * Get orchestrator state
     */
    getState(): OrchestratorState;
    /**
     * Get active tasks
     */
    getActiveTasks(): Task[];
    /**
     * Get execution plan for a task
     */
    getExecutionPlan(taskId: string): ExecutionPlan | undefined;
    /**
     * Create checkpoint for a task
     */
    createCheckpoint(taskId: string): Promise<void>;
    /**
     * Rollback task to checkpoint
     */
    rollbackTask(taskId: string, checkpointId?: string): Promise<void>;
    /**
     * Validate task
     */
    private validateTask;
    /**
     * Get available agents
     */
    private getAvailableAgents;
    /**
     * Execute plan
     */
    private executePlan;
    /**
     * Execute subtask
     */
    private executeSubtask;
    /**
     * Initialize workflow engine
     */
    private initializeWorkflow;
    /**
     * Wait for active tasks to complete
     */
    private waitForActiveTasks;
    /**
     * Clean up task resources
     */
    private cleanupTask;
    /**
     * Clean up all resources
     */
    private cleanup;
    /**
     * Handle conflict resolution
     */
    resolveConflict(taskId: string, conflictType: string, resolution: ConflictResolution): Promise<void>;
    /**
     * Retry a task
     */
    private retryTask;
    /**
     * Skip a task
     */
    private skipTask;
    /**
     * Pause a task
     */
    private pauseTask;
    /**
     * Resume a paused task
     */
    resumeTask(taskId: string): Promise<void>;
    /**
     * Cancel a task
     */
    cancelTask(taskId: string): Promise<void>;
    /**
     * Get orchestrator metrics
     */
    getMetrics(): Record<string, any>;
}
export type { OrchestratorConfig, OrchestratorState, OrchestratorOptions, ExecutionPlan, ResourceAllocation, CoordinationSession, RecoveryResult, ProgressReport, };
export { TaskDecomposer, ExecutionPlanner, ResourceAllocator, AgentCoordinator, ProgressMonitor, RecoveryManager, };
export * from './errors';
export * from './types';
//# sourceMappingURL=index.d.ts.map