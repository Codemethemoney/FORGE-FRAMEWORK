/**
 * @fileoverview Orchestrator Agent for task coordination and planning
 * @module @forge/agent-core/agents/orchestrator
 * @version 1.0.0
 * @license MIT
 */
import { BaseAgent } from '../base/base-agent';
import { AgentConfig, AgentContext, AgentMessage, AgentResult, AgentTask } from '../types';
/**
 * Orchestrator Agent for coordinating task execution across agents
 */
export declare class OrchestratorAgent extends BaseAgent {
    private readonly taskQueue;
    private readonly executionPlans;
    private readonly runningTasks;
    constructor(config?: Partial<AgentConfig>);
    /**
     * Initialize the orchestrator
     */
    protected onInitialize(context: AgentContext): Promise<void>;
    /**
     * Start the orchestrator
     */
    protected onStart(): Promise<void>;
    /**
     * Pause the orchestrator
     */
    protected onPause(): Promise<void>;
    /**
     * Resume the orchestrator
     */
    protected onResume(): Promise<void>;
    /**
     * Shutdown the orchestrator
     */
    protected onShutdown(): Promise<void>;
    /**
     * Check if orchestrator can handle a task
     */
    protected onCanHandle(task: AgentTask): boolean;
    /**
     * Plan task execution by decomposing into subtasks
     */
    protected onPlan(task: AgentTask): Promise<AgentTask[]>;
    /**
     * Execute a task by coordinating agent execution
     */
    protected onExecute(task: AgentTask): Promise<AgentResult>;
    /**
     * Validate a result
     */
    protected onValidate(result: AgentResult): Promise<boolean>;
    /**
     * Send a message to another agent
     */
    protected onSend(message: AgentMessage): Promise<void>;
    /**
     * Receive a message from another agent
     */
    protected onReceive(message: AgentMessage): Promise<void>;
    /**
     * Decompose a task into subtasks
     */
    private decomposeTask;
    /**
     * Create a subtask
     */
    private createSubtask;
    /**
     * Topological sort for task dependencies
     */
    private topologicalSort;
    /**
     * Execute a task decomposition
     */
    private executeDecomposition;
    /**
     * Aggregate results from subtasks
     */
    private aggregateResults;
    /**
     * Handle task completion
     */
    private handleTaskCompletion;
    /**
     * Process task queue
     */
    private processQueue;
    /**
     * Cancel a task
     */
    private cancelTask;
    /**
     * Handle incoming requests
     */
    private handleRequest;
    /**
     * Handle incoming responses
     */
    private handleResponse;
    /**
     * Handle incoming events
     */
    private handleEvent;
}
//# sourceMappingURL=orchestrator-agent.d.ts.map