/**
 * @fileoverview Deployment orchestrator for managing deployments
 * @module @forge/cicd/deployment
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import * as pino from 'pino';
import { v4 as uuidv4 } from 'uuid';
import {
  DeploymentConfig,
  DeploymentStatus,
  DeploymentStrategy,
  Environment,
  DeploymentError,
  HealthStatus,
  RollbackStatus,
  InstanceStatus,
  DeploymentMetrics
} from '../types';
// Import interfaces instead of concrete implementations to avoid circular dependencies
import { IDeploymentStrategy, DeploymentOrchestratorOptions } from '@forge/cicd-interfaces';
import { HealthChecker } from './health-checker';
import { RollbackManager } from './rollback-manager';
import { MetricsCollector } from '../monitoring/metrics-collector';
import { NotificationManager } from '../notifications/notification-manager';

// Strategy registration for dependency injection
class StrategyRegistry {
  private strategies = new Map<DeploymentStrategy, IDeploymentStrategy>();

  register(type: DeploymentStrategy, strategy: IDeploymentStrategy): void {
    this.strategies.set(type, strategy);
  }

  get(type: DeploymentStrategy): IDeploymentStrategy | undefined {
    return this.strategies.get(type);
  }
}

/**
 * Deployment strategy interface - moved to @forge/cicd-interfaces
 */
// export interface IDeploymentStrategy {
  deploy(config: DeploymentConfig): Promise<DeploymentStatus>;
  rollback(deploymentId: string): Promise<RollbackStatus>;
  getStatus(deploymentId: string): Promise<DeploymentStatus>;
  cleanup(deploymentId: string): Promise<void>;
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
  logLevel?: pino.Level;
}

/**
 * Deployment orchestrator for managing application deployments
 */
export class DeploymentOrchestrator extends EventEmitter {
  private logger: pino.Logger;
  private strategies: Map<DeploymentStrategy, IDeploymentStrategy>;
  private deployments: Map<string, DeploymentStatus>;
  private healthChecker: HealthChecker;
  private rollbackManager: RollbackManager;
  private metricsCollector: MetricsCollector;
  private notificationManager: NotificationManager;
  private options: Required<DeploymentOrchestratorOptions>;
  private activeDeployments: Set<string>;

  constructor(options: DeploymentOrchestratorOptions = {}) {
    super();
    this.options = {
      maxConcurrentDeployments: options.maxConcurrentDeployments ?? 3,
      defaultHealthCheckInterval: options.defaultHealthCheckInterval ?? 30000, // 30 seconds
      defaultHealthCheckTimeout: options.defaultHealthCheckTimeout ?? 5000, // 5 seconds
      enableMetrics: options.enableMetrics ?? true,
      enableNotifications: options.enableNotifications ?? true,
      logLevel: options.logLevel ?? 'info'
    };

    this.logger = pino.pino({
      name: 'deployment-orchestrator',
      level: this.options.logLevel
    });

    this.strategies = new Map();
    this.deployments = new Map();
    this.activeDeployments = new Set();

    // Initialize components
    this.healthChecker = new HealthChecker({
      defaultInterval: this.options.defaultHealthCheckInterval,
      defaultTimeout: this.options.defaultHealthCheckTimeout
    });

    this.rollbackManager = new RollbackManager();
    this.metricsCollector = new MetricsCollector();
    this.notificationManager = new NotificationManager();

    // Register deployment strategies
    this.registerStrategies();

    // Setup event handlers
    this.setupEventHandlers();
  }

  /**
   * Register deployment strategies
   */
  private registerStrategies(): void {
    this.strategies.set(DeploymentStrategy.BLUE_GREEN, new BlueGreenStrategy());
    this.strategies.set(DeploymentStrategy.CANARY, new CanaryStrategy());
    this.strategies.set(DeploymentStrategy.ROLLING, new RollingStrategy());
    this.strategies.set(DeploymentStrategy.RECREATE, new RecreateStrategy());
  }

  /**
   * Setup event handlers
   */
  private setupEventHandlers(): void {
    this.healthChecker.on('health:check', (status: HealthStatus) => {
      this.logger.debug({ status }, 'Health check performed');
      this.emit('health:check', status);
    });

    this.healthChecker.on('health:degraded', (status: HealthStatus) => {
      this.logger.warn({ status }, 'Service health degraded');
      this.emit('health:degraded', status);
    });

    this.healthChecker.on('health:failed', (status: HealthStatus) => {
      this.logger.error({ status }, 'Service health check failed');
      this.emit('health:failed', status);
    });
  }

  /**
   * Deploy an application
   */
  public async deploy(config: DeploymentConfig): Promise<DeploymentStatus> {
    this.logger.info(
      { deploymentId: config.id, environment: config.environment, strategy: config.strategy },
      'Starting deployment'
    );

    // Check concurrent deployment limit
    if (this.activeDeployments.size >= this.options.maxConcurrentDeployments) {
      throw new DeploymentError(
        'Maximum concurrent deployments reached',
        config.environment,
        'MAX_CONCURRENT_DEPLOYMENTS'
      );
    }

    // Validate deployment configuration
    await this.validateDeploymentConfig(config);

    // Get deployment strategy
    const strategy = this.strategies.get(config.strategy);
    if (!strategy) {
      throw new DeploymentError(
        `Deployment strategy '${config.strategy}' not supported`,
        config.environment,
        'UNSUPPORTED_STRATEGY'
      );
    }

    const deploymentId = config.id || uuidv4();
    const status: DeploymentStatus = {
      deploymentId,
      status: 'pending',
      environment: config.environment,
      version: config.version,
      startTime: new Date(),
      instances: [],
      metrics: {
        deploymentTime: 0,
        instancesDeployed: 0
      }
    };

    this.deployments.set(deploymentId, status);
    this.activeDeployments.add(deploymentId);
    this.emit('deployment:start', status);

    try {
      // Execute pre-deployment checks
      await this.preDeploymentChecks(config);

      // Execute deployment strategy
      status.status = 'in-progress';
      const deploymentResult = await strategy.deploy(config);
      
      // Perform health checks
      if (config.healthCheck) {
        this.logger.info('Performing post-deployment health checks');
        const healthStatus = await this.healthChecker.check(config.healthCheck);
        deploymentResult.healthStatus = healthStatus;

        if (!healthStatus.healthy) {
          throw new DeploymentError(
            'Post-deployment health check failed',
            config.environment,
            'HEALTH_CHECK_FAILED',
            healthStatus
          );
        }
      }

      // Update deployment status
      Object.assign(status, deploymentResult);
      status.status = 'success';
      status.endTime = new Date();
      status.metrics!.deploymentTime = status.endTime.getTime() - status.startTime.getTime();

      this.emit('deployment:success', status);

      // Send success notification
      if (this.options.enableNotifications) {
        await this.notificationManager.sendDeploymentNotification(status, 'success');
      }

      // Record metrics
      if (this.options.enableMetrics) {
        await this.metricsCollector.recordDeploymentMetrics(status);
      }

      // Setup rollback snapshot
      await this.rollbackManager.createSnapshot(deploymentId, config);

      return status;
    } catch (error) {
      status.status = 'failed';
      status.endTime = new Date();
      status.metrics!.deploymentTime = status.endTime.getTime() - status.startTime.getTime();

      if (error instanceof Error) {
        status.errors = [{
          ...error,
          environment: config.environment,
          code: 'DEPLOYMENT_FAILED',
          details: error.stack
        } as DeploymentError];
      }

      this.emit('deployment:failed', status, error);

      // Send failure notification
      if (this.options.enableNotifications) {
        await this.notificationManager.sendDeploymentNotification(status, 'failed');
      }

      // Check for auto-rollback
      if (config.rollback?.autoRollback) {
        this.logger.info('Initiating automatic rollback');
        await this.rollback(deploymentId, 'Automatic rollback due to deployment failure');
      }

      throw error;
    } finally {
      this.activeDeployments.delete(deploymentId);
    }
  }

  /**
   * Rollback a deployment
   */
  public async rollback(deploymentId: string, reason: string): Promise<RollbackStatus> {
    this.logger.info({ deploymentId, reason }, 'Starting rollback');

    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      throw new DeploymentError(
        `Deployment ${deploymentId} not found`,
        undefined,
        'DEPLOYMENT_NOT_FOUND'
      );
    }

    const rollbackStatus = await this.rollbackManager.rollback(deploymentId, reason);
    
    this.emit('rollback:complete', rollbackStatus);

    if (this.options.enableNotifications) {
      await this.notificationManager.sendRollbackNotification(rollbackStatus);
    }

    return rollbackStatus;
  }

  /**
   * Get deployment status
   */
  public getDeploymentStatus(deploymentId: string): DeploymentStatus | undefined {
    return this.deployments.get(deploymentId);
  }

  /**
   * Get all deployments
   */
  public getDeployments(environment?: Environment): DeploymentStatus[] {
    const deployments = Array.from(this.deployments.values());
    
    if (environment) {
      return deployments.filter(d => d.environment === environment);
    }

    return deployments;
  }

  /**
   * Validate deployment configuration
   */
  private async validateDeploymentConfig(config: DeploymentConfig): Promise<void> {
    // Validate environment
    if (config.environment === Environment.PRODUCTION) {
      if (!config.healthCheck) {
        throw new DeploymentError(
          'Health check is required for production deployments',
          config.environment,
          'MISSING_HEALTH_CHECK'
        );
      }

      if (!config.rollback) {
        throw new DeploymentError(
          'Rollback configuration is required for production deployments',
          config.environment,
          'MISSING_ROLLBACK_CONFIG'
        );
      }
    }

    // Validate version format
    const versionRegex = /^\d+\.\d+\.\d+(-[\w.]+)?(\+[\w.]+)?$/;
    if (!versionRegex.test(config.version)) {
      throw new DeploymentError(
        `Invalid version format: ${config.version}`,
        config.environment,
        'INVALID_VERSION_FORMAT'
      );
    }

    // Validate replica count
    if (config.replicas !== undefined) {
      if (config.replicas < 1 || config.replicas > 100) {
        throw new DeploymentError(
          `Invalid replica count: ${config.replicas}`,
          config.environment,
          'INVALID_REPLICA_COUNT'
        );
      }
    }
  }

  /**
   * Perform pre-deployment checks
   */
  private async preDeploymentChecks(config: DeploymentConfig): Promise<void> {
    this.logger.info('Performing pre-deployment checks');

    // Check for running deployments in the same environment
    const runningDeployments = Array.from(this.deployments.values()).filter(
      d => d.environment === config.environment && d.status === 'in-progress'
    );

    if (runningDeployments.length > 0) {
      throw new DeploymentError(
        `Another deployment is already in progress for environment ${config.environment}`,
        config.environment,
        'DEPLOYMENT_IN_PROGRESS'
      );
    }

    // Check resource availability
    if (config.resources) {
      await this.checkResourceAvailability(config.resources);
    }

    // Verify credentials
    if (config.target.credentials) {
      await this.verifyCredentials(config.target.credentials);
    }
  }

  /**
   * Check resource availability
   */
  private async checkResourceAvailability(resources: any): Promise<void> {
    // Implementation would check actual resource availability
    // This is a placeholder
    this.logger.debug({ resources }, 'Checking resource availability');
  }

  /**
   * Verify credentials
   */
  private async verifyCredentials(credentials: any): Promise<void> {
    // Implementation would verify actual credentials
    // This is a placeholder
    this.logger.debug('Verifying deployment credentials');
  }

  /**
   * Monitor deployment
   */
  public async monitorDeployment(deploymentId: string): Promise<void> {
    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      throw new DeploymentError(
        `Deployment ${deploymentId} not found`,
        undefined,
        'DEPLOYMENT_NOT_FOUND'
      );
    }

    this.logger.info({ deploymentId }, 'Starting deployment monitoring');

    // Start health monitoring
    if (deployment.healthStatus) {
      await this.healthChecker.startMonitoring(deploymentId, deployment);
    }

    // Collect metrics
    if (this.options.enableMetrics) {
      await this.metricsCollector.startDeploymentMetrics(deploymentId);
    }
  }

  /**
   * Stop monitoring deployment
   */
  public async stopMonitoring(deploymentId: string): Promise<void> {
    await this.healthChecker.stopMonitoring(deploymentId);
    await this.metricsCollector.stopDeploymentMetrics(deploymentId);
  }

  /**
   * Scale deployment
   */
  public async scaleDeployment(
    deploymentId: string,
    replicas: number
  ): Promise<DeploymentStatus> {
    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      throw new DeploymentError(
        `Deployment ${deploymentId} not found`,
        undefined,
        'DEPLOYMENT_NOT_FOUND'
      );
    }

    this.logger.info({ deploymentId, replicas }, 'Scaling deployment');

    // Implementation would scale actual deployment
    // This is a placeholder
    deployment.instances = Array.from({ length: replicas }, (_, i) => ({
      id: `instance-${i}`,
      status: 'running',
      health: 'healthy',
      version: deployment.version,
      startTime: new Date()
    } as InstanceStatus));

    this.emit('deployment:scaled', deployment);

    return deployment;
  }

  /**
   * Promote deployment
   */
  public async promoteDeployment(
    deploymentId: string,
    targetEnvironment: Environment
  ): Promise<DeploymentStatus> {
    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      throw new DeploymentError(
        `Deployment ${deploymentId} not found`,
        undefined,
        'DEPLOYMENT_NOT_FOUND'
      );
    }

    if (deployment.status !== 'success') {
      throw new DeploymentError(
        'Only successful deployments can be promoted',
        deployment.environment,
        'INVALID_DEPLOYMENT_STATUS'
      );
    }

    this.logger.info(
      { deploymentId, from: deployment.environment, to: targetEnvironment },
      'Promoting deployment'
    );

    // Create new deployment config for target environment
    const promotionConfig: DeploymentConfig = {
      id: uuidv4(),
      name: `Promotion of ${deploymentId}`,
      strategy: deployment.strategy as any,
      environment: targetEnvironment,
      target: deployment.target as any,
      version: deployment.version,
      replicas: deployment.instances?.length,
      healthCheck: deployment.healthCheck as any,
      rollback: deployment.rollback as any,
      monitoring: deployment.monitoring as any
    };

    return this.deploy(promotionConfig);
  }

  /**
   * Cleanup old deployments
   */
  public async cleanup(olderThan?: Date): Promise<void> {
    const cutoff = olderThan || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago

    for (const [id, deployment] of this.deployments.entries()) {
      if (deployment.endTime && deployment.endTime < cutoff) {
        this.logger.info({ deploymentId: id }, 'Cleaning up old deployment');
        this.deployments.delete(id);
        
        // Cleanup strategy resources
        const strategy = this.strategies.get(deployment.strategy as any);
        if (strategy) {
          await strategy.cleanup(id);
        }
      }
    }
  }

  /**
   * Shutdown orchestrator
   */
  public async shutdown(): Promise<void> {
    this.logger.info('Shutting down deployment orchestrator');

    // Stop all monitoring
    for (const deploymentId of this.deployments.keys()) {
      await this.stopMonitoring(deploymentId);
    }

    // Cleanup resources
    await this.healthChecker.shutdown();
    await this.rollbackManager.shutdown();
    await this.metricsCollector.flush();
    await this.notificationManager.shutdown();

    this.removeAllListeners();
    this.logger.info('Deployment orchestrator shut down successfully');
  }
}

export default DeploymentOrchestrator;
