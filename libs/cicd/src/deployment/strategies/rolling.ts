/**
 * @fileoverview Rolling deployment strategy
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
 * Rolling deployment configuration
 */
export interface RollingConfig {
  maxSurge: number | string;        // Maximum number of pods above desired replicas
  maxUnavailable: number | string;  // Maximum number of unavailable pods
  progressDeadlineSeconds?: number; // Maximum time for deployment to make progress
  minReadySeconds?: number;         // Minimum time for pod to be ready
  revisionHistoryLimit?: number;    // Number of old ReplicaSets to retain
}

/**
 * Rolling deployment strategy implementation
 * Gradually replaces instances with new version
 */
export class RollingStrategy implements IDeploymentStrategy {
  private logger: pino.Logger;
  private k8sClient: KubernetesClient;
  private deployments: Map<string, RollingDeployment>;

  constructor() {
    this.logger = pino.pino({
      name: 'rolling-strategy'
    });

    this.k8sClient = new KubernetesClient();
    this.deployments = new Map();
  }

  /**
   * Deploy using rolling strategy
   */
  public async deploy(config: DeploymentConfig): Promise<DeploymentStatus> {
    this.logger.info(
      { deploymentId: config.id, version: config.version },
      'Starting rolling deployment'
    );

    const deploymentId = config.id;
    const rollingConfig = this.getRollingConfig(config);
    
    const rollingDeployment: RollingDeployment = {
      id: deploymentId,
      config,
      rollingConfig,
      status: 'pending',
      startTime: new Date(),
      currentReplicas: 0,
      updatedReplicas: 0,
      availableReplicas: 0,
      targetReplicas: config.replicas || 3
    };

    this.deployments.set(deploymentId, rollingDeployment);

    try {
      // Create or update deployment with rolling update strategy
      await this.createRollingDeployment(config, rollingConfig);

      // Monitor rolling update progress
      await this.monitorRollingUpdate(deploymentId);

      // Verify deployment health
      await this.verifyDeploymentHealth(config);

      rollingDeployment.status = 'success';

      const instances = await this.getInstances(config);

      const status: DeploymentStatus = {
        deploymentId,
        status: 'success',
        environment: config.environment,
        version: config.version,
        startTime: rollingDeployment.startTime,
        endTime: new Date(),
        instances,
        metrics: {
          deploymentTime: Date.now() - rollingDeployment.startTime.getTime(),
          instancesDeployed: instances.length,
          rollingUpdateDuration: Date.now() - rollingDeployment.startTime.getTime()
        }
      };

      this.logger.info(
        { deploymentId },
        'Rolling deployment completed successfully'
      );

      return status;
    } catch (error) {
      rollingDeployment.status = 'failed';
      
      throw new DeploymentError(
        `Rolling deployment failed: ${(error as Error).message}`,
        config.environment,
        'ROLLING_FAILED',
        error
      );
    }
  }

  /**
   * Rollback deployment
   */
  public async rollback(deploymentId: string): Promise<RollbackStatus> {
    this.logger.info({ deploymentId }, 'Starting rolling rollback');

    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      throw new DeploymentError(
        `Deployment ${deploymentId} not found`,
        undefined,
        'DEPLOYMENT_NOT_FOUND'
      );
    }

    try {
      // Rollback to previous revision
      const previousRevision = await this.getPreviousRevision(deployment.config);
      
      await this.k8sClient.rollbackDeployment(
        deployment.config.name,
        deployment.config.target.namespace!,
        previousRevision
      );

      // Monitor rollback progress
      await this.monitorRollingUpdate(deploymentId);

      const rollbackStatus: RollbackStatus = {
        rollbackId: uuidv4(),
        deploymentId,
        targetVersion: previousRevision.version,
        status: 'completed',
        reason: 'Rolling rollback initiated',
        startTime: new Date(),
        endTime: new Date()
      };

      this.logger.info({ deploymentId }, 'Rolling rollback completed');

      return rollbackStatus;
    } catch (error) {
      throw new DeploymentError(
        `Rolling rollback failed: ${(error as Error).message}`,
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
        currentReplicas: deployment.currentReplicas,
        updatedReplicas: deployment.updatedReplicas,
        availableReplicas: deployment.availableReplicas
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

    this.logger.info({ deploymentId }, 'Cleaning up rolling deployment');

    // Clean up old ReplicaSets
    await this.cleanupOldReplicaSets(deployment.config);

    this.deployments.delete(deploymentId);
  }

  /**
   * Get rolling configuration
   */
  private getRollingConfig(config: DeploymentConfig): RollingConfig {
    const defaults: RollingConfig = {
      maxSurge: '25%',
      maxUnavailable: '25%',
      progressDeadlineSeconds: 600, // 10 minutes
      minReadySeconds: 10,
      revisionHistoryLimit: 10
    };

    return { ...defaults, ...config.rolling };
  }

  /**
   * Create rolling deployment
   */
  private async createRollingDeployment(
    config: DeploymentConfig,
    rollingConfig: RollingConfig
  ): Promise<void> {
    this.logger.info(
      { name: config.name, version: config.version },
      'Creating rolling deployment'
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
        replicas: config.replicas || 3,
        selector: {
          matchLabels: {
            app: config.name
          }
        },
        strategy: {
          type: 'RollingUpdate',
          rollingUpdate: {
            maxSurge: rollingConfig.maxSurge,
            maxUnavailable: rollingConfig.maxUnavailable
          }
        },
        progressDeadlineSeconds: rollingConfig.progressDeadlineSeconds,
        minReadySeconds: rollingConfig.minReadySeconds,
        revisionHistoryLimit: rollingConfig.revisionHistoryLimit,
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
   * Monitor rolling update progress
   */
  private async monitorRollingUpdate(deploymentId: string): Promise<void> {
    const deployment = this.deployments.get(deploymentId)!;
    const maxWaitTime = deployment.rollingConfig.progressDeadlineSeconds! * 1000;
    const checkInterval = 5000; // 5 seconds
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
      const k8sDeployment = await this.k8sClient.getDeployment(
        deployment.config.name,
        deployment.config.target.namespace!
      );

      const status = k8sDeployment.status;
      deployment.currentReplicas = status?.replicas || 0;
      deployment.updatedReplicas = status?.updatedReplicas || 0;
      deployment.availableReplicas = status?.availableReplicas || 0;

      this.logger.debug(
        {
          deploymentId,
          current: deployment.currentReplicas,
          updated: deployment.updatedReplicas,
          available: deployment.availableReplicas,
          target: deployment.targetReplicas
        },
        'Rolling update progress'
      );

      // Check if deployment is complete
      if (
        deployment.updatedReplicas === deployment.targetReplicas &&
        deployment.availableReplicas === deployment.targetReplicas
      ) {
        this.logger.info({ deploymentId }, 'Rolling update completed');
        return;
      }

      // Check for deployment conditions
      const conditions = status?.conditions || [];
      const progressingCondition = conditions.find(c => c.type === 'Progressing');
      
      if (progressingCondition?.status === 'False') {
        throw new DeploymentError(
          `Rolling update failed: ${progressingCondition.message}`,
          deployment.config.environment,
          'ROLLING_UPDATE_FAILED'
        );
      }

      await this.delay(checkInterval);
    }

    throw new DeploymentError(
      'Rolling update timed out',
      deployment.config.environment,
      'ROLLING_UPDATE_TIMEOUT'
    );
  }

  /**
   * Verify deployment health
   */
  private async verifyDeploymentHealth(config: DeploymentConfig): Promise<void> {
    this.logger.info('Verifying deployment health');

    const pods = await this.k8sClient.getPods(
      config.target.namespace!,
      { app: config.name }
    );

    let healthyPods = 0;
    for (const pod of pods) {
      const ready = pod.status?.conditions?.find(c => c.type === 'Ready');
      if (ready?.status === 'True') {
        healthyPods++;
      }
    }

    if (healthyPods < (config.replicas || 3)) {
      throw new DeploymentError(
        `Insufficient healthy pods: ${healthyPods}/${config.replicas || 3}`,
        config.environment,
        'UNHEALTHY_DEPLOYMENT'
      );
    }

    this.logger.info(
      { healthyPods, totalPods: pods.length },
      'Deployment health verified'
    );
  }

  /**
   * Get previous revision
   */
  private async getPreviousRevision(config: DeploymentConfig): Promise<any> {
    const replicaSets = await this.k8sClient.getReplicaSets(
      config.target.namespace!,
      { app: config.name }
    );

    // Sort by creation timestamp and get second-to-last
    const sorted = replicaSets.sort((a, b) => {
      const aTime = new Date(a.metadata.creationTimestamp).getTime();
      const bTime = new Date(b.metadata.creationTimestamp).getTime();
      return bTime - aTime;
    });

    if (sorted.length < 2) {
      throw new DeploymentError(
        'No previous revision available',
        config.environment,
        'NO_PREVIOUS_REVISION'
      );
    }

    return {
      revision: sorted[1].metadata.annotations?.['deployment.kubernetes.io/revision'],
      version: sorted[1].metadata.labels?.version || 'unknown'
    };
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
   * Clean up old ReplicaSets
   */
  private async cleanupOldReplicaSets(config: DeploymentConfig): Promise<void> {
    const replicaSets = await this.k8sClient.getReplicaSets(
      config.target.namespace!,
      { app: config.name }
    );

    // Sort by creation timestamp
    const sorted = replicaSets.sort((a, b) => {
      const aTime = new Date(a.metadata.creationTimestamp).getTime();
      const bTime = new Date(b.metadata.creationTimestamp).getTime();
      return bTime - aTime;
    });

    // Keep only the specified number of ReplicaSets
    const revisionLimit = config.rolling?.revisionHistoryLimit || 10;
    const toDelete = sorted.slice(revisionLimit);

    for (const rs of toDelete) {
      try {
        await this.k8sClient.deleteReplicaSet(
          rs.metadata.name,
          config.target.namespace!
        );
        this.logger.debug(
          { replicaSet: rs.metadata.name },
          'Deleted old ReplicaSet'
        );
      } catch (error) {
        this.logger.warn(
          { replicaSet: rs.metadata.name, error },
          'Failed to delete old ReplicaSet'
        );
      }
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
 * Rolling deployment state
 */
interface RollingDeployment {
  id: string;
  config: DeploymentConfig;
  rollingConfig: RollingConfig;
  status: 'pending' | 'in-progress' | 'success' | 'failed';
  startTime: Date;
  currentReplicas: number;
  updatedReplicas: number;
  availableReplicas: number;
  targetReplicas: number;
}

export default RollingStrategy;
