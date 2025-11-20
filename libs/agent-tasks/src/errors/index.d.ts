/**
 * @fileoverview Task Error Classes
 * @module @forge/agent-tasks/errors
 * @version 1.0.0
 *
 * Comprehensive error handling for task management system.
 */
import { TaskId, TaskStatus, TaskError } from '../types';
/**
 * Base error class for all task-related errors
 */
export declare class TaskManagementError extends Error {
    readonly code: string;
    readonly timestamp: Date;
    readonly retriable: boolean;
    readonly details?: any;
    constructor(message: string, code: string, retriable?: boolean, details?: any);
    /**
     * Convert to TaskError interface
     */
    toTaskError(): TaskError;
}
/**
 * Error thrown when a task is not found
 */
export declare class TaskNotFoundError extends TaskManagementError {
    constructor(taskId: TaskId);
}
/**
 * Error thrown when a task already exists
 */
export declare class TaskAlreadyExistsError extends TaskManagementError {
    constructor(taskId: TaskId);
}
/**
 * Error thrown when task validation fails
 */
export declare class TaskValidationError extends TaskManagementError {
    constructor(message: string, validationErrors?: any[]);
}
/**
 * Error thrown when task execution fails
 */
export declare class TaskExecutionError extends TaskManagementError {
    constructor(taskId: TaskId, message: string, retriable?: boolean, originalError?: Error);
}
/**
 * Error thrown when task times out
 */
export declare class TaskTimeoutError extends TaskManagementError {
    constructor(taskId: TaskId, timeout: number);
}
/**
 * Error thrown when task is cancelled
 */
export declare class TaskCancelledError extends TaskManagementError {
    constructor(taskId: TaskId, reason?: string);
}
/**
 * Error thrown when queue is full
 */
export declare class QueueFullError extends TaskManagementError {
    constructor(queueName: string, maxSize: number);
}
/**
 * Error thrown when queue is empty
 */
export declare class QueueEmptyError extends TaskManagementError {
    constructor(queueName: string);
}
/**
 * Error thrown when state transition is invalid
 */
export declare class InvalidStateTransitionError extends TaskManagementError {
    constructor(taskId: TaskId, fromState: TaskStatus, toState: TaskStatus);
}
/**
 * Error thrown when dependency cycle is detected
 */
export declare class DependencyCycleError extends TaskManagementError {
    constructor(cycle: TaskId[]);
}
/**
 * Error thrown when dependency is not met
 */
export declare class UnmetDependencyError extends TaskManagementError {
    constructor(taskId: TaskId, dependency: TaskId);
}
/**
 * Error thrown when resource limit is exceeded
 */
export declare class ResourceLimitExceededError extends TaskManagementError {
    constructor(resource: string, limit: number, current: number);
}
/**
 * Error thrown when persistence operation fails
 */
export declare class PersistenceError extends TaskManagementError {
    constructor(operation: string, reason: string);
}
/**
 * Error thrown when scheduler operation fails
 */
export declare class SchedulerError extends TaskManagementError {
    constructor(message: string, details?: any);
}
/**
 * Error thrown when retry limit is exceeded
 */
export declare class RetryLimitExceededError extends TaskManagementError {
    constructor(taskId: TaskId, attempts: number, maxAttempts: number);
}
/**
 * Error thrown when checkpoint operation fails
 */
export declare class CheckpointError extends TaskManagementError {
    constructor(taskId: TaskId, operation: string, reason: string);
}
/**
 * Error thrown when monitoring operation fails
 */
export declare class MonitoringError extends TaskManagementError {
    constructor(message: string, details?: any);
}
/**
 * Error thrown when aggregation operation fails
 */
export declare class AggregationError extends TaskManagementError {
    constructor(message: string, details?: any);
}
/**
 * Error classifier for determining error types and handling
 */
export declare class ErrorClassifier {
    private static readonly NETWORK_ERROR_PATTERNS;
    private static readonly RESOURCE_ERROR_PATTERNS;
    /**
     * Classify error and determine if it's retriable
     */
    static classify(error: Error): {
        category: string;
        retriable: boolean;
        severity: 'critical' | 'error' | 'warning';
    };
    /**
     * Convert any error to TaskError
     */
    static toTaskError(error: any): TaskError;
    /**
     * Create error from code
     */
    static fromCode(code: string, message?: string, details?: any): TaskManagementError;
}
/**
 * Error aggregator for collecting and analyzing multiple errors
 */
export declare class ErrorAggregator {
    private errors;
    /**
     * Add an error
     */
    add(error: TaskError, taskId?: TaskId): void;
    /**
     * Get all errors
     */
    getAll(): typeof this.errors;
    /**
     * Get errors by code
     */
    getByCode(code: string): typeof this.errors;
    /**
     * Get errors by task
     */
    getByTask(taskId: TaskId): typeof this.errors;
    /**
     * Get error summary
     */
    getSummary(): {
        total: number;
        byCode: Map<string, number>;
        retriable: number;
        critical: number;
        mostCommon?: string;
    };
    /**
     * Clear errors
     */
    clear(): void;
}
export * from '../types';
//# sourceMappingURL=index.d.ts.map