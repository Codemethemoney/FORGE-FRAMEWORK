/**
 * @fileoverview Error classes for Agent Framework
 * @module @forge/agent-core/errors
 * @version 1.0.0
 * @license MIT
 */
/**
 * Base error class for agent-related errors
 */
export declare class AgentError extends Error {
    readonly code: string;
    readonly timestamp: number;
    readonly context?: Record<string, unknown>;
    constructor(message: string, code?: string, context?: Record<string, unknown>);
}
/**
 * Error thrown when agent initialization fails
 */
export declare class AgentInitializationError extends AgentError {
    constructor(message: string, context?: Record<string, unknown>);
}
/**
 * Error thrown when agent communication fails
 */
export declare class AgentCommunicationError extends AgentError {
    constructor(message: string, context?: Record<string, unknown>);
}
/**
 * Error thrown when task execution fails
 */
export declare class TaskExecutionError extends AgentError {
    readonly taskId: string;
    readonly agentId: string;
    constructor(message: string, taskId: string, agentId: string, context?: Record<string, unknown>);
}
/**
 * Error thrown when validation fails
 */
export declare class ValidationError extends AgentError {
    readonly field?: string;
    readonly value?: unknown;
    constructor(message: string, field?: string, value?: unknown);
}
/**
 * Error thrown when memory limit is exceeded
 */
export declare class MemoryLimitExceededError extends AgentError {
    readonly limit: number;
    readonly requested: number;
    constructor(message: string, limit?: number, requested?: number);
}
/**
 * Error thrown when circuit breaker is open
 */
export declare class CircuitBreakerOpenError extends AgentError {
    constructor(message: string, context?: Record<string, unknown>);
}
/**
 * Error thrown when retry attempts are exhausted
 */
export declare class RetryExhaustedError extends AgentError {
    readonly originalError?: Error;
    constructor(message: string, originalError?: Error);
}
/**
 * Error thrown when agent is not found
 */
export declare class AgentNotFoundError extends AgentError {
    readonly agentId: string;
    constructor(agentId: string);
}
/**
 * Error thrown when agent registry operations fail
 */
export declare class AgentRegistryError extends AgentError {
    constructor(message: string, context?: Record<string, unknown>);
}
/**
 * Error thrown when timeout occurs
 */
export declare class TimeoutError extends AgentError {
    readonly timeout: number;
    constructor(message: string, timeout: number);
}
/**
 * Error thrown when resource limits are exceeded
 */
export declare class ResourceLimitError extends AgentError {
    readonly resourceType: string;
    readonly limit: number;
    readonly current: number;
    constructor(resourceType: string, limit: number, current: number);
}
/**
 * Error thrown when plugin loading fails
 */
export declare class PluginLoadError extends AgentError {
    readonly pluginName: string;
    constructor(pluginName: string, message: string);
}
/**
 * Error thrown when custom agent creation fails
 */
export declare class CustomAgentError extends AgentError {
    readonly agentName: string;
    constructor(agentName: string, message: string);
}
//# sourceMappingURL=index.d.ts.map