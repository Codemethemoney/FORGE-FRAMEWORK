/**
 * @fileoverview Automated triggers for rollback operations
 * @module @forge/usa-rollback/automated-triggers
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import axios from 'axios';
import { RollbackConfig, RollbackTrigger, StrategyCondition } from './types';

/**
 * Automated trigger options
 */
export interface AutomatedTriggersOptions {
  config: RollbackConfig;
  logger?: any;
}

/**
 * Trigger event interface
 */
export interface TriggerEvent {
  contractId: string;
  trigger: RollbackTrigger;
  targetVersion: string;
  reason: string;
  metrics: Record<string, any>;
  timestamp: number;
}

/**
 * Contract monitoring configuration
 */
export interface ContractMonitoringConfig {
  contractId: string;
  healthEndpoint?: string;
  metricsEndpoint?: string;
  errorThreshold?: number;
  responseTimeThreshold?: number;
  availabilityThreshold?: number;
  customChecks?: CustomCheck[];
  targetVersion?: string;
}

/**
 * Custom check interface
 */
export interface CustomCheck {
  name: string;
  type: 'HTTP' | 'SCRIPT' | 'METRIC';
  endpoint?: string;
  script?: string;
  metric?: string;
  condition: StrategyCondition;
  critical?: boolean;
}

/**
 * Manages automated rollback triggers
 */
export class AutomatedTriggers extends EventEmitter {
  private readonly config: RollbackConfig;
  private readonly logger: any;
  private readonly contracts: Map<string, ContractMonitoringConfig> = new Map();
  private readonly metrics: Map<string, any> = new Map();
  private monitoringIntervals: Map<string, NodeJS.Timeout> = new Map();
  private isMonitoring: boolean = false;

  constructor(options: AutomatedTriggersOptions) {
    super();
    
    this.config = options.config;
    this.logger = options.logger || console;
  }

  /**
   * Start automated monitoring
   */
  public async start(): Promise<void> {
    if (this.isMonitoring) {
      return;
    }
    
    this.isMonitoring = true;
    this.logger.info('Starting automated rollback monitoring');
    
    // Start monitoring for each registered contract
    for (const [contractId, config] of this.contracts.entries()) {
      await this.startContractMonitoring(contractId, config);
    }
  }

  /**
   * Stop automated monitoring
   */
  public async stop(): Promise<void> {
    this.isMonitoring = false;
    
    // Clear all monitoring intervals
    for (const [contractId, interval] of this.monitoringIntervals.entries()) {
      clearInterval(interval);
      this.monitoringIntervals.delete(contractId);
    }
    
    this.logger.info('Stopped automated rollback monitoring');
  }

  /**
   * Register a contract for monitoring
   */
  public async registerContract(
    contractId: string,
    config: ContractMonitoringConfig
  ): Promise<void> {
    this.contracts.set(contractId, {
      ...config,
      contractId
    });
    
    if (this.isMonitoring) {
      await this.startContractMonitoring(contractId, config);
    }
    
    this.logger.info(`Contract registered for automated monitoring: ${contractId}`);
  }

  /**
   * Unregister a contract from monitoring
   */
  public async unregisterContract(contractId: string): Promise<void> {
    this.contracts.delete(contractId);
    
    const interval = this.monitoringIntervals.get(contractId);
    if (interval) {
      clearInterval(interval);
      this.monitoringIntervals.delete(contractId);
    }
    
    this.logger.info(`Contract unregistered from monitoring: ${contractId}`);
  }

  /**
   * Check if rollback is needed
   */
  public async checkRollbackNeeded(contractId: string): Promise<TriggerEvent | null> {
    const config = this.contracts.get(contractId);
    if (!config) {
      return null;
    }
    
    const metrics = await this.collectMetrics(contractId, config);
    this.metrics.set(contractId, metrics);
    
    // Check health
    if (config.healthEndpoint) {
      const healthy = await this.checkHealth(config.healthEndpoint);
      if (!healthy) {
        return this.createTriggerEvent(
          contractId,
          RollbackTrigger.HEALTH_CHECK,
          'Health check failed',
          metrics,
          config.targetVersion
        );
      }
    }
    
    // Check error rate
    if (config.errorThreshold !== undefined) {
      if (metrics.errorRate > config.errorThreshold) {
        return this.createTriggerEvent(
          contractId,
          RollbackTrigger.CI_FAILURE,
          `Error rate ${metrics.errorRate}% exceeds threshold ${config.errorThreshold}%`,
          metrics,
          config.targetVersion
        );
      }
    }
    
    // Check response time
    if (config.responseTimeThreshold !== undefined) {
      if (metrics.responseTime > config.responseTimeThreshold) {
        return this.createTriggerEvent(
          contractId,
          RollbackTrigger.PERFORMANCE_DEGRADATION,
          `Response time ${metrics.responseTime}ms exceeds threshold ${config.responseTimeThreshold}ms`,
          metrics,
          config.targetVersion
        );
      }
    }
    
    // Check availability
    if (config.availabilityThreshold !== undefined) {
      if (metrics.availability < config.availabilityThreshold) {
        return this.createTriggerEvent(
          contractId,
          RollbackTrigger.HEALTH_CHECK,
          `Availability ${metrics.availability}% below threshold ${config.availabilityThreshold}%`,
          metrics,
          config.targetVersion
        );
      }
    }
    
    // Check custom conditions
    if (config.customChecks) {
      for (const check of config.customChecks) {
        const triggered = await this.evaluateCustomCheck(check, metrics);
        if (triggered && check.critical) {
          return this.createTriggerEvent(
            contractId,
            RollbackTrigger.CONTRACT_VIOLATION,
            `Custom check failed: ${check.name}`,
            metrics,
            config.targetVersion
          );
        }
      }
    }
    
    // Check strategy conditions
    for (const strategy of this.config.strategies) {
      if (strategy.enabled) {
        for (const condition of strategy.conditions) {
          if (this.evaluateCondition(condition, metrics)) {
            return this.createTriggerEvent(
              contractId,
              RollbackTrigger.AUTOMATED,
              `Strategy condition triggered: ${condition.metric} ${condition.operator} ${condition.threshold}`,
              metrics,
              config.targetVersion
            );
          }
        }
      }
    }
    
    return null;
  }

  /**
   * Force trigger a rollback
   */
  public async forceTrigger(
    contractId: string,
    reason: string
  ): Promise<void> {
    const config = this.contracts.get(contractId);
    if (!config) {
      throw new Error(`Contract not registered: ${contractId}`);
    }
    
    const metrics = await this.collectMetrics(contractId, config);
    const event = this.createTriggerEvent(
      contractId,
      RollbackTrigger.MANUAL,
      reason,
      metrics,
      config.targetVersion
    );
    
    this.emit('trigger', event);
    this.logger.info(`Forced rollback trigger for ${contractId}: ${reason}`);
  }

  /**
   * Get monitoring status
   */
  public getMonitoringStatus(): any {
    return {
      isMonitoring: this.isMonitoring,
      contractsMonitored: this.contracts.size,
      contracts: Array.from(this.contracts.keys()),
      activeIntervals: this.monitoringIntervals.size
    };
  }

  /**
   * Get contract metrics
   */
  public getContractMetrics(contractId: string): any {
    return this.metrics.get(contractId) || null;
  }

  /**
   * Start monitoring a specific contract
   */
  private async startContractMonitoring(
    contractId: string,
    config: ContractMonitoringConfig
  ): Promise<void> {
    // Clear existing interval if any
    const existingInterval = this.monitoringIntervals.get(contractId);
    if (existingInterval) {
      clearInterval(existingInterval);
    }
    
    // Set up monitoring interval
    const interval = setInterval(async () => {
      try {
        const trigger = await this.checkRollbackNeeded(contractId);
        if (trigger) {
          this.emit('trigger', trigger);
          
          // Stop monitoring this contract after trigger
          if (this.config.autoRollback) {
            this.unregisterContract(contractId);
          }
        }
      } catch (error) {
        this.logger.error(`Error monitoring contract ${contractId}:`, error);
      }
    }, this.config.healthCheckInterval || 30000);
    
    this.monitoringIntervals.set(contractId, interval);
    
    // Run initial check
    await this.checkRollbackNeeded(contractId);
  }

  /**
   * Collect metrics for a contract
   */
  private async collectMetrics(
    contractId: string,
    config: ContractMonitoringConfig
  ): Promise<any> {
    const metrics: any = {
      timestamp: Date.now(),
      contractId
    };
    
    // Collect health metrics
    if (config.healthEndpoint) {
      try {
        const startTime = Date.now();
        const response = await axios.get(config.healthEndpoint, {
          timeout: 5000,
          validateStatus: () => true
        });
        
        metrics.responseTime = Date.now() - startTime;
        metrics.healthStatus = response.status;
        metrics.healthy = response.status >= 200 && response.status < 300;
      } catch (error) {
        metrics.healthy = false;
        metrics.healthError = error instanceof Error ? error.message : 'Unknown error';
      }
    }
    
    // Collect metrics endpoint data
    if (config.metricsEndpoint) {
      try {
        const response = await axios.get(config.metricsEndpoint, {
          timeout: 5000
        });
        
        Object.assign(metrics, response.data);
      } catch (error) {
        this.logger.warn(`Failed to collect metrics from ${config.metricsEndpoint}:`, error);
      }
    }
    
    // Calculate derived metrics
    metrics.errorRate = metrics.errors ? (metrics.errors / metrics.requests) * 100 : 0;
    metrics.availability = metrics.uptime ? (metrics.uptime / metrics.totalTime) * 100 : 100;
    
    return metrics;
  }

  /**
   * Check health endpoint
   */
  private async checkHealth(endpoint: string): Promise<boolean> {
    try {
      const response = await axios.get(endpoint, {
        timeout: this.config.healthCheckTimeout || 5000,
        validateStatus: () => true
      });
      
      return response.status >= 200 && response.status < 300;
    } catch (error) {
      this.logger.warn(`Health check failed for ${endpoint}:`, error);
      return false;
    }
  }

  /**
   * Evaluate custom check
   */
  private async evaluateCustomCheck(
    check: CustomCheck,
    metrics: any
  ): Promise<boolean> {
    try {
      let value: any;
      
      switch (check.type) {
        case 'HTTP':
          if (check.endpoint) {
            const response = await axios.get(check.endpoint, {
              timeout: 5000,
              validateStatus: () => true
            });
            value = response.status;
          }
          break;
          
        case 'METRIC':
          value = metrics[check.metric || ''];
          break;
          
        case 'SCRIPT':
          // Script execution would go here
          value = 0;
          break;
      }
      
      return this.evaluateCondition(check.condition, { value });
    } catch (error) {
      this.logger.error(`Custom check ${check.name} failed:`, error);
      return check.critical || false;
    }
  }

  /**
   * Evaluate a condition
   */
  private evaluateCondition(
    condition: StrategyCondition,
    metrics: any
  ): boolean {
    const value = metrics[condition.metric] || metrics.value;
    
    if (value === undefined) {
      return false;
    }
    
    // Apply aggregation if specified
    let aggregatedValue = value;
    if (condition.aggregation && Array.isArray(value)) {
      switch (condition.aggregation) {
        case 'AVG':
          aggregatedValue = value.reduce((a, b) => a + b, 0) / value.length;
          break;
        case 'SUM':
          aggregatedValue = value.reduce((a, b) => a + b, 0);
          break;
        case 'MIN':
          aggregatedValue = Math.min(...value);
          break;
        case 'MAX':
          aggregatedValue = Math.max(...value);
          break;
        case 'COUNT':
          aggregatedValue = value.length;
          break;
      }
    }
    
    // Evaluate operator
    switch (condition.operator) {
      case 'GT':
        return aggregatedValue > condition.threshold;
      case 'GTE':
        return aggregatedValue >= condition.threshold;
      case 'LT':
        return aggregatedValue < condition.threshold;
      case 'LTE':
        return aggregatedValue <= condition.threshold;
      case 'EQ':
        return aggregatedValue === condition.threshold;
      case 'NEQ':
        return aggregatedValue !== condition.threshold;
      case 'IN':
        return Array.isArray(condition.threshold) && condition.threshold.includes(aggregatedValue);
      case 'NOT_IN':
        return Array.isArray(condition.threshold) && !condition.threshold.includes(aggregatedValue);
      default:
        return false;
    }
  }

  /**
   * Create trigger event
   */
  private createTriggerEvent(
    contractId: string,
    trigger: RollbackTrigger,
    reason: string,
    metrics: any,
    targetVersion?: string
  ): TriggerEvent {
    return {
      contractId,
      trigger,
      targetVersion: targetVersion || 'previous',
      reason,
      metrics,
      timestamp: Date.now()
    };
  }
}
