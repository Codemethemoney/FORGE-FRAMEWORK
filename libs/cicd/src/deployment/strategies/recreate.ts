/**
 * @fileoverview Recreate deployment strategy
 * @module @forge/cicd/deployment/strategies
 * @version 1.0.0
 */

import * as pino from 'pino';
import { v4 as uuidv4 } from 'uuid';
import {
  DeploymentConfig,
  DeploymentStatus,
  RollbackStatus,
  InstanceStatus,
  DeploymentError
} from '../../types';
import { IDeploymentStrategy } from '@forge/cicd-interfaces';
import { KubernetesClient } from '../../providers/kubernetes';

/**
 * Recreate deployment strategy implementation
 * Terminates all existing instances before creating new ones
 * Results in downtime but ensures clean state
 */
export class RecreateStrategy implements IDeploymentStrategy {
  private logger: pino.Logger;
  private k8sClient: KubernetesClient;
  private deployments: Map<string, RecreateDeployment>;

  constructor() {
    this.logger = pino.pino({
      name: 'recreate-strategy'
    });

    this.k8sClient = new KubernetesClient();
    this.deployments = new Map();
  }

  /**
   * Deploy using recreate strategy
   */
  public async deploy(config: DeploymentConfig): Promise<DeploymentStatus> {
    this.logger.info(
      { deploymentId: config.id, version: config.version },
      'Starting recreate deployment'
    );

    const deploymentId = config.id;
    
    const recreateDeployment: RecreateDeployment = {
      id: deploymentId,
      config,
      status: 'pending',
      startTime: new Date(),
      downtime: 0,
      previousVersion: await this.getCurrentVersion(config)
    };

    this.deployments.set(deploymentId, recreateDeployment);

    try {
      const downtimeStart = Date.now();

      // Step 1: Scale down existing deployment to 0
      await this.scaleDown(config);

      // Step 2: Wait for all pods to terminate
      await this.waitForTermination(config);

      // Step 3: Update deployment with new version
      await this.updateDeployment(config);

      // Step 4: Scale up to desired replicas
      const instances = await this.scaleUp(config);

      // Step 5: Wait for all new pods to be ready
      await this.waitForReady(config, instances);

      const downtimeEnd = Date.now();
      recreateDeployment.downtime = downtimeEnd - downtimeStart;
      recreateDeployment.status = 'success';

      const status: DeploymentStatus = {
        deploymentId,
        status: 'success',
        environment: config.environment,
        version: config.version,
        startTime: recreateDeployment.startTime,
        endTime: new Date(),
        instances,
        metrics: {
          deploymentTime: Date.now() - recreateDeployment.startTime.getTime(),
          instancesDeployed: instances.length,
          downtime: recreateDeployment.downtime
        }
      };

      this.logger.info(
        { deploymentId, downtime: recreateDeployment.downtime },
        'Recreate deployment completed successfully'
      );

      return status;
    } catch (error) {
      recreateDeployment.status = 'failed';
      
      // Attempt to restore previous version
      await this.attemptRestore(config, recreateDeployment.previousVersion);

      throw new DeploymentError(
        `Recreate deployment failed: ${(error as Error).message}`,
        config.environment,
        'RECREATE_FAILED',
        error
      );
    }
  }

  /**
   * Rollback deployment
   */
  public async rollback(deploymentId: string): Promise<RollbackStatus> {
    this.logger.info({ deploymentId }, 'Starting recreate rollback');

    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      throw new DeploymentError(
        `Deployment ${deploymentId} not found`,
        undefined,
        'DEPLOYMENT_NOT_FOUND'
      );
    }

    if (!deployment.previousVersion) {
      throw new DeploymentError(
        'No previous version available for rollback',
        deployment.config.environment,
        'NO_PREVIOUS_VERSION'
      );
    }

    try {
      const downtimeStart = Date.now();

      // Scale down current deployment
      await this.scaleDown(deployment.config);
      await this.waitForTermination(deployment.config);

      // Restore previous version
      const rolledBackConfig = {
        ...deployment.config,
        version: deployment.previousVersion
      };
      
      await this.updateDeployment(rolledBackConfig);
      const instances = await this.scaleUp(rolledBackConfig);
      await this.waitForReady(rolledBackConfig, instances);

      const downtimeEnd = Date.now();

      const rollbackStatus: RollbackStatus = {
        rollbackId: uuidv4(),
        deploymentId,
        targetVersion: deployment.previousVersion,
        status: 'completed',
        reason: 'Recreate rollback initiated',
        startTime: new Date(downtimeStart),
        endTime: new Date(downtimeEnd)
      };

      this.logger.info(
        { deploymentId, downtime: downtimeEnd - downtimeStart },
        'Recreate rollback completed'
      );

      return rollbackStatus;
    } catch (error) {
      throw new DeploymentError(
        `Recreate rollback failed: ${(error as Error).message}`,
        deployment.config.environment,
        'ROLLBACK_FAILED',
        error
      );
    }
  }

  /**
   * Get deployment status
   */
  public async getStatus(deploymentId: string): Promise<DeploymentStatus> {
    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      throw new DeploymentError(
        `Deployment ${deploymentId} not found`,
        undefined,
        'DEPLOYMENT_NOT_FOUND'
      );
    }

    const instances = await this.getInstances(deployment.config);

    return {
      deploymentId,
      status: deployment.status === 'success' ? 'success' : 
              deployment.status === 'failed' ? 'failed' : 'in-progress',
      environment: deployment.config.environment,
      version: deployment.config.version,
      startTime: deployment.startTime,
      instances,
      metrics: {
        deploymentTime: Date.now() - deployment.startTime.getTime(),
        instancesDeployed: instances.length,
        downtime: deployment.downtime
      }
    };
  }

  /**
   * Cleanup deployment resources
   */
  public async cleanup(deploymentId: string): Promise<void> {
    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      return;
    }

    this.logger.info({ deploymentId }, 'Cleaning up recreate deployment');
    this.deployments.delete(deploymentId);
  }

  /**
   * Get current version
   */
  private async getCurrentVersion(config: DeploymentConfig): Promise<string | undefined> {
    try {
      const deployment = await this.k8sClient.getDeployment(
        config.name,
        config.target.namespace!
      );
      return deployment.spec?.template?.metadata?.labels?.version;
    } catch (error) {
      this.logger.debug('No existing deployment found');
      return undefined;
    }
  }

  /**
   * Scale down deployment to 0 replicas
   */
  private async scaleDown(config: DeploymentConfig): Promise<void> {
    this.logger.info({ name: config.name }, 'Scaling down deployment');

    try {
      await this.k8sClient.scaleDeployment(
        config.name,
        config.target.namespace!,
        0
      );
    } catch (error) {
      // If deployment doesn't exist, that's okay
      if (!(error as any).statusCode || (error as any).statusCode !== 404) {
        throw error;
      }
    }
  }

  /**
   * Wait for all pods to terminate
   */
  private async waitForTermination(config: DeploymentConfig): Promise<void> {
    this.logger.info('Waiting for pods to terminate');

    const maxWaitTime = 120000; // 2 minutes
    const checkInterval = 2000; // 2 seconds
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
      const pods = await this.k8sClient.getPods(
        config.target.namespace!,
        { app: config.name }
      );

      const runningPods = pods.filter(
        pod => pod.status?.phase === 'Running' || pod.status?.phase === 'Pending'
      );

      if (runningPods.length === 0) {
        this.logger.info('All pods terminated');
        return;
      }

      this.logger.debug(
        { runningPods: runningPods.length },
        'Waiting for pods to terminate'
      );

      await this.delay(checkInterval);
    }

    throw new DeploymentError(
      'Timeout waiting for pods to terminate',
      config.environment,
      'TERMINATION_TIMEOUT'
    );
  }

  /**
   * Update deployment with new version
   */
  private async updateDeployment(config: DeploymentConfig): Promise<void> {
    this.logger.info(
      { name: config.name, version: config.version },
      'Updating deployment'
    );

    const deployment = {
      apiVersion: 'apps/v1',
      kind: 'Deployment',
      metadata: {
        name: config.name,
        namespace: config.target.namespace,
        labels: {
          app: config.name,
          version: config.version
        }
      },
      spec: {
        replicas: 0, // Start with 0, will scale up separately
        selector: {
          matchLabels: {
            app: config.name
          }
        },
        strategy: {
          type: 'Recreate'
        },
        template: {
          metadata: {
            labels: {
              app: config.name,
              version: config.version
            }
          },
          spec: {
            containers: [{
              name: config.name,
              image: `${config.name}:${config.version}`,
              ports: [{ containerPort: 8080 }],
              resources: config.resources,
              livenessProbe: {
                httpGet: {
                  path: '/health',
                  port: 8080
                },
                initialDelaySeconds: 30,
                periodSeconds: 10
              },
              readinessProbe: {
                httpGet: {
                  path: '/ready',
                  port: 8080
                },
                initialDelaySeconds: 10,
                periodSeconds: 5
              }
            }]
          }
        }
      }
    };

    await this.k8sClient.applyResource(deployment);
  }

  /**
   * Scale up to desired replicas
   */
  private async scaleUp(config: DeploymentConfig): Promise<InstanceStatus[]> {
    const replicas = config.replicas || 3;
    
    this.logger.info(
      { name: config.name, replicas },
      'Scaling up deployment'
    );

    await this.k8sClient.scaleDeployment(
      config.name,
      config.target.namespace!,
      replicas
    );

    return Array.from({ length: replicas }, (_, i) => ({
      id: `${config.name}-${i}`,
      status: 'pending',
      health: 'unknown',
      version: config.version,
      startTime: new Date()
    }));
  }

  /**
   * Wait for all pods to be ready
   */
  private async waitForReady(
    config: DeploymentConfig,
    instances: InstanceStatus[]
  ): Promise<void> {
    this.logger.info('Waiting for pods to be ready');

    const maxWaitTime = 300000; // 5 minutes
    const checkInterval = 5000; // 5 seconds
    const startTime = Date.now();
    const targetReplicas = config.replicas || 3;

    while (Date.now() - startTime < maxWaitTime) {
      const pods = await this.k8sClient.getPods(
        config.target.namespace!,
        { app: config.name }
      );

      const readyPods = pods.filter(pod => {
        const readyCondition = pod.status?.conditions?.find(c => c.type === 'Ready');
        return readyCondition?.status === 'True';
      });

      if (readyPods.length >= targetReplicas) {
        this.logger.info(
          { readyPods: readyPods.length, targetReplicas },
          'All pods are ready'
        );

        // Update instance statuses
        for (let i = 0; i < instances.length && i < readyPods.length; i++) {
          instances[i].id = readyPods[i].metadata.name;
          instances[i].status = 'running';
          instances[i].health = 'healthy';
        }

        return;
      }

      this.logger.debug(
        { readyPods: readyPods.length, targetReplicas },
        'Waiting for pods to be ready'
      );

      await this.delay(checkInterval);
    }

    throw new DeploymentError(
      'Timeout waiting for pods to be ready',
      config.environment,
      'READY_TIMEOUT'
    );
  }

  /**
   * Attempt to restore previous version
   */
  private async attemptRestore(
    config: DeploymentConfig,
    previousVersion?: string
  ): Promise<void> {
    if (!previousVersion) {
      this.logger.warn('No previous version to restore');
      return;
    }

    this.logger.info(
      { previousVersion },
      'Attempting to restore previous version'
    );

    try {
      const restoreConfig = {
        ...config,
        version: previousVersion
      };

      await this.updateDeployment(restoreConfig);
      await this.scaleUp(restoreConfig);

      this.logger.info('Previous version restored successfully');
    } catch (error) {
      this.logger.error(
        { error },
        'Failed to restore previous version'
      );
    }
  }

  /**
   * Get instances
   */
  private async getInstances(config: DeploymentConfig): Promise<InstanceStatus[]> {
    const pods = await this.k8sClient.getPods(
      config.target.namespace!,
      { app: config.name }
    );

    return pods.map(pod => ({
      id: pod.metadata.name,
      status: this.mapPodStatus(pod.status.phase),
      health: pod.status.conditions?.find(c => c.type === 'Ready')?.status === 'True' 
        ? 'healthy' 
        : 'unhealthy',
      version: pod.metadata.labels?.version || 'unknown',
      startTime: new Date(pod.status.startTime || Date.now())
    }));
  }

  /**
   * Map pod status
   */
  private mapPodStatus(phase: string): 'running' | 'pending' | 'failed' | 'terminated' {
    switch (phase) {
      case 'Running':
        return 'running';
      case 'Pending':
        return 'pending';
      case 'Failed':
        return 'failed';
      case 'Succeeded':
      case 'Unknown':
        return 'terminated';
      default:
        return 'pending';
    }
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Recreate deployment state
 */
interface RecreateDeployment {
  id: string;
  config: DeploymentConfig;
  status: 'pending' | 'in-progress' | 'success' | 'failed';
  startTime: Date;
  downtime: number;
  previousVersion?: string;
}

export default RecreateStrategy;
