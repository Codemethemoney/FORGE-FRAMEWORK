/**
 * @module @forge/tcode-core/errors
 * @fileoverview T-Code system error classes
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

/**
 * Base error class for all T-Code errors
 */
export class TCodeError extends Error {
  public readonly code: string;
  public readonly timestamp: number;
  public readonly context?: Record<string, any>;

  constructor(message: string, code: string = 'TCODE_ERROR', context?: Record<string, any>) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.timestamp = Date.now();
    this.context = context;
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      timestamp: this.timestamp,
      context: this.context,
      stack: this.stack
    };
  }
}

/**
 * Error thrown when hashing operations fail
 */
export class HashingError extends TCodeError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'HASHING_ERROR', context);
  }
}

/**
 * Error thrown when indexing operations fail
 */
export class IndexingError extends TCodeError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'INDEXING_ERROR', context);
  }
}

/**
 * Error thrown when storage operations fail
 */
export class StorageError extends TCodeError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'STORAGE_ERROR', context);
  }
}

/**
 * Error thrown when retrieval operations fail
 */
export class RetrievalError extends TCodeError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'RETRIEVAL_ERROR', context);
  }
}

/**
 * Error thrown when validation fails
 */
export class ValidationError extends TCodeError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'VALIDATION_ERROR', context);
  }
}

/**
 * Error thrown when SLA thresholds are violated
 */
export class SLAViolationError extends TCodeError {
  public readonly operation: string;
  public readonly threshold: number;
  public readonly actual: number;

  constructor(operation: string, threshold: number, actual: number) {
    super(
      `SLA violation: ${operation} took ${actual}ms (threshold: ${threshold}ms)`,
      'SLA_VIOLATION',
      { operation, threshold, actual }
    );
    this.operation = operation;
    this.threshold = threshold;
    this.actual = actual;
  }
}

/**
 * Error thrown when memory pressure is detected
 */
export class MemoryPressureError extends TCodeError {
  public readonly usage: number;
  public readonly limit: number;

  constructor(message: string, usage: number, limit: number) {
    super(message, 'MEMORY_PRESSURE', { usage, limit });
    this.usage = usage;
    this.limit = limit;
  }
}