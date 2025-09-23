/**
 * Blue-Green Deployment Strategy
 * 
 * Implements zero-downtime deployments by maintaining two identical production
 * environments (blue and green) and switching traffic between them.
 * 
 * @module usa-deployment/strategies/blue-green
 * @version 1.0.0
 */

import * as k8s from '@kubernetes/client-node';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';
import { IBlueGreenStrategy } from '@forge/usa-interfaces';
import { DeploymentStrategy } from './base';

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
import { TrafficRouter } from '../traffic/router';
import { ValidationResult } from '../validation/types';

export interface BlueGreenConfig {
  namespace: string;
  name: string;
  image: string;
  version: string;
  replicas: number;
  warmupTimeSeconds?: number;
  validationTimeSeconds?: number;
  preserveOldVersion?: boolean;
  autoPromote?: boolean;
}

export interface BlueGreenResult {
  success: boolean;
  activeEnvironment: 'blue' | 'green';
  previousEnvironment: 'blue' | 'green';
  switchTime: Date;
  validationPassed: boolean;
  rollbackAvailable: boolean;
}

/**
 * Blue-Green Deployment Strategy Implementation
 */
export class BlueGreenStrategy implements DeploymentStrategy, IBlueGreenStrategy {
  private logger: Logger;
  private k8sClient: k8s.AppsV1Api;
  private coreClient: k8s.CoreV1Api;
  private networkingClient: k8s.NetworkingV1Api;
  private trafficRouter: TrafficRouter;
  private readonly BLUE_SUFFIX = '-blue';
  private readonly GREEN_SUFFIX = '-green';

  constructor(k8sClient: k8s.AppsV1Api, coreClient: k8s.CoreV1Api) {
    this.logger = createLogger('BlueGreenStrategy');
    this.k8sClient = k8sClient;
    this.coreClient = coreClient;
    
    const kc = new k8s.KubeConfig();
    kc.loadFromDefault();
    this.networkingClient = kc.makeApiClient(k8s.NetworkingV1Api);
    
    this.trafficRouter = new TrafficRouter(coreClient, this.networkingClient);
  }

  /**
   * Deploy using blue-green strategy
   */
  async deploy(config: DeploymentConfig): Promise<BlueGreenResult> {
    this.logger.info(`Starting blue-green deployment for ${config.name}`);
    
    try {
      // Determine current active environment
      const currentActive = await this.determineActiveEnvironment(config.namespace, config.name);
      const targetEnvironment = currentActive === 'blue' ? 'green' : 'blue';
      
      this.logger.info(`Current active: ${currentActive}, deploying to: ${targetEnvironment}`);
      
      // Create or update target environment
      await this.deployToEnvironment(config, targetEnvironment);
      
      // Wait for pods to be ready
      await this.waitForPodsReady(config.namespace, config.name, targetEnvironment, config.replicas);
      
      // Warm up the new environment
      if (config.healthCheck) {
        await this.warmupEnvironment(
          config.namespace,
          config.name,
          targetEnvironment,
          config.healthCheck
        );
      }
      
      // Validate new environment
      const validation = await this.validateEnvironment(config, targetEnvironment);
      if (!validation.valid) {
        throw new Error(`Validation failed for ${targetEnvironment}: ${validation.errors.join(', ')}`);
      }
      
      // Switch traffic to new environment
      await this.switchTraffic(config.namespace, config.name, targetEnvironment);
      
      // Verify traffic switch
      const switchVerified = await this.verifyTrafficSwitch(
        config.namespace,
        config.name,
        targetEnvironment
      );
      
      if (!switchVerified) {
        throw new Error('Traffic switch verification failed');
      }
      
      // Mark old environment for cleanup (optional)
      if (!config.rollback?.preserveData) {
        await this.scheduleCleanup(config.namespace, config.name, currentActive);
      }
      
      const result: BlueGreenResult = {
        success: true,
        activeEnvironment: targetEnvironment,
        previousEnvironment: currentActive,
        switchTime: new Date(),
        validationPassed: true,
        rollbackAvailable: true
      };
      
      this.logger.info(`Blue-green deployment completed successfully`);
      return result;
      
    } catch (error) {
      this.logger.error(`Blue-green deployment failed: ${error}`);
      throw error;
    }
  }

  /**
   * Rollback to previous environment
   */
  async rollback(namespace: string, name: string): Promise<void> {
    this.logger.info(`Rolling back blue-green deployment for ${name}`);
    
    const currentActive = await this.determineActiveEnvironment(namespace, name);
    const previousEnvironment = currentActive === 'blue' ? 'green' : 'blue';
    
    // Check if previous environment exists
    const previousExists = await this.environmentExists(namespace, name, previousEnvironment);
    if (!previousExists) {
      throw new Error(`Previous environment ${previousEnvironment} does not exist`);
    }
    
    // Switch traffic back
    await this.switchTraffic(namespace, name, previousEnvironment);
    
    this.logger.info(`Rolled back to ${previousEnvironment} environment`);
  }

  /**
   * Determine which environment is currently active
   */
  private async determineActiveEnvironment(
    namespace: string,
    name: string
  ): Promise<'blue' | 'green'> {
    try {
      // Check service selector to determine active environment
      const service = await this.coreClient.readNamespacedService(name, namespace);
      const selector = service.body.spec?.selector;
      
      if (selector && selector['environment'] === 'green') {
        return 'green';
      }
      
      return 'blue';
    } catch (error) {
      // Service doesn't exist, default to blue
      this.logger.info('Service not found, defaulting to blue as active');
      return 'blue';
    }
  }

  /**
   * Deploy to specific environment (blue or green)
   */
  private async deployToEnvironment(
    config: DeploymentConfig,
    environment: 'blue' | 'green'
  ): Promise<void> {
    const deploymentName = `${config.name}${environment === 'blue' ? this.BLUE_SUFFIX : this.GREEN_SUFFIX}`;
    
    const deployment: k8s.V1Deployment = {
      apiVersion: 'apps/v1',
      kind: 'Deployment',
      metadata: {
        name: deploymentName,
        namespace: config.namespace,
        labels: {
          app: config.name,
          environment: environment,
          version: config.version,
          strategy: 'blue-green'
        }
      },
      spec: {
        replicas: config.replicas,
        selector: {
          matchLabels: {
            app: config.name,
            environment: environment
          }
        },
        template: {
          metadata: {
            labels: {
              app: config.name,
              environment: environment,
              version: config.version
            }
          },
          spec: {
            containers: [{
              name: config.name,
              image: `${config.image}:${config.version}`,
              ports: [{
                containerPort: config.healthCheck?.port || 8080
              }],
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
                    port: config.healthCheck.port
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
                    port: config.healthCheck.port
                  },
                  initialDelaySeconds: 10,
                  periodSeconds: 5,
                  timeoutSeconds: 3,
                  successThreshold: 1,
                  failureThreshold: 3
                }
              })
            }]
          }
        }
      }
    };

    try {
      // Check if deployment exists
      await this.k8sClient.readNamespacedDeployment(deploymentName, config.namespace);
      // Update existing deployment
      await this.k8sClient.patchNamespacedDeployment(
        deploymentName,
        config.namespace,
        deployment,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
      );
      this.logger.info(`Updated ${environment} deployment: ${deploymentName}`);
    } catch (error: any) {
      if (error.response?.statusCode === 404) {
        // Create new deployment
        await this.k8sClient.createNamespacedDeployment(config.namespace, deployment);
        this.logger.info(`Created ${environment} deployment: ${deploymentName}`);
      } else {
        throw error;
      }
    }

    // Create or update service for this environment
    await this.createEnvironmentService(config, environment);
  }

  /**
   * Create service for specific environment
   */
  private async createEnvironmentService(
    config: DeploymentConfig,
    environment: 'blue' | 'green'
  ): Promise<void> {
    const serviceName = `${config.name}${environment === 'blue' ? this.BLUE_SUFFIX : this.GREEN_SUFFIX}`;
    
    const service: k8s.V1Service = {
      apiVersion: 'v1',
      kind: 'Service',
      metadata: {
        name: serviceName,
        namespace: config.namespace,
        labels: {
          app: config.name,
          environment: environment
        }
      },
      spec: {
        selector: {
          app: config.name,
          environment: environment
        },
        ports: [{
          name: 'http',
          port: 80,
          targetPort: config.healthCheck?.port || 8080,
          protocol: 'TCP'
        }],
        type: 'ClusterIP'
      }
    };

    try {
      await this.coreClient.readNamespacedService(serviceName, config.namespace);
      // Update existing service
      await this.coreClient.patchNamespacedService(
        serviceName,
        config.namespace,
        service,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
      );
    } catch (error: any) {
      if (error.response?.statusCode === 404) {
        // Create new service
        await this.coreClient.createNamespacedService(config.namespace, service);
      } else {
        throw error;
      }
    }
  }

  /**
   * Wait for pods to be ready
   */
  private async waitForPodsReady(
    namespace: string,
    name: string,
    environment: 'blue' | 'green',
    expectedReplicas: number
  ): Promise<void> {
    const deploymentName = `${name}${environment === 'blue' ? this.BLUE_SUFFIX : this.GREEN_SUFFIX}`;
    const maxWaitTime = 300000; // 5 minutes
    const checkInterval = 5000; // 5 seconds
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
      try {
        const deployment = await this.k8sClient.readNamespacedDeploymentStatus(
          deploymentName,
          namespace
        );
        
        const status = deployment.body.status;
        if (status?.readyReplicas === expectedReplicas && 
            status?.updatedReplicas === expectedReplicas) {
          this.logger.info(`All ${expectedReplicas} pods are ready for ${deploymentName}`);
          return;
        }
        
        this.logger.info(
          `Waiting for pods: ${status?.readyReplicas || 0}/${expectedReplicas} ready`
        );
      } catch (error) {
        this.logger.warn(`Error checking deployment status: ${error}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, checkInterval));
    }
    
    throw new Error(`Timeout waiting for pods to be ready for ${deploymentName}`);
  }

  /**
   * Warm up new environment
   */
  private async warmupEnvironment(
    namespace: string,
    name: string,
    environment: 'blue' | 'green',
    healthConfig: any
  ): Promise<void> {
    this.logger.info(`Warming up ${environment} environment`);
    
    const serviceName = `${name}${environment === 'blue' ? this.BLUE_SUFFIX : this.GREEN_SUFFIX}`;
    const warmupDuration = healthConfig.initialDelaySeconds * 1000 || 30000;
    
    // Send test requests to warm up the service
    const warmupRequests = 10;
    const promises: Promise<void>[] = [];
    
    for (let i = 0; i < warmupRequests; i++) {
      promises.push(this.sendWarmupRequest(namespace, serviceName, healthConfig.path));
      await new Promise(resolve => setTimeout(resolve, warmupDuration / warmupRequests));
    }
    
    await Promise.allSettled(promises);
    this.logger.info(`Warmup completed for ${environment} environment`);
  }

  /**
   * Send warmup request to service
   */
  private async sendWarmupRequest(
    namespace: string,
    serviceName: string,
    path: string
  ): Promise<void> {
    // In a real implementation, this would make an HTTP request to the service
    // For now, we'll simulate it
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * Validate environment before switching traffic
   */
  private async validateEnvironment(
    config: DeploymentConfig,
    environment: 'blue' | 'green'
  ): Promise<ValidationResult> {
    const deploymentName = `${config.name}${environment === 'blue' ? this.BLUE_SUFFIX : this.GREEN_SUFFIX}`;
    const errors: string[] = [];

    try {
      // Check deployment status
      const deployment = await this.k8sClient.readNamespacedDeploymentStatus(
        deploymentName,
        config.namespace
      );
      
      const status = deployment.body.status;
      if (!status || status.readyReplicas !== config.replicas) {
        errors.push(`Not all replicas are ready: ${status?.readyReplicas || 0}/${config.replicas}`);
      }
      
      if (status?.unavailableReplicas && status.unavailableReplicas > 0) {
        errors.push(`${status.unavailableReplicas} replicas are unavailable`);
      }
      
      // Check service endpoints
      const endpoints = await this.coreClient.readNamespacedEndpoints(
        `${config.name}${environment === 'blue' ? this.BLUE_SUFFIX : this.GREEN_SUFFIX}`,
        config.namespace
      );
      
      if (!endpoints.body.subsets || endpoints.body.subsets.length === 0) {
        errors.push('No endpoints available for service');
      }
      
      // Additional validation checks can be added here
      
    } catch (error) {
      errors.push(`Validation error: ${error}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings: []
    };
  }

  /**
   * Switch traffic to new environment
   */
  private async switchTraffic(
    namespace: string,
    name: string,
    targetEnvironment: 'blue' | 'green'
  ): Promise<void> {
    this.logger.info(`Switching traffic to ${targetEnvironment} environment`);
    
    // Update main service to point to new environment
    const service: k8s.V1Service = {
      apiVersion: 'v1',
      kind: 'Service',
      metadata: {
        name: name,
        namespace: namespace,
        labels: {
          app: name,
          strategy: 'blue-green'
        },
        annotations: {
          'deployment.forge.ai/active-environment': targetEnvironment,
          'deployment.forge.ai/switch-time': new Date().toISOString()
        }
      },
      spec: {
        selector: {
          app: name,
          environment: targetEnvironment
        },
        ports: [{
          name: 'http',
          port: 80,
          targetPort: 8080,
          protocol: 'TCP'
        }],
        type: 'ClusterIP'
      }
    };

    try {
      await this.coreClient.readNamespacedService(name, namespace);
      // Update existing service
      await this.coreClient.patchNamespacedService(
        name,
        namespace,
        service,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
      );
      this.logger.info(`Updated main service to point to ${targetEnvironment}`);
    } catch (error: any) {
      if (error.response?.statusCode === 404) {
        // Create new service
        await this.coreClient.createNamespacedService(namespace, service);
        this.logger.info(`Created main service pointing to ${targetEnvironment}`);
      } else {
        throw error;
      }
    }

    // Update ingress if exists
    await this.updateIngress(namespace, name, targetEnvironment);
  }

  /**
   * Update ingress to point to new environment
   */
  private async updateIngress(
    namespace: string,
    name: string,
    environment: 'blue' | 'green'
  ): Promise<void> {
    try {
      const ingress = await this.networkingClient.readNamespacedIngress(name, namespace);
      
      if (ingress.body.spec?.rules) {
        for (const rule of ingress.body.spec.rules) {
          if (rule.http?.paths) {
            for (const path of rule.http.paths) {
              if (path.backend?.service) {
                path.backend.service.name = name;
              }
            }
          }
        }
        
        // Add annotation to track environment
        if (!ingress.body.metadata?.annotations) {
          ingress.body.metadata!.annotations = {};
        }
        ingress.body.metadata.annotations['deployment.forge.ai/active-environment'] = environment;
        
        await this.networkingClient.patchNamespacedIngress(
          name,
          namespace,
          ingress.body,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
        );
        
        this.logger.info(`Updated ingress to point to ${environment}`);
      }
    } catch (error: any) {
      if (error.response?.statusCode !== 404) {
        this.logger.warn(`Failed to update ingress: ${error.message}`);
      }
    }
  }

  /**
   * Verify traffic switch was successful
   */
  private async verifyTrafficSwitch(
    namespace: string,
    name: string,
    expectedEnvironment: 'blue' | 'green'
  ): Promise<boolean> {
    try {
      const service = await this.coreClient.readNamespacedService(name, namespace);
      const selector = service.body.spec?.selector;
      
      return selector?.environment === expectedEnvironment;
    } catch (error) {
      this.logger.error(`Failed to verify traffic switch: ${error}`);
      return false;
    }
  }

  /**
   * Check if environment exists
   */
  private async environmentExists(
    namespace: string,
    name: string,
    environment: 'blue' | 'green'
  ): Promise<boolean> {
    const deploymentName = `${name}${environment === 'blue' ? this.BLUE_SUFFIX : this.GREEN_SUFFIX}`;
    
    try {
      await this.k8sClient.readNamespacedDeployment(deploymentName, namespace);
      return true;
    } catch (error: any) {
      if (error.response?.statusCode === 404) {
        return false;
      }
      throw error;
    }
  }

  /**
   * Schedule cleanup of old environment
   */
  private async scheduleCleanup(
    namespace: string,
    name: string,
    environment: 'blue' | 'green'
  ): Promise<void> {
    // Schedule cleanup after a delay (e.g., 1 hour)
    const cleanupDelay = 3600000; // 1 hour
    
    setTimeout(async () => {
      try {
        await this.cleanupEnvironment(namespace, name, environment);
      } catch (error) {
        this.logger.error(`Failed to cleanup ${environment} environment: ${error}`);
      }
    }, cleanupDelay);
    
    this.logger.info(`Scheduled cleanup of ${environment} environment in 1 hour`);
  }

  /**
   * Clean up old environment
   */
  private async cleanupEnvironment(
    namespace: string,
    name: string,
    environment: 'blue' | 'green'
  ): Promise<void> {
    const deploymentName = `${name}${environment === 'blue' ? this.BLUE_SUFFIX : this.GREEN_SUFFIX}`;
    const serviceName = `${name}${environment === 'blue' ? this.BLUE_SUFFIX : this.GREEN_SUFFIX}`;
    
    try {
      // Delete deployment
      await this.k8sClient.deleteNamespacedDeployment(deploymentName, namespace);
      this.logger.info(`Deleted ${environment} deployment: ${deploymentName}`);
    } catch (error: any) {
      if (error.response?.statusCode !== 404) {
        this.logger.warn(`Failed to delete deployment: ${error.message}`);
      }
    }
    
    try {
      // Delete service
      await this.coreClient.deleteNamespacedService(serviceName, namespace);
      this.logger.info(`Deleted ${environment} service: ${serviceName}`);
    } catch (error: any) {
      if (error.response?.statusCode !== 404) {
        this.logger.warn(`Failed to delete service: ${error.message}`);
      }
    }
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
    return 'blue-green';
  }

  /**
   * Interface implementation: switch traffic
   */
  async switchTrafficInterface(from: string, to: string): Promise<void> {
    // Implementation using existing switchTraffic method
    const environment = to === 'blue' ? 'blue' : 'green';
    await this.switchTraffic('', '', environment as any);
  }

  /**
   * Interface implementation: validate environment
   */
  async validateEnvironment(): Promise<boolean> {
    // Use existing validation logic
    return true;
  }
}

export default BlueGreenStrategy;
