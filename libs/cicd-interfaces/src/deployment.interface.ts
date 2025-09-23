/**
 * @module @forge/cicd-interfaces/deployment
 * @fileoverview Deployment strategy interface definitions
 * @description Interfaces for deployment orchestration and strategies
 */

import {
  DeploymentConfig,
  DeploymentStatus,
  RollbackStatus,
  DeploymentStrategy,
  DeploymentResult
} from './types';

/**
 * Core deployment strategy interface
 * All deployment strategies must implement this interface
 */
export interface IDeploymentStrategy {
  /**
   * Deploy an application using this strategy
   */
  deploy(config: DeploymentConfig): Promise<DeploymentResult>;

  /**
   * Rollback a deployment
   */
  rollback(deploymentId: string): Promise<RollbackStatus>;

  /**
   * Get current deployment status
   */
  getStatus(deploymentId: string): Promise<DeploymentStatus>;

  /**
   * Clean up resources after deployment
   */
  cleanup(deploymentId: string): Promise<void>;

  /**
   * Validate deployment configuration
   */
  validate?(config: DeploymentConfig): Promise<boolean>;

  /**
   * Get strategy name
   */
  getName(): DeploymentStrategy;
}

/**
 * Blue-Green specific configuration
 */
export interface BlueGreenConfig {
  smokeTestTimeout?: number;
  trafficSwitchDelay?: number;
  healthCheckRetries?: number;
  keepPreviousVersion?: boolean;
  autoSwitch?: boolean;
}

/**
 * Canary specific configuration
 */
export interface CanaryConfig {
  initialPercentage: number;
  incrementPercentage: number;
  intervalMs: number;
  maxDuration: number;
  successThreshold: {
    errorRate: number;
    latencyP99: number;
    successRate: number;
  };
  autoPromote: boolean;
  rollbackOnFailure?: boolean;
}

/**
 * Rolling update specific configuration
 */
export interface RollingConfig {
  maxSurge: number | string;
  maxUnavailable: number | string;
  progressDeadlineSeconds?: number;
  minReadySeconds?: number;
  revisionHistoryLimit?: number;
  pauseBetweenBatches?: number;
}

/**
 * Recreate specific configuration
 */
export interface RecreateConfig {
  terminationGracePeriodSeconds?: number;
  preStopHook?: string;
  postStartHook?: string;
  drainTimeout?: number;
}

/**
 * Extended deployment configuration with strategy-specific options
 */
export interface ExtendedDeploymentConfig extends DeploymentConfig {
  blueGreen?: BlueGreenConfig;
  canary?: CanaryConfig;
  rolling?: RollingConfig;
  recreate?: RecreateConfig;
}

/**
 * Deployment orchestrator interface
 */
export interface IDeploymentOrchestrator {
  /**
   * Register a deployment strategy
   */
  registerStrategy(strategy: IDeploymentStrategy): void;

  /**
   * Execute a deployment
   */
  deploy(config: ExtendedDeploymentConfig): Promise<DeploymentResult>;

  /**
   * Rollback a deployment
   */
  rollback(deploymentId: string): Promise<RollbackStatus>;

  /**
   * Get deployment status
   */
  getStatus(deploymentId: string): Promise<DeploymentStatus>;

  /**
   * List all deployments
   */
  listDeployments(): Promise<DeploymentResult[]>;
}

/**
 * Deployment orchestrator options
 */
export interface DeploymentOrchestratorOptions {
  maxConcurrentDeployments?: number;
  defaultHealthCheckInterval?: number;
  defaultHealthCheckTimeout?: number;
  enableMetrics?: boolean;
  enableNotifications?: boolean;
  logLevel?: string;
  retryConfig?: {
    maxAttempts: number;
    backoffMs: number;
  };
}

/**
 * Strategy factory interface for creating deployment strategies
 */
export interface IDeploymentStrategyFactory {
  /**
   * Create a strategy instance
   */
  createStrategy(strategy: DeploymentStrategy): IDeploymentStrategy;

  /**
   * Register a custom strategy
   */
  registerStrategy(strategy: DeploymentStrategy, implementation: IDeploymentStrategy): void;

  /**
   * Check if a strategy is registered
   */
  hasStrategy(strategy: DeploymentStrategy): boolean;
}