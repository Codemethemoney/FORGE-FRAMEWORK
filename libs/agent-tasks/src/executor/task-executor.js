"use strict";
/**
 * @fileoverview Task Executor Implementation
 * @module @forge/agent-tasks/executor
 * @version 1.0.0
 *
 * High-performance task execution engine with parallelization,
 * resource management, and comprehensive error handling.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ResourceMonitor = exports.AdvancedTaskExecutor = void 0;
const events_1 = require("events");
const types_1 = require("../types");
// ============================================================================
// Task Executor Implementation
// ============================================================================
/**
 * High-performance task executor with advanced execution strategies
 */
class AdvancedTaskExecutor {
    config;
    eventEmitter;
    executionContexts;
    activeExecutions;
    isPaused;
    isStopped;
    workerPool;
    resourceMonitor;
    constructor(config) {
        this.config = {
            maxConcurrency: config?.maxConcurrency || 10,
            timeout: config?.timeout || 30000,
            retryPolicy: config?.retryPolicy || {
                maxAttempts: 3,
                backoffType: 'exponential',
                initialDelay: 1000,
                maxDelay: 30000,
                backoffMultiplier: 2,
                retryableErrors: ['TIMEOUT', 'NETWORK_ERROR']
            },
            monitoring: config?.monitoring !== false,
            checkpointing: config?.checkpointing || false,
            resourceLimits: config?.resourceLimits
        };
        this.eventEmitter = new events_1.EventEmitter();
        this.executionContexts = new Map();
        this.activeExecutions = new Set();
        this.isPaused = false;
        this.isStopped = false;
        this.workerPool = [];
        this.resourceMonitor = new ResourceMonitor(this.config.resourceLimits);
    }
    /**
     * Execute a single task
     */
    async execute(task) {
        if (this.isStopped) {
            throw new Error('Executor is stopped');
        }
        if (this.isPaused) {
            await this.waitForResume();
        }
        // Wait for available slot
        await this.waitForSlot();
        // Create execution context
        const context = {
            task,
            startTime: new Date(),
            attempt: 1,
            metrics: {
                executionTime: 0,
                queueTime: 0,
                retries: 0
            },
            abortController: new AbortController()
        };
        this.executionContexts.set(task.metadata.id, context);
        this.activeExecutions.add(task.metadata.id);
        try {
            // Emit start event
            this.emitEvent(types_1.TaskEventType.STARTED, task.metadata.id);
            // Execute with retry logic
            const result = await this.executeWithRetry(context);
            // Update metrics
            result.metrics = {
                ...context.metrics,
                executionTime: Date.now() - context.startTime.getTime()
            };
            // Emit completion event
            this.emitEvent(types_1.TaskEventType.COMPLETED, task.metadata.id, result);
            return result;
        }
        catch (error) {
            // Create error result
            const result = {
                taskId: task.metadata.id,
                status: types_1.TaskStatus.FAILED,
                error: this.createTaskError(error),
                metrics: {
                    ...context.metrics,
                    executionTime: Date.now() - context.startTime.getTime()
                },
                startedAt: context.startTime,
                completedAt: new Date()
            };
            // Emit failure event
            this.emitEvent(types_1.TaskEventType.FAILED, task.metadata.id, result);
            return result;
        }
        finally {
            // Cleanup
            this.executionContexts.delete(task.metadata.id);
            this.activeExecutions.delete(task.metadata.id);
        }
    }
    /**
     * Execute multiple tasks in parallel
     */
    async executeParallel(tasks, maxConcurrency) {
        const concurrency = maxConcurrency || this.config.maxConcurrency;
        const results = [];
        const executing = [];
        for (const task of tasks) {
            // Wait if at concurrency limit
            if (executing.length >= concurrency) {
                const result = await Promise.race(executing);
                results.push(result);
                executing.splice(executing.findIndex(p => p === Promise.resolve(result)), 1);
            }
            // Start execution
            const promise = this.execute(task);
            executing.push(promise);
        }
        // Wait for remaining tasks
        const remaining = await Promise.all(executing);
        results.push(...remaining);
        return results;
    }
    /**
     * Execute tasks in a pipeline
     */
    async executePipeline(tasks) {
        let previousResult = null;
        for (const task of tasks) {
            // Pass previous result as input
            if (previousResult && previousResult.data) {
                task.payload = {
                    ...task.payload,
                    pipelineInput: previousResult.data
                };
            }
            // Execute task
            const result = await this.execute(task);
            // Check if pipeline should continue
            if (result.status === types_1.TaskStatus.FAILED &&
                !task.options.continueOnError) {
                return result;
            }
            previousResult = result;
        }
        return previousResult || {
            taskId: 'pipeline',
            status: types_1.TaskStatus.COMPLETED,
            data: null,
            startedAt: new Date(),
            completedAt: new Date()
        };
    }
    /**
     * Execute tasks in batches
     */
    async executeBatch(tasks, batchSize) {
        const results = [];
        for (let i = 0; i < tasks.length; i += batchSize) {
            const batch = tasks.slice(i, i + batchSize);
            const batchResults = await this.executeParallel(batch, batchSize);
            results.push(...batchResults);
            // Add delay between batches to prevent resource exhaustion
            if (i + batchSize < tasks.length) {
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        }
        return results;
    }
    /**
     * Stop the executor
     */
    async stop() {
        this.isStopped = true;
        // Cancel all active executions
        for (const context of this.executionContexts.values()) {
            context.abortController.abort();
        }
        // Wait for all executions to complete
        const timeout = setTimeout(() => {
            console.warn('Force stopping executor after timeout');
        }, 5000);
        while (this.activeExecutions.size > 0) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        clearTimeout(timeout);
        // Cleanup worker pool
        for (const worker of this.workerPool) {
            await worker.terminate();
        }
        this.workerPool = [];
    }
    /**
     * Pause the executor
     */
    async pause() {
        this.isPaused = true;
        this.emitEvent(types_1.TaskEventType.PAUSED, 'executor');
    }
    /**
     * Resume the executor
     */
    async resume() {
        this.isPaused = false;
        this.emitEvent(types_1.TaskEventType.RESUMED, 'executor');
    }
    /**
     * Execute task with retry logic
     */
    async executeWithRetry(context) {
        const { task } = context;
        const retryPolicy = task.context.retryPolicy || this.config.retryPolicy;
        while (context.attempt <= retryPolicy.maxAttempts) {
            try {
                // Check resource limits
                await this.resourceMonitor.checkLimits();
                // Execute task
                const result = await this.executeTask(context);
                // Check if successful
                if (result.status === types_1.TaskStatus.COMPLETED) {
                    return result;
                }
                // Check if error is retryable
                if (result.error && this.isRetryableError(result.error, retryPolicy)) {
                    context.metrics.retries++;
                    context.attempt++;
                    // Calculate backoff delay
                    const delay = this.calculateBackoffDelay(context.attempt, retryPolicy);
                    // Emit retry event
                    this.emitEvent(types_1.TaskEventType.RETRYING, task.metadata.id, {
                        attempt: context.attempt,
                        delay
                    });
                    // Wait before retry
                    await new Promise(resolve => setTimeout(resolve, delay));
                }
                else {
                    // Non-retryable error
                    return result;
                }
            }
            catch (error) {
                // Handle unexpected errors
                if (context.attempt >= retryPolicy.maxAttempts) {
                    throw error;
                }
                context.attempt++;
                await new Promise(resolve => setTimeout(resolve, this.calculateBackoffDelay(context.attempt, retryPolicy)));
            }
        }
        // Max attempts reached
        return {
            taskId: task.metadata.id,
            status: types_1.TaskStatus.FAILED,
            error: {
                code: 'MAX_RETRIES_EXCEEDED',
                message: `Task failed after ${retryPolicy.maxAttempts} attempts`,
                timestamp: new Date()
            },
            metrics: context.metrics,
            startedAt: context.startTime,
            completedAt: new Date()
        };
    }
    /**
     * Execute the actual task
     */
    async executeTask(context) {
        const { task, abortController } = context;
        // Create timeout
        const timeoutMs = task.options.timeout || this.config.timeout;
        const timeout = setTimeout(() => {
            abortController.abort();
        }, timeoutMs);
        try {
            // Run validators
            if (task.validators && task.validators.length > 0) {
                for (const validator of task.validators) {
                    const validation = await validator(task);
                    if (!validation.valid) {
                        throw new Error(`Validation failed: ${validation.errors?.map(e => e.message).join(', ')}`);
                    }
                }
            }
            // Execute lifecycle hook
            if (task.hooks?.onBeforeExecute) {
                await task.hooks.onBeforeExecute(task);
            }
            // Execute handler
            let result;
            if (task.handler) {
                const handlerResult = await Promise.race([
                    task.handler(task, task.context),
                    new Promise((_, reject) => {
                        abortController.signal.addEventListener('abort', () => {
                            reject(new Error('Task execution aborted'));
                        });
                    })
                ]);
                result = handlerResult;
            }
            else {
                // No handler, create default result
                result = {
                    taskId: task.metadata.id,
                    status: types_1.TaskStatus.COMPLETED,
                    data: task.payload,
                    startedAt: context.startTime,
                    completedAt: new Date()
                };
            }
            // Run transformers
            if (task.transformers && task.transformers.length > 0) {
                for (const transformer of task.transformers) {
                    result = await transformer(result);
                }
            }
            // Execute lifecycle hook
            if (task.hooks?.onAfterExecute) {
                await task.hooks.onAfterExecute(task, result);
            }
            return result;
        }
        catch (error) {
            // Handle timeout
            if (abortController.signal.aborted) {
                return {
                    taskId: task.metadata.id,
                    status: types_1.TaskStatus.FAILED,
                    error: {
                        code: 'TIMEOUT',
                        message: `Task execution timed out after ${timeoutMs}ms`,
                        timestamp: new Date(),
                        retriable: true
                    },
                    metrics: context.metrics,
                    startedAt: context.startTime,
                    completedAt: new Date()
                };
            }
            // Handle other errors
            return {
                taskId: task.metadata.id,
                status: types_1.TaskStatus.FAILED,
                error: this.createTaskError(error),
                metrics: context.metrics,
                startedAt: context.startTime,
                completedAt: new Date()
            };
        }
        finally {
            clearTimeout(timeout);
        }
    }
    /**
     * Wait for available execution slot
     */
    async waitForSlot() {
        while (this.activeExecutions.size >= this.config.maxConcurrency) {
            await new Promise(resolve => setTimeout(resolve, 10));
        }
    }
    /**
     * Wait for resume if paused
     */
    async waitForResume() {
        while (this.isPaused) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
    }
    /**
     * Check if error is retryable
     */
    isRetryableError(error, policy) {
        if (error.retriable !== undefined) {
            return error.retriable;
        }
        if (policy.retryableErrors) {
            return policy.retryableErrors.includes(error.code);
        }
        return false;
    }
    /**
     * Calculate backoff delay
     */
    calculateBackoffDelay(attempt, policy) {
        let delay;
        switch (policy.backoffType) {
            case 'fixed':
                delay = policy.initialDelay;
                break;
            case 'linear':
                delay = policy.initialDelay * attempt;
                break;
            case 'exponential':
                delay = policy.initialDelay * Math.pow(policy.backoffMultiplier || 2, attempt - 1);
                break;
            default:
                delay = policy.initialDelay;
        }
        if (policy.maxDelay) {
            delay = Math.min(delay, policy.maxDelay);
        }
        return delay;
    }
    /**
     * Create task error from any error
     */
    createTaskError(error) {
        if (error && typeof error === 'object' && 'code' in error) {
            return {
                code: error.code,
                message: error.message || 'Unknown error',
                details: error.details,
                stack: error.stack,
                retriable: error.retriable,
                timestamp: new Date()
            };
        }
        return {
            code: 'UNKNOWN_ERROR',
            message: error?.message || String(error),
            stack: error?.stack,
            timestamp: new Date()
        };
    }
    /**
     * Emit executor event
     */
    emitEvent(type, taskId, data) {
        const event = {
            type,
            taskId,
            timestamp: new Date(),
            data,
            source: 'executor'
        };
        this.eventEmitter.emit(type, event);
    }
    /**
     * Subscribe to executor events
     */
    on(event, listener) {
        this.eventEmitter.on(event, listener);
    }
    /**
     * Unsubscribe from executor events
     */
    off(event, listener) {
        this.eventEmitter.off(event, listener);
    }
}
exports.AdvancedTaskExecutor = AdvancedTaskExecutor;
// ============================================================================
// Resource Monitor
// ============================================================================
/**
 * Monitors resource usage and enforces limits
 */
class ResourceMonitor {
    limits;
    currentUsage;
    constructor(limits) {
        this.limits = limits;
        this.currentUsage = {
            cpu: 0,
            memory: 0,
            disk: 0,
            network: 0
        };
        // Start monitoring
        this.startMonitoring();
    }
    /**
     * Check if resource limits are exceeded
     */
    async checkLimits() {
        if (!this.limits) {
            return;
        }
        this.updateUsage();
        if (this.limits.maxCpu && this.currentUsage.cpu > this.limits.maxCpu) {
            throw new Error(`CPU usage exceeds limit: ${this.currentUsage.cpu}% > ${this.limits.maxCpu}%`);
        }
        if (this.limits.maxMemory && this.currentUsage.memory > this.limits.maxMemory) {
            throw new Error(`Memory usage exceeds limit: ${this.currentUsage.memory}MB > ${this.limits.maxMemory}MB`);
        }
        if (this.limits.maxDisk && this.currentUsage.disk > this.limits.maxDisk) {
            throw new Error(`Disk usage exceeds limit: ${this.currentUsage.disk}MB > ${this.limits.maxDisk}MB`);
        }
        if (this.limits.maxNetworkBandwidth && this.currentUsage.network > this.limits.maxNetworkBandwidth) {
            throw new Error(`Network bandwidth exceeds limit: ${this.currentUsage.network}Mbps > ${this.limits.maxNetworkBandwidth}Mbps`);
        }
    }
    /**
     * Start resource monitoring
     */
    startMonitoring() {
        setInterval(() => {
            this.updateUsage();
        }, 1000);
    }
    /**
     * Update current resource usage
     */
    updateUsage() {
        const usage = process.memoryUsage();
        const cpuUsage = process.cpuUsage();
        this.currentUsage = {
            cpu: this.calculateCpuPercentage(cpuUsage),
            memory: usage.heapUsed / 1024 / 1024, // MB
            disk: 0, // Would need OS-specific implementation
            network: 0 // Would need network monitoring implementation
        };
    }
    /**
     * Calculate CPU percentage
     */
    calculateCpuPercentage(cpuUsage) {
        // Simplified CPU calculation
        const totalTime = cpuUsage.user + cpuUsage.system;
        return (totalTime / 1000000) * 100; // Convert microseconds to percentage
    }
}
exports.ResourceMonitor = ResourceMonitor;
//# sourceMappingURL=task-executor.js.map