/**
 * Deployment Manager
 * Handles different deployment strategies for production launch
 */

import { EventEmitter } from 'events';
import { LaunchConfig, DeploymentStrategy, TrafficSplitConfig, DeploymentManifest } from '../types';
import { KubernetesClient } from '../utils/kubernetes-client';
import { LoadBalancerManager } from '../traffic/load-balancer-manager';
import { HealthChecker } from '../health/health-checker';
import { FeatureFlagManager } from '../utils/feature-flag-manager';

export interface TrafficShiftStep {
  percentage: number;
  duration: number;
}

export class DeploymentManager extends EventEmitter {
  private config: LaunchConfig;
  private k8sClient: KubernetesClient;
  private lbManager: LoadBalancerManager;
  private healthChecker: HealthChecker;
  private featureFlagManager: FeatureFlagManager;
  private currentTrafficSplit: Map<string, number> = new Map();
  private activeVersion: string;
  private previousVersion: string | null = null;

  constructor(config: LaunchConfig) {
    super();
    this.config = config;
    this.k8sClient = new KubernetesClient(config);
    this.lbManager = new LoadBalancerManager(config);
    this.healthChecker = new HealthChecker(config);
    this.featureFlagManager = new FeatureFlagManager(config.features);
    this.activeVersion = config.version;
  }

  /**
   * Deploy using blue-green strategy
   */
  async deployBlueGreen(): Promise<void> {
    this.emit('deployment:started', { strategy: 'blue-green' });

    try {
      // Store current version as blue
      this.previousVersion = await this.k8sClient.getCurrentVersion();
      
      // Deploy green environment
      await this.deployGreenEnvironment();
      
      // Validate green environment
      const isHealthy = await this.validateEnvironment('green');
      if (!isHealthy) {
        throw new Error('Green environment validation failed');
      }

      // Prepare for cutover (but don't switch yet)
      await this.prepareCutover();

      this.emit('deployment:ready', {
        strategy: 'blue-green',
        blueVersion: this.previousVersion,
        greenVersion: this.activeVersion,
      });
    } catch (error) {
      this.emit('deployment:failed', { error: (error as Error).message });
      throw error;
    }
  }

  /**
   * Deploy using canary strategy
   */
  async deployCanary(): Promise<void> {
    this.emit('deployment:started', { strategy: 'canary' });

    try {
      // Store current stable version
      this.previousVersion = await this.k8sClient.getCurrentVersion();
      
      // Deploy canary pods (10% of total capacity)
      await this.deployCanaryPods(0.1);
      
      // Validate canary deployment
      const isHealthy = await this.validateEnvironment('canary');
      if (!isHealthy) {
        throw new Error('Canary deployment validation failed');
      }

      // Set initial traffic split
      this.currentTrafficSplit.set('stable', 100);
      this.currentTrafficSplit.set('canary', 0);

      this.emit('deployment:ready', {
        strategy: 'canary',
        stableVersion: this.previousVersion,
        canaryVersion: this.activeVersion,
        initialSplit: Object.fromEntries(this.currentTrafficSplit),
      });
    } catch (error) {
      this.emit('deployment:failed', { error: (error as Error).message });
      throw error;
    }
  }

  /**
   * Deploy using rolling update strategy
   */
  async deployRolling(): Promise<void> {
    this.emit('deployment:started', { strategy: 'rolling' });

    try {
      this.previousVersion = await this.k8sClient.getCurrentVersion();
      
      // Configure rolling update parameters
      const updateConfig = {
        maxSurge: '25%',
        maxUnavailable: '25%',
        updateBatchSize: Math.ceil(await this.k8sClient.getReplicaCount() * 0.25),
      };

      // Start rolling update
      await this.k8sClient.startRollingUpdate(this.activeVersion, updateConfig);

      // Monitor rolling update progress
      let completed = false;
      while (!completed) {
        const status = await this.k8sClient.getRollingUpdateStatus();
        
        this.emit('deployment:progress', {
          strategy: 'rolling',
          updated: status.updatedReplicas,
          total: status.desiredReplicas,
          percentage: (status.updatedReplicas / status.desiredReplicas) * 100,
        });

        if (status.updatedReplicas === status.desiredReplicas) {
          completed = true;
        }

        // Check health of updated pods
        const healthCheck = await this.healthChecker.checkPodHealth(status.updatedPods);
        if (!healthCheck.healthy) {
          await this.k8sClient.pauseRollingUpdate();
          throw new Error(`Health check failed: ${healthCheck.message}`);
        }

        await new Promise(resolve => setTimeout(resolve, 5000));
      }

      this.emit('deployment:completed', {
        strategy: 'rolling',
        version: this.activeVersion,
      });
    } catch (error) {
      this.emit('deployment:failed', { error: (error as Error).message });
      await this.k8sClient.rollbackDeployment(this.previousVersion!);
      throw error;
    }
  }

  /**
   * Deploy with feature flags
   */
  async deployWithFeatureFlags(): Promise<void> {
    this.emit('deployment:started', { strategy: 'feature-flag' });

    try {
      // Deploy new version alongside current
      await this.deploySideBySide();

      // Configure feature flags
      for (const flag of this.config.features) {
        await this.featureFlagManager.createOrUpdate(flag);
      }

      // Enable features gradually
      await this.featureFlagManager.enableGradually({
        startPercentage: 0,
        endPercentage: 100,
        incrementPercentage: 10,
        incrementInterval: 300000, // 5 minutes
      });

      this.emit('deployment:ready', {
        strategy: 'feature-flag',
        features: this.config.features.map(f => ({
          id: f.id,
          name: f.name,
          enabled: f.enabled,
          percentage: f.percentage,
        })),
      });
    } catch (error) {
      this.emit('deployment:failed', { error: (error as Error).message });
      throw error;
    }
  }

  /**
   * Perform gradual traffic shift for canary deployment
   */
  async gradualTrafficShift(steps: TrafficShiftStep[]): Promise<void> {
    this.emit('traffic:shift:started');

    for (const step of steps) {
      // Update traffic split
      this.currentTrafficSplit.set('stable', 100 - step.percentage);
      this.currentTrafficSplit.set('canary', step.percentage);

      // Apply traffic rules
      await this.lbManager.updateTrafficSplit(this.currentTrafficSplit);

      this.emit('traffic:shift:updated', {
        split: Object.fromEntries(this.currentTrafficSplit),
        percentage: step.percentage,
      });

      // Monitor metrics during this step
      if (step.duration > 0) {
        const metricsOk = await this.monitorMetrics(step.duration);
        if (!metricsOk) {
          throw new Error(`Metrics degradation detected at ${step.percentage}% traffic`);
        }
      }
    }

    this.emit('traffic:shift:completed');
  }

  /**
   * Perform full cutover (for blue-green)
   */
  async fullCutover(): Promise<void> {
    this.emit('cutover:started');

    try {
      // Switch load balancer to green environment
      await this.lbManager.switchToGreen();

      // Verify traffic is flowing to new version
      const verified = await this.verifyTrafficFlow(this.activeVersion);
      if (!verified) {
        throw new Error('Traffic flow verification failed');
      }

      // Decommission blue environment after successful cutover
      setTimeout(async () => {
        await this.decommissionBlueEnvironment();
      }, 300000); // Wait 5 minutes before decommissioning

      this.emit('cutover:completed', {
        version: this.activeVersion,
      });
    } catch (error) {
      this.emit('cutover:failed', { error: (error as Error).message });
      // Revert to blue
      await this.lbManager.switchToBlue();
      throw error;
    }
  }

  /**
   * Deploy green environment for blue-green strategy
   */
  private async deployGreenEnvironment(): Promise<void> {
    const manifests = await this.generateDeploymentManifests('green');
    
    for (const manifest of manifests) {
      await this.k8sClient.applyManifest(manifest);
    }

    // Wait for pods to be ready
    await this.k8sClient.waitForPodsReady('green', 600000); // 10 minute timeout
  }

  /**
   * Deploy canary pods
   */
  private async deployCanaryPods(percentage: number): Promise<void> {
    const totalReplicas = await this.k8sClient.getReplicaCount();
    const canaryReplicas = Math.max(1, Math.ceil(totalReplicas * percentage));

    const canaryManifest = await this.generateCanaryManifest(canaryReplicas);
    await this.k8sClient.applyManifest(canaryManifest);

    await this.k8sClient.waitForPodsReady('canary', 300000); // 5 minute timeout
  }

  /**
   * Deploy side by side for feature flags
   */
  private async deploySideBySide(): Promise<void> {
    const manifests = await this.generateDeploymentManifests('v2');
    
    for (const manifest of manifests) {
      await this.k8sClient.applyManifest(manifest);
    }

    await this.k8sClient.waitForPodsReady('v2', 600000);
  }

  /**
   * Validate environment health
   */
  private async validateEnvironment(environment: string): Promise<boolean> {
    const checks = this.config.healthChecks;
    const results = [];

    for (const check of checks) {
      const result = await this.healthChecker.performCheck(check, environment);
      results.push(result);

      if (!result.passed && check.failureThreshold === 1) {
        return false;
      }
    }

    const passedChecks = results.filter(r => r.passed).length;
    return passedChecks >= checks.length * 0.8; // 80% of checks must pass
  }

  /**
   * Monitor metrics during traffic shift
   */
  private async monitorMetrics(duration: number): Promise<boolean> {
    const startTime = Date.now();
    const checkInterval = 10000; // Check every 10 seconds

    while (Date.now() - startTime < duration) {
      const metrics = await this.healthChecker.collectMetrics();

      for (const threshold of this.config.rollbackThresholds) {
        const value = metrics[threshold.metric];
        if (value && value > threshold.threshold) {
          this.emit('metrics:degradation', {
            metric: threshold.metric,
            value,
            threshold: threshold.threshold,
          });
          return false;
        }
      }

      await new Promise(resolve => setTimeout(resolve, checkInterval));
    }

    return true;
  }

  /**
   * Verify traffic flow to specific version
   */
  private async verifyTrafficFlow(version: string): Promise<boolean> {
    const samples = 10;
    const results = [];

    for (let i = 0; i < samples; i++) {
      const response = await this.healthChecker.makeTestRequest();
      results.push(response.version === version);
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    const correctVersion = results.filter(r => r).length;
    return correctVersion >= samples * 0.9; // 90% of requests hit correct version
  }

  /**
   * Generate deployment manifests
   */
  private async generateDeploymentManifests(suffix: string): Promise<DeploymentManifest[]> {
    return this.k8sClient.generateManifests({
      version: this.activeVersion,
      suffix,
      namespace: this.config.environment,
      replicas: await this.k8sClient.getReplicaCount(),
      resources: {
        limits: {
          cpu: '2',
          memory: '4Gi',
        },
        requests: {
          cpu: '1',
          memory: '2Gi',
        },
      },
    });
  }

  /**
   * Generate canary manifest
   */
  private async generateCanaryManifest(replicas: number): Promise<DeploymentManifest> {
    return this.k8sClient.generateCanaryManifest({
      version: this.activeVersion,
      replicas,
      namespace: this.config.environment,
    });
  }

  /**
   * Prepare for cutover
   */
  private async prepareCutover(): Promise<void> {
    // Pre-warm caches
    await this.healthChecker.prewarmCaches('green');

    // Verify database migrations
    await this.k8sClient.verifyMigrations(this.activeVersion);

    // Update DNS pre-staging
    await this.lbManager.prepareDNSUpdate();
  }

  /**
   * Decommission blue environment
   */
  private async decommissionBlueEnvironment(): Promise<void> {
    this.emit('decommission:started', { environment: 'blue' });

    // Scale down blue deployment
    await this.k8sClient.scaleDeployment('blue', 0);

    // Remove blue services and endpoints
    await this.k8sClient.removeEnvironment('blue');

    this.emit('decommission:completed', { environment: 'blue' });
  }
}
