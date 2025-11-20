"use strict";
/**
 * @fileoverview Orchestrator Agent for task coordination and planning
 * @module @forge/agent-core/agents/orchestrator
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrchestratorAgent = void 0;
const uuid_1 = require("uuid");
const base_agent_1 = require("../base/base-agent");
const types_1 = require("../types");
const agent_registry_1 = require("../registry/agent-registry");
const message_broker_1 = require("../communication/message-broker");
/**
 * Orchestrator Agent for coordinating task execution across agents
 */
class OrchestratorAgent extends base_agent_1.BaseAgent {
    taskQueue = new Map();
    executionPlans = new Map();
    runningTasks = new Map();
    constructor(config) {
        super({
            name: config?.name || 'OrchestratorAgent',
            role: types_1.AgentRole.ORCHESTRATOR,
            version: config?.version || '1.0.0',
            ...config,
        });
    }
    /**
     * Initialize the orchestrator
     */
    async onInitialize(context) {
        this.log(types_1.LogLevel.INFO, 'Initializing Orchestrator Agent', {
            agentId: this.id,
            context,
        });
        // Subscribe to message broker
        message_broker_1.messageBroker.subscribe(this.id, async (message) => {
            await this.receive(message);
        });
        // Set up task completion handlers
        this.on('task:completed', async (taskId) => {
            await this.handleTaskCompletion(taskId);
        });
    }
    /**
     * Start the orchestrator
     */
    async onStart() {
        this.log(types_1.LogLevel.INFO, 'Orchestrator Agent started');
    }
    /**
     * Pause the orchestrator
     */
    async onPause() {
        this.log(types_1.LogLevel.INFO, 'Orchestrator Agent paused');
    }
    /**
     * Resume the orchestrator
     */
    async onResume() {
        this.log(types_1.LogLevel.INFO, 'Orchestrator Agent resumed');
        await this.processQueue();
    }
    /**
     * Shutdown the orchestrator
     */
    async onShutdown() {
        this.log(types_1.LogLevel.INFO, 'Orchestrator Agent shutting down');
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
        message_broker_1.messageBroker.unsubscribe(this.id);
    }
    /**
     * Check if orchestrator can handle a task
     */
    onCanHandle(task) {
        // Orchestrator can handle any task for decomposition and coordination
        return true;
    }
    /**
     * Plan task execution by decomposing into subtasks
     */
    async onPlan(task) {
        this.log(types_1.LogLevel.DEBUG, 'Planning task execution', {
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
    async onExecute(task) {
        this.log(types_1.LogLevel.INFO, 'Executing task', {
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
                decomposition = this.executionPlans.get(task.id);
            }
            // Execute subtasks according to plan
            const results = await this.executeDecomposition(task.id, decomposition);
            // Aggregate results
            const aggregatedResult = this.aggregateResults(task.id, results);
            // Clean up
            this.taskQueue.delete(task.id);
            this.executionPlans.delete(task.id);
            return aggregatedResult;
        }
        catch (error) {
            this.log(types_1.LogLevel.ERROR, 'Task execution failed', {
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
    async onValidate(result) {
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
    async onSend(message) {
        await message_broker_1.messageBroker.send(message);
    }
    /**
     * Receive a message from another agent
     */
    async onReceive(message) {
        this.log(types_1.LogLevel.DEBUG, 'Received message', {
            messageId: message.id,
            from: message.from,
            type: message.type,
        });
        switch (message.type) {
            case types_1.MessageType.REQUEST:
                await this.handleRequest(message);
                break;
            case types_1.MessageType.RESPONSE:
                await this.handleResponse(message);
                break;
            case types_1.MessageType.EVENT:
                await this.handleEvent(message);
                break;
            default:
                this.log(types_1.LogLevel.WARN, 'Unknown message type', { type: message.type });
        }
    }
    /**
     * Decompose a task into subtasks
     */
    async decomposeTask(task) {
        const subtasks = [];
        const dependencies = new Map();
        // Simple decomposition strategy - can be made more sophisticated
        switch (task.type) {
            case 'code-generation':
                subtasks.push(this.createSubtask(task, 'validate-spec', types_1.AgentRole.AUDIT, types_1.Priority.HIGH), this.createSubtask(task, 'generate-code', types_1.AgentRole.DEVELOPER, types_1.Priority.HIGH), this.createSubtask(task, 'generate-tests', types_1.AgentRole.TEST, types_1.Priority.MEDIUM), this.createSubtask(task, 'audit-code', types_1.AgentRole.AUDIT, types_1.Priority.MEDIUM));
                // Set dependencies
                dependencies.set(subtasks[1].id, [subtasks[0].id]); // generate-code depends on validate-spec
                dependencies.set(subtasks[2].id, [subtasks[1].id]); // generate-tests depends on generate-code
                dependencies.set(subtasks[3].id, [subtasks[1].id, subtasks[2].id]); // audit depends on both
                break;
            case 'test-generation':
                subtasks.push(this.createSubtask(task, 'analyze-code', types_1.AgentRole.AUDIT, types_1.Priority.HIGH), this.createSubtask(task, 'generate-unit-tests', types_1.AgentRole.TEST, types_1.Priority.HIGH), this.createSubtask(task, 'generate-integration-tests', types_1.AgentRole.TEST, types_1.Priority.MEDIUM));
                dependencies.set(subtasks[1].id, [subtasks[0].id]);
                dependencies.set(subtasks[2].id, [subtasks[0].id]);
                break;
            default:
                // For unknown task types, create a single subtask
                subtasks.push(this.createSubtask(task, task.type, types_1.AgentRole.DEVELOPER, task.priority));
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
    createSubtask(parentTask, type, targetRole, priority) {
        return {
            id: (0, uuid_1.v4)(),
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
    topologicalSort(tasks, dependencies) {
        const visited = new Set();
        const result = [];
        const visit = (taskId) => {
            if (visited.has(taskId))
                return;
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
    async executeDecomposition(parentTaskId, decomposition) {
        const results = new Map();
        const running = new Set();
        // Track running tasks for this parent
        this.runningTasks.set(parentTaskId, running);
        for (const taskId of decomposition.executionPlan) {
            const task = decomposition.subtasks.find(t => t.id === taskId);
            if (!task)
                continue;
            // Wait for dependencies
            const deps = decomposition.dependencies.get(taskId) || [];
            for (const depId of deps) {
                while (!results.has(depId)) {
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
                // Check if dependency failed
                const depResult = results.get(depId);
                if (!depResult.success) {
                    throw new Error(`Dependency ${depId} failed`);
                }
            }
            // Find suitable agent
            const targetRole = task.metadata?.targetRole || types_1.AgentRole.DEVELOPER;
            const agent = agent_registry_1.agentRegistry.getNextAvailable(targetRole);
            if (!agent) {
                throw new Error(`No available agent for role ${targetRole}`);
            }
            // Execute task on agent
            running.add(agent.id);
            try {
                const result = await agent.execute(task);
                results.set(taskId, result);
            }
            finally {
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
    aggregateResults(taskId, results) {
        const allSuccess = Array.from(results.values()).every(r => r.success);
        const totalDuration = Array.from(results.values())
            .reduce((sum, r) => sum + r.duration, 0);
        const aggregatedData = {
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
    async handleTaskCompletion(taskId) {
        this.log(types_1.LogLevel.DEBUG, 'Task completed', { taskId });
        // Check if there are pending tasks in queue
        await this.processQueue();
    }
    /**
     * Process task queue
     */
    async processQueue() {
        // Implementation for processing queued tasks
        // This would check available agents and assign tasks
    }
    /**
     * Cancel a task
     */
    async cancelTask(taskId, agentId) {
        const message = {
            id: (0, uuid_1.v4)(),
            from: this.id,
            to: agentId,
            type: types_1.MessageType.COMMAND,
            priority: types_1.Priority.HIGH,
            payload: {
                command: 'cancel',
                taskId,
            },
            context: this.context,
            timestamp: Date.now(),
        };
        await message_broker_1.messageBroker.send(message);
    }
    /**
     * Handle incoming requests
     */
    async handleRequest(message) {
        // Handle orchestration requests
        const response = {
            status: 'received',
            agentId: this.id,
        };
        await message_broker_1.messageBroker.respond(message, response);
    }
    /**
     * Handle incoming responses
     */
    async handleResponse(message) {
        // Handle responses from other agents
        this.log(types_1.LogLevel.DEBUG, 'Handling response', {
            messageId: message.id,
            from: message.from,
        });
    }
    /**
     * Handle incoming events
     */
    async handleEvent(message) {
        // Handle events from other agents
        this.log(types_1.LogLevel.DEBUG, 'Handling event', {
            messageId: message.id,
            from: message.from,
        });
    }
}
exports.OrchestratorAgent = OrchestratorAgent;
//# sourceMappingURL=orchestrator-agent.js.map