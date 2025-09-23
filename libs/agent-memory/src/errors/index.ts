/**
 * @fileoverview Error definitions for the Agent Memory System
 * @module @forge/agent-memory/errors
 * @version 1.0.0
 */

/**
 * Base error class for all memory-related errors
 */
export class MemoryError extends Error {
  public readonly code: string;
  public readonly timestamp: number;
  public readonly context?: Record<string, any>;

  constructor(message: string, code: string, context?: Record<string, any>) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.timestamp = Date.now();
    this.context = context;

    // Maintains proper stack trace for where error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  /**
   * Convert error to JSON representation
   */
  toJSON(): Record<string, any> {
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
 * Error thrown when memory allocation fails
 */
export class MemoryAllocationError extends MemoryError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'MEMORY_ALLOCATION_ERROR', context);
  }
}

/**
 * Error thrown when memory limit is exceeded
 */
export class MemoryLimitError extends MemoryError {
  public readonly limit: number;
  public readonly requested: number;
  public readonly current: number;

  constructor(limit: number, requested: number, current: number) {
    super(
      `Memory limit exceeded: limit=${limit}, requested=${requested}, current=${current}`,
      'MEMORY_LIMIT_EXCEEDED',
      { limit, requested, current }
    );
    this.limit = limit;
    this.requested = requested;
    this.current = current;
  }
}

/**
 * Error thrown when storage backend operations fail
 */
export class StorageError extends MemoryError {
  public readonly backend: string;
  public readonly operation: string;

  constructor(backend: string, operation: string, message: string, context?: Record<string, any>) {
    super(
      `Storage operation failed: backend=${backend}, operation=${operation}, ${message}`,
      'STORAGE_ERROR',
      { backend, operation, ...context }
    );
    this.backend = backend;
    this.operation = operation;
  }
}

/**
 * Error thrown when connection to storage backend fails
 */
export class StorageConnectionError extends StorageError {
  constructor(backend: string, message: string, context?: Record<string, any>) {
    super(backend, 'connect', message, context);
  }
}

/**
 * Error thrown when cache operations fail
 */
export class CacheError extends MemoryError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'CACHE_ERROR', context);
  }
}

/**
 * Error thrown when cache is full and cannot evict entries
 */
export class CacheFullError extends CacheError {
  public readonly maxSize: number;
  public readonly currentSize: number;

  constructor(maxSize: number, currentSize: number) {
    super(
      `Cache is full and cannot evict entries: maxSize=${maxSize}, currentSize=${currentSize}`,
      { maxSize, currentSize }
    );
    this.maxSize = maxSize;
    this.currentSize = currentSize;
  }
}

/**
 * Error thrown when context operations fail
 */
export class ContextError extends MemoryError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'CONTEXT_ERROR', context);
  }
}

/**
 * Error thrown when context is not found
 */
export class ContextNotFoundError extends ContextError {
  public readonly agentId: string;

  constructor(agentId: string) {
    super(`Context not found for agent: ${agentId}`, { agentId });
    this.agentId = agentId;
  }
}

/**
 * Error thrown when state operations fail
 */
export class StateError extends MemoryError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'STATE_ERROR', context);
  }
}

/**
 * Error thrown when checkpoint operations fail
 */
export class CheckpointError extends StateError {
  public readonly checkpointId?: string;

  constructor(message: string, checkpointId?: string) {
    super(message, { checkpointId });
    this.checkpointId = checkpointId;
  }
}

/**
 * Error thrown when checkpoint is not found
 */
export class CheckpointNotFoundError extends CheckpointError {
  constructor(checkpointId: string) {
    super(`Checkpoint not found: ${checkpointId}`, checkpointId);
  }
}

/**
 * Error thrown when serialization fails
 */
export class SerializationError extends MemoryError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'SERIALIZATION_ERROR', context);
  }
}

/**
 * Error thrown when deserialization fails
 */
export class DeserializationError extends MemoryError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'DESERIALIZATION_ERROR', context);
  }
}

/**
 * Error thrown when compression fails
 */
export class CompressionError extends MemoryError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'COMPRESSION_ERROR', context);
  }
}

/**
 * Error thrown when decompression fails
 */
export class DecompressionError extends MemoryError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'DECOMPRESSION_ERROR', context);
  }
}

/**
 * Error thrown when encryption fails
 */
export class EncryptionError extends MemoryError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'ENCRYPTION_ERROR', context);
  }
}

/**
 * Error thrown when decryption fails
 */
export class DecryptionError extends MemoryError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'DECRYPTION_ERROR', context);
  }
}

/**
 * Error thrown when validation fails
 */
export class ValidationError extends MemoryError {
  public readonly field?: string;
  public readonly value?: any;

  constructor(message: string, field?: string, value?: any) {
    super(message, 'VALIDATION_ERROR', { field, value });
    this.field = field;
    this.value = value;
  }
}

/**
 * Error thrown when operation timeout occurs
 */
export class TimeoutError extends MemoryError {
  public readonly timeout: number;
  public readonly operation: string;

  constructor(operation: string, timeout: number) {
    super(
      `Operation timed out: operation=${operation}, timeout=${timeout}ms`,
      'TIMEOUT_ERROR',
      { operation, timeout }
    );
    this.operation = operation;
    this.timeout = timeout;
  }
}

/**
 * Error thrown when concurrent modification is detected
 */
export class ConcurrentModificationError extends MemoryError {
  public readonly key: string;
  public readonly expectedVersion: number;
  public readonly actualVersion: number;

  constructor(key: string, expectedVersion: number, actualVersion: number) {
    super(
      `Concurrent modification detected: key=${key}, expected=${expectedVersion}, actual=${actualVersion}`,
      'CONCURRENT_MODIFICATION',
      { key, expectedVersion, actualVersion }
    );
    this.key = key;
    this.expectedVersion = expectedVersion;
    this.actualVersion = actualVersion;
  }
}

/**
 * Error thrown when permission is denied
 */
export class PermissionDeniedError extends MemoryError {
  public readonly operation: string;
  public readonly resource: string;

  constructor(operation: string, resource: string) {
    super(
      `Permission denied: operation=${operation}, resource=${resource}`,
      'PERMISSION_DENIED',
      { operation, resource }
    );
    this.operation = operation;
    this.resource = resource;
  }
}

/**
 * Error thrown when resource is not found
 */
export class ResourceNotFoundError extends MemoryError {
  public readonly resource: string;

  constructor(resource: string, context?: Record<string, any>) {
    super(`Resource not found: ${resource}`, 'RESOURCE_NOT_FOUND', context);
    this.resource = resource;
  }
}

/**
 * Error thrown when operation is not supported
 */
export class UnsupportedOperationError extends MemoryError {
  public readonly operation: string;

  constructor(operation: string, message?: string) {
    super(
      message || `Unsupported operation: ${operation}`,
      'UNSUPPORTED_OPERATION',
      { operation }
    );
    this.operation = operation;
  }
}
