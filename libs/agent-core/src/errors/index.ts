/**
 * @fileoverview Error classes for Agent Framework
 * @module @forge/agent-core/errors
 * @version 1.0.0
 * @license MIT
 */

/**
 * Base error class for agent-related errors
 */
export class AgentError extends Error {
  public readonly code: string;
  public readonly timestamp: number;
  public readonly context?: Record<string, unknown>;

  constructor(message: string, code: string = 'AGENT_ERROR', context?: Record<string, unknown>) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.timestamp = Date.now();
    this.context = context;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Error thrown when agent initialization fails
 */
export class AgentInitializationError extends AgentError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'AGENT_INITIALIZATION_ERROR', context);
  }
}

/**
 * Error thrown when agent communication fails
 */
export class AgentCommunicationError extends AgentError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'AGENT_COMMUNICATION_ERROR', context);
  }
}

/**
 * Error thrown when task execution fails
 */
export class TaskExecutionError extends AgentError {
  public readonly taskId: string;
  public readonly agentId: string;

  constructor(
    message: string,
    taskId: string,
    agentId: string,
    context?: Record<string, unknown>
  ) {
    super(message, 'TASK_EXECUTION_ERROR', context);
    this.taskId = taskId;
    this.agentId = agentId;
  }
}

/**
 * Error thrown when validation fails
 */
export class ValidationError extends AgentError {
  public readonly field?: string;
  public readonly value?: unknown;

  constructor(message: string, field?: string, value?: unknown) {
    super(message, 'VALIDATION_ERROR', { field, value });
    this.field = field;
    this.value = value;
  }
}

/**
 * Error thrown when memory limit is exceeded
 */
export class MemoryLimitExceededError extends AgentError {
  public readonly limit: number;
  public readonly requested: number;

  constructor(message: string, limit?: number, requested?: number) {
    super(message, 'MEMORY_LIMIT_EXCEEDED', { limit, requested });
    this.limit = limit || 0;
    this.requested = requested || 0;
  }
}

/**
 * Error thrown when circuit breaker is open
 */
export class CircuitBreakerOpenError extends AgentError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'CIRCUIT_BREAKER_OPEN', context);
  }
}

/**
 * Error thrown when retry attempts are exhausted
 */
export class RetryExhaustedError extends AgentError {
  public readonly originalError?: Error;

  constructor(message: string, originalError?: Error) {
    super(message, 'RETRY_EXHAUSTED', { originalError: originalError?.message });
    this.originalError = originalError;
  }
}

/**
 * Error thrown when agent is not found
 */
export class AgentNotFoundError extends AgentError {
  public readonly agentId: string;

  constructor(agentId: string) {
    super(`Agent not found: ${agentId}`, 'AGENT_NOT_FOUND', { agentId });
    this.agentId = agentId;
  }
}

/**
 * Error thrown when agent registry operations fail
 */
export class AgentRegistryError extends AgentError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'AGENT_REGISTRY_ERROR', context);
  }
}

/**
 * Error thrown when timeout occurs
 */
export class TimeoutError extends AgentError {
  public readonly timeout: number;

  constructor(message: string, timeout: number) {
    super(message, 'TIMEOUT_ERROR', { timeout });
    this.timeout = timeout;
  }
}

/**
 * Error thrown when resource limits are exceeded
 */
export class ResourceLimitError extends AgentError {
  public readonly resourceType: string;
  public readonly limit: number;
  public readonly current: number;

  constructor(resourceType: string, limit: number, current: number) {
    super(
      `${resourceType} limit exceeded: ${current}/${limit}`,
      'RESOURCE_LIMIT_ERROR',
      { resourceType, limit, current }
    );
    this.resourceType = resourceType;
    this.limit = limit;
    this.current = current;
  }
}

/**
 * Error thrown when plugin loading fails
 */
export class PluginLoadError extends AgentError {
  public readonly pluginName: string;

  constructor(pluginName: string, message: string) {
    super(message, 'PLUGIN_LOAD_ERROR', { pluginName });
    this.pluginName = pluginName;
  }
}

/**
 * Error thrown when custom agent creation fails
 */
export class CustomAgentError extends AgentError {
  public readonly agentName: string;

  constructor(agentName: string, message: string) {
    super(message, 'CUSTOM_AGENT_ERROR', { agentName });
    this.agentName = agentName;
  }
}