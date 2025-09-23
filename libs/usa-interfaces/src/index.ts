/**
 * @module @forge/usa-interfaces
 * @fileoverview USA Deployment System Interface Definitions
 * @description Central export point for all USA deployment interfaces
 */

// Orchestrator interfaces
export interface IOrchestrator {
  deploy(config: any): Promise<any>;
  rollback(deploymentId: string): Promise<any>;
  getStatus(deploymentId: string): Promise<any>;
  validate(config: any): Promise<boolean>;
}

// Metrics interfaces
export interface IMetricsCollector {
  collect(metricName: string, value: number, tags?: Record<string, string>): void;
  getMetrics(namespace?: string): any;
  reset(): void;
}

// Strategy interfaces
export interface IDeploymentStrategy {
  execute(config: any): Promise<any>;
  validate(config: any): boolean;
  rollback(deploymentId: string): Promise<any>;
  getName(): string;
}

// Base strategy interface
export interface IBaseStrategy extends IDeploymentStrategy {
  preDeployment?(): Promise<void>;
  postDeployment?(): Promise<void>;
  healthCheck?(): Promise<boolean>;
}

// Validator interface
export interface IValidator {
  validate(data: any, schema?: any): Promise<boolean>;
  getErrors(): string[];
  clearErrors(): void;
}

// Strategy-specific interfaces
export interface IBlueGreenStrategy extends IBaseStrategy {
  switchTraffic(from: string, to: string): Promise<void>;
  validateEnvironment(): Promise<boolean>;
}

export interface ICanaryStrategy extends IBaseStrategy {
  incrementTraffic(percentage: number): Promise<void>;
  monitorMetrics(): Promise<boolean>;
}

export interface IRollingStrategy extends IBaseStrategy {
  updateBatch(size: number): Promise<void>;
  waitForReady(timeout: number): Promise<boolean>;
}

// Configuration interfaces
export interface OrchestratorConfig {
  maxConcurrent?: number;
  timeout?: number;
  retryAttempts?: number;
  enableMetrics?: boolean;
}

export interface StrategyConfig {
  type: 'blue-green' | 'canary' | 'rolling';
  parameters?: Record<string, any>;
}

// Event interfaces
export interface DeploymentEvent {
  type: string;
  timestamp: Date;
  deploymentId: string;
  data?: any;
}

/**
 * Version identifier
 */
export const INTERFACES_VERSION = '1.0.0';