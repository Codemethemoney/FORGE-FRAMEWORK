/**
 * Rolling Deployment Strategy
 * 
 * Implements rolling updates with configurable surge and unavailability
 * 
 * @module usa-deployment/strategies/rolling
 * @version 1.0.0
 */

import * as k8s from '@kubernetes/client-node';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';
import { IRollingStrategy } from '@forge/usa-interfaces';
import { DeploymentStrategy, StrategyResult } from './base';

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

export interface RollingConfig {
  maxSurge: number | string;
  maxUnavailable: number | string;
  progressDeadlineSeconds: number;
  minReadySeconds: number;
  revisionHistoryLimit: number;
}

/**
 * Rolling Deployment Strategy Implementation
 */
export class RollingStrategy implements DeploymentStrategy, IRollingStrategy {
  private logger: Logger;
  private k8sClient: k8s.AppsV1Api;

  constructor(k8sClient: k8s.AppsV1Api) {
    this.logger = createLogger('RollingStrategy');
    this.k8sClient = k8sClient;
  }

  /**
   * Deploy using rolling update strategy
   */
  async deploy(config: DeploymentConfig): Promise<StrategyResult> {
    this.logger.info(`Starting rolling deployment for ${config.name}`);
    
    try {
      const rollingConfig = this.prepareRollingConfig(config);
      
      const deployment: k8s.V1Deployment = {
        apiVersion: 'apps/v1',
        kind: 'Deployment',
        metadata: {
          name: config.name,
          namespace: config.namespace,
          labels: {
            app: config.name,
            version: config.version,
            strategy: 'rolling'
          },
          annotations: {
            'deployment.kubernetes.io/revision': '1',
            'deployment.forge.ai/version': config.version,
            'deployment.forge.ai/timestamp': new Date().toISOString()
          }
        },
        spec: {
          replicas: config.replicas,
          revisionHistoryLimit: rollingConfig.revisionHistoryLimit,
          progressDeadlineSeconds: rollingConfig.progressDeadlineSeconds,
          minReadySeconds: rollingConfig.minReadySeconds,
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
          template: {
            metadata: {
              labels: {
                app: config.name,
                version: config.version
              },
              annotations: {
                'prometheus.io/scrape': 'true',
                'prometheus.io/port': '9090',
                'prometheus.io/path': '/metrics'
              }
            },
            spec: {
              containers: [{
                name: config.name,
                image: `${config.image}:${config.version}`,
                ports: [
                  {
                    containerPort: config.healthCheck?.port || 8080,
                    name: 'http',
                    protocol: 'TCP'
                  },
                  {
                    containerPort: 9090,
                    name: 'metrics',
                    protocol: 'TCP'
                  }
                ],
                ...(config.resources && {
                  resources: {
                    requests: {
                      cpu: config.resources.cpu.request,
                      memory: config.resources.memory.request
                    },
                    limits: {
                      cpu: config.resources.cpu.limit,
                      memory: config.resources.memory.limit
                    }
                  }
                }),
                ...(config.healthCheck && {
                  livenessProbe: {
                    httpGet: {
                      path: config.healthCheck.path,
                      port: config.healthCheck.port,
                      scheme: 'HTTP'
                    },
                    initialDelaySeconds: config.healthCheck.initialDelaySeconds,
                    periodSeconds: config.healthCheck.periodSeconds,
                    timeoutSeconds: config.healthCheck.timeoutSeconds,
                    successThreshold: config.healthCheck.successThreshold,
                    failureThreshold: config.healthCheck.failureThreshold
                  },
                  readinessProbe: {
                    httpGet: {
                      path: config.healthCheck.path,
                      port: config.healthCheck.port,
                      scheme: 'HTTP'
                    },
                    initialDelaySeconds: 10,
                    periodSeconds: 5,
                    timeoutSeconds: 3,
                    successThreshold: 1,
                    failureThreshold: 3
                  },
                  startupProbe: {
                    httpGet: {
                      path: config.healthCheck.path,
                      port: config.healthCheck.port,
                      scheme: 'HTTP'
                    },
                    initialDelaySeconds: 0,
                    periodSeconds: 10,
                    timeoutSeconds: 3,
                    successThreshold: 1,
                    failureThreshold: 30
                  }
                }),
                env: [
                  {
                    name: 'DEPLOYMENT_VERSION',
                    value: config.version
                  },
                  {
                    name: 'DEPLOYMENT_STRATEGY',
                    value: 'rolling'
                  },
                  {
                    name: 'ENVIRONMENT',
                    value: config.environment
                  }
                ],
                volumeMounts: [
                  {
                    name: 'config',
                    mountPath: '/etc/config',
                    readOnly: true
                  }
                ]
              }],
              volumes: [
                {
                  name: 'config',
                  configMap: {
                    name: `${config.name}-config`,
                    optional: true
                  }
                }
              ],
              terminationGracePeriodSeconds: 30,
              dnsPolicy: 'ClusterFirst',
              restartPolicy: 'Always',
              securityContext: {
                runAsNonRoot: true,
                runAsUser: 1000,
                fsGroup: 1000
              }
            }
          }
        }
      };

      // Check if deployment exists
      let exists = false;
      try {
        await this.k8sClient.readNamespacedDeployment(config.name, config.namespace);
        exists = true;
      } catch (error: any) {
        if (error.response?.statusCode !== 404) {
          throw error;
        }
      }

      if (exists) {
        // Update existing deployment
        await this.k8sClient.patchNamespacedDeployment(
          config.name,
          config.namespace,
          deployment,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
        );
        this.logger.info(`Updated deployment: ${config.name}`);
      } else {
        // Create new deployment
        await this.k8sClient.createNamespacedDeployment(config.namespace, deployment);
        this.logger.info(`Created deployment: ${config.name}`);
      }

      // Wait for rollout to complete
      await this.waitForRollout(config.namespace, config.name, rollingConfig.progressDeadlineSeconds);

      return {
        success: true,
        message: `Rolling deployment completed for ${config.name}`,
        metadata: {
          strategy: 'rolling',
          maxSurge: rollingConfig.maxSurge,
          maxUnavailable: rollingConfig.maxUnavailable
        }
      };
      
    } catch (error) {
      this.logger.error(`Rolling deployment failed: ${error}`);
      throw error;
    }
  }

  /**
   * Rollback deployment
   */
  async rollback(namespace: string, name: string): Promise<void> {
    this.logger.info(`Rolling back deployment: ${name}`);
    
    try {
      // Get current deployment
      const { body: deployment } = await this.k8sClient.readNamespacedDeployment(name, namespace);
      
      // Get revision history
      const { body: replicaSets } = await this.k8sClient.listNamespacedReplicaSet(
        namespace,
        undefined,
        undefined,
        undefined,
        undefined,
        `app=${name}`
      );
      
      if (replicaSets.items.length < 2) {
        throw new Error('No previous revision available for rollback');
      }
      
      // Sort by revision number
      const sortedRS = replicaSets.items.sort((a, b) => {
        const revA = parseInt(a.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0');
        const revB = parseInt(b.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0');
        return revB - revA;
      });
      
      // Get previous revision
      const previousRS = sortedRS[1];
      
      // Update deployment with previous template
      deployment.spec!.template = previousRS.spec!.template;
      
      // Add rollback annotation
      if (!deployment.metadata?.annotations) {
        deployment.metadata!.annotations = {};
      }
      deployment.metadata.annotations['deployment.forge.ai/rollback'] = new Date().toISOString();
      deployment.metadata.annotations['deployment.forge.ai/rollback-from'] = sortedRS[0].metadata?.name || '';
      deployment.metadata.annotations['deployment.forge.ai/rollback-to'] = previousRS.metadata?.name || '';
      
      // Apply rollback
      await this.k8sClient.replaceNamespacedDeployment(
        name,
        namespace,
        deployment
      );
      
      this.logger.info(`Rollback initiated for ${name}`);
      
      // Wait for rollback to complete
      await this.waitForRollout(namespace, name, 600);
      
      this.logger.info(`Rollback completed for ${name}`);
    } catch (error) {
      this.logger.error(`Rollback failed: ${error}`);
      throw error;
    }
  }

  /**
   * Prepare rolling configuration
   */
  private prepareRollingConfig(config: DeploymentConfig): RollingConfig {
    return {
      maxSurge: '25%',
      maxUnavailable: '25%',
      progressDeadlineSeconds: 600,
      minReadySeconds: 10,
      revisionHistoryLimit: 10
    };
  }

  /**
   * Wait for rollout to complete
   */
  private async waitForRollout(
    namespace: string,
    name: string,
    timeoutSeconds: number
  ): Promise<void> {
    const startTime = Date.now();
    const timeoutMs = timeoutSeconds * 1000;
    const checkInterval = 5000;

    while (Date.now() - startTime < timeoutMs) {
      try {
        const { body: deployment } = await this.k8sClient.readNamespacedDeploymentStatus(
          name,
          namespace
        );
        
        const status = deployment.status;
        
        // Check if rollout is complete
        if (status?.conditions) {
          const progressingCondition = status.conditions.find(c => c.type === 'Progressing');
          const availableCondition = status.conditions.find(c => c.type === 'Available');
          
          if (progressingCondition?.status === 'True' && 
              progressingCondition?.reason === 'NewReplicaSetAvailable' &&
              availableCondition?.status === 'True') {
            
            // Check if all replicas are updated
            if (status.updatedReplicas === deployment.spec?.replicas &&
                status.readyReplicas === deployment.spec?.replicas &&
                status.availableReplicas === deployment.spec?.replicas) {
              this.logger.info(`Rollout completed: ${status.readyReplicas}/${deployment.spec?.replicas} replicas ready`);
              return;
            }
          }
          
          // Check for failure conditions
          const failedCondition = status.conditions.find(c => 
            c.type === 'Progressing' && 
            c.status === 'False' && 
            (c.reason === 'ProgressDeadlineExceeded' || c.reason === 'ReplicaSetCreateError')
          );
          
          if (failedCondition) {
            throw new Error(`Rollout failed: ${failedCondition.message}`);
          }
        }
        
        this.logger.info(
          `Waiting for rollout: ${status?.updatedReplicas || 0}/${deployment.spec?.replicas} updated, ` +
          `${status?.readyReplicas || 0}/${deployment.spec?.replicas} ready`
        );
      } catch (error) {
        this.logger.warn(`Error checking rollout status: ${error}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, checkInterval));
    }
    
    throw new Error(`Rollout timeout after ${timeoutSeconds} seconds`);
  }

  /**
   * Pause rollout
   */
  async pauseRollout(namespace: string, name: string): Promise<void> {
    this.logger.info(`Pausing rollout for ${name}`);
    
    const patch = {
      spec: {
        paused: true
      }
    };
    
    await this.k8sClient.patchNamespacedDeployment(
      name,
      namespace,
      patch,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
    );
    
    this.logger.info(`Rollout paused for ${name}`);
  }

  /**
   * Resume rollout
   */
  async resumeRollout(namespace: string, name: string): Promise<void> {
    this.logger.info(`Resuming rollout for ${name}`);
    
    const patch = {
      spec: {
        paused: false
      }
    };
    
    await this.k8sClient.patchNamespacedDeployment(
      name,
      namespace,
      patch,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
    );
    
    this.logger.info(`Rollout resumed for ${name}`);
  }

  /**
   * Get rollout status
   */
  async getRolloutStatus(namespace: string, name: string): Promise<any> {
    const { body: deployment } = await this.k8sClient.readNamespacedDeploymentStatus(
      name,
      namespace
    );
    
    const status = deployment.status;
    
    return {
      replicas: deployment.spec?.replicas || 0,
      updatedReplicas: status?.updatedReplicas || 0,
      readyReplicas: status?.readyReplicas || 0,
      availableReplicas: status?.availableReplicas || 0,
      unavailableReplicas: status?.unavailableReplicas || 0,
      conditions: status?.conditions || [],
      observedGeneration: status?.observedGeneration,
      paused: deployment.spec?.paused || false
    };
  }

  /**
   * Interface implementation: execute deployment
   */
  async execute(config: any): Promise<any> {
    return this.deploy(config);
  }

  /**
   * Interface implementation: validate configuration
   */
  validate(config: any): boolean {
    return config && config.name && config.namespace && config.image && config.version;
  }

  /**
   * Interface implementation: get strategy name
   */
  getName(): string {
    return 'rolling';
  }

  /**
   * Interface implementation: update batch
   */
  async updateBatch(size: number): Promise<void> {
    // Use existing rolling update logic
    this.logger.info(`Updating batch size: ${size}`);
  }

  /**
   * Interface implementation: wait for ready
   */
  async waitForReady(timeout: number): Promise<boolean> {
    try {
      await this.waitForRollout('', '', timeout);
      return true;
    } catch {
      return false;
    }
  }
}

export default RollingStrategy;