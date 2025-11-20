/**
 * @fileoverview Recovery and fault tolerance management system
 * @module @forge/agent-orchestrator/recovery
 * @version 1.0.0
 * @license MIT
 */
import type { RecoveryManagerConfig, RecoveryResult, TaskCheckpoint, CheckpointType, TaskStateSnapshot, SagaOrchestration, CircuitBreakerState, BulkheadIsolation, RecoveryReport } from '../types';
import type { Task } from '@forge/agent-tasks';
/**
 * Recovery manager for fault tolerance
 */
export declare class RecoveryManager {
    private readonly config;
    private readonly strategies;
    private readonly checkpoints;
    private readonly circuitBreakers;
    private readonly bulkheads;
    private readonly sagas;
    private readonly recoveryHistory;
    private readonly statePersistence;
    constructor(config?: Partial<RecoveryManagerConfig>);
    /**
     * Get default recovery strategies
     */
    private getDefaultStrategies;
    /**
     * Initialize recovery strategies
     */
    private initializeStrategies;
    /**
     * Create state persistence
     */
    private createStatePersistence;
    /**
     * Start checkpoint scheduler
     */
    private startCheckpointScheduler;
    /**
     * Recover from failure
     */
    recover(failedTask: Task, error: Error): Promise<RecoveryResult>;
    /**
     * Create checkpoint for task
     */
    createCheckpoint(taskId: string, state: TaskStateSnapshot, type?: CheckpointType): Promise<TaskCheckpoint>;
    /**
     * Restore from checkpoint
     */
    restoreCheckpoint(checkpointId: string): Promise<TaskStateSnapshot>;
    /**
     * Rollback task to previous state
     */
    rollback(taskId: string, targetCheckpointId?: string): Promise<void>;
    /**
     * Create circuit breaker
     */
    createCircuitBreaker(name: string, config?: Partial<CircuitBreakerConfig>): CircuitBreaker;
    /**
     * Get circuit breaker
     */
    getCircuitBreaker(name: string): CircuitBreaker | undefined;
    /**
     * Create bulkhead
     */
    createBulkhead(name: string, maxConcurrentCalls: number, maxWaitDuration: number): Bulkhead;
    /**
     * Get bulkhead
     */
    getBulkhead(name: string): Bulkhead | undefined;
    /**
     * Create saga orchestration
     */
    createSaga(id: string): SagaOrchestration;
    /**
     * Get saga
     */
    getSaga(id: string): SagaOrchestration | undefined;
    /**
     * Convert error to recovery error
     */
    private convertToRecoveryError;
    /**
     * Select recovery strategy
     */
    private selectStrategy;
    /**
     * Execute recovery strategy
     */
    private executeStrategy;
    /**
     * Get task checkpoints
     */
    private getTaskCheckpoints;
    /**
     * Find checkpoint by ID
     */
    private findCheckpoint;
    /**
     * Find last successful checkpoint
     */
    private findLastSuccessfulCheckpoint;
    /**
     * Validate checkpoint
     */
    private validateCheckpoint;
    /**
     * Hash state for validation
     */
    private hashState;
    /**
     * Prune old checkpoints
     */
    private pruneCheckpoints;
    /**
     * Create automatic checkpoints
     */
    private createAutomaticCheckpoints;
    /**
     * Record recovery in history
     */
    private recordRecovery;
    /**
     * Get recovery history
     */
    getRecoveryHistory(): RecoveryReport[];
    /**
     * Get checkpoint list
     */
    getCheckpoints(taskId?: string): TaskCheckpoint[];
}
/**
 * Circuit breaker implementation
 */
export declare class CircuitBreaker {
    private readonly name;
    private readonly config;
    private state;
    private failureCount;
    private successCount;
    private lastFailureTime?;
    private nextRetryTime?;
    constructor(name: string, config?: Partial<CircuitBreakerConfig>);
    execute<T>(fn: () => Promise<T>): Promise<T>;
    private onSuccess;
    private onFailure;
    getState(): CircuitBreakerState;
}
/**
 * Bulkhead implementation
 */
export declare class Bulkhead {
    private readonly name;
    private readonly maxConcurrentCalls;
    private readonly maxWaitDuration;
    private currentConcurrentCalls;
    private queuedCalls;
    private rejectedCalls;
    constructor(name: string, maxConcurrentCalls: number, maxWaitDuration: number);
    execute<T>(fn: () => Promise<T>): Promise<T>;
    private enqueue;
    private processQueue;
    getState(): BulkheadIsolation;
}
interface CircuitBreakerConfig {
    failureThreshold: number;
    successThreshold: number;
    timeout: number;
    resetTimeout: number;
    halfOpenMaxCalls: number;
    monitoringWindow: number;
}
export {};
//# sourceMappingURL=recovery-manager.d.ts.map