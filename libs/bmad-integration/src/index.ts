/**
 * @fileoverview B-MAD Integration Layer - Main Export
 * @module @forge/bmad-integration
 * @description System-wide integration and orchestration for the B-MAD pipeline
 */

// Core integration
export {
  BMadIntegration,
  ExecutionResult,
  ExecutionContext,
  IntegrationConfig,
  PipelinePhase,
  PipelineMetrics,
  ValidationReport,
  ValidationDetail
} from './bmad-integration';

// Pipeline executor
export {
  PipelineExecutor,
  PipelineStage,
  PipelineOptions,
  PipelineCheckpoint,
  PipelineBuilder
} from './pipeline/pipeline-executor';

// Event coordination
export {
  EventCoordinator,
  EventType,
  EventPriority,
  SystemEvent,
  EventHandler,
  EventCoordinatorConfig,
  EventPublisher
} from './events/event-coordinator';

// Performance monitoring
export {
  PerformanceMonitor,
  MetricType,
  MetricDataPoint,
  MetricDefinition,
  PerformanceSnapshot,
  PerformanceThresholds
} from './monitoring/performance-monitor';

// Error recovery
export {
  ErrorRecoveryManager,
  ErrorSeverity,
  RecoveryStrategy,
  ErrorContext,
  RecoveryAction,
  RecoveryPlan,
  RecoveryResult,
  CircuitState,
  CircuitBreakerConfig,
  CircuitBreaker
} from './recovery/error-recovery';

// Integration adapters
export {
  IAdapter,
  BaseAdapter,
  AgentAdapter,
  ContractAdapter,
  TCodeAdapter,
  ResultAdapter,
  AdapterRegistry
} from './adapters/integration-adapters';

// Default export
export { BMadIntegration as default } from './bmad-integration';

/**
 * Create a fully configured B-MAD Integration instance
 */
export function createBMadIntegration(config?: IntegrationConfig): BMadIntegration {
  const integration = new BMadIntegration(config);
  
  // Initialize default components
  const eventCoordinator = new EventCoordinator();
  const performanceMonitor = new PerformanceMonitor({
    enableAutoMonitoring: true,
    sampleInterval: 5000
  });
  const errorRecovery = new ErrorRecoveryManager({
    enableCircuitBreaker: true,
    autoRecover: true
  });
  
  // Wire up event handling
  integration.on('pipeline:start', (event) => {
    eventCoordinator.publish(EventType.PIPELINE_START, 'integration', event);
  });
  
  integration.on('pipeline:complete', (event) => {
    eventCoordinator.publish(EventType.PIPELINE_COMPLETE, 'integration', event);
  });
  
  integration.on('pipeline:error', async (event) => {
    eventCoordinator.publish(EventType.PIPELINE_ERROR, 'integration', event);
    await errorRecovery.handleError(event.error, {
      source: 'pipeline',
      phase: 'execution'
    });
  });
  
  // Monitor performance
  integration.on('stage:complete', (event) => {
    performanceMonitor.recordTimer(`stage.${event.stage}`, event.duration);
  });
  
  return integration;
}
