"use strict";
/**
 * @fileoverview Error classes for Agent Framework
 * @module @forge/agent-core/errors
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomAgentError = exports.PluginLoadError = exports.ResourceLimitError = exports.TimeoutError = exports.AgentRegistryError = exports.AgentNotFoundError = exports.RetryExhaustedError = exports.CircuitBreakerOpenError = exports.MemoryLimitExceededError = exports.ValidationError = exports.TaskExecutionError = exports.AgentCommunicationError = exports.AgentInitializationError = exports.AgentError = void 0;
/**
 * Base error class for agent-related errors
 */
class AgentError extends Error {
    code;
    timestamp;
    context;
    constructor(message, code = 'AGENT_ERROR', context) {
        super(message);
        this.name = this.constructor.name;
        this.code = code;
        this.timestamp = Date.now();
        this.context = context;
        Error.captureStackTrace(this, this.constructor);
    }
}
exports.AgentError = AgentError;
/**
 * Error thrown when agent initialization fails
 */
class AgentInitializationError extends AgentError {
    constructor(message, context) {
        super(message, 'AGENT_INITIALIZATION_ERROR', context);
    }
}
exports.AgentInitializationError = AgentInitializationError;
/**
 * Error thrown when agent communication fails
 */
class AgentCommunicationError extends AgentError {
    constructor(message, context) {
        super(message, 'AGENT_COMMUNICATION_ERROR', context);
    }
}
exports.AgentCommunicationError = AgentCommunicationError;
/**
 * Error thrown when task execution fails
 */
class TaskExecutionError extends AgentError {
    taskId;
    agentId;
    constructor(message, taskId, agentId, context) {
        super(message, 'TASK_EXECUTION_ERROR', context);
        this.taskId = taskId;
        this.agentId = agentId;
    }
}
exports.TaskExecutionError = TaskExecutionError;
/**
 * Error thrown when validation fails
 */
class ValidationError extends AgentError {
    field;
    value;
    constructor(message, field, value) {
        super(message, 'VALIDATION_ERROR', { field, value });
        this.field = field;
        this.value = value;
    }
}
exports.ValidationError = ValidationError;
/**
 * Error thrown when memory limit is exceeded
 */
class MemoryLimitExceededError extends AgentError {
    limit;
    requested;
    constructor(message, limit, requested) {
        super(message, 'MEMORY_LIMIT_EXCEEDED', { limit, requested });
        this.limit = limit || 0;
        this.requested = requested || 0;
    }
}
exports.MemoryLimitExceededError = MemoryLimitExceededError;
/**
 * Error thrown when circuit breaker is open
 */
class CircuitBreakerOpenError extends AgentError {
    constructor(message, context) {
        super(message, 'CIRCUIT_BREAKER_OPEN', context);
    }
}
exports.CircuitBreakerOpenError = CircuitBreakerOpenError;
/**
 * Error thrown when retry attempts are exhausted
 */
class RetryExhaustedError extends AgentError {
    originalError;
    constructor(message, originalError) {
        super(message, 'RETRY_EXHAUSTED', { originalError: originalError?.message });
        this.originalError = originalError;
    }
}
exports.RetryExhaustedError = RetryExhaustedError;
/**
 * Error thrown when agent is not found
 */
class AgentNotFoundError extends AgentError {
    agentId;
    constructor(agentId) {
        super(`Agent not found: ${agentId}`, 'AGENT_NOT_FOUND', { agentId });
        this.agentId = agentId;
    }
}
exports.AgentNotFoundError = AgentNotFoundError;
/**
 * Error thrown when agent registry operations fail
 */
class AgentRegistryError extends AgentError {
    constructor(message, context) {
        super(message, 'AGENT_REGISTRY_ERROR', context);
    }
}
exports.AgentRegistryError = AgentRegistryError;
/**
 * Error thrown when timeout occurs
 */
class TimeoutError extends AgentError {
    timeout;
    constructor(message, timeout) {
        super(message, 'TIMEOUT_ERROR', { timeout });
        this.timeout = timeout;
    }
}
exports.TimeoutError = TimeoutError;
/**
 * Error thrown when resource limits are exceeded
 */
class ResourceLimitError extends AgentError {
    resourceType;
    limit;
    current;
    constructor(resourceType, limit, current) {
        super(`${resourceType} limit exceeded: ${current}/${limit}`, 'RESOURCE_LIMIT_ERROR', { resourceType, limit, current });
        this.resourceType = resourceType;
        this.limit = limit;
        this.current = current;
    }
}
exports.ResourceLimitError = ResourceLimitError;
/**
 * Error thrown when plugin loading fails
 */
class PluginLoadError extends AgentError {
    pluginName;
    constructor(pluginName, message) {
        super(message, 'PLUGIN_LOAD_ERROR', { pluginName });
        this.pluginName = pluginName;
    }
}
exports.PluginLoadError = PluginLoadError;
/**
 * Error thrown when custom agent creation fails
 */
class CustomAgentError extends AgentError {
    agentName;
    constructor(agentName, message) {
        super(message, 'CUSTOM_AGENT_ERROR', { agentName });
        this.agentName = agentName;
    }
}
exports.CustomAgentError = CustomAgentError;
//# sourceMappingURL=index.js.map