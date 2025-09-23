/**
 * Launch Orchestrator
 * Manages the entire production launch sequence
 */

import { EventEmitter } from 'events';
import {
  LaunchConfig,
  LaunchPhase,
  LaunchStatus,
  LaunchResult,
  LaunchMetrics,
  LaunchError,
  PreFlightCheck,
  ValidationResult,
  DeploymentStrategy,
} from '../types';
import { DeploymentManager } from '../deployment/deployment-manager';
import { ValidationEngine } from '../validation/validation-engine';
import { RollbackManager } from '../rollback/rollback-manager';
import { MetricsCollector } from '../utils/metrics-collector';
import { NotificationService } from '../utils/notification-service';

export class LaunchOrchestrator extends EventEmitter {
  private config: LaunchConfig;
  private deploymentManager: DeploymentManager;
  private validationEngine: ValidationEngine;
  private rollbackManager: RollbackManager;
  private metricsCollector: MetricsCollector;
  private notificationService: NotificationService;
  private currentPhase: LaunchPhase = LaunchPhase.PRE_FLIGHT;
  private launchStatus: LaunchStatus = LaunchStatus.PENDING;
  private launchResult: LaunchResult;
  private abortController: AbortController;

  constructor(config: LaunchConfig) {
    super();
    this.config = config;
    this.deploymentManager = new DeploymentManager(config);
    this.validationEngine = new ValidationEngine(config);
    this.rollbackManager = new RollbackManager(config);
    this.metricsCollector = new MetricsCollector(config);
    this.notificationService = new NotificationService(config.notifications);
    this.abortController = new AbortController();

    this.launchResult = {
      launchId: this.generateLaunchId(),
      status: LaunchStatus.PENDING,
      phase: LaunchPhase.PRE_FLIGHT,
      startTime: new Date(),
      version: config.version,
      deploymentStrategy: config.strategy,
      metrics: this.initializeMetrics(),
      errors: [],
    };

    this.setupEventListeners();
  }

  /**
   * Execute the complete launch sequence
   */
  async launch(): Promise<LaunchResult> {
    try {
      this.launchStatus = LaunchStatus.IN_PROGRESS;
      await this.notificationService.notify('launch:started', {
        version: this.config.version,
        strategy: this.config.strategy,
        environment: this.config.environment,
      });

      // Phase 1: Pre-flight checks
      await this.executePreFlight();

      // Phase 2: Deployment
      await this.executeDeployment();

      // Phase 3: Validation
      await this.executeValidation();

      // Phase 4: Traffic cutover
      await this.executeCutover();

      // Phase 5: Post-launch monitoring
      await this.executePostLaunch();

      this.launchStatus = LaunchStatus.COMPLETED;
      this.launchResult.status = LaunchStatus.COMPLETED;
      this.launchResult.endTime = new Date();
      this.launchResult.metrics = await this.metricsCollector.collectFinalMetrics();

      await this.notificationService.notify('launch:completed', this.launchResult);
      this.emit('launch:completed', this.launchResult);

      return this.launchResult;
    } catch (error) {
      await this.handleLaunchFailure(error as Error);
      throw error;
    }
  }

  /**
   * Execute pre-flight checks
   */
  private async executePreFlight(): Promise<void> {
    this.currentPhase = LaunchPhase.PRE_FLIGHT;
    this.emit('phase:started', LaunchPhase.PRE_FLIGHT);

    const checks = this.getPreFlightChecks();
    const results: ValidationResult[] = [];

    for (const check of checks) {
      if (this.abortController.signal.aborted) {
        throw new Error('Launch aborted during pre-flight');
      }

      const startTime = Date.now();
      try {
        const passed = await Promise.race([
          check.validator(),
          new Promise<boolean>((_, reject) =>
            setTimeout(() => reject(new Error('Check timeout')), check.timeout)
          ),
        ]);

        const result: ValidationResult = {
          check: check.name,
          passed,
          duration: Date.now() - startTime,
        };

        results.push(result);

        if (!passed && check.required) {
          throw new Error(`Pre-flight check failed: ${check.name}`);
        }
      } catch (error) {
        if (check.required) {
          throw new Error(`Pre-flight check error: ${check.name} - ${(error as Error).message}`);
        }
        
        results.push({
          check: check.name,
          passed: false,
          message: (error as Error).message,
          duration: Date.now() - startTime,
        });
      }
    }

    this.emit('phase:completed', {
      phase: LaunchPhase.PRE_FLIGHT,
      results,
    });
  }

  /**
   * Execute deployment based on selected strategy
   */
  private async executeDeployment(): Promise<void> {
    this.currentPhase = LaunchPhase.DEPLOYMENT;
    this.emit('phase:started', LaunchPhase.DEPLOYMENT);

    try {
      switch (this.config.strategy) {
        case DeploymentStrategy.BLUE_GREEN:
          await this.deploymentManager.deployBlueGreen();
          break;
        case DeploymentStrategy.CANARY:
          await this.deploymentManager.deployCanary();
          break;
        case DeploymentStrategy.ROLLING:
          await this.deploymentManager.deployRolling();
          break;
        case DeploymentStrategy.FEATURE_FLAG:
          await this.deploymentManager.deployWithFeatureFlags();
          break;
        default:
          throw new Error(`Unknown deployment strategy: ${this.config.strategy}`);
      }

      this.emit('phase:completed', {
        phase: LaunchPhase.DEPLOYMENT,
        strategy: this.config.strategy,
      });
    } catch (error) {
      this.recordError(LaunchPhase.DEPLOYMENT, error as Error, 'critical');
      throw error;
    }
  }

  /**
   * Execute validation checks
   */
  private async executeValidation(): Promise<void> {
    this.currentPhase = LaunchPhase.VALIDATION;
    this.launchStatus = LaunchStatus.VALIDATING;
    this.emit('phase:started', LaunchPhase.VALIDATION);

    const validationResults = await this.validationEngine.validate();

    const failedValidations = validationResults.filter(r => !r.passed);
    if (failedValidations.length > 0) {
      const criticalFailures = failedValidations.filter(r => 
        this.config.healthChecks.find(h => h.name === r.check)?.failureThreshold === 1
      );

      if (criticalFailures.length > 0) {
        throw new Error(`Critical validation failures: ${criticalFailures.map(f => f.check).join(', ')}`);
      }
    }

    this.emit('phase:completed', {
      phase: LaunchPhase.VALIDATION,
      results: validationResults,
    });
  }

  /**
   * Execute traffic cutover
   */
  private async executeCutover(): Promise<void> {
    this.currentPhase = LaunchPhase.CUTOVER;
    this.emit('phase:started', LaunchPhase.CUTOVER);

    try {
      // Gradual traffic shift based on strategy
      if (this.config.strategy === DeploymentStrategy.CANARY) {
        await this.deploymentManager.gradualTrafficShift([
          { percentage: 10, duration: 300000 }, // 10% for 5 minutes
          { percentage: 25, duration: 600000 }, // 25% for 10 minutes
          { percentage: 50, duration: 900000 }, // 50% for 15 minutes
          { percentage: 100, duration: 0 },     // 100% final
        ]);
      } else {
        await this.deploymentManager.fullCutover();
      }

      this.emit('phase:completed', {
        phase: LaunchPhase.CUTOVER,
        trafficPercentage: 100,
      });
    } catch (error) {
      this.recordError(LaunchPhase.CUTOVER, error as Error, 'critical');
      throw error;
    }
  }

  /**
   * Execute post-launch monitoring
   */
  private async executePostLaunch(): Promise<void> {
    this.currentPhase = LaunchPhase.POST_LAUNCH;
    this.emit('phase:started', LaunchPhase.POST_LAUNCH);

    // Start continuous monitoring
    const monitoringDuration = 3600000; // 1 hour
    const checkInterval = 60000; // 1 minute
    const startTime = Date.now();

    while (Date.now() - startTime < monitoringDuration) {
      if (this.abortController.signal.aborted) {
        break;
      }

      const metrics = await this.metricsCollector.collectMetrics();
      
      // Check rollback thresholds
      for (const threshold of this.config.rollbackThresholds) {
        const metricValue = metrics[threshold.metric];
        if (metricValue && metricValue > threshold.threshold) {
          this.emit('threshold:breached', {
            metric: threshold.metric,
            value: metricValue,
            threshold: threshold.threshold,
          });

          if (threshold.action === 'rollback') {
            await this.initiateRollback(`Threshold breached: ${threshold.metric}`);
            return;
          }
        }
      }

      await new Promise(resolve => setTimeout(resolve, checkInterval));
    }

    this.emit('phase:completed', {
      phase: LaunchPhase.POST_LAUNCH,
      monitoringDuration,
    });
  }

  /**
   * Initiate rollback procedure
   */
  async initiateRollback(reason: string): Promise<void> {
    this.launchStatus = LaunchStatus.ROLLED_BACK;
    this.currentPhase = LaunchPhase.MONITORING;

    await this.notificationService.notify('rollback:initiated', {
      reason,
      version: this.config.version,
      previousVersion: await this.rollbackManager.getPreviousVersion(),
    });

    const rollbackStartTime = Date.now();
    const success = await this.rollbackManager.rollback();

    this.launchResult.rollbackInfo = {
      triggeredAt: new Date(rollbackStartTime),
      reason,
      previousVersion: await this.rollbackManager.getPreviousVersion(),
      duration: Date.now() - rollbackStartTime,
      success,
    };

    if (!success) {
      throw new Error(`Rollback failed: ${reason}`);
    }

    await this.notificationService.notify('rollback:completed', this.launchResult.rollbackInfo);
  }

  /**
   * Abort the launch sequence
   */
  async abort(): Promise<void> {
    this.abortController.abort();
    this.launchStatus = LaunchStatus.FAILED;
    
    await this.notificationService.notify('launch:aborted', {
      phase: this.currentPhase,
      version: this.config.version,
    });

    // Trigger rollback if deployment has started
    if (this.currentPhase !== LaunchPhase.PRE_FLIGHT) {
      await this.initiateRollback('Launch aborted by user');
    }
  }

  /**
   * Get pre-flight checks
   */
  private getPreFlightChecks(): PreFlightCheck[] {
    return [
      {
        name: 'Database connectivity',
        description: 'Verify database connections are healthy',
        validator: async () => this.validationEngine.checkDatabaseConnectivity(),
        required: true,
        timeout: 10000,
      },
      {
        name: 'Service dependencies',
        description: 'Verify all service dependencies are available',
        validator: async () => this.validationEngine.checkServiceDependencies(),
        required: true,
        timeout: 15000,
      },
      {
        name: 'Resource availability',
        description: 'Verify sufficient resources are available',
        validator: async () => this.validationEngine.checkResourceAvailability(),
        required: true,
        timeout: 5000,
      },
      {
        name: 'Configuration validation',
        description: 'Validate all configurations',
        validator: async () => this.validationEngine.validateConfiguration(),
        required: true,
        timeout: 5000,
      },
      {
        name: 'Rollback readiness',
        description: 'Verify rollback mechanism is ready',
        validator: async () => this.rollbackManager.isReady(),
        required: true,
        timeout: 5000,
      },
    ];
  }

  /**
   * Handle launch failure
   */
  private async handleLaunchFailure(error: Error): Promise<void> {
    this.launchStatus = LaunchStatus.FAILED;
    this.launchResult.status = LaunchStatus.FAILED;
    this.launchResult.endTime = new Date();

    this.recordError(this.currentPhase, error, 'critical');

    await this.notificationService.notify('launch:failed', {
      phase: this.currentPhase,
      error: error.message,
      launchResult: this.launchResult,
    });

    // Attempt rollback
    if (this.currentPhase !== LaunchPhase.PRE_FLIGHT) {
      try {
        await this.initiateRollback(`Launch failed: ${error.message}`);
      } catch (rollbackError) {
        await this.notificationService.notify('rollback:failed', {
          originalError: error.message,
          rollbackError: (rollbackError as Error).message,
        });
      }
    }

    this.emit('launch:failed', this.launchResult);
  }

  /**
   * Record an error
   */
  private recordError(phase: LaunchPhase, error: Error, severity: 'low' | 'medium' | 'high' | 'critical'): void {
    const launchError: LaunchError = {
      phase,
      timestamp: new Date(),
      message: error.message,
      severity,
      component: this.constructor.name,
      stackTrace: error.stack,
    };

    this.launchResult.errors.push(launchError);
    this.emit('error:recorded', launchError);
  }

  /**
   * Initialize metrics
   */
  private initializeMetrics(): LaunchMetrics {
    return {
      deploymentDuration: 0,
      validationDuration: 0,
      totalDuration: 0,
      successRate: 0,
      errorRate: 0,
      rollbackRate: 0,
      affectedUsers: 0,
      regionMetrics: new Map(),
    };
  }

  /**
   * Generate unique launch ID
   */
  private generateLaunchId(): string {
    return `launch-${this.config.version}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Setup event listeners
   */
  private setupEventListeners(): void {
    this.on('threshold:breached', async (data) => {
      await this.notificationService.notify('threshold:breached', data);
    });

    this.on('error:recorded', async (error) => {
      if (error.severity === 'critical') {
        await this.notificationService.notify('critical:error', error);
      }
    });
  }
}
