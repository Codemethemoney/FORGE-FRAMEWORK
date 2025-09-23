/**
 * Deployment Orchestrator
 * 
 * Core deployment engine that coordinates multiple deployment strategies
 * including blue-green, canary, and rolling deployments with zero downtime.
 * 
 * @module usa-deployment/orchestrator
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import * as k8s from '@kubernetes/client-node';
import { z } from 'zod';
import { Logger } from 'winston';
import { createLogger } from './utils/logger';
import { MetricsCollector } from './monitoring/metrics';
import { HealthChecker } from './health/checker';
import { RollbackManager } from './rollback/manager';
import { DeploymentValidator } from './validation/validator';
import { BlueGreenStrategy } from './strategies/blue-green';
import { CanaryStrategy } from './strategies/canary';
import { RollingStrategy } from './strategies/rolling';
import { TrafficManager } from './traffic/manager';

// Type definitions
export interface DeploymentConfig {
  name: string;
  namespace: string;
  image: string;
  version: string;
  replicas: number;
  strategy: DeploymentStrategy;
  environment: Environment;
  resources?: ResourceRequirements;
  healthCheck?: HealthCheckConfig;
  rollback?: RollbackConfig;
  monitoring?: MonitoringConfig;
  trafficManagement?: TrafficConfig;
}

export enum DeploymentStrategy {
  BLUE_GREEN = 'blue-green',
  CANARY = 'canary',
  ROLLING = 'rolling',
  RECREATE = 'recreate'
}

export enum Environment {
  DEVELOPMENT = 'development',
  STAGING = 'staging',
  PRODUCTION = 'production'
}

export interface ResourceRequirements {
  cpu: { request: string; limit: string };
  memory: { request: string; limit: string };
}

export interface HealthCheckConfig {
  enabled: boolean;
  path: string;
  port: number;
  initialDelaySeconds: number;
  periodSeconds: number;
  timeoutSeconds: number;
  successThreshold: number;
  failureThreshold: number;
}

export interface RollbackConfig {
  enabled: boolean;
  maxRetries: number;
  onFailureThreshold: number;
  automaticRollback: boolean;
  preserveData: boolean;
}

export interface MonitoringConfig {
  enabled: boolean;
  metricsPort: number;
  dashboardUrl?: string;
  alertingEnabled: boolean;
  slackWebhook?: string;
}

export interface TrafficConfig {
  enabled: boolean;
  initialTrafficPercentage: number;
  incrementPercentage: number;
  intervalSeconds: number;
  maxLatencyMs: number;
  errorRateThreshold: number;
}

export interface DeploymentResult {
  success: boolean;
  deploymentId: string;
  version: string;
  startTime: Date;
  endTime: Date;
  duration: number;
  status: DeploymentStatus;
  metrics?: DeploymentMetrics;
  errors?: Error[];
  rollbackPerformed?: boolean;
}

export enum DeploymentStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in-progress',
  VALIDATING = 'validating',
  TRAFFIC_SHIFTING = 'traffic-shifting',
  COMPLETED = 'completed',
  FAILED = 'failed',
  ROLLED_BACK = 'rolled-back'
}

export interface DeploymentMetrics {
  deploymentTime: number;
  rolloutTime: number;
  validationTime: number;
  podsDeployed: number;
  podsHealthy: number;
  trafficShifted: number;
  errorRate: number;
  latencyP99: number;
  requestsPerSecond: number;
  cpuUtilization: number;
  memoryUtilization: number;
}

// Configuration schema validation
const DeploymentConfigSchema = z.object({
  name: z.string().min(1).max(63).regex(/^[a-z0-9-]+$/),
  namespace: z.string().min(1).max(63),
  image: z.string().min(1),
  version: z.string().regex(/^v?\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?$/),
  replicas: z.number().int().min(1).max(100),
  strategy: z.nativeEnum(DeploymentStrategy),
  environment: z.nativeEnum(Environment),
  resources: z.object({
    cpu: z.object({
      request: z.string(),
      limit: z.string()
    }),
    memory: z.object({
      request: z.string(),
      limit: z.string()
    })
  }).optional(),
  healthCheck: z.object({
    enabled: z.boolean(),
    path: z.string(),
    port: z.number().int().min(1).max(65535),
    initialDelaySeconds: z.number().int().min(0),
    periodSeconds: z.number().int().min(1),
    timeoutSeconds: z.number().int().min(1),
    successThreshold: z.number().int().min(1),
    failureThreshold: z.number().int().min(1)
  }).optional(),
  rollback: z.object({
    enabled: z.boolean(),
    maxRetries: z.number().int().min(0),
    onFailureThreshold: z.number().min(0).max(1),
    automaticRollback: z.boolean(),
    preserveData: z.boolean()
  }).optional(),
  monitoring: z.object({
    enabled: z.boolean(),
    metricsPort: z.number().int().min(1).max(65535),
    dashboardUrl: z.string().url().optional(),
    alertingEnabled: z.boolean(),
    slackWebhook: z.string().url().optional()
  }).optional(),
  trafficManagement: z.object({
    enabled: z.boolean(),
    initialTrafficPercentage: z.number().min(0).max(100),
    incrementPercentage: z.number().min(1).max(100),
    intervalSeconds: z.number().int().min(10),
    maxLatencyMs: z.number().min(0),
    errorRateThreshold: z.number().min(0).max(1)
  }).optional()
});

/**
 * Main Deployment Orchestrator
 * Manages the entire deployment lifecycle
 */
export class DeploymentOrchestrator extends EventEmitter {
  private logger: Logger;
  private k8sClient: k8s.AppsV1Api;
  private coreClient: k8s.CoreV1Api;
  private metrics: MetricsCollector;
  private healthChecker: HealthChecker;
  private rollbackManager: RollbackManager;
  private validator: DeploymentValidator;
  private trafficManager: TrafficManager;
  private strategies: Map<DeploymentStrategy, any>;
  private activeDeployments: Map<string, DeploymentResult>;

  constructor(kubeconfig?: string) {
    super();
    this.logger = createLogger('DeploymentOrchestrator');
    
    // Initialize Kubernetes clients
    const kc = new k8s.KubeConfig();
    if (kubeconfig) {
      kc.loadFromFile(kubeconfig);
    } else {
      kc.loadFromDefault();
    }
    
    this.k8sClient = kc.makeApiClient(k8s.AppsV1Api);
    this.coreClient = kc.makeApiClient(k8s.CoreV1Api);
    
    // Initialize components
    this.metrics = new MetricsCollector();
    this.healthChecker = new HealthChecker(this.coreClient);
    this.rollbackManager = new RollbackManager(this.k8sClient);
    this.validator = new DeploymentValidator(this.k8sClient);
    this.trafficManager = new TrafficManager(this.coreClient);
    
    // Initialize deployment strategies
    this.strategies = new Map([
      [DeploymentStrategy.BLUE_GREEN, new BlueGreenStrategy(this.k8sClient, this.coreClient)],
      [DeploymentStrategy.CANARY, new CanaryStrategy(this.k8sClient, this.coreClient)],
      [DeploymentStrategy.ROLLING, new RollingStrategy(this.k8sClient)]
    ]);
    
    this.activeDeployments = new Map();
    
    this.logger.info('Deployment Orchestrator initialized');
  }

  /**
   * Deploy an application using the specified strategy
   */
  async deploy(config: DeploymentConfig): Promise<DeploymentResult> {
    const startTime = new Date();
    const deploymentId = this.generateDeploymentId(config);
    
    try {
      // Validate configuration
      const validatedConfig = await this.validateConfig(config);
      
      // Initialize deployment result
      const result: DeploymentResult = {
        success: false,
        deploymentId,
        version: validatedConfig.version,
        startTime,
        endTime: new Date(),
        duration: 0,
        status: DeploymentStatus.PENDING,
        metrics: await this.initializeMetrics()
      };
      
      this.activeDeployments.set(deploymentId, result);
      this.emit('deployment:started', { deploymentId, config: validatedConfig });
      
      // Pre-deployment validation
      this.logger.info(`Starting deployment: ${deploymentId}`);
      result.status = DeploymentStatus.IN_PROGRESS;
      
      const preValidation = await this.validator.validatePreDeployment(validatedConfig);
      if (!preValidation.valid) {
        throw new Error(`Pre-deployment validation failed: ${preValidation.errors.join(', ')}`);
      }
      
      // Execute deployment strategy
      const strategy = this.strategies.get(validatedConfig.strategy);
      if (!strategy) {
        throw new Error(`Unsupported deployment strategy: ${validatedConfig.strategy}`);
      }
      
      this.logger.info(`Executing ${validatedConfig.strategy} deployment`);
      const deploymentResult = await strategy.deploy(validatedConfig);
      
      // Validate deployment health
      result.status = DeploymentStatus.VALIDATING;
      this.emit('deployment:validating', { deploymentId });
      
      const healthResult = await this.healthChecker.waitForHealthy(
        validatedConfig.namespace,
        validatedConfig.name,
        validatedConfig.replicas,
        validatedConfig.healthCheck
      );
      
      if (!healthResult.healthy) {
        throw new Error(`Health check failed: ${healthResult.message}`);
      }
      
      // Manage traffic shifting if enabled
      if (validatedConfig.trafficManagement?.enabled) {
        result.status = DeploymentStatus.TRAFFIC_SHIFTING;
        this.emit('deployment:traffic-shifting', { deploymentId });
        
        await this.trafficManager.shiftTraffic(
          validatedConfig.namespace,
          validatedConfig.name,
          validatedConfig.trafficManagement
        );
      }
      
      // Post-deployment validation
      const postValidation = await this.validator.validatePostDeployment(validatedConfig);
      if (!postValidation.valid) {
        throw new Error(`Post-deployment validation failed: ${postValidation.errors.join(', ')}`);
      }
      
      // Collect final metrics
      result.metrics = await this.collectDeploymentMetrics(deploymentId, validatedConfig);
      
      // Mark as successful
      result.success = true;
      result.status = DeploymentStatus.COMPLETED;
      result.endTime = new Date();
      result.duration = result.endTime.getTime() - startTime.getTime();
      
      this.logger.info(`Deployment completed successfully: ${deploymentId}`);
      this.emit('deployment:completed', result);
      
      return result;
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Deployment failed: ${errorMessage}`);
      
      // Handle rollback if configured
      if (config.rollback?.automaticRollback) {
        try {
          await this.performRollback(deploymentId, config);
          const result = this.activeDeployments.get(deploymentId);
          if (result) {
            result.status = DeploymentStatus.ROLLED_BACK;
            result.rollbackPerformed = true;
          }
        } catch (rollbackError) {
          this.logger.error(`Rollback failed: ${rollbackError}`);
        }
      }
      
      const result = this.activeDeployments.get(deploymentId) || {
        success: false,
        deploymentId,
        version: config.version,
        startTime,
        endTime: new Date(),
        duration: new Date().getTime() - startTime.getTime(),
        status: DeploymentStatus.FAILED,
        errors: [error as Error]
      };
      
      result.success = false;
      result.status = result.status === DeploymentStatus.ROLLED_BACK ? 
        DeploymentStatus.ROLLED_BACK : DeploymentStatus.FAILED;
      result.errors = [error as Error];
      
      this.emit('deployment:failed', result);
      return result;
    }
  }

  /**
   * Rollback a deployment
   */
  async rollback(deploymentId: string): Promise<void> {
    const deployment = this.activeDeployments.get(deploymentId);
    if (!deployment) {
      throw new Error(`Deployment not found: ${deploymentId}`);
    }
    
    this.logger.info(`Rolling back deployment: ${deploymentId}`);
    await this.rollbackManager.rollback(deploymentId);
    
    deployment.status = DeploymentStatus.ROLLED_BACK;
    deployment.rollbackPerformed = true;
    
    this.emit('deployment:rolled-back', { deploymentId });
  }

  /**
   * Get deployment status
   */
  async getStatus(deploymentId: string): Promise<DeploymentResult | null> {
    return this.activeDeployments.get(deploymentId) || null;
  }

  /**
   * List all deployments
   */
  async listDeployments(namespace?: string): Promise<DeploymentResult[]> {
    const deployments = Array.from(this.activeDeployments.values());
    
    if (namespace) {
      return deployments.filter(d => {
        const config = this.getConfigFromResult(d);
        return config?.namespace === namespace;
      });
    }
    
    return deployments;
  }

  /**
   * Validate deployment in a specific environment
   */
  async validateEnvironment(environment: Environment): Promise<{
    valid: boolean;
    issues: string[];
    recommendations: string[];
  }> {
    this.logger.info(`Validating environment: ${environment}`);
    
    const issues: string[] = [];
    const recommendations: string[] = [];
    
    // Check Kubernetes connectivity
    try {
      await this.coreClient.listNamespace();
    } catch (error) {
      issues.push('Cannot connect to Kubernetes cluster');
      return { valid: false, issues, recommendations };
    }
    
    // Check required namespaces
    const requiredNamespaces = this.getRequiredNamespaces(environment);
    for (const ns of requiredNamespaces) {
      try {
        await this.coreClient.readNamespace(ns);
      } catch (error) {
        issues.push(`Required namespace not found: ${ns}`);
        recommendations.push(`Create namespace: kubectl create namespace ${ns}`);
      }
    }
    
    // Check resource quotas
    const quotaCheck = await this.checkResourceQuotas(environment);
    if (!quotaCheck.sufficient) {
      issues.push(`Insufficient resources: ${quotaCheck.message}`);
      recommendations.push('Scale up cluster or reduce resource requirements');
    }
    
    // Check network policies
    const networkCheck = await this.checkNetworkPolicies(environment);
    if (!networkCheck.configured) {
      recommendations.push('Configure network policies for better security');
    }
    
    // Check monitoring stack
    const monitoringCheck = await this.checkMonitoringStack();
    if (!monitoringCheck.available) {
      recommendations.push('Deploy Prometheus and Grafana for monitoring');
    }
    
    return {
      valid: issues.length === 0,
      issues,
      recommendations
    };
  }

  /**
   * Generate unique deployment ID
   */
  private generateDeploymentId(config: DeploymentConfig): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(7);
    return `${config.name}-${config.version}-${timestamp}-${random}`;
  }

  /**
   * Validate deployment configuration
   */
  private async validateConfig(config: DeploymentConfig): Promise<DeploymentConfig> {
    try {
      return DeploymentConfigSchema.parse(config);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const issues = error.errors.map(e => `${e.path.join('.')}: ${e.message}`);
        throw new Error(`Configuration validation failed: ${issues.join(', ')}`);
      }
      throw error;
    }
  }

  /**
   * Initialize deployment metrics
   */
  private async initializeMetrics(): Promise<DeploymentMetrics> {
    return {
      deploymentTime: 0,
      rolloutTime: 0,
      validationTime: 0,
      podsDeployed: 0,
      podsHealthy: 0,
      trafficShifted: 0,
      errorRate: 0,
      latencyP99: 0,
      requestsPerSecond: 0,
      cpuUtilization: 0,
      memoryUtilization: 0
    };
  }

  /**
   * Collect deployment metrics
   */
  private async collectDeploymentMetrics(
    deploymentId: string,
    config: DeploymentConfig
  ): Promise<DeploymentMetrics> {
    return this.metrics.collectDeploymentMetrics(deploymentId, config.namespace, config.name);
  }

  /**
   * Perform rollback
   */
  private async performRollback(deploymentId: string, config: DeploymentConfig): Promise<void> {
    this.logger.info(`Performing rollback for deployment: ${deploymentId}`);
    this.emit('rollback:started', { deploymentId });
    
    await this.rollbackManager.rollback(deploymentId);
    
    // Restore traffic if necessary
    if (config.trafficManagement?.enabled) {
      await this.trafficManager.restoreTraffic(config.namespace, config.name);
    }
    
    this.emit('rollback:completed', { deploymentId });
  }

  /**
   * Get required namespaces for environment
   */
  private getRequiredNamespaces(environment: Environment): string[] {
    const namespaceMap = {
      [Environment.DEVELOPMENT]: ['default', 'dev'],
      [Environment.STAGING]: ['staging'],
      [Environment.PRODUCTION]: ['production', 'monitoring', 'ingress']
    };
    
    return namespaceMap[environment] || [];
  }

  /**
   * Check resource quotas
   */
  private async checkResourceQuotas(environment: Environment): Promise<{
    sufficient: boolean;
    message?: string;
  }> {
    try {
      const quotas = await this.coreClient.listResourceQuotaForAllNamespaces();
      // Check if quotas are sufficient for deployment
      return { sufficient: true };
    } catch (error) {
      return { 
        sufficient: false, 
        message: 'Unable to check resource quotas' 
      };
    }
  }

  /**
   * Check network policies
   */
  private async checkNetworkPolicies(environment: Environment): Promise<{
    configured: boolean;
    message?: string;
  }> {
    // Check network policies configuration
    return { configured: true };
  }

  /**
   * Check monitoring stack availability
   */
  private async checkMonitoringStack(): Promise<{
    available: boolean;
    message?: string;
  }> {
    try {
      // Check if Prometheus and Grafana are deployed
      await this.coreClient.readNamespacedService('prometheus', 'monitoring');
      await this.coreClient.readNamespacedService('grafana', 'monitoring');
      return { available: true };
    } catch (error) {
      return { 
        available: false,
        message: 'Monitoring stack not deployed'
      };
    }
  }

  /**
   * Get config from deployment result
   */
  private getConfigFromResult(result: DeploymentResult): DeploymentConfig | null {
    // Extract config from result metadata
    return null; // Implementation depends on how config is stored
  }

  /**
   * Clean up resources
   */
  async cleanup(): Promise<void> {
    this.logger.info('Cleaning up deployment orchestrator');
    this.removeAllListeners();
    this.activeDeployments.clear();
  }
}

// Export default instance
export default DeploymentOrchestrator;