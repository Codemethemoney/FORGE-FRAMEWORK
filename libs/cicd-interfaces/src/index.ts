/**
 * @module @forge/cicd-interfaces
 * @fileoverview CI/CD System Interface Definitions
 * @description Central export point for all CI/CD interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

// Core types
export * from './types';

// Deployment interfaces
export * from './deployment.interface';

// Re-export specific types for convenience
export type {
  IDeploymentStrategy,
  IDeploymentOrchestrator,
  IDeploymentStrategyFactory,
  DeploymentOrchestratorOptions,
  ExtendedDeploymentConfig,
  BlueGreenConfig,
  CanaryConfig,
  RollingConfig,
  RecreateConfig
} from './deployment.interface';

export {
  DeploymentStrategy,
  DeploymentStatus,
  RollbackStatus,
  Environment
} from './types';

/**
 * Version identifier for interface compatibility
 */
export const INTERFACES_VERSION = '1.0.0';

/**
 * Check if using interfaces package
 */
export function isUsingInterfaces(): boolean {
  return true;
}