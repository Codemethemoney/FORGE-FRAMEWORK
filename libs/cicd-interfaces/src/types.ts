/**
 * @module @forge/cicd-interfaces/types
 * @fileoverview Core type definitions for CI/CD system
 * @description Shared types used across CI/CD components
 */

/**
 * Deployment strategies
 */
export enum DeploymentStrategy {
  BLUE_GREEN = 'blue-green',
  CANARY = 'canary',
  ROLLING = 'rolling',
  RECREATE = 'recreate'
}

/**
 * Deployment status
 */
export enum DeploymentStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in-progress',
  VERIFYING = 'verifying',
  COMPLETED = 'completed',
  FAILED = 'failed',
  ROLLING_BACK = 'rolling-back',
  ROLLED_BACK = 'rolled-back',
  CANCELLED = 'cancelled'
}

/**
 * Rollback status
 */
export enum RollbackStatus {
  INITIATED = 'initiated',
  IN_PROGRESS = 'in-progress',
  COMPLETED = 'completed',
  FAILED = 'failed'
}

/**
 * Deployment environment
 */
export enum Environment {
  DEVELOPMENT = 'development',
  STAGING = 'staging',
  PRODUCTION = 'production',
  TESTING = 'testing'
}

/**
 * Basic deployment configuration
 */
export interface DeploymentConfig {
  applicationId: string;
  version: string;
  environment: Environment;
  strategy: DeploymentStrategy;
  metadata?: Record<string, any>;
}

/**
 * Deployment result
 */
export interface DeploymentResult {
  deploymentId: string;
  status: DeploymentStatus;
  startTime: Date;
  endTime?: Date;
  message?: string;
  metadata?: Record<string, any>;
}

/**
 * Health check configuration
 */
export interface HealthCheckConfig {
  endpoint: string;
  interval: number;
  timeout: number;
  retries: number;
  successThreshold: number;
}

/**
 * Metrics for deployments
 */
export interface DeploymentMetrics {
  successRate: number;
  averageDuration: number;
  rollbackRate: number;
  failureRate: number;
}