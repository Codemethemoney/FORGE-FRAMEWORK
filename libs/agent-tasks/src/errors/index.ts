/**
 * @fileoverview Task Error Classes
 * @module @forge/agent-tasks/errors
 * @version 1.0.0
 * 
 * Comprehensive error handling for task management system.
 */

import { TaskId, TaskStatus, TaskError } from '../types';

// ============================================================================
// Base Error Class
// ============================================================================

/**
 * Base error class for all task-related errors
 */
export class TaskManagementError extends Error {
  public readonly code: string;
  public readonly timestamp: Date;
  public readonly retriable: boolean;
  public readonly details?: any;

  constructor(
    message: string,
    code: string,
    retriable = false,
    details?: any
  ) {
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
  toTaskError(): TaskError {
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

// ============================================================================
// Specific Error Classes
// ============================================================================

/**
 * Error thrown when a task is not found
 */
export class TaskNotFoundError extends TaskManagementError {
  constructor(taskId: TaskId) {
    super(
      `Task with ID '${taskId}' not found`,
      'TASK_NOT_FOUND',
      false,
      { taskId }
    );
  }
}

/**
 * Error thrown when a task already exists
 */
export class TaskAlreadyExistsError extends TaskManagementError {
  constructor(taskId: TaskId) {
    super(
      `Task with ID '${taskId}' already exists`,
      'TASK_ALREADY_EXISTS',
      false,
      { taskId }
    );
  }
}

/**
 * Error thrown when task validation fails
 */
export class TaskValidationError extends TaskManagementError {
  constructor(message: string, validationErrors?: any[]) {
    super(
      message,
      'TASK_VALIDATION_ERROR',
      false,
      { validationErrors }
    );
  }
}

/**
 * Error thrown when task execution fails
 */
export class TaskExecutionError extends TaskManagementError {
  constructor(
    taskId: TaskId,
    message: string,
    retriable = false,
    originalError?: Error
  ) {
    super(
      `Task '${taskId}' execution failed: ${message}`,
      'TASK_EXECUTION_ERROR',
      retriable,
      { taskId, originalError: originalError?.message }
    );
  }
}

/**
 * Error thrown when task times out
 */
export class TaskTimeoutError extends TaskManagementError {
  constructor(taskId: TaskId, timeout: number) {
    super(
      `Task '${taskId}' timed out after ${timeout}ms`,
      'TASK_TIMEOUT',
      true,
      { taskId, timeout }
    );
  }
}

/**
 * Error thrown when task is cancelled
 */
export class TaskCancelledError extends TaskManagementError {
  constructor(taskId: TaskId, reason?: string) {
    super(
      `Task '${taskId}' was cancelled${reason ? `: ${reason}` : ''}`,
      'TASK_CANCELLED',
      false,
      { taskId, reason }
    );
  }
}

/**
 * Error thrown when queue is full
 */
export class QueueFullError extends TaskManagementError {
  constructor(queueName: string, maxSize: number) {
    super(
      `Queue '${queueName}' is full (max size: ${maxSize})`,
      'QUEUE_FULL',
      true,
      { queueName, maxSize }
    );
  }
}

/**
 * Error thrown when queue is empty
 */
export class QueueEmptyError extends TaskManagementError {
  constructor(queueName: string) {
    super(
      `Queue '${queueName}' is empty`,
      'QUEUE_EMPTY',
      false,
      { queueName }
    );
  }
}

/**
 * Error thrown when state transition is invalid
 */
export class InvalidStateTransitionError extends TaskManagementError {
  constructor(
    taskId: TaskId,
    fromState: TaskStatus,
    toState: TaskStatus
  ) {
    super(
      `Invalid state transition for task '${taskId}' from '${fromState}' to '${toState}'`,
      'INVALID_STATE_TRANSITION',
      false,
      { taskId, fromState, toState }
    );
  }
}

/**
 * Error thrown when dependency cycle is detected
 */
export class DependencyCycleError extends TaskManagementError {
  constructor(cycle: TaskId[]) {
    super(
      `Dependency cycle detected: ${cycle.join(' -> ')}`,
      'DEPENDENCY_CYCLE',
      false,
      { cycle }
    );
  }
}

/**
 * Error thrown when dependency is not met
 */
export class UnmetDependencyError extends TaskManagementError {
  constructor(taskId: TaskId, dependency: TaskId) {
    super(
      `Task '${taskId}' has unmet dependency: '${dependency}'`,
      'UNMET_DEPENDENCY',
      true,
      { taskId, dependency }
    );
  }
}

/**
 * Error thrown when resource limit is exceeded
 */
export class ResourceLimitExceededError extends TaskManagementError {
  constructor(resource: string, limit: number, current: number) {
    super(
      `Resource limit exceeded for '${resource}': ${current} > ${limit}`,
      'RESOURCE_LIMIT_EXCEEDED',
      true,
      { resource, limit, current }
    );
  }
}

/**
 * Error thrown when persistence operation fails
 */
export class PersistenceError extends TaskManagementError {
  constructor(operation: string, reason: string) {
    super(
      `Persistence operation '${operation}' failed: ${reason}`,
      'PERSISTENCE_ERROR',
      true,
      { operation, reason }
    );
  }
}

/**
 * Error thrown when scheduler operation fails
 */
export class SchedulerError extends TaskManagementError {
  constructor(message: string, details?: any) {
    super(
      message,
      'SCHEDULER_ERROR',
      false,
      details
    );
  }
}

/**
 * Error thrown when retry limit is exceeded
 */
export class RetryLimitExceededError extends TaskManagementError {
  constructor(taskId: TaskId, attempts: number, maxAttempts: number) {
    super(
      `Task '${taskId}' exceeded retry limit: ${attempts}/${maxAttempts} attempts`,
      'RETRY_LIMIT_EXCEEDED',
      false,
      { taskId, attempts, maxAttempts }
    );
  }
}

/**
 * Error thrown when checkpoint operation fails
 */
export class CheckpointError extends TaskManagementError {
  constructor(taskId: TaskId, operation: string, reason: string) {
    super(
      `Checkpoint operation '${operation}' failed for task '${taskId}': ${reason}`,
      'CHECKPOINT_ERROR',
      false,
      { taskId, operation, reason }
    );
  }
}

/**
 * Error thrown when monitoring operation fails
 */
export class MonitoringError extends TaskManagementError {
  constructor(message: string, details?: any) {
    super(
      message,
      'MONITORING_ERROR',
      false,
      details
    );
  }
}

/**
 * Error thrown when aggregation operation fails
 */
export class AggregationError extends TaskManagementError {
  constructor(message: string, details?: any) {
    super(
      message,
      'AGGREGATION_ERROR',
      false,
      details
    );
  }
}

// ============================================================================
// Error Utilities
// ============================================================================

/**
 * Error classifier for determining error types and handling
 */
export class ErrorClassifier {
  private static readonly NETWORK_ERROR_PATTERNS = [
    /ECONNREFUSED/i,
    /ETIMEDOUT/i,
    /ENOTFOUND/i,
    /ENETUNREACH/i,
    /EHOSTUNREACH/i,
    /EPIPE/i,
    /ECONNRESET/i
  ];

  private static readonly RESOURCE_ERROR_PATTERNS = [
    /ENOMEM/i,
    /EMFILE/i,
    /ENOSPC/i,
    /EAGAIN/i
  ];

  /**
   * Classify error and determine if it's retriable
   */
  static classify(error: Error): {
    category: string;
    retriable: boolean;
    severity: 'critical' | 'error' | 'warning';
  } {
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
  static toTaskError(error: any): TaskError {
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
  static fromCode(code: string, message?: string, details?: any): TaskManagementError {
    switch (code) {
      case 'TASK_NOT_FOUND':
        return new TaskNotFoundError(details?.taskId || 'unknown');
      
      case 'TASK_TIMEOUT':
        return new TaskTimeoutError(
          details?.taskId || 'unknown',
          details?.timeout || 0
        );
      
      case 'QUEUE_FULL':
        return new QueueFullError(
          details?.queueName || 'unknown',
          details?.maxSize || 0
        );
      
      case 'DEPENDENCY_CYCLE':
        return new DependencyCycleError(details?.cycle || []);
      
      default:
        return new TaskManagementError(
          message || `Error: ${code}`,
          code,
          false,
          details
        );
    }
  }
}

/**
 * Error aggregator for collecting and analyzing multiple errors
 */
export class ErrorAggregator {
  private errors: Array<{
    error: TaskError;
    taskId?: TaskId;
    timestamp: Date;
  }> = [];

  /**
   * Add an error
   */
  add(error: TaskError, taskId?: TaskId): void {
    this.errors.push({
      error,
      taskId,
      timestamp: new Date()
    });
  }

  /**
   * Get all errors
   */
  getAll(): typeof this.errors {
    return [...this.errors];
  }

  /**
   * Get errors by code
   */
  getByCode(code: string): typeof this.errors {
    return this.errors.filter(e => e.error.code === code);
  }

  /**
   * Get errors by task
   */
  getByTask(taskId: TaskId): typeof this.errors {
    return this.errors.filter(e => e.taskId === taskId);
  }

  /**
   * Get error summary
   */
  getSummary(): {
    total: number;
    byCode: Map<string, number>;
    retriable: number;
    critical: number;
    mostCommon?: string;
  } {
    const byCode = new Map<string, number>();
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
    let mostCommon: string | undefined;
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
  clear(): void {
    this.errors = [];
  }
}

// ============================================================================
// Export
// ============================================================================

export * from '../types';
