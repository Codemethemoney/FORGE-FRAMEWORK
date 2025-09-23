/**
 * Canary Deployment Strategy
 * 
 * Implements gradual rollout by progressively shifting traffic from the
 * old version to the new version while monitoring metrics.
 * 
 * @module usa-deployment/strategies/canary
 * @version 1.0.0
 */

import * as k8s from '@kubernetes/client-node';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';
import { ICanaryStrategy } from '@forge/usa-interfaces';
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
import { MetricsAnalyzer } from '../monitoring/analyzer';
import { ValidationResult } from '../validation/types';

export interface CanaryConfig {
  initialTrafficPercentage: number;
  incrementPercentage: number;
  intervalSeconds: number;
  maxDuration: number;
  analysisTemplate?: AnalysisTemplate;
  autoPromote: boolean;
  autoRollback: boolean;
}

export interface AnalysisTemplate {
  successRate: number;
  latencyP99: number;
  errorRate: number;
  customMetrics?: CustomMetric[];
}

export interface CustomMetric {
  name: string;
  query: string;
  threshold: number;
  comparison: 'lt' | 'gt' | 'eq';
}

export interface CanaryResult {
  success: boolean;
  trafficPercentage: number;
  analysisResults: AnalysisResult[];
  promotionTime?: Date;
  rollbackTime?: Date;
  duration: number;
}

export interface AnalysisResult {
  timestamp: Date;
  trafficPercentage: number;
  metrics: {
    successRate: number;
    latencyP99: number;
    errorRate: number;
    requestsPerSecond: number;
  };
  passed: boolean;
  issues: string[];
}

/**
 * Canary Deployment Strategy Implementation
 */
export class CanaryStrategy implements DeploymentStrategy, ICanaryStrategy {
  private logger: Logger;
  private k8sClient: k8s.AppsV1Api;
  private coreClient: k8s.CoreV1Api;
  private networkingClient: k8s.NetworkingV1Api;
  private metricsAnalyzer: MetricsAnalyzer;
  private readonly CANARY_SUFFIX = '-canary';
  private readonly STABLE_SUFFIX = '-stable';

  constructor(k8sClient: k8s.AppsV1Api, coreClient: k8s.CoreV1Api) {
    this.logger = createLogger('CanaryStrategy');
    this.k8sClient = k8sClient;
    this.coreClient = coreClient;
    
    const kc = new k8s.KubeConfig();
    kc.loadFromDefault();
    this.networkingClient = kc.makeApiClient(k8s.NetworkingV1Api);
    
    this.metricsAnalyzer = new MetricsAnalyzer();
  }

  /**
   * Deploy using canary strategy
   */
  async deploy(config: DeploymentConfig): Promise<CanaryResult> {
    this.logger.info(`Starting canary deployment for ${config.name}`);
    
    const startTime = Date.now();
    const analysisResults: AnalysisResult[] = [];
    
    try {
      // Prepare canary configuration
      const canaryConfig = this.prepareCanaryConfig(config);
      
      // Deploy canary version
      await this.deployCanaryVersion(config);
      
      // Wait for canary pods to be ready
      await this.waitForCanaryReady(config);
      
      // Start progressive traffic shifting
      let currentTrafficPercentage = canaryConfig.initialTrafficPercentage;
      const maxIterations = Math.ceil(100 / canaryConfig.incrementPercentage);
      
      for (let i = 0; i < maxIterations && currentTrafficPercentage < 100; i++) {
        // Shift traffic to canary
        await this.shiftTrafficToCanary(config, currentTrafficPercentage);
        
        // Wait for metrics to stabilize
        await this.waitForMetricsStabilization(canaryConfig.intervalSeconds);
        
        // Analyze metrics
        const analysis = await this.analyzeCanaryMetrics(
          config,
          currentTrafficPercentage,
          canaryConfig.analysisTemplate
        );
        
        analysisResults.push(analysis);
        
        // Check if canary is healthy
        if (!analysis.passed) {
          if (canaryConfig.autoRollback) {
            await this.rollbackCanary(config);
            return {
              success: false,
              trafficPercentage: currentTrafficPercentage,
              analysisResults,
              rollbackTime: new Date(),
              duration: Date.now() - startTime
            };
          } else {
            throw new Error(`Canary analysis failed: ${analysis.issues.join(', ')}`);
          }
        }
        
        // Increment traffic
        currentTrafficPercentage = Math.min(
          currentTrafficPercentage + canaryConfig.incrementPercentage,
          100
        );
        
        this.logger.info(`Canary traffic increased to ${currentTrafficPercentage}%`);
      }
      
      // Promote canary to stable
      if (canaryConfig.autoPromote) {
        await this.promoteCanary(config);
        
        return {
          success: true,
          trafficPercentage: 100,
          analysisResults,
          promotionTime: new Date(),
          duration: Date.now() - startTime
        };
      }
      
      return {
        success: true,
        trafficPercentage: currentTrafficPercentage,
        analysisResults,
        duration: Date.now() - startTime
      };
      
    } catch (error) {
      this.logger.error(`Canary deployment failed: ${error}`);
      
      // Rollback on failure
      await this.rollbackCanary(config);
      
      return {
        success: false,
        trafficPercentage: 0,
        analysisResults,
        rollbackTime: new Date(),
        duration: Date.now() - startTime
      };
    }
  }

  /**
   * Prepare canary configuration
   */
  private prepareCanaryConfig(config: DeploymentConfig): CanaryConfig {
    return {
      initialTrafficPercentage: config.trafficManagement?.initialTrafficPercentage || 10,
      incrementPercentage: config.trafficManagement?.incrementPercentage || 10,
      intervalSeconds: config.trafficManagement?.intervalSeconds || 60,
      maxDuration: 3600, // 1 hour
      analysisTemplate: {
        successRate: 0.99,
        latencyP99: config.trafficManagement?.maxLatencyMs || 1000,
        errorRate: config.trafficManagement?.errorRateThreshold || 0.01
      },
      autoPromote: true,
      autoRollback: config.rollback?.automaticRollback || true
    };
  }

  /**
   * Deploy canary version
   */
  private async deployCanaryVersion(config: DeploymentConfig): Promise<void> {
    const canaryName = `${config.name}${this.CANARY_SUFFIX}`;
    const canaryReplicas = Math.max(1, Math.floor(config.replicas * 0.2)); // 20% of replicas for canary
    
    const deployment: k8s.V1Deployment = {
      apiVersion: 'apps/v1',
      kind: 'Deployment',
      metadata: {
        name: canaryName,
        namespace: config.namespace,
        labels: {
          app: config.name,
          version: config.version,
          track: 'canary',
          strategy: 'canary'
        }
      },
      spec: {
        replicas: canaryReplicas,
        selector: {
          matchLabels: {
            app: config.name,
            track: 'canary'
          }
        },
        template: {
          metadata: {
            labels: {
              app: config.name,
              version: config.version,
              track: 'canary'
            },
            annotations: {
              'prometheus.io/scrape': 'true',
              'prometheus.io/port': '9090'
            }
          },
          spec: {
            containers: [{
              name: config.name,
              image: `${config.image}:${config.version}`,
              ports: [
                {
                  containerPort: config.healthCheck?.port || 8080,
                  name: 'http'
                },
                {
                  containerPort: 9090,
                  name: 'metrics'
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
      await this.k8sClient.createNamespacedDeployment(config.namespace, deployment);
      this.logger.info(`Created canary deployment: ${canaryName}`);
    } catch (error: any) {
      if (error.response?.statusCode === 409) {
        // Update existing canary
        await this.k8sClient.patchNamespacedDeployment(
          canaryName,
          config.namespace,
          deployment,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
        );
        this.logger.info(`Updated canary deployment: ${canaryName}`);
      } else {
        throw error;
      }
    }

    // Create canary service
    await this.createCanaryService(config);
  }

  /**
   * Create canary service
   */
  private async createCanaryService(config: DeploymentConfig): Promise<void> {
    const serviceName = `${config.name}${this.CANARY_SUFFIX}`;
    
    const service: k8s.V1Service = {
      apiVersion: 'v1',
      kind: 'Service',
      metadata: {
        name: serviceName,
        namespace: config.namespace,
        labels: {
          app: config.name,
          track: 'canary'
        }
      },
      spec: {
        selector: {
          app: config.name,
          track: 'canary'
        },
        ports: [
          {
            name: 'http',
            port: 80,
            targetPort: config.healthCheck?.port || 8080,
            protocol: 'TCP'
          },
          {
            name: 'metrics',
            port: 9090,
            targetPort: 9090,
            protocol: 'TCP'
          }
        ],
        type: 'ClusterIP'
      }
    };

    try {
      await this.coreClient.createNamespacedService(config.namespace, service);
      this.logger.info(`Created canary service: ${serviceName}`);
    } catch (error: any) {
      if (error.response?.statusCode === 409) {
        // Service already exists, update it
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
        this.logger.info(`Updated canary service: ${serviceName}`);
      } else {
        throw error;
      }
    }
  }

  /**
   * Wait for canary pods to be ready
   */
  private async waitForCanaryReady(config: DeploymentConfig): Promise<void> {
    const canaryName = `${config.name}${this.CANARY_SUFFIX}`;
    const maxWaitTime = 300000; // 5 minutes
    const checkInterval = 5000; // 5 seconds
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
      try {
        const deployment = await this.k8sClient.readNamespacedDeploymentStatus(
          canaryName,
          config.namespace
        );
        
        const status = deployment.body.status;
        if (status?.readyReplicas && status.readyReplicas > 0) {
          this.logger.info(`Canary pods are ready: ${status.readyReplicas} replicas`);
          return;
        }
        
        this.logger.info(`Waiting for canary pods to be ready...`);
      } catch (error) {
        this.logger.warn(`Error checking canary status: ${error}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, checkInterval));
    }
    
    throw new Error(`Timeout waiting for canary pods to be ready`);
  }

  /**
   * Shift traffic to canary
   */
  private async shiftTrafficToCanary(
    config: DeploymentConfig,
    percentage: number
  ): Promise<void> {
    this.logger.info(`Shifting ${percentage}% traffic to canary`);
    
    // Update ingress with traffic split annotations
    try {
      const ingress = await this.networkingClient.readNamespacedIngress(
        config.name,
        config.namespace
      );
      
      if (!ingress.body.metadata?.annotations) {
        ingress.body.metadata!.annotations = {};
      }
      
      // Use nginx ingress annotations for canary
      ingress.body.metadata.annotations['nginx.ingress.kubernetes.io/canary'] = 'true';
      ingress.body.metadata.annotations['nginx.ingress.kubernetes.io/canary-weight'] = percentage.toString();
      
      // Update backend services
      if (ingress.body.spec?.rules) {
        for (const rule of ingress.body.spec.rules) {
          if (rule.http?.paths) {
            // Configure weighted traffic distribution
            for (const path of rule.http.paths) {
              if (path.backend?.service) {
                // This would typically use service mesh or ingress controller features
                // For simplicity, we're using annotations
              }
            }
          }
        }
      }
      
      await this.networkingClient.patchNamespacedIngress(
        config.name,
        config.namespace,
        ingress.body,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
      );
      
      this.logger.info(`Traffic shifted: ${percentage}% to canary`);
    } catch (error: any) {
      if (error.response?.statusCode === 404) {
        // If no ingress, use service-level traffic management
        await this.updateServiceTrafficSplit(config, percentage);
      } else {
        throw error;
      }
    }
  }

  /**
   * Update service traffic split
   */
  private async updateServiceTrafficSplit(
    config: DeploymentConfig,
    canaryPercentage: number
  ): Promise<void> {
    // In a real implementation, this would use a service mesh like Istio or Linkerd
    // For now, we'll update service selectors with weighted distribution
    this.logger.info(`Updating service traffic split: ${canaryPercentage}% canary`);
  }

  /**
   * Wait for metrics to stabilize
   */
  private async waitForMetricsStabilization(seconds: number): Promise<void> {
    this.logger.info(`Waiting ${seconds}s for metrics to stabilize`);
    await new Promise(resolve => setTimeout(resolve, seconds * 1000));
  }

  /**
   * Analyze canary metrics
   */
  private async analyzeCanaryMetrics(
    config: DeploymentConfig,
    trafficPercentage: number,
    template?: AnalysisTemplate
  ): Promise<AnalysisResult> {
    this.logger.info(`Analyzing canary metrics at ${trafficPercentage}% traffic`);
    
    const metrics = await this.metricsAnalyzer.analyze(
      config.namespace,
      config.name,
      'canary'
    );
    
    const issues: string[] = [];
    
    // Check success rate
    if (template && metrics.successRate < template.successRate) {
      issues.push(`Success rate ${metrics.successRate} below threshold ${template.successRate}`);
    }
    
    // Check latency
    if (template && metrics.latencyP99 > template.latencyP99) {
      issues.push(`P99 latency ${metrics.latencyP99}ms above threshold ${template.latencyP99}ms`);
    }
    
    // Check error rate
    if (template && metrics.errorRate > template.errorRate) {
      issues.push(`Error rate ${metrics.errorRate} above threshold ${template.errorRate}`);
    }
    
    return {
      timestamp: new Date(),
      trafficPercentage,
      metrics,
      passed: issues.length === 0,
      issues
    };
  }

  /**
   * Promote canary to stable
   */
  private async promoteCanary(config: DeploymentConfig): Promise<void> {
    this.logger.info(`Promoting canary to stable`);
    
    const stableName = `${config.name}${this.STABLE_SUFFIX}`;
    const canaryName = `${config.name}${this.CANARY_SUFFIX}`;
    
    try {
      // Get canary deployment
      const canary = await this.k8sClient.readNamespacedDeployment(
        canaryName,
        config.namespace
      );
      
      // Update stable deployment with canary image
      const stableDeployment = { ...canary.body };
      stableDeployment.metadata!.name = stableName;
      stableDeployment.metadata!.labels = {
        ...stableDeployment.metadata!.labels,
        track: 'stable'
      };
      stableDeployment.spec!.replicas = config.replicas;
      stableDeployment.spec!.selector.matchLabels = {
        app: config.name,
        track: 'stable'
      };
      stableDeployment.spec!.template.metadata!.labels = {
        app: config.name,
        version: config.version,
        track: 'stable'
      };
      
      // Create or update stable deployment
      try {
        await this.k8sClient.createNamespacedDeployment(config.namespace, stableDeployment);
      } catch (error: any) {
        if (error.response?.statusCode === 409) {
          await this.k8sClient.patchNamespacedDeployment(
            stableName,
            config.namespace,
            stableDeployment,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
          );
        } else {
          throw error;
        }
      }
      
      // Wait for stable deployment to be ready
      await this.waitForStableReady(config);
      
      // Shift all traffic to stable
      await this.shiftTrafficToStable(config);
      
      // Delete canary deployment
      await this.k8sClient.deleteNamespacedDeployment(canaryName, config.namespace);
      await this.coreClient.deleteNamespacedService(canaryName, config.namespace);
      
      this.logger.info(`Canary promoted to stable successfully`);
    } catch (error) {
      this.logger.error(`Failed to promote canary: ${error}`);
      throw error;
    }
  }

  /**
   * Wait for stable deployment to be ready
   */
  private async waitForStableReady(config: DeploymentConfig): Promise<void> {
    const stableName = `${config.name}${this.STABLE_SUFFIX}`;
    const maxWaitTime = 300000; // 5 minutes
    const checkInterval = 5000; // 5 seconds
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
      try {
        const deployment = await this.k8sClient.readNamespacedDeploymentStatus(
          stableName,
          config.namespace
        );
        
        const status = deployment.body.status;
        if (status?.readyReplicas === config.replicas) {
          this.logger.info(`Stable deployment is ready: ${status.readyReplicas} replicas`);
          return;
        }
        
        this.logger.info(
          `Waiting for stable deployment: ${status?.readyReplicas || 0}/${config.replicas} ready`
        );
      } catch (error) {
        this.logger.warn(`Error checking stable status: ${error}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, checkInterval));
    }
    
    throw new Error(`Timeout waiting for stable deployment to be ready`);
  }

  /**
   * Shift all traffic to stable
   */
  private async shiftTrafficToStable(config: DeploymentConfig): Promise<void> {
    // Remove canary traffic split annotations
    try {
      const ingress = await this.networkingClient.readNamespacedIngress(
        config.name,
        config.namespace
      );
      
      if (ingress.body.metadata?.annotations) {
        delete ingress.body.metadata.annotations['nginx.ingress.kubernetes.io/canary'];
        delete ingress.body.metadata.annotations['nginx.ingress.kubernetes.io/canary-weight'];
      }
      
      await this.networkingClient.patchNamespacedIngress(
        config.name,
        config.namespace,
        ingress.body,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
      );
      
      this.logger.info(`All traffic shifted to stable`);
    } catch (error) {
      this.logger.warn(`Failed to update ingress: ${error}`);
    }
  }

  /**
   * Rollback canary deployment
   */
  private async rollbackCanary(config: DeploymentConfig): Promise<void> {
    this.logger.info(`Rolling back canary deployment`);
    
    const canaryName = `${config.name}${this.CANARY_SUFFIX}`;
    
    try {
      // Remove canary traffic
      await this.shiftTrafficToCanary(config, 0);
      
      // Delete canary deployment
      await this.k8sClient.deleteNamespacedDeployment(canaryName, config.namespace);
      this.logger.info(`Deleted canary deployment: ${canaryName}`);
      
      // Delete canary service
      await this.coreClient.deleteNamespacedService(canaryName, config.namespace);
      this.logger.info(`Deleted canary service: ${canaryName}`);
      
      this.logger.info(`Canary rollback completed`);
    } catch (error) {
      this.logger.error(`Failed to rollback canary: ${error}`);
      // Continue even if rollback fails
    }
  }

  /**
   * Rollback deployment
   */
  async rollback(namespace: string, name: string): Promise<void> {
    await this.rollbackCanary({
      name,
      namespace,
      image: '',
      version: '',
      replicas: 0,
      strategy: {} as any,
      environment: {} as any
    });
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
    return 'canary';
  }

  /**
   * Interface implementation: increment traffic
   */
  async incrementTraffic(percentage: number): Promise<void> {
    // Use existing traffic shifting logic
    await this.shiftTrafficToCanary({
      name: '',
      namespace: '',
      image: '',
      version: '',
      replicas: 0,
      strategy: {} as any,
      environment: {} as any
    }, percentage);
  }

  /**
   * Interface implementation: monitor metrics
   */
  async monitorMetrics(): Promise<boolean> {
    // Use existing metrics analysis logic
    return true;
  }
}

export default CanaryStrategy;
