/**
 * @fileoverview Error types for the validation system
 * @module @forge/bmad-validator/types/errors
 */

/**
 * Base validation error
 */
export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly taskId?: string,
    public readonly checkpointId?: string,
    public readonly details?: Record<string, any>
  ) {
    super(message);
    this.name = 'ValidationError';
    Error.captureStackTrace(this, ValidationError);
  }
}

/**
 * Critical validation failure
 */
export class CriticalValidationError extends ValidationError {
  constructor(
    message: string,
    taskId?: string,
    checkpointId?: string,
    details?: Record<string, any>
  ) {
    super(message, 'CRITICAL_VALIDATION_FAILURE', taskId, checkpointId, details);
    this.name = 'CriticalValidationError';
  }
}

/**
 * Checkpoint not found error
 */
export class CheckpointNotFoundError extends ValidationError {
  constructor(checkpointId: string, taskId?: string) {
    super(
      `Checkpoint '${checkpointId}' not found`,
      'CHECKPOINT_NOT_FOUND',
      taskId,
      checkpointId
    );
    this.name = 'CheckpointNotFoundError';
  }
}

/**
 * Validation timeout error
 */
export class ValidationTimeoutError extends ValidationError {
  constructor(
    timeout: number,
    taskId?: string,
    checkpointId?: string
  ) {
    super(
      `Validation timed out after ${timeout}ms`,
      'VALIDATION_TIMEOUT',
      taskId,
      checkpointId,
      { timeout }
    );
    this.name = 'ValidationTimeoutError';
  }
}

/**
 * Recursion depth exceeded error
 */
export class RecursionDepthExceededError extends ValidationError {
  constructor(
    maxDepth: number,
    currentDepth: number,
    taskId?: string
  ) {
    super(
      `Maximum recursion depth ${maxDepth} exceeded at depth ${currentDepth}`,
      'RECURSION_DEPTH_EXCEEDED',
      taskId,
      undefined,
      { maxDepth, currentDepth }
    );
    this.name = 'RecursionDepthExceededError';
  }
}

/**
 * Circular dependency error
 */
export class CircularDependencyError extends ValidationError {
  constructor(
    cycle: string[],
    taskId?: string
  ) {
    super(
      `Circular dependency detected: ${cycle.join(' -> ')}`,
      'CIRCULAR_DEPENDENCY',
      taskId,
      undefined,
      { cycle }
    );
    this.name = 'CircularDependencyError';
  }
}
