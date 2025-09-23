/**
 * Base Deployment Strategy Interface
 * 
 * Common interface for all deployment strategies
 * 
 * @module usa-deployment/strategies/base
 * @version 1.0.0
 */

import { IBaseStrategy } from '@forge/usa-interfaces';

interface DeploymentConfig {
  name: string;
  namespace: string;
  image: string;
  version: string;
  replicas: number;
  strategy: any;
  environment: any;
  resources?: any;
  healthCheck?: any;
  rollback?: any;
  monitoring?: any;
  trafficManagement?: any;
}

export interface DeploymentStrategy extends IBaseStrategy {
  deploy(config: DeploymentConfig): Promise<any>;
  rollback(namespace: string, name: string): Promise<void>;
}

export interface StrategyResult {
  success: boolean;
  message?: string;
  metadata?: Record<string, any>;
}

export interface StrategyConfig {
  maxSurge?: number | string;
  maxUnavailable?: number | string;
  progressDeadlineSeconds?: number;
  minReadySeconds?: number;
  revisionHistoryLimit?: number;
}