/**
 * @fileoverview Recovery and fault tolerance management system
 * @module @forge/agent-orchestrator/recovery
 * @version 1.0.0
 * @license MIT
 */
import { RecoveryError, CheckpointError, RollbackError, CircuitBreakerError, } from '../errors';
/**
 * Recovery manager for fault tolerance
 */
export class RecoveryManager {
    config;
    strategies;
    checkpoints;
    circuitBreakers;
    bulkheads;
    sagas;
    recoveryHistory;
    statePersistence;
    constructor(config = {}) {
        this.config = {
            autoRecover: config.autoRecover ?? true,
            strategies: config.strategies ?? this.getDefaultStrategies(),
            maxAttempts: config.maxAttempts ?? 3,
            timeout: config.timeout ?? 30000,
            checkpointInterval: config.checkpointInterval ?? 60000,
            enableRollback: config.enableRollback ?? true,
            statePersistence: config.statePersistence ?? {
                storageType: StorageType.MEMORY,
                storageOptions: {},
                interval: 60000,
                compression: false,
                encryption: false,
            },
            hooks: config.hooks,
            ...config,
        };
        this.strategies = new Map();
        this.checkpoints = new Map();
        this.circuitBreakers = new Map();
        this.bulkheads = new Map();
        this.sagas = new Map();
        this.recoveryHistory = [];
        // Initialize components
        this.initializeStrategies();
        this.statePersistence = this.createStatePersistence();
        // Start checkpoint scheduling if enabled
        if (this.config.checkpointInterval > 0) {
            this.startCheckpointScheduler();
        }
    }
    /**
     * Get default recovery strategies
     */
    getDefaultStrategies() {
        return [
            {
                type: RecoveryStrategyType.RETRY,
                priority: 1,
                enabledFor: [{ type: 'network', severity: ErrorSeverity.LOW }],
                options: {
                    retry: {
                        maxAttempts: 3,
                        initialDelay: 1000,
                        maxDelay: 10000,
                        backoffMultiplier: 2,
                        backoffType: BackoffType.EXPONENTIAL,
                        jitter: 0.1,
                    },
                },
            },
            {
                type: RecoveryStrategyType.CIRCUIT_BREAKER,
                priority: 2,
                enabledFor: [{ type: 'service', severity: ErrorSeverity.HIGH }],
                options: {
                    circuitBreaker: {
                        failureThreshold: 5,
                        successThreshold: 2,
                        timeout: 10000,
                        resetTimeout: 30000,
                        halfOpenMaxCalls: 3,
                        monitoringWindow: 60000,
                    },
                },
            },
            {
                type: RecoveryStrategyType.ROLLBACK,
                priority: 3,
                enabledFor: [{ type: 'critical', severity: ErrorSeverity.CRITICAL }],
                options: {
                    rollback: {
                        strategy: RollbackStrategy.CHECKPOINT,
                        checkpointSelection: CheckpointSelection.LAST_SUCCESSFUL,
                        preservePartialResults: false,
                        timeout: 60000,
                        cascade: true,
                    },
                },
            },
        ];
    }
    /**
     * Initialize recovery strategies
     */
    initializeStrategies() {
        this.strategies.set(RecoveryStrategyType.RETRY, new RetryStrategy(this.config));
        this.strategies.set(RecoveryStrategyType.ROLLBACK, new RollbackStrategy(this.config));
        this.strategies.set(RecoveryStrategyType.COMPENSATE, new CompensationStrategy(this.config));
        this.strategies.set(RecoveryStrategyType.CHECKPOINT_RESTORE, new CheckpointRestoreStrategy(this.config));
        this.strategies.set(RecoveryStrategyType.CIRCUIT_BREAKER, new CircuitBreakerStrategy(this.config));
        this.strategies.set(RecoveryStrategyType.FAILOVER, new FailoverStrategy(this.config));
        this.strategies.set(RecoveryStrategyType.GRACEFUL_DEGRADATION, new GracefulDegradationStrategy(this.config));
        this.strategies.set(RecoveryStrategyType.SAGA, new SagaStrategy(this.config));
        this.strategies.set(RecoveryStrategyType.BULKHEAD, new BulkheadStrategy(this.config));
    }
    /**
     * Create state persistence
     */
    createStatePersistence() {
        switch (this.config.statePersistence.storageType) {
            case StorageType.MEMORY:
                return new MemoryPersistence();
            case StorageType.FILE:
                return new FilePersistence(this.config.statePersistence.storageOptions);
            default:
                return new MemoryPersistence();
        }
    }
    /**
     * Start checkpoint scheduler
     */
    startCheckpointScheduler() {
        setInterval(async () => {
            try {
                await this.createAutomaticCheckpoints();
            }
            catch (error) {
                console.error('Failed to create automatic checkpoints:', error);
            }
        }, this.config.checkpointInterval);
    }
    /**
     * Recover from failure
     */
    async recover(failedTask, error) {
        const startTime = Date.now();
        const recoveryId = `recovery-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        try {
            // Call before hook if defined
            if (this.config.hooks?.beforeRecover) {
                await this.config.hooks.beforeRecover({
                    id: recoveryId,
                    failedTask,
                    error: this.convertToRecoveryError(error),
                    strategy: RecoveryStrategyType.RETRY,
                    attempt: 1,
                    maxAttempts: this.config.maxAttempts,
                    state: RecoveryState.PENDING,
                    metadata: {
                        startTime,
                        actions: [],
                        affectedResources: [failedTask.id],
                        stateChanges: [],
                    },
                    checkpoints: await this.getTaskCheckpoints(failedTask.id),
                });
            }
            // Analyze error and select strategy
            const strategy = this.selectStrategy(error);
            if (!strategy) {
                throw new RecoveryError('No suitable recovery strategy found');
            }
            // Create recovery context
            const context = {
                id: recoveryId,
                failedTask,
                error: this.convertToRecoveryError(error),
                strategy,
                attempt: 1,
                maxAttempts: this.config.maxAttempts,
                state: RecoveryState.RECOVERING,
                metadata: {
                    startTime,
                    actions: [],
                    affectedResources: [failedTask.id],
                    stateChanges: [],
                },
                checkpoints: await this.getTaskCheckpoints(failedTask.id),
            };
            // Execute recovery strategy
            const result = await this.executeStrategy(context);
            // Call after hook if defined
            if (this.config.hooks?.afterRecover) {
                await this.config.hooks.afterRecover(context, result);
            }
            // Record recovery in history
            this.recordRecovery(context, result);
            return result;
        }
        catch (error) {
            // Call failure hook if defined
            if (this.config.hooks?.onRecoveryFailure) {
                await this.config.hooks.onRecoveryFailure({}, error);
            }
            throw new RecoveryError(`Recovery failed: ${error instanceof Error ? error.message : String(error)}`, { taskId: failedTask.id });
        }
    }
    /**
     * Create checkpoint for task
     */
    async createCheckpoint(taskId, state, type = CheckpointType.MANUAL) {
        try {
            const checkpoint = {
                id: `checkpoint-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                taskId,
                timestamp: Date.now(),
                type,
                state,
                metadata: {
                    createdBy: 'orchestrator',
                    reason: 'Manual checkpoint',
                    size: JSON.stringify(state).length,
                    hash: this.hashState(state),
                },
                isValid: true,
            };
            // Persist checkpoint
            await this.statePersistence.saveCheckpoint(checkpoint);
            // Store in memory
            const taskCheckpoints = this.checkpoints.get(taskId) || [];
            taskCheckpoints.push(checkpoint);
            this.checkpoints.set(taskId, taskCheckpoints);
            // Prune old checkpoints
            this.pruneCheckpoints(taskId);
            return checkpoint;
        }
        catch (error) {
            throw new CheckpointError('create', error instanceof Error ? error.message : String(error));
        }
    }
    /**
     * Restore from checkpoint
     */
    async restoreCheckpoint(checkpointId) {
        try {
            // Find checkpoint
            let checkpoint;
            for (const checkpoints of this.checkpoints.values()) {
                checkpoint = checkpoints.find(cp => cp.id === checkpointId);
                if (checkpoint)
                    break;
            }
            if (!checkpoint) {
                // Try loading from persistence
                checkpoint = await this.statePersistence.loadCheckpoint(checkpointId);
            }
            if (!checkpoint) {
                throw new CheckpointError('restore', 'Checkpoint not found', checkpointId);
            }
            // Validate checkpoint
            if (!this.validateCheckpoint(checkpoint)) {
                throw new CheckpointError('validate', 'Checkpoint validation failed', checkpointId);
            }
            return checkpoint.state;
        }
        catch (error) {
            if (error instanceof CheckpointError) {
                throw error;
            }
            throw new CheckpointError('restore', error instanceof Error ? error.message : String(error), checkpointId);
        }
    }
    /**
     * Rollback task to previous state
     */
    async rollback(taskId, targetCheckpointId) {
        const startTime = Date.now();
        try {
            // Call before hook if defined
            if (this.config.hooks?.beforeRollback) {
                const checkpoint = targetCheckpointId
                    ? await this.findCheckpoint(targetCheckpointId)
                    : await this.findLastSuccessfulCheckpoint(taskId);
                if (!checkpoint) {
                    throw new RollbackError(taskId, 'unknown', 'No checkpoint found');
                }
                await this.config.hooks.beforeRollback({
                    id: `rollback-${Date.now()}`,
                    targetCheckpoint: checkpoint,
                    tasks: [taskId],
                    reason: 'Manual rollback',
                    state: RollbackState.PREPARING,
                    progress: {
                        totalSteps: 1,
                        completedSteps: 0,
                        currentStep: 'Preparing',
                        percentage: 0,
                    },
                });
            }
            // Find target checkpoint
            const checkpoint = targetCheckpointId
                ? await this.findCheckpoint(targetCheckpointId)
                : await this.findLastSuccessfulCheckpoint(taskId);
            if (!checkpoint) {
                throw new RollbackError(taskId, 'unknown', 'No checkpoint found');
            }
            // Restore state
            const state = await this.restoreCheckpoint(checkpoint.id);
            // Apply state (simplified - would actually update task)
            console.log(`Rolled back task ${taskId} to checkpoint ${checkpoint.id}`);
            // Call after hook if defined
            if (this.config.hooks?.afterRollback) {
                await this.config.hooks.afterRollback({
                    id: `rollback-${Date.now()}`,
                    targetCheckpoint: checkpoint,
                    tasks: [taskId],
                    reason: 'Manual rollback',
                    state: RollbackState.COMPLETED,
                    progress: {
                        totalSteps: 1,
                        completedSteps: 1,
                        currentStep: 'Completed',
                        percentage: 100,
                    },
                });
            }
        }
        catch (error) {
            if (error instanceof RollbackError) {
                throw error;
            }
            throw new RollbackError(taskId, targetCheckpointId || 'last-successful', error instanceof Error ? error.message : String(error));
        }
    }
    /**
     * Create circuit breaker
     */
    createCircuitBreaker(name, config) {
        const breaker = new CircuitBreaker(name, config);
        this.circuitBreakers.set(name, breaker);
        return breaker;
    }
    /**
     * Get circuit breaker
     */
    getCircuitBreaker(name) {
        return this.circuitBreakers.get(name);
    }
    /**
     * Create bulkhead
     */
    createBulkhead(name, maxConcurrentCalls, maxWaitDuration) {
        const bulkhead = new Bulkhead(name, maxConcurrentCalls, maxWaitDuration);
        this.bulkheads.set(name, bulkhead);
        return bulkhead;
    }
    /**
     * Get bulkhead
     */
    getBulkhead(name) {
        return this.bulkheads.get(name);
    }
    /**
     * Create saga orchestration
     */
    createSaga(id) {
        const saga = {
            id,
            steps: [],
            currentStep: 0,
            state: SagaState.EXECUTING,
            compensationStack: [],
        };
        this.sagas.set(id, saga);
        return saga;
    }
    /**
     * Get saga
     */
    getSaga(id) {
        return this.sagas.get(id);
    }
    /**
     * Convert error to recovery error
     */
    convertToRecoveryError(error) {
        return {
            code: 'UNKNOWN',
            message: error.message,
            stack: error.stack,
            severity: ErrorSeverity.MEDIUM,
            timestamp: Date.now(),
            retryable: true,
        };
    }
    /**
     * Select recovery strategy
     */
    selectStrategy(error) {
        // Analyze error and select best strategy
        for (const config of this.config.strategies) {
            for (const condition of config.enabledFor) {
                if (error.message.includes(condition.type)) {
                    return config.type;
                }
            }
        }
        // Default to retry
        return RecoveryStrategyType.RETRY;
    }
    /**
     * Execute recovery strategy
     */
    async executeStrategy(context) {
        const strategy = this.strategies.get(context.strategy);
        if (!strategy) {
            throw new RecoveryError(`Unknown strategy: ${context.strategy}`);
        }
        return strategy.execute(context);
    }
    /**
     * Get task checkpoints
     */
    async getTaskCheckpoints(taskId) {
        const memoryCheckpoints = this.checkpoints.get(taskId) || [];
        const persistedCheckpoints = await this.statePersistence.loadTaskCheckpoints(taskId);
        // Merge and deduplicate
        const allCheckpoints = [...memoryCheckpoints];
        for (const checkpoint of persistedCheckpoints) {
            if (!allCheckpoints.find(cp => cp.id === checkpoint.id)) {
                allCheckpoints.push(checkpoint);
            }
        }
        return allCheckpoints;
    }
    /**
     * Find checkpoint by ID
     */
    async findCheckpoint(checkpointId) {
        for (const checkpoints of this.checkpoints.values()) {
            const checkpoint = checkpoints.find(cp => cp.id === checkpointId);
            if (checkpoint)
                return checkpoint;
        }
        return this.statePersistence.loadCheckpoint(checkpointId);
    }
    /**
     * Find last successful checkpoint
     */
    async findLastSuccessfulCheckpoint(taskId) {
        const checkpoints = await this.getTaskCheckpoints(taskId);
        // Sort by timestamp descending
        checkpoints.sort((a, b) => b.timestamp - a.timestamp);
        // Find last valid checkpoint
        return checkpoints.find(cp => cp.isValid);
    }
    /**
     * Validate checkpoint
     */
    validateCheckpoint(checkpoint) {
        // Verify hash
        const currentHash = this.hashState(checkpoint.state);
        return currentHash === checkpoint.metadata.hash;
    }
    /**
     * Hash state for validation
     */
    hashState(state) {
        // Simple hash - in real implementation would use crypto
        return JSON.stringify(state).length.toString();
    }
    /**
     * Prune old checkpoints
     */
    pruneCheckpoints(taskId) {
        const checkpoints = this.checkpoints.get(taskId) || [];
        // Keep only last 10 checkpoints
        if (checkpoints.length > 10) {
            this.checkpoints.set(taskId, checkpoints.slice(-10));
        }
    }
    /**
     * Create automatic checkpoints
     */
    async createAutomaticCheckpoints() {
        // This would checkpoint all active tasks
        // Simplified for this implementation
    }
    /**
     * Record recovery in history
     */
    recordRecovery(context, result) {
        const report = {
            id: `report-${Date.now()}`,
            timestamp: Date.now(),
            attempts: [{
                    attemptNumber: context.attempt,
                    strategy: context.strategy,
                    timestamp: context.metadata.startTime,
                    duration: Date.now() - context.metadata.startTime,
                    result: result.success ? 'success' : 'failure',
                }],
            overallSuccess: result.success,
            totalDuration: Date.now() - context.metadata.startTime,
            impactAnalysis: {
                availabilityImpact: 0,
                performanceImpact: {
                    latencyIncrease: 0,
                    throughputDecrease: 0,
                    resourceOverhead: { cpu: 0, memory: 0 },
                },
                userImpact: {
                    usersAffected: 0,
                    duration: 0,
                    severity: 'minimal',
                },
            },
            lessonsLearned: [],
        };
        this.recoveryHistory.push(report);
        // Keep only last 100 reports
        if (this.recoveryHistory.length > 100) {
            this.recoveryHistory.shift();
        }
    }
    /**
     * Get recovery history
     */
    getRecoveryHistory() {
        return [...this.recoveryHistory];
    }
    /**
     * Get checkpoint list
     */
    getCheckpoints(taskId) {
        if (taskId) {
            return this.checkpoints.get(taskId) || [];
        }
        const allCheckpoints = [];
        for (const checkpoints of this.checkpoints.values()) {
            allCheckpoints.push(...checkpoints);
        }
        return allCheckpoints;
    }
}
/**
 * Retry recovery strategy
 */
class RetryStrategy {
    config;
    constructor(config) {
        this.config = config;
    }
    async execute(context) {
        const retryConfig = this.config.strategies
            .find(s => s.type === RecoveryStrategyType.RETRY)
            ?.options.retry;
        if (!retryConfig) {
            throw new RecoveryError('Retry configuration not found');
        }
        let lastError;
        for (let attempt = 1; attempt <= retryConfig.maxAttempts; attempt++) {
            try {
                // Simulate task retry
                await this.delay(this.calculateDelay(attempt, retryConfig));
                // If successful
                return {
                    success: true,
                    strategy: RecoveryStrategyType.RETRY,
                    duration: Date.now() - context.metadata.startTime,
                    tasksRecovered: [context.failedTask.id],
                };
            }
            catch (error) {
                lastError = error;
            }
        }
        return {
            success: false,
            strategy: RecoveryStrategyType.RETRY,
            duration: Date.now() - context.metadata.startTime,
            tasksRecovered: [],
            tasksFailed: [context.failedTask.id],
        };
    }
    calculateDelay(attempt, config) {
        let delay = config.initialDelay;
        switch (config.backoffType) {
            case BackoffType.EXPONENTIAL:
                delay = config.initialDelay * Math.pow(config.backoffMultiplier, attempt - 1);
                break;
            case BackoffType.LINEAR:
                delay = config.initialDelay * attempt;
                break;
            case BackoffType.FIBONACCI:
                delay = this.fibonacci(attempt) * config.initialDelay;
                break;
        }
        // Apply jitter
        if (config.jitter) {
            delay += delay * (Math.random() * config.jitter);
        }
        return Math.min(delay, config.maxDelay);
    }
    fibonacci(n) {
        if (n <= 1)
            return n;
        return this.fibonacci(n - 1) + this.fibonacci(n - 2);
    }
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
// Additional strategy implementations (simplified)
class RollbackStrategy {
    config;
    constructor(config) {
        this.config = config;
    }
    async execute(context) {
        return {
            success: true,
            strategy: RecoveryStrategyType.ROLLBACK,
            duration: 0,
            tasksRecovered: [context.failedTask.id],
        };
    }
}
class CompensationStrategy {
    config;
    constructor(config) {
        this.config = config;
    }
    async execute(context) {
        return {
            success: true,
            strategy: RecoveryStrategyType.COMPENSATE,
            duration: 0,
            tasksRecovered: [context.failedTask.id],
        };
    }
}
class CheckpointRestoreStrategy {
    config;
    constructor(config) {
        this.config = config;
    }
    async execute(context) {
        return {
            success: true,
            strategy: RecoveryStrategyType.CHECKPOINT_RESTORE,
            duration: 0,
            tasksRecovered: [context.failedTask.id],
        };
    }
}
class CircuitBreakerStrategy {
    config;
    constructor(config) {
        this.config = config;
    }
    async execute(context) {
        return {
            success: true,
            strategy: RecoveryStrategyType.CIRCUIT_BREAKER,
            duration: 0,
            tasksRecovered: [context.failedTask.id],
        };
    }
}
class FailoverStrategy {
    config;
    constructor(config) {
        this.config = config;
    }
    async execute(context) {
        return {
            success: true,
            strategy: RecoveryStrategyType.FAILOVER,
            duration: 0,
            tasksRecovered: [context.failedTask.id],
        };
    }
}
class GracefulDegradationStrategy {
    config;
    constructor(config) {
        this.config = config;
    }
    async execute(context) {
        return {
            success: true,
            strategy: RecoveryStrategyType.GRACEFUL_DEGRADATION,
            duration: 0,
            tasksRecovered: [context.failedTask.id],
        };
    }
}
class SagaStrategy {
    config;
    constructor(config) {
        this.config = config;
    }
    async execute(context) {
        return {
            success: true,
            strategy: RecoveryStrategyType.SAGA,
            duration: 0,
            tasksRecovered: [context.failedTask.id],
        };
    }
}
class BulkheadStrategy {
    config;
    constructor(config) {
        this.config = config;
    }
    async execute(context) {
        return {
            success: true,
            strategy: RecoveryStrategyType.BULKHEAD,
            duration: 0,
            tasksRecovered: [context.failedTask.id],
        };
    }
}
/**
 * Circuit breaker implementation
 */
export class CircuitBreaker {
    name;
    config;
    state = BreakerState.CLOSED;
    failureCount = 0;
    successCount = 0;
    lastFailureTime;
    nextRetryTime;
    constructor(name, config = {}) {
        this.name = name;
        this.config = config;
        this.config = {
            failureThreshold: 5,
            successThreshold: 2,
            timeout: 10000,
            resetTimeout: 30000,
            halfOpenMaxCalls: 3,
            monitoringWindow: 60000,
            ...config,
        };
    }
    async execute(fn) {
        if (this.state === BreakerState.OPEN) {
            if (Date.now() < (this.nextRetryTime || 0)) {
                throw new CircuitBreakerError(this.name, 'open');
            }
            this.state = BreakerState.HALF_OPEN;
        }
        try {
            const result = await fn();
            this.onSuccess();
            return result;
        }
        catch (error) {
            this.onFailure();
            throw error;
        }
    }
    onSuccess() {
        this.failureCount = 0;
        if (this.state === BreakerState.HALF_OPEN) {
            this.successCount++;
            if (this.successCount >= this.config.successThreshold) {
                this.state = BreakerState.CLOSED;
                this.successCount = 0;
            }
        }
    }
    onFailure() {
        this.failureCount++;
        this.lastFailureTime = Date.now();
        if (this.failureCount >= this.config.failureThreshold) {
            this.state = BreakerState.OPEN;
            this.nextRetryTime = Date.now() + this.config.resetTimeout;
            this.failureCount = 0;
        }
    }
    getState() {
        return {
            name: this.name,
            state: this.state,
            failureCount: this.failureCount,
            successCount: this.successCount,
            lastFailureTime: this.lastFailureTime,
            nextRetryTime: this.nextRetryTime,
            statistics: {
                totalCalls: 0,
                successfulCalls: 0,
                failedCalls: 0,
                rejectedCalls: 0,
                avgResponseTime: 0,
                errorRate: 0,
            },
        };
    }
}
/**
 * Bulkhead implementation
 */
export class Bulkhead {
    name;
    maxConcurrentCalls;
    maxWaitDuration;
    currentConcurrentCalls = 0;
    queuedCalls = [];
    rejectedCalls = 0;
    constructor(name, maxConcurrentCalls, maxWaitDuration) {
        this.name = name;
        this.maxConcurrentCalls = maxConcurrentCalls;
        this.maxWaitDuration = maxWaitDuration;
    }
    async execute(fn) {
        if (this.currentConcurrentCalls >= this.maxConcurrentCalls) {
            return this.enqueue(fn);
        }
        this.currentConcurrentCalls++;
        try {
            return await fn();
        }
        finally {
            this.currentConcurrentCalls--;
            this.processQueue();
        }
    }
    async enqueue(fn) {
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                this.rejectedCalls++;
                reject(new Error('Bulkhead timeout'));
            }, this.maxWaitDuration);
            this.queuedCalls.push(() => {
                clearTimeout(timeout);
                this.execute(fn).then(resolve, reject);
            });
        });
    }
    processQueue() {
        if (this.queuedCalls.length > 0 && this.currentConcurrentCalls < this.maxConcurrentCalls) {
            const next = this.queuedCalls.shift();
            if (next)
                next();
        }
    }
    getState() {
        return {
            name: this.name,
            maxConcurrentCalls: this.maxConcurrentCalls,
            maxWaitDuration: this.maxWaitDuration,
            currentConcurrentCalls: this.currentConcurrentCalls,
            queueSize: this.queuedCalls.length,
            rejectedCalls: this.rejectedCalls,
        };
    }
}
/**
 * Memory-based state persistence
 */
class MemoryPersistence {
    checkpoints = new Map();
    async saveCheckpoint(checkpoint) {
        this.checkpoints.set(checkpoint.id, checkpoint);
    }
    async loadCheckpoint(checkpointId) {
        return this.checkpoints.get(checkpointId);
    }
    async loadTaskCheckpoints(taskId) {
        const checkpoints = [];
        for (const checkpoint of this.checkpoints.values()) {
            if (checkpoint.taskId === taskId) {
                checkpoints.push(checkpoint);
            }
        }
        return checkpoints;
    }
}
/**
 * File-based state persistence
 */
class FilePersistence {
    options;
    constructor(options) {
        this.options = options;
    }
    async saveCheckpoint(checkpoint) {
        // Would write to file system
    }
    async loadCheckpoint(checkpointId) {
        // Would read from file system
        return undefined;
    }
    async loadTaskCheckpoints(taskId) {
        // Would read from file system
        return [];
    }
}
// Enums and types used in implementation
var StorageType;
(function (StorageType) {
    StorageType["MEMORY"] = "memory";
    StorageType["FILE"] = "file";
    StorageType["DATABASE"] = "database";
    StorageType["REDIS"] = "redis";
    StorageType["S3"] = "s3";
})(StorageType || (StorageType = {}));
(function (RollbackStrategy) {
    RollbackStrategy["FULL"] = "full";
    RollbackStrategy["PARTIAL"] = "partial";
    RollbackStrategy["CHECKPOINT"] = "checkpoint";
    RollbackStrategy["COMPENSATING"] = "compensating";
    RollbackStrategy["SAVEPOINT"] = "savepoint";
})(RollbackStrategy || (RollbackStrategy = {}));
var CheckpointSelection;
(function (CheckpointSelection) {
    CheckpointSelection["LATEST"] = "latest";
    CheckpointSelection["LAST_SUCCESSFUL"] = "last-successful";
    CheckpointSelection["SPECIFIC"] = "specific";
    CheckpointSelection["OLDEST"] = "oldest";
})(CheckpointSelection || (CheckpointSelection = {}));
//# sourceMappingURL=recovery-manager.js.map