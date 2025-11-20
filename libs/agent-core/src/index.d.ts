/**
 * @fileoverview Main entry point for the Agent Core library
 * @module @forge/agent-core
 * @version 1.0.0
 * @license MIT
 */
export * from './types';
export { BaseAgent, CustomAgent } from './base/base-agent';
export * from './errors';
export { AgentRegistry, agentRegistry } from './registry/agent-registry';
export { MessageBroker, messageBroker } from './communication/message-broker';
export { MemoryManager } from './memory/memory-manager';
export { TelemetryCollector } from './telemetry/telemetry-collector';
export { CircuitBreaker } from './utils/circuit-breaker';
export { RetryHandler } from './utils/retry-handler';
export { PerformanceMonitor } from './utils/performance-monitor';
export { OrchestratorAgent } from './agents/orchestrator-agent';
export { DeveloperAgent, ContextWindowSize } from './agents/developer-agent';
export { TestAgent } from './agents/test-agent';
export { AuditAgent } from './agents/audit-agent';
export { DatabaseMigrationAgent, APIIntegrationAgent, PerformanceMonitoringAgent, databaseMigrationPlugin, registerCustomAgents, } from './examples/custom-agents';
export type { IAgent, IAgentPlugin, IAgentRegistry, ICommunicationChannel, ITaskQueue, AgentConfig, AgentContext, AgentTask, AgentResult, AgentMessage, AgentHealth, AgentMetrics, AgentMemory, AgentTelemetry, } from './types';
export { AgentRole, AgentStatus, MessageType, Priority, LogLevel, CircuitBreakerState, AgentEventType, } from './types';
/**
 * Initialize the Agent Framework
 */
export declare function initializeFramework(): Promise<void>;
/**
 * Shutdown the Agent Framework
 */
export declare function shutdownFramework(): Promise<void>;
declare const _default: {
    initializeFramework: typeof initializeFramework;
    shutdownFramework: typeof shutdownFramework;
    agentRegistry: any;
    messageBroker: any;
    BaseAgent: any;
    CustomAgent: any;
    OrchestratorAgent: any;
    DeveloperAgent: any;
    TestAgent: any;
    AuditAgent: any;
};
export default _default;
//# sourceMappingURL=index.d.ts.map