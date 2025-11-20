"use strict";
/**
 * @fileoverview Task Error Classes
 * @module @forge/agent-tasks/errors
 * @version 1.0.0
 *
 * Comprehensive error handling for task management system.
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
exports.ErrorAggregator = exports.ErrorClassifier = exports.AggregationError = exports.MonitoringError = exports.CheckpointError = exports.RetryLimitExceededError = exports.SchedulerError = exports.PersistenceError = exports.ResourceLimitExceededError = exports.UnmetDependencyError = exports.DependencyCycleError = exports.InvalidStateTransitionError = exports.QueueEmptyError = exports.QueueFullError = exports.TaskCancelledError = exports.TaskTimeoutError = exports.TaskExecutionError = exports.TaskValidationError = exports.TaskAlreadyExistsError = exports.TaskNotFoundError = exports.TaskManagementError = void 0;
// ============================================================================
// Base Error Class
// ============================================================================
/**
 * Base error class for all task-related errors
 */
class TaskManagementError extends Error {
    code;
    timestamp;
    retriable;
    details;
    constructor(message, code, retriable = false, details) {
        super(message);
        this.name = this.constructor.name;
        this.code = code;
        this.timestamp = new Date();
        this.retriable = retriable;
        this.details = details;
        // Maintains proper stack trace for where error was thrown
        Error.captureStackTrace(this, this.constructor);
    }
    /**
     * Convert to TaskError interface
     */
    toTaskError() {
        return {
            code: this.code,
            message: this.message,
            details: this.details,
            stack: this.stack,
            retriable: this.retriable,
            timestamp: this.timestamp
        };
    }
}
exports.TaskManagementError = TaskManagementError;
// ============================================================================
// Specific Error Classes
// ============================================================================
/**
 * Error thrown when a task is not found
 */
class TaskNotFoundError extends TaskManagementError {
    constructor(taskId) {
        super(`Task with ID '${taskId}' not found`, 'TASK_NOT_FOUND', false, { taskId });
    }
}
exports.TaskNotFoundError = TaskNotFoundError;
/**
 * Error thrown when a task already exists
 */
class TaskAlreadyExistsError extends TaskManagementError {
    constructor(taskId) {
        super(`Task with ID '${taskId}' already exists`, 'TASK_ALREADY_EXISTS', false, { taskId });
    }
}
exports.TaskAlreadyExistsError = TaskAlreadyExistsError;
/**
 * Error thrown when task validation fails
 */
class TaskValidationError extends TaskManagementError {
    constructor(message, validationErrors) {
        super(message, 'TASK_VALIDATION_ERROR', false, { validationErrors });
    }
}
exports.TaskValidationError = TaskValidationError;
/**
 * Error thrown when task execution fails
 */
class TaskExecutionError extends TaskManagementError {
    constructor(taskId, message, retriable = false, originalError) {
        super(`Task '${taskId}' execution failed: ${message}`, 'TASK_EXECUTION_ERROR', retriable, { taskId, originalError: originalError?.message });
    }
}
exports.TaskExecutionError = TaskExecutionError;
/**
 * Error thrown when task times out
 */
class TaskTimeoutError extends TaskManagementError {
    constructor(taskId, timeout) {
        super(`Task '${taskId}' timed out after ${timeout}ms`, 'TASK_TIMEOUT', true, { taskId, timeout });
    }
}
exports.TaskTimeoutError = TaskTimeoutError;
/**
 * Error thrown when task is cancelled
 */
class TaskCancelledError extends TaskManagementError {
    constructor(taskId, reason) {
        super(`Task '${taskId}' was cancelled${reason ? `: ${reason}` : ''}`, 'TASK_CANCELLED', false, { taskId, reason });
    }
}
exports.TaskCancelledError = TaskCancelledError;
/**
 * Error thrown when queue is full
 */
class QueueFullError extends TaskManagementError {
    constructor(queueName, maxSize) {
        super(`Queue '${queueName}' is full (max size: ${maxSize})`, 'QUEUE_FULL', true, { queueName, maxSize });
    }
}
exports.QueueFullError = QueueFullError;
/**
 * Error thrown when queue is empty
 */
class QueueEmptyError extends TaskManagementError {
    constructor(queueName) {
        super(`Queue '${queueName}' is empty`, 'QUEUE_EMPTY', false, { queueName });
    }
}
exports.QueueEmptyError = QueueEmptyError;
/**
 * Error thrown when state transition is invalid
 */
class InvalidStateTransitionError extends TaskManagementError {
    constructor(taskId, fromState, toState) {
        super(`Invalid state transition for task '${taskId}' from '${fromState}' to '${toState}'`, 'INVALID_STATE_TRANSITION', false, { taskId, fromState, toState });
    }
}
exports.InvalidStateTransitionError = InvalidStateTransitionError;
/**
 * Error thrown when dependency cycle is detected
 */
class DependencyCycleError extends TaskManagementError {
    constructor(cycle) {
        super(`Dependency cycle detected: ${cycle.join(' -> ')}`, 'DEPENDENCY_CYCLE', false, { cycle });
    }
}
exports.DependencyCycleError = DependencyCycleError;
/**
 * Error thrown when dependency is not met
 */
class UnmetDependencyError extends TaskManagementError {
    constructor(taskId, dependency) {
        super(`Task '${taskId}' has unmet dependency: '${dependency}'`, 'UNMET_DEPENDENCY', true, { taskId, dependency });
    }
}
exports.UnmetDependencyError = UnmetDependencyError;
/**
 * Error thrown when resource limit is exceeded
 */
class ResourceLimitExceededError extends TaskManagementError {
    constructor(resource, limit, current) {
        super(`Resource limit exceeded for '${resource}': ${current} > ${limit}`, 'RESOURCE_LIMIT_EXCEEDED', true, { resource, limit, current });
    }
}
exports.ResourceLimitExceededError = ResourceLimitExceededError;
/**
 * Error thrown when persistence operation fails
 */
class PersistenceError extends TaskManagementError {
    constructor(operation, reason) {
        super(`Persistence operation '${operation}' failed: ${reason}`, 'PERSISTENCE_ERROR', true, { operation, reason });
    }
}
exports.PersistenceError = PersistenceError;
/**
 * Error thrown when scheduler operation fails
 */
class SchedulerError extends TaskManagementError {
    constructor(message, details) {
        super(message, 'SCHEDULER_ERROR', false, details);
    }
}
exports.SchedulerError = SchedulerError;
/**
 * Error thrown when retry limit is exceeded
 */
class RetryLimitExceededError extends TaskManagementError {
    constructor(taskId, attempts, maxAttempts) {
        super(`Task '${taskId}' exceeded retry limit: ${attempts}/${maxAttempts} attempts`, 'RETRY_LIMIT_EXCEEDED', false, { taskId, attempts, maxAttempts });
    }
}
exports.RetryLimitExceededError = RetryLimitExceededError;
/**
 * Error thrown when checkpoint operation fails
 */
class CheckpointError extends TaskManagementError {
    constructor(taskId, operation, reason) {
        super(`Checkpoint operation '${operation}' failed for task '${taskId}': ${reason}`, 'CHECKPOINT_ERROR', false, { taskId, operation, reason });
    }
}
exports.CheckpointError = CheckpointError;
/**
 * Error thrown when monitoring operation fails
 */
class MonitoringError extends TaskManagementError {
    constructor(message, details) {
        super(message, 'MONITORING_ERROR', false, details);
    }
}
exports.MonitoringError = MonitoringError;
/**
 * Error thrown when aggregation operation fails
 */
class AggregationError extends TaskManagementError {
    constructor(message, details) {
        super(message, 'AGGREGATION_ERROR', false, details);
    }
}
exports.AggregationError = AggregationError;
// ============================================================================
// Error Utilities
// ============================================================================
/**
 * Error classifier for determining error types and handling
 */
class ErrorClassifier {
    static NETWORK_ERROR_PATTERNS = [
        /ECONNREFUSED/i,
        /ETIMEDOUT/i,
        /ENOTFOUND/i,
        /ENETUNREACH/i,
        /EHOSTUNREACH/i,
        /EPIPE/i,
        /ECONNRESET/i
    ];
    static RESOURCE_ERROR_PATTERNS = [
        /ENOMEM/i,
        /EMFILE/i,
        /ENOSPC/i,
        /EAGAIN/i
    ];
    /**
     * Classify error and determine if it's retriable
     */
    static classify(error) {
        const message = error.message + (error.stack || '');
        // Check for network errors
        if (this.NETWORK_ERROR_PATTERNS.some(pattern => pattern.test(message))) {
            return {
                category: 'NETWORK',
                retriable: true,
                severity: 'error'
            };
        }
        // Check for resource errors
        if (this.RESOURCE_ERROR_PATTERNS.some(pattern => pattern.test(message))) {
            return {
                category: 'RESOURCE',
                retriable: true,
                severity: 'error'
            };
        }
        // Check for timeout
        if (/timeout/i.test(message)) {
            return {
                category: 'TIMEOUT',
                retriable: true,
                severity: 'warning'
            };
        }
        // Check for rate limiting
        if (/rate.?limit/i.test(message) || /too.?many.?requests/i.test(message)) {
            return {
                category: 'RATE_LIMIT',
                retriable: true,
                severity: 'warning'
            };
        }
        // Check for validation errors
        if (/validation/i.test(message) || /invalid/i.test(message)) {
            return {
                category: 'VALIDATION',
                retriable: false,
                severity: 'error'
            };
        }
        // Check for permission errors
        if (/permission/i.test(message) || /forbidden/i.test(message) || /unauthorized/i.test(message)) {
            return {
                category: 'PERMISSION',
                retriable: false,
                severity: 'critical'
            };
        }
        // Default classification
        return {
            category: 'UNKNOWN',
            retriable: false,
            severity: 'error'
        };
    }
    /**
     * Convert any error to TaskError
     */
    static toTaskError(error) {
        if (error instanceof TaskManagementError) {
            return error.toTaskError();
        }
        const classification = this.classify(error);
        return {
            code: classification.category,
            message: error.message || 'Unknown error',
            details: error.details || error,
            stack: error.stack,
            retriable: classification.retriable,
            timestamp: new Date()
        };
    }
    /**
     * Create error from code
     */
    static fromCode(code, message, details) {
        switch (code) {
            case 'TASK_NOT_FOUND':
                return new TaskNotFoundError(details?.taskId || 'unknown');
            case 'TASK_TIMEOUT':
                return new TaskTimeoutError(details?.taskId || 'unknown', details?.timeout || 0);
            case 'QUEUE_FULL':
                return new QueueFullError(details?.queueName || 'unknown', details?.maxSize || 0);
            case 'DEPENDENCY_CYCLE':
                return new DependencyCycleError(details?.cycle || []);
            default:
                return new TaskManagementError(message || `Error: ${code}`, code, false, details);
        }
    }
}
exports.ErrorClassifier = ErrorClassifier;
/**
 * Error aggregator for collecting and analyzing multiple errors
 */
class ErrorAggregator {
    errors = [];
    /**
     * Add an error
     */
    add(error, taskId) {
        this.errors.push({
            error,
            taskId,
            timestamp: new Date()
        });
    }
    /**
     * Get all errors
     */
    getAll() {
        return [...this.errors];
    }
    /**
     * Get errors by code
     */
    getByCode(code) {
        return this.errors.filter(e => e.error.code === code);
    }
    /**
     * Get errors by task
     */
    getByTask(taskId) {
        return this.errors.filter(e => e.taskId === taskId);
    }
    /**
     * Get error summary
     */
    getSummary() {
        const byCode = new Map();
        let retriable = 0;
        let critical = 0;
        for (const { error } of this.errors) {
            byCode.set(error.code, (byCode.get(error.code) || 0) + 1);
            if (error.retriable) {
                retriable++;
            }
            if (error.code === 'PERMISSION' || error.code === 'CRITICAL') {
                critical++;
            }
        }
        // Find most common error
        let mostCommon;
        let maxCount = 0;
        for (const [code, count] of byCode) {
            if (count > maxCount) {
                maxCount = count;
                mostCommon = code;
            }
        }
        return {
            total: this.errors.length,
            byCode,
            retriable,
            critical,
            mostCommon
        };
    }
    /**
     * Clear errors
     */
    clear() {
        this.errors = [];
    }
}
exports.ErrorAggregator = ErrorAggregator;
// ============================================================================
// Export
// ============================================================================
__exportStar(require("../types"), exports);
//# sourceMappingURL=index.js.map