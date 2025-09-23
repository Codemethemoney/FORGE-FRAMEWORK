/**
 * @fileoverview Orchestrator Agent for task coordination and planning
 * @module @forge/agent-core/agents/orchestrator
 * @version 1.0.0
 * @license MIT
 */

import { v4 as uuidv4 } from 'uuid';
import { BaseAgent } from '../base/base-agent';
import {
  AgentConfig,
  AgentContext,
  AgentMessage,
  AgentResult,
  AgentRole,
  AgentTask,
  LogLevel,
  MessageType,
  Priority,
} from '../types';
import { agentRegistry } from '../registry/agent-registry';
import { messageBroker } from '../communication/message-broker';

/**
 * Task decomposition strategy
 */
interface TaskDecomposition {
  subtasks: AgentTask[];
  dependencies: Map<string, string[]>;
  executionPlan: string[];
}

/**
 * Orchestrator Agent for coordinating task execution across agents
 */
export class OrchestratorAgent extends BaseAgent {
  private readonly taskQueue: Map<string, AgentTask> = new Map();
  private readonly executionPlans: Map<string, TaskDecomposition> = new Map();
  private readonly runningTasks: Map<string, Set<string>> = new Map();

  constructor(config?: Partial<AgentConfig>) {
    super({
      name: config?.name || 'OrchestratorAgent',
      role: AgentRole.ORCHESTRATOR,
      version: config?.version || '1.0.0',
      ...config,
    });
  }

  /**
   * Initialize the orchestrator
   */
  protected async onInitialize(context: AgentContext): Promise<void> {
    this.log(LogLevel.INFO, 'Initializing Orchestrator Agent', {
      agentId: this.id,
      context,
    });

    // Subscribe to message broker
    messageBroker.subscribe(this.id, async (message) => {
      await this.receive(message);
    });

    // Set up task completion handlers
    this.on('task:completed', async (taskId: string) => {
      await this.handleTaskCompletion(taskId);
    });
  }

  /**
   * Start the orchestrator
   */
  protected async onStart(): Promise<void> {
    this.log(LogLevel.INFO, 'Orchestrator Agent started');
  }

  /**
   * Pause the orchestrator
   */
  protected async onPause(): Promise<void> {
    this.log(LogLevel.INFO, 'Orchestrator Agent paused');
  }

  /**
   * Resume the orchestrator
   */
  protected async onResume(): Promise<void> {
    this.log(LogLevel.INFO, 'Orchestrator Agent resumed');
    await this.processQueue();
  }

  /**
   * Shutdown the orchestrator
   */
  protected async onShutdown(): Promise<void> {
    this.log(LogLevel.INFO, 'Orchestrator Agent shutting down');
    
    // Cancel running tasks
    for (const [taskId, agentIds] of this.runningTasks) {
      for (const agentId of agentIds) {
        await this.cancelTask(taskId, agentId);
      }
    }

    // Clear queues
    this.taskQueue.clear();
    this.executionPlans.clear();
    this.runningTasks.clear();

    // Unsubscribe from message broker
    messageBroker.unsubscribe(this.id);
  }

  /**
   * Check if orchestrator can handle a task
   */
  protected onCanHandle(task: AgentTask): boolean {
    // Orchestrator can handle any task for decomposition and coordination
    return true;
  }

  /**
   * Plan task execution by decomposing into subtasks
   */
  protected async onPlan(task: AgentTask): Promise<AgentTask[]> {
    this.log(LogLevel.DEBUG, 'Planning task execution', {
      taskId: task.id,
      taskType: task.type,
    });

    // Decompose task using B-Mad methodology
    const decomposition = await this.decomposeTask(task);
    
    // Store execution plan
    this.executionPlans.set(task.id, decomposition);

    // Return ordered subtasks
    return decomposition.subtasks;
  }

  /**
   * Execute a task by coordinating agent execution
   */
  protected async onExecute(task: AgentTask): Promise<AgentResult> {
    this.log(LogLevel.INFO, 'Executing task', {
      taskId: task.id,
      taskType: task.type,
    });

    try {
      // Add task to queue
      this.taskQueue.set(task.id, task);

      // Get or create execution plan
      let decomposition = this.executionPlans.get(task.id);
      if (!decomposition) {
        const subtasks = await this.onPlan(task);
        decomposition = this.executionPlans.get(task.id)!;
      }

      // Execute subtasks according to plan
      const results = await this.executeDecomposition(task.id, decomposition);

      // Aggregate results
      const aggregatedResult = this.aggregateResults(task.id, results);

      // Clean up
      this.taskQueue.delete(task.id);
      this.executionPlans.delete(task.id);

      return aggregatedResult;
    } catch (error) {
      this.log(LogLevel.ERROR, 'Task execution failed', {
        taskId: task.id,
        error: error instanceof Error ? error.message : String(error),
      });

      return {
        taskId: task.id,
        success: false,
        error: {
          code: 'ORCHESTRATION_ERROR',
          message: error instanceof Error ? error.message : String(error),
          timestamp: Date.now(),
          taskId: task.id,
          agentId: this.id,
          retryable: true,
        },
        duration: Date.now() - task.createdAt,
        metrics: this.getMetrics(),
      };
    }
  }

  /**
   * Validate a result
   */
  protected async onValidate(result: AgentResult): Promise<boolean> {
    // Validate that all subtasks completed successfully
    if (!result.success) {
      return false;
    }

    // Additional validation logic can be added here
    return true;
  }

  /**
   * Send a message to another agent
   */
  protected async onSend(message: AgentMessage): Promise<void> {
    await messageBroker.send(message);
  }

  /**
   * Receive a message from another agent
   */
  protected async onReceive(message: AgentMessage): Promise<void> {
    this.log(LogLevel.DEBUG, 'Received message', {
      messageId: message.id,
      from: message.from,
      type: message.type,
    });

    switch (message.type) {
      case MessageType.REQUEST:
        await this.handleRequest(message);
        break;
      case MessageType.RESPONSE:
        await this.handleResponse(message);
        break;
      case MessageType.EVENT:
        await this.handleEvent(message);
        break;
      default:
        this.log(LogLevel.WARN, 'Unknown message type', { type: message.type });
    }
  }

  /**
   * Decompose a task into subtasks
   */
  private async decomposeTask(task: AgentTask): Promise<TaskDecomposition> {
    const subtasks: AgentTask[] = [];
    const dependencies = new Map<string, string[]>();
    
    // Simple decomposition strategy - can be made more sophisticated
    switch (task.type) {
      case 'code-generation':
        subtasks.push(
          this.createSubtask(task, 'validate-spec', AgentRole.AUDIT, Priority.HIGH),
          this.createSubtask(task, 'generate-code', AgentRole.DEVELOPER, Priority.HIGH),
          this.createSubtask(task, 'generate-tests', AgentRole.TEST, Priority.MEDIUM),
          this.createSubtask(task, 'audit-code', AgentRole.AUDIT, Priority.MEDIUM),
        );
        
        // Set dependencies
        dependencies.set(subtasks[1].id, [subtasks[0].id]); // generate-code depends on validate-spec
        dependencies.set(subtasks[2].id, [subtasks[1].id]); // generate-tests depends on generate-code
        dependencies.set(subtasks[3].id, [subtasks[1].id, subtasks[2].id]); // audit depends on both
        break;

      case 'test-generation':
        subtasks.push(
          this.createSubtask(task, 'analyze-code', AgentRole.AUDIT, Priority.HIGH),
          this.createSubtask(task, 'generate-unit-tests', AgentRole.TEST, Priority.HIGH),
          this.createSubtask(task, 'generate-integration-tests', AgentRole.TEST, Priority.MEDIUM),
        );
        
        dependencies.set(subtasks[1].id, [subtasks[0].id]);
        dependencies.set(subtasks[2].id, [subtasks[0].id]);
        break;

      default:
        // For unknown task types, create a single subtask
        subtasks.push(
          this.createSubtask(task, task.type, AgentRole.DEVELOPER, task.priority)
        );
    }

    // Calculate execution plan (topological sort)
    const executionPlan = this.topologicalSort(subtasks, dependencies);

    return {
      subtasks,
      dependencies,
      executionPlan,
    };
  }

  /**
   * Create a subtask
   */
  private createSubtask(
    parentTask: AgentTask,
    type: string,
    targetRole: AgentRole,
    priority: Priority
  ): AgentTask {
    return {
      id: uuidv4(),
      type,
      priority,
      payload: parentTask.payload,
      context: parentTask.context,
      dependencies: [],
      timeout: parentTask.timeout,
      createdAt: Date.now(),
      parentTaskId: parentTask.id,
      metadata: {
        ...parentTask.metadata,
        targetRole,
      },
    };
  }

  /**
   * Topological sort for task dependencies
   */
  private topologicalSort(
    tasks: AgentTask[],
    dependencies: Map<string, string[]>
  ): string[] {
    const visited = new Set<string>();
    const result: string[] = [];

    const visit = (taskId: string) => {
      if (visited.has(taskId)) return;
      visited.add(taskId);

      const deps = dependencies.get(taskId) || [];
      for (const dep of deps) {
        visit(dep);
      }

      result.push(taskId);
    };

    for (const task of tasks) {
      visit(task.id);
    }

    return result;
  }

  /**
   * Execute a task decomposition
   */
  private async executeDecomposition(
    parentTaskId: string,
    decomposition: TaskDecomposition
  ): Promise<Map<string, AgentResult>> {
    const results = new Map<string, AgentResult>();
    const running = new Set<string>();
    
    // Track running tasks for this parent
    this.runningTasks.set(parentTaskId, running);

    for (const taskId of decomposition.executionPlan) {
      const task = decomposition.subtasks.find(t => t.id === taskId);
      if (!task) continue;

      // Wait for dependencies
      const deps = decomposition.dependencies.get(taskId) || [];
      for (const depId of deps) {
        while (!results.has(depId)) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        // Check if dependency failed
        const depResult = results.get(depId)!;
        if (!depResult.success) {
          throw new Error(`Dependency ${depId} failed`);
        }
      }

      // Find suitable agent
      const targetRole = (task.metadata?.targetRole as AgentRole) || AgentRole.DEVELOPER;
      const agent = agentRegistry.getNextAvailable(targetRole);
      
      if (!agent) {
        throw new Error(`No available agent for role ${targetRole}`);
      }

      // Execute task on agent
      running.add(agent.id);
      
      try {
        const result = await agent.execute(task);
        results.set(taskId, result);
      } finally {
        running.delete(agent.id);
      }
    }

    // Clean up
    this.runningTasks.delete(parentTaskId);

    return results;
  }

  /**
   * Aggregate results from subtasks
   */
  private aggregateResults(
    taskId: string,
    results: Map<string, AgentResult>
  ): AgentResult {
    const allSuccess = Array.from(results.values()).every(r => r.success);
    const totalDuration = Array.from(results.values())
      .reduce((sum, r) => sum + r.duration, 0);

    const aggregatedData: any = {
      subtaskResults: Object.fromEntries(results),
      summary: {
        total: results.size,
        successful: Array.from(results.values()).filter(r => r.success).length,
        failed: Array.from(results.values()).filter(r => !r.success).length,
      },
    };

    return {
      taskId,
      success: allSuccess,
      data: aggregatedData,
      duration: totalDuration,
      metrics: this.getMetrics(),
    };
  }

  /**
   * Handle task completion
   */
  private async handleTaskCompletion(taskId: string): Promise<void> {
    this.log(LogLevel.DEBUG, 'Task completed', { taskId });
    
    // Check if there are pending tasks in queue
    await this.processQueue();
  }

  /**
   * Process task queue
   */
  private async processQueue(): Promise<void> {
    // Implementation for processing queued tasks
    // This would check available agents and assign tasks
  }

  /**
   * Cancel a task
   */
  private async cancelTask(taskId: string, agentId: string): Promise<void> {
    const message: AgentMessage = {
      id: uuidv4(),
      from: this.id,
      to: agentId,
      type: MessageType.COMMAND,
      priority: Priority.HIGH,
      payload: {
        command: 'cancel',
        taskId,
      },
      context: this.context,
      timestamp: Date.now(),
    };

    await messageBroker.send(message);
  }

  /**
   * Handle incoming requests
   */
  private async handleRequest(message: AgentMessage): Promise<void> {
    // Handle orchestration requests
    const response = {
      status: 'received',
      agentId: this.id,
    };

    await messageBroker.respond(message, response);
  }

  /**
   * Handle incoming responses
   */
  private async handleResponse(message: AgentMessage): Promise<void> {
    // Handle responses from other agents
    this.log(LogLevel.DEBUG, 'Handling response', {
      messageId: message.id,
      from: message.from,
    });
  }

  /**
   * Handle incoming events
   */
  private async handleEvent(message: AgentMessage): Promise<void> {
    // Handle events from other agents
    this.log(LogLevel.DEBUG, 'Handling event', {
      messageId: message.id,
      from: message.from,
    });
  }
}