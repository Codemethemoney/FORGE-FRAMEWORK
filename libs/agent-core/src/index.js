"use strict";
/**
 * @fileoverview Main entry point for the Agent Core library
 * @module @forge/agent-core
 * @version 1.0.0
 * @license MIT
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
exports.AgentEventType = exports.CircuitBreakerState = exports.LogLevel = exports.Priority = exports.MessageType = exports.AgentStatus = exports.AgentRole = exports.registerCustomAgents = exports.databaseMigrationPlugin = exports.PerformanceMonitoringAgent = exports.APIIntegrationAgent = exports.DatabaseMigrationAgent = exports.AuditAgent = exports.TestAgent = exports.ContextWindowSize = exports.DeveloperAgent = exports.OrchestratorAgent = exports.PerformanceMonitor = exports.RetryHandler = exports.CircuitBreaker = exports.TelemetryCollector = exports.MemoryManager = exports.messageBroker = exports.MessageBroker = exports.agentRegistry = exports.AgentRegistry = exports.CustomAgent = exports.BaseAgent = void 0;
exports.initializeFramework = initializeFramework;
exports.shutdownFramework = shutdownFramework;
// Export types
__exportStar(require("./types"), exports);
// Export base classes
var base_agent_1 = require("./base/base-agent");
Object.defineProperty(exports, "BaseAgent", { enumerable: true, get: function () { return base_agent_1.BaseAgent; } });
Object.defineProperty(exports, "CustomAgent", { enumerable: true, get: function () { return base_agent_1.CustomAgent; } });
// Export errors
__exportStar(require("./errors"), exports);
// Export registry
var agent_registry_1 = require("./registry/agent-registry");
Object.defineProperty(exports, "AgentRegistry", { enumerable: true, get: function () { return agent_registry_1.AgentRegistry; } });
Object.defineProperty(exports, "agentRegistry", { enumerable: true, get: function () { return agent_registry_1.agentRegistry; } });
// Export communication
var message_broker_1 = require("./communication/message-broker");
Object.defineProperty(exports, "MessageBroker", { enumerable: true, get: function () { return message_broker_1.MessageBroker; } });
Object.defineProperty(exports, "messageBroker", { enumerable: true, get: function () { return message_broker_1.messageBroker; } });
// Export memory management
var memory_manager_1 = require("./memory/memory-manager");
Object.defineProperty(exports, "MemoryManager", { enumerable: true, get: function () { return memory_manager_1.MemoryManager; } });
// Export telemetry
var telemetry_collector_1 = require("./telemetry/telemetry-collector");
Object.defineProperty(exports, "TelemetryCollector", { enumerable: true, get: function () { return telemetry_collector_1.TelemetryCollector; } });
// Export utilities
var circuit_breaker_1 = require("./utils/circuit-breaker");
Object.defineProperty(exports, "CircuitBreaker", { enumerable: true, get: function () { return circuit_breaker_1.CircuitBreaker; } });
var retry_handler_1 = require("./utils/retry-handler");
Object.defineProperty(exports, "RetryHandler", { enumerable: true, get: function () { return retry_handler_1.RetryHandler; } });
var performance_monitor_1 = require("./utils/performance-monitor");
Object.defineProperty(exports, "PerformanceMonitor", { enumerable: true, get: function () { return performance_monitor_1.PerformanceMonitor; } });
// Export built-in agents
var orchestrator_agent_1 = require("./agents/orchestrator-agent");
Object.defineProperty(exports, "OrchestratorAgent", { enumerable: true, get: function () { return orchestrator_agent_1.OrchestratorAgent; } });
var developer_agent_1 = require("./agents/developer-agent");
Object.defineProperty(exports, "DeveloperAgent", { enumerable: true, get: function () { return developer_agent_1.DeveloperAgent; } });
Object.defineProperty(exports, "ContextWindowSize", { enumerable: true, get: function () { return developer_agent_1.ContextWindowSize; } });
var test_agent_1 = require("./agents/test-agent");
Object.defineProperty(exports, "TestAgent", { enumerable: true, get: function () { return test_agent_1.TestAgent; } });
var audit_agent_1 = require("./agents/audit-agent");
Object.defineProperty(exports, "AuditAgent", { enumerable: true, get: function () { return audit_agent_1.AuditAgent; } });
// Export example custom agents
var custom_agents_1 = require("./examples/custom-agents");
Object.defineProperty(exports, "DatabaseMigrationAgent", { enumerable: true, get: function () { return custom_agents_1.DatabaseMigrationAgent; } });
Object.defineProperty(exports, "APIIntegrationAgent", { enumerable: true, get: function () { return custom_agents_1.APIIntegrationAgent; } });
Object.defineProperty(exports, "PerformanceMonitoringAgent", { enumerable: true, get: function () { return custom_agents_1.PerformanceMonitoringAgent; } });
Object.defineProperty(exports, "databaseMigrationPlugin", { enumerable: true, get: function () { return custom_agents_1.databaseMigrationPlugin; } });
Object.defineProperty(exports, "registerCustomAgents", { enumerable: true, get: function () { return custom_agents_1.registerCustomAgents; } });
// Export enums for convenience
var types_1 = require("./types");
Object.defineProperty(exports, "AgentRole", { enumerable: true, get: function () { return types_1.AgentRole; } });
Object.defineProperty(exports, "AgentStatus", { enumerable: true, get: function () { return types_1.AgentStatus; } });
Object.defineProperty(exports, "MessageType", { enumerable: true, get: function () { return types_1.MessageType; } });
Object.defineProperty(exports, "Priority", { enumerable: true, get: function () { return types_1.Priority; } });
Object.defineProperty(exports, "LogLevel", { enumerable: true, get: function () { return types_1.LogLevel; } });
Object.defineProperty(exports, "CircuitBreakerState", { enumerable: true, get: function () { return types_1.CircuitBreakerState; } });
Object.defineProperty(exports, "AgentEventType", { enumerable: true, get: function () { return types_1.AgentEventType; } });
/**
 * Initialize the Agent Framework
 */
async function initializeFramework() {
    console.log('Initializing FORGE Agent Framework v1.0.0');
    // Framework initialization logic
    // This could include setting up global event handlers,
    // initializing monitoring, etc.
}
/**
 * Shutdown the Agent Framework
 */
async function shutdownFramework() {
    console.log('Shutting down FORGE Agent Framework');
    // Shutdown all agents
    await agentRegistry.shutdown();
    // Clear message broker
    messageBroker.clear();
}
// Default export for convenience
exports.default = {
    initializeFramework,
    shutdownFramework,
    agentRegistry,
    messageBroker,
    BaseAgent,
    CustomAgent,
    OrchestratorAgent,
    DeveloperAgent,
    TestAgent,
    AuditAgent,
};
//# sourceMappingURL=index.js.map