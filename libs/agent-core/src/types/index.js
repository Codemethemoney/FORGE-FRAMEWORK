"use strict";
/**
 * @fileoverview Core type definitions for the FORGE Agent Framework
 * @module @forge/agent-core/types
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentEventType = exports.CircuitBreakerState = exports.LogLevel = exports.Priority = exports.MessageType = exports.AgentStatus = exports.AgentRole = void 0;
/**
 * Agent role enumeration defining specialized agent types
 */
var AgentRole;
(function (AgentRole) {
    AgentRole["ORCHESTRATOR"] = "ORCHESTRATOR";
    AgentRole["DEVELOPER"] = "DEVELOPER";
    AgentRole["TEST"] = "TEST";
    AgentRole["AUDIT"] = "AUDIT";
    AgentRole["MEMORY"] = "MEMORY";
    AgentRole["PROVENANCE"] = "PROVENANCE";
    AgentRole["CUSTOM"] = "CUSTOM";
})(AgentRole || (exports.AgentRole = AgentRole = {}));
/**
 * Agent status enumeration for lifecycle tracking
 */
var AgentStatus;
(function (AgentStatus) {
    AgentStatus["INITIALIZING"] = "INITIALIZING";
    AgentStatus["READY"] = "READY";
    AgentStatus["BUSY"] = "BUSY";
    AgentStatus["PAUSED"] = "PAUSED";
    AgentStatus["ERROR"] = "ERROR";
    AgentStatus["SHUTTING_DOWN"] = "SHUTTING_DOWN";
    AgentStatus["TERMINATED"] = "TERMINATED";
})(AgentStatus || (exports.AgentStatus = AgentStatus = {}));
/**
 * Message type enumeration for inter-agent communication
 */
var MessageType;
(function (MessageType) {
    MessageType["REQUEST"] = "REQUEST";
    MessageType["RESPONSE"] = "RESPONSE";
    MessageType["EVENT"] = "EVENT";
    MessageType["ERROR"] = "ERROR";
    MessageType["HEARTBEAT"] = "HEARTBEAT";
    MessageType["COMMAND"] = "COMMAND";
})(MessageType || (exports.MessageType = MessageType = {}));
/**
 * Priority levels for task execution
 */
var Priority;
(function (Priority) {
    Priority[Priority["CRITICAL"] = 0] = "CRITICAL";
    Priority[Priority["HIGH"] = 1] = "HIGH";
    Priority[Priority["MEDIUM"] = 2] = "MEDIUM";
    Priority[Priority["LOW"] = 3] = "LOW";
    Priority[Priority["BACKGROUND"] = 4] = "BACKGROUND";
})(Priority || (exports.Priority = Priority = {}));
/**
 * Log levels for telemetry
 */
var LogLevel;
(function (LogLevel) {
    LogLevel["TRACE"] = "TRACE";
    LogLevel["DEBUG"] = "DEBUG";
    LogLevel["INFO"] = "INFO";
    LogLevel["WARN"] = "WARN";
    LogLevel["ERROR"] = "ERROR";
    LogLevel["FATAL"] = "FATAL";
})(LogLevel || (exports.LogLevel = LogLevel = {}));
/**
 * Circuit breaker state
 */
var CircuitBreakerState;
(function (CircuitBreakerState) {
    CircuitBreakerState["CLOSED"] = "CLOSED";
    CircuitBreakerState["OPEN"] = "OPEN";
    CircuitBreakerState["HALF_OPEN"] = "HALF_OPEN";
})(CircuitBreakerState || (exports.CircuitBreakerState = CircuitBreakerState = {}));
/**
 * Agent event types
 */
var AgentEventType;
(function (AgentEventType) {
    AgentEventType["INITIALIZED"] = "agent:initialized";
    AgentEventType["STARTED"] = "agent:started";
    AgentEventType["PAUSED"] = "agent:paused";
    AgentEventType["RESUMED"] = "agent:resumed";
    AgentEventType["SHUTDOWN"] = "agent:shutdown";
    AgentEventType["TASK_RECEIVED"] = "agent:task:received";
    AgentEventType["TASK_STARTED"] = "agent:task:started";
    AgentEventType["TASK_COMPLETED"] = "agent:task:completed";
    AgentEventType["TASK_FAILED"] = "agent:task:failed";
    AgentEventType["MESSAGE_SENT"] = "agent:message:sent";
    AgentEventType["MESSAGE_RECEIVED"] = "agent:message:received";
    AgentEventType["ERROR"] = "agent:error";
    AgentEventType["HEALTH_CHECK"] = "agent:health:check";
    AgentEventType["MEMORY_WARNING"] = "agent:memory:warning";
    AgentEventType["PERFORMANCE_WARNING"] = "agent:performance:warning";
})(AgentEventType || (exports.AgentEventType = AgentEventType = {}));
//# sourceMappingURL=index.js.map