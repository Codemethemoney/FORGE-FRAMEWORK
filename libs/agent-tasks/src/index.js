"use strict";
/**
 * @fileoverview Task Manager Implementation
 * @module @forge/agent-tasks
 * @version 1.0.0
 *
 * Complete task management system orchestrating all subsystems.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdvancedTaskAggregator = exports.InMemoryTaskPersistence = exports.FileBasedTaskPersistence = exports.AdvancedTaskMonitor = exports.TaskGraphImpl = exports.StateMachineManager = exports.TaskStateMachineImpl = exports.AdvancedTaskExecutor = exports.AdvancedTaskScheduler = exports.QueueManager = exports.FIFOTaskQueue = exports.PriorityTaskQueue = exports.TaskTemplates = exports.DefaultTaskFactory = exports.TaskBuilder = exports.TaskManagerImpl = void 0;
exports.createTaskManager = createTaskManager;
const events_1 = require("events");
const types_1 = require("./types");
// Import all subsystems
const task_definition_1 = require("./definition/task-definition");
const task_queue_1 = require("./queue/task-queue");
const task_scheduler_1 = require("./scheduler/task-scheduler");
const task_executor_1 = require("./executor/task-executor");
const task_state_machine_1 = require("./state/task-state-machine");
const task_graph_1 = require("./graph/task-graph");
const task_monitor_1 = require("./monitoring/task-monitor");
const task_persistence_1 = require("./persistence/task-persistence");
const task_aggregator_1 = require("./aggregation/task-aggregator");
const errors_1 = require("./errors");
// ============================================================================
// Task Manager Implementation
// ============================================================================
/**
 * Complete task management system
 */
class TaskManagerImpl {
    config;
    factory;
    queueManager;
    scheduler;
    executor;
    stateMachineManager;
    taskGraph;
    monitor;
    persistence;
    aggregator;
    eventEmitter;
    isRunning;
    tasks;
    results;
    constructor(config) {
        this.config = this.normalizeConfig(config);
        this.eventEmitter = new events_1.EventEmitter();
        this.isRunning = false;
        this.tasks = new Map();
        this.results = new Map();
        // Initialize subsystems
        this.factory = new task_definition_1.DefaultTaskFactory();
        this.queueManager = new task_queue_1.QueueManager('main');
        this.taskGraph = new task_graph_1.TaskGraphImpl();
        this.scheduler = new task_scheduler_1.AdvancedTaskScheduler(1000, this.config.maxConcurrency, this.taskGraph);
        this.executor = new task_executor_1.AdvancedTaskExecutor(this.config.executorConfig);
        this.stateMachineManager = new task_state_machine_1.StateMachineManager();
        this.monitor = new task_monitor_1.AdvancedTaskMonitor();
        this.aggregator = new task_aggregator_1.AdvancedTaskAggregator();
        // Initialize persistence if enabled
        this.persistence = this.config.enablePersistence
            ? new task_persistence_1.FileBasedTaskPersistence({ dataDir: this.config.persistenceDir })
            : null;
        // Setup event handlers
        this.setupEventHandlers();
    }
    /**
     * Normalize configuration
     */
    normalizeConfig(config) {
        return {
            name: config?.name || 'TaskManager',
            maxConcurrency: config?.maxConcurrency || 10,
            defaultPriority: config?.defaultPriority || types_1.TaskPriority.NORMAL,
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
    setupEventHandlers() {
        // Queue events
        const queue = this.queueManager.getQueue();
        if ('on' in queue) {
            queue.on(types_1.TaskEventType.QUEUED, (event) => {
                this.handleTaskEvent(event);
            });
        }
        // Executor events
        this.executor.on(types_1.TaskEventType.STARTED, (event) => {
            this.handleTaskEvent(event);
            if (this.config.enableMonitoring) {
                const task = this.tasks.get(event.taskId);
                if (task) {
                    this.monitor.startMonitoring(task);
                }
            }
        });
        this.executor.on(types_1.TaskEventType.COMPLETED, (event) => {
            this.handleTaskEvent(event);
            this.handleTaskCompletion(event.taskId, event.data);
        });
        this.executor.on(types_1.TaskEventType.FAILED, (event) => {
            this.handleTaskEvent(event);
            this.handleTaskFailure(event.taskId, event.data);
        });
        // State machine events
        this.stateMachineManager.onStateChange(({ taskId, transition }) => {
            this.emitEvent(types_1.TaskEventType.STARTED, taskId, { transition });
        });
        // Monitor alerts
        if (this.config.enableMonitoring) {
            this.monitor.on('alert', (alert) => {
                console.warn('Task alert:', alert);
            });
        }
    }
    /**
     * Start the task manager
     */
    async start() {
        if (this.isRunning) {
            return;
        }
        // Initialize persistence
        if (this.persistence) {
            await this.persistence.initialize();
            // Load existing tasks
            const savedTasks = await this.persistence.search({
                status: [
                    types_1.TaskStatus.CREATED,
                    types_1.TaskStatus.QUEUED,
                    types_1.TaskStatus.SCHEDULED,
                    types_1.TaskStatus.RUNNING,
                    types_1.TaskStatus.PAUSED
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
    async stop() {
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
    async reset() {
        await this.stop();
        // Clear all data
        this.tasks.clear();
        this.results.clear();
        this.taskGraph = new task_graph_1.TaskGraphImpl();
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
    async createTask(config) {
        // Validate configuration
        const validation = await this.factory.validateConfig(config);
        if (!validation.valid) {
            throw new errors_1.TaskManagementError(`Invalid task configuration: ${validation.errors?.map(e => e.message).join(', ')}`, 'VALIDATION_ERROR');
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
        this.emitEvent(types_1.TaskEventType.CREATED, task.metadata.id);
        return task;
    }
    /**
     * Submit a task for execution
     */
    async submitTask(task) {
        // Validate task
        if (task.validators) {
            for (const validator of task.validators) {
                const validation = await validator(task);
                if (!validation.valid) {
                    throw new errors_2.TaskValidationError(`Task validation failed: ${validation.errors?.map(e => e.message).join(', ')}`, validation.errors);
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
            await stateMachine?.transition(types_1.TaskStatus.QUEUED);
        }
        else {
            // Schedule for later
            if (this.config.enableScheduling) {
                await this.scheduler.schedule(task);
                // Update state
                const stateMachine = this.stateMachineManager.getStateMachine(task.metadata.id);
                await stateMachine?.transition(types_1.TaskStatus.SCHEDULED);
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
    async submitBatch(tasks) {
        const ids = [];
        for (const task of tasks) {
            const id = await this.submitTask(task);
            ids.push(id);
        }
        return ids;
    }
    /**
     * Cancel a task
     */
    async cancelTask(taskId) {
        const task = this.tasks.get(taskId);
        if (!task) {
            throw new errors_1.TaskNotFoundError(taskId);
        }
        // Update state
        const stateMachine = this.stateMachineManager.getStateMachine(taskId);
        const transitioned = await stateMachine?.transition(types_1.TaskStatus.CANCELLED);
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
                    status: types_1.TaskStatus.CANCELLED
                }
            });
        }
        // Emit event
        this.emitEvent(types_1.TaskEventType.CANCELLED, taskId);
        return true;
    }
    /**
     * Cancel multiple tasks
     */
    async cancelBatch(taskIds) {
        const results = [];
        for (const taskId of taskIds) {
            try {
                const result = await this.cancelTask(taskId);
                results.push(result);
            }
            catch {
                results.push(false);
            }
        }
        return results;
    }
    /**
     * Pause a task
     */
    async pauseTask(taskId) {
        const task = this.tasks.get(taskId);
        if (!task) {
            throw new errors_1.TaskNotFoundError(taskId);
        }
        // Update state
        const stateMachine = this.stateMachineManager.getStateMachine(taskId);
        const transitioned = await stateMachine?.transition(types_1.TaskStatus.PAUSED);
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
                    status: types_1.TaskStatus.PAUSED
                }
            });
        }
        // Emit event
        this.emitEvent(types_1.TaskEventType.PAUSED, taskId);
        return true;
    }
    /**
     * Resume a task
     */
    async resumeTask(taskId) {
        const task = this.tasks.get(taskId);
        if (!task) {
            throw new errors_1.TaskNotFoundError(taskId);
        }
        // Resume in scheduler
        if (this.config.enableScheduling) {
            await this.scheduler.resume(taskId);
        }
        // Update state
        const stateMachine = this.stateMachineManager.getStateMachine(taskId);
        const transitioned = await stateMachine?.transition(types_1.TaskStatus.QUEUED);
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
                    status: types_1.TaskStatus.QUEUED
                }
            });
        }
        // Emit event
        this.emitEvent(types_1.TaskEventType.RESUMED, taskId);
        return true;
    }
    /**
     * Get a task
     */
    async getTask(taskId) {
        return this.tasks.get(taskId) || null;
    }
    /**
     * Get task result
     */
    async getTaskResult(taskId) {
        return this.results.get(taskId) || null;
    }
    /**
     * Get tasks by status
     */
    async getTasksByStatus(status) {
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
    async getTasksByPriority(priority) {
        if (this.persistence) {
            return await this.persistence.findByPriority(priority);
        }
        return Array.from(this.tasks.values())
            .filter(task => task.metadata.priority === priority);
    }
    /**
     * Search tasks
     */
    async searchTasks(query) {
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
    getHealthStatus() {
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
    getStatistics() {
        const results = Array.from(this.results.values());
        return this.aggregator.calculateStatistics(results);
    }
    /**
     * Generate report
     */
    async generateReport(period) {
        const results = Array.from(this.results.values());
        if (period) {
            const filtered = results.filter(r => {
                if (!r.startedAt || !r.completedAt)
                    return false;
                return r.startedAt >= period.start && r.completedAt <= period.end;
            });
            return this.aggregator.generateReport(filtered);
        }
        return this.aggregator.generateReport(results);
    }
    /**
     * Process the queue
     */
    async processQueue() {
        while (this.isRunning) {
            try {
                // Get next task from queue
                const task = await this.queueManager.getQueue().dequeue();
                if (task) {
                    // Update state
                    const stateMachine = this.stateMachineManager.getStateMachine(task.metadata.id);
                    await stateMachine?.transition(types_1.TaskStatus.RUNNING);
                    // Execute task
                    this.executeTask(task);
                }
                // Small delay to prevent tight loop
                await new Promise(resolve => setTimeout(resolve, 10));
            }
            catch (error) {
                console.error('Error processing queue:', error);
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
    }
    /**
     * Execute a task
     */
    async executeTask(task) {
        try {
            const result = await this.executor.execute(task);
            this.results.set(task.metadata.id, result);
        }
        catch (error) {
            console.error(`Task ${task.metadata.id} execution error:`, error);
        }
    }
    /**
     * Check task dependencies
     */
    async checkDependencies(task) {
        if (!task.dependencies.requires || task.dependencies.requires.length === 0) {
            return true;
        }
        for (const depId of task.dependencies.requires) {
            const depResult = this.results.get(depId);
            if (!depResult || depResult.status !== types_1.TaskStatus.COMPLETED) {
                return false;
            }
        }
        return true;
    }
    /**
     * Handle task completion
     */
    async handleTaskCompletion(taskId, result) {
        // Update state
        const stateMachine = this.stateMachineManager.getStateMachine(taskId);
        await stateMachine?.transition(types_1.TaskStatus.COMPLETED);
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
                        status: types_1.TaskStatus.COMPLETED
                    }
                });
            }
        }
    }
    /**
     * Handle task failure
     */
    async handleTaskFailure(taskId, result) {
        // Update state
        const stateMachine = this.stateMachineManager.getStateMachine(taskId);
        await stateMachine?.transition(types_1.TaskStatus.FAILED);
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
                        status: types_1.TaskStatus.FAILED
                    }
                });
            }
        }
    }
    /**
     * Handle task events
     */
    handleTaskEvent(event) {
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
    emitEvent(type, taskId, data) {
        const event = {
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
    on(event, listener) {
        this.eventEmitter.on(event, listener);
    }
    /**
     * Unsubscribe from task events
     */
    off(event, listener) {
        this.eventEmitter.off(event, listener);
    }
}
exports.TaskManagerImpl = TaskManagerImpl;
// ============================================================================
// Export Main Interface
// ============================================================================
/**
 * Create a new task manager
 */
function createTaskManager(config) {
    return new TaskManagerImpl(config);
}
// Re-export important types and classes
__exportStar(require("./types"), exports);
var task_definition_2 = require("./definition/task-definition");
Object.defineProperty(exports, "TaskBuilder", { enumerable: true, get: function () { return task_definition_2.TaskBuilder; } });
Object.defineProperty(exports, "DefaultTaskFactory", { enumerable: true, get: function () { return task_definition_2.DefaultTaskFactory; } });
Object.defineProperty(exports, "TaskTemplates", { enumerable: true, get: function () { return task_definition_2.TaskTemplates; } });
var task_queue_2 = require("./queue/task-queue");
Object.defineProperty(exports, "PriorityTaskQueue", { enumerable: true, get: function () { return task_queue_2.PriorityTaskQueue; } });
Object.defineProperty(exports, "FIFOTaskQueue", { enumerable: true, get: function () { return task_queue_2.FIFOTaskQueue; } });
Object.defineProperty(exports, "QueueManager", { enumerable: true, get: function () { return task_queue_2.QueueManager; } });
var task_scheduler_2 = require("./scheduler/task-scheduler");
Object.defineProperty(exports, "AdvancedTaskScheduler", { enumerable: true, get: function () { return task_scheduler_2.AdvancedTaskScheduler; } });
var task_executor_2 = require("./executor/task-executor");
Object.defineProperty(exports, "AdvancedTaskExecutor", { enumerable: true, get: function () { return task_executor_2.AdvancedTaskExecutor; } });
var task_state_machine_2 = require("./state/task-state-machine");
Object.defineProperty(exports, "TaskStateMachineImpl", { enumerable: true, get: function () { return task_state_machine_2.TaskStateMachineImpl; } });
Object.defineProperty(exports, "StateMachineManager", { enumerable: true, get: function () { return task_state_machine_2.StateMachineManager; } });
var task_graph_2 = require("./graph/task-graph");
Object.defineProperty(exports, "TaskGraphImpl", { enumerable: true, get: function () { return task_graph_2.TaskGraphImpl; } });
var task_monitor_2 = require("./monitoring/task-monitor");
Object.defineProperty(exports, "AdvancedTaskMonitor", { enumerable: true, get: function () { return task_monitor_2.AdvancedTaskMonitor; } });
var task_persistence_2 = require("./persistence/task-persistence");
Object.defineProperty(exports, "FileBasedTaskPersistence", { enumerable: true, get: function () { return task_persistence_2.FileBasedTaskPersistence; } });
Object.defineProperty(exports, "InMemoryTaskPersistence", { enumerable: true, get: function () { return task_persistence_2.InMemoryTaskPersistence; } });
var task_aggregator_2 = require("./aggregation/task-aggregator");
Object.defineProperty(exports, "AdvancedTaskAggregator", { enumerable: true, get: function () { return task_aggregator_2.AdvancedTaskAggregator; } });
__exportStar(require("./errors"), exports);
// Validation error import fix
const errors_2 = require("./errors");
//# sourceMappingURL=index.js.map