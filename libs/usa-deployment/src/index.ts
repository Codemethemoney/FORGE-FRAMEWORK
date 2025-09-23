/**
 * US-A Deployment Pipeline
 * 
 * Production-grade deployment automation with zero-downtime deployments,
 * multiple strategies, and comprehensive monitoring.
 * 
 * @module usa-deployment
 * @version 1.0.0
 */

// Main orchestrator
export {
  DeploymentOrchestrator,
  DeploymentConfig,
  DeploymentStrategy,
  Environment,
  DeploymentStatus,
  DeploymentResult,
  DeploymentMetrics,
  ResourceRequirements,
  HealthCheckConfig,
  RollbackConfig,
  MonitoringConfig,
  TrafficConfig
} from './orchestrator';

// Deployment strategies
export { BlueGreenStrategy, BlueGreenConfig, BlueGreenResult } from './strategies/blue-green';
export { CanaryStrategy, CanaryConfig, CanaryResult, AnalysisTemplate } from './strategies/canary';
export { RollingStrategy, RollingConfig } from './strategies/rolling';
export { DeploymentStrategy as BaseStrategy, StrategyResult } from './strategies/base';

// Health checking
export { HealthChecker, HealthCheckResult, HealthCheckDetail } from './health/checker';

// Traffic management
export { TrafficManager, TrafficSplit } from './traffic/manager';
export { TrafficRouter, RouteConfig, BackendConfig, RouteRule } from './traffic/router';

// Rollback management
export { RollbackManager, RollbackHistory } from './rollback/manager';

// Validation
export { DeploymentValidator } from './validation/validator';
export {
  ValidationResult,
  ValidationRule,
  ValidationContext,
  ResourceValidation,
  SecurityValidation,
  NetworkValidation,
  ComplianceValidation
} from './validation/types';

// Monitoring
export { MetricsCollector } from './monitoring/metrics';
export { MetricsAnalyzer, MetricsSample, AnalysisResult } from './monitoring/analyzer';

// GitOps
export { GitOpsManager, GitOpsConfig, GitChange, SyncResult } from './gitops/manager';

// Utilities
export { createLogger } from './utils/logger';

// Re-export default orchestrator
import DeploymentOrchestrator from './orchestrator';
export default DeploymentOrchestrator;

/**
 * Quick start example:
 * 
 * ```typescript
 * import { DeploymentOrchestrator, DeploymentStrategy, Environment } from '@forge/usa-deployment';
 * 
 * const orchestrator = new DeploymentOrchestrator();
 * 
 * const config = {
 *   name: 'my-app',
 *   namespace: 'production',
 *   image: 'myregistry/my-app',
 *   version: '2.0.0',
 *   replicas: 5,
 *   strategy: DeploymentStrategy.BLUE_GREEN,
 *   environment: Environment.PRODUCTION,
 *   healthCheck: {
 *     enabled: true,
 *     path: '/health',
 *     port: 8080,
 *     initialDelaySeconds: 30,
 *     periodSeconds: 10,
 *     timeoutSeconds: 5,
 *     successThreshold: 1,
 *     failureThreshold: 3
 *   },
 *   rollback: {
 *     enabled: true,
 *     automaticRollback: true,
 *     maxRetries: 3,
 *     onFailureThreshold: 0.1,
 *     preserveData: true
 *   }
 * };
 * 
 * const result = await orchestrator.deploy(config);
 * 
 * if (result.success) {
 *   console.log(`Deployment ${result.deploymentId} completed successfully`);
 * } else {
 *   console.error(`Deployment failed: ${result.errors}`);
 * }
 * ```
 */