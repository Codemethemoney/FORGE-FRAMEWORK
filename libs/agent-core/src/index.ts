/**
 * @fileoverview Main entry point for the Agent Core library
 * @module @forge/agent-core
 * @version 1.0.0
 * @license MIT
 */

// Export types
export * from './types';

// Export base classes
export { BaseAgent, CustomAgent } from './base/base-agent';

// Export errors
export * from './errors';

// Export registry
export { AgentRegistry, agentRegistry } from './registry/agent-registry';

// Export communication
export { MessageBroker, messageBroker } from './communication/message-broker';

// Export memory management
export { MemoryManager } from './memory/memory-manager';

// Export telemetry
export { TelemetryCollector } from './telemetry/telemetry-collector';

// Export utilities
export { CircuitBreaker } from './utils/circuit-breaker';
export { RetryHandler } from './utils/retry-handler';
export { PerformanceMonitor } from './utils/performance-monitor';

// Export built-in agents
export { OrchestratorAgent } from './agents/orchestrator-agent';
export { DeveloperAgent, ContextWindowSize } from './agents/developer-agent';
export { TestAgent } from './agents/test-agent';
export { AuditAgent } from './agents/audit-agent';

// Export example custom agents
export {
  DatabaseMigrationAgent,
  APIIntegrationAgent,
  PerformanceMonitoringAgent,
  databaseMigrationPlugin,
  registerCustomAgents,
} from './examples/custom-agents';

// Re-export commonly used types for convenience
export type {
  IAgent,
  IAgentPlugin,
  IAgentRegistry,
  ICommunicationChannel,
  ITaskQueue,
  AgentConfig,
  AgentContext,
  AgentTask,
  AgentResult,
  AgentMessage,
  AgentHealth,
  AgentMetrics,
  AgentMemory,
  AgentTelemetry,
} from './types';

// Export enums for convenience
export {
  AgentRole,
  AgentStatus,
  MessageType,
  Priority,
  LogLevel,
  CircuitBreakerState,
  AgentEventType,
} from './types';

/**
 * Initialize the Agent Framework
 */
export async function initializeFramework(): Promise<void> {
  console.log('Initializing FORGE Agent Framework v1.0.0');
  
  // Framework initialization logic
  // This could include setting up global event handlers,
  // initializing monitoring, etc.
}

/**
 * Shutdown the Agent Framework
 */
export async function shutdownFramework(): Promise<void> {
  console.log('Shutting down FORGE Agent Framework');
  
  // Shutdown all agents
  await agentRegistry.shutdown();
  
  // Clear message broker
  messageBroker.clear();
}

// Default export for convenience
export default {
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