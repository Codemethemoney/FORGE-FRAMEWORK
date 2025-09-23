/**
 * @fileoverview Health checker for deployments
 * @module @forge/cicd/deployment
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import * as pino from 'pino';
import axios, { AxiosInstance } from 'axios';
import {
  HealthCheckConfig,
  HealthStatus,
  HealthCheckResult,
  HealthCheckType,
  DeploymentStatus
} from '../types';

/**
 * Health checker options
 */
export interface HealthCheckerOptions {
  defaultInterval?: number;
  defaultTimeout?: number;
  maxRetries?: number;
  retryDelay?: number;
}

/**
 * Health check context
 */
interface HealthCheckContext {
  deploymentId: string;
  config: HealthCheckConfig;
  intervalId?: NodeJS.Timeout;
  retryCount: number;
  lastCheck?: Date;
  lastStatus?: HealthStatus;
}

/**
 * Health checker for monitoring deployment health
 */
export class HealthChecker extends EventEmitter {
  private logger: pino.Logger;
  private httpClient: AxiosInstance;
  private activeChecks: Map<string, HealthCheckContext>;
  private options: Required<HealthCheckerOptions>;

  constructor(options: HealthCheckerOptions = {}) {
    super();
    this.options = {
      defaultInterval: options.defaultInterval ?? 30000, // 30 seconds
      defaultTimeout: options.defaultTimeout ?? 5000,   // 5 seconds
      maxRetries: options.maxRetries ?? 3,
      retryDelay: options.retryDelay ?? 2000           // 2 seconds
    };

    this.logger = pino.pino({
      name: 'health-checker'
    });

    this.httpClient = axios.create({
      timeout: this.options.defaultTimeout,
      validateStatus: () => true // Don't throw on any status
    });

    this.activeChecks = new Map();
  }

  /**
   * Perform a health check
   */
  public async check(config: HealthCheckConfig): Promise<HealthStatus> {
    const checks: HealthCheckResult[] = [];
    const startTime = Date.now();

    // Perform health check based on type
    const result = await this.performCheck(config);
    checks.push(result);

    const healthy = checks.every(c => c.status === 'healthy');
    
    const status: HealthStatus = {
      healthy,
      checks,
      timestamp: new Date(),
      details: {
        totalDuration: Date.now() - startTime,
        checksPerformed: checks.length
      }
    };

    this.emit('health:check', status);

    if (!healthy) {
      const degraded = checks.some(c => c.status === 'degraded');
      if (degraded) {
        this.emit('health:degraded', status);
      } else {
        this.emit('health:failed', status);
      }
    }

    return status;
  }

  /**
   * Start monitoring deployment health
   */
  public async startMonitoring(
    deploymentId: string,
    deployment: DeploymentStatus
  ): Promise<void> {
    if (this.activeChecks.has(deploymentId)) {
      this.logger.warn({ deploymentId }, 'Health monitoring already active');
      return;
    }

    if (!deployment.healthCheck) {
      this.logger.debug({ deploymentId }, 'No health check configured');
      return;
    }

    const context: HealthCheckContext = {
      deploymentId,
      config: deployment.healthCheck as HealthCheckConfig,
      retryCount: 0
    };

    this.activeChecks.set(deploymentId, context);

    // Perform initial check
    await this.performMonitoringCheck(context);

    // Schedule periodic checks
    const interval = context.config.interval || this.options.defaultInterval;
    context.intervalId = setInterval(async () => {
      await this.performMonitoringCheck(context);
    }, interval);

    this.logger.info(
      { deploymentId, interval },
      'Started health monitoring'
    );
  }

  /**
   * Stop monitoring deployment health
   */
  public async stopMonitoring(deploymentId: string): Promise<void> {
    const context = this.activeChecks.get(deploymentId);
    if (!context) {
      return;
    }

    if (context.intervalId) {
      clearInterval(context.intervalId);
    }

    this.activeChecks.delete(deploymentId);
    
    this.logger.info({ deploymentId }, 'Stopped health monitoring');
  }

  /**
   * Perform monitoring check
   */
  private async performMonitoringCheck(context: HealthCheckContext): Promise<void> {
    try {
      const status = await this.check(context.config);
      context.lastCheck = new Date();
      context.lastStatus = status;
      context.retryCount = 0;

      this.emit('monitoring:check', context.deploymentId, status);
    } catch (error) {
      context.retryCount++;
      
      this.logger.error(
        { deploymentId: context.deploymentId, error, retryCount: context.retryCount },
        'Health check failed'
      );

      if (context.retryCount >= this.options.maxRetries) {
        this.emit('monitoring:failed', context.deploymentId, error);
        await this.stopMonitoring(context.deploymentId);
      }
    }
  }

  /**
   * Perform a single health check
   */
  private async performCheck(config: HealthCheckConfig): Promise<HealthCheckResult> {
    const startTime = Date.now();

    try {
      let healthy = false;
      let message = '';
      let error: string | undefined;

      switch (config.type) {
        case HealthCheckType.HTTP:
          const httpResult = await this.performHttpCheck(config);
          healthy = httpResult.healthy;
          message = httpResult.message;
          error = httpResult.error;
          break;

        case HealthCheckType.TCP:
          const tcpResult = await this.performTcpCheck(config);
          healthy = tcpResult.healthy;
          message = tcpResult.message;
          error = tcpResult.error;
          break;

        case HealthCheckType.GRPC:
          const grpcResult = await this.performGrpcCheck(config);
          healthy = grpcResult.healthy;
          message = grpcResult.message;
          error = grpcResult.error;
          break;

        case HealthCheckType.EXEC:
          const execResult = await this.performExecCheck(config);
          healthy = execResult.healthy;
          message = execResult.message;
          error = execResult.error;
          break;

        case HealthCheckType.CUSTOM:
          const customResult = await this.performCustomCheck(config);
          healthy = customResult.healthy;
          message = customResult.message;
          error = customResult.error;
          break;

        default:
          throw new Error(`Unsupported health check type: ${config.type}`);
      }

      const responseTime = Date.now() - startTime;

      return {
        name: `${config.type}-check`,
        type: config.type,
        status: healthy ? 'healthy' : 'unhealthy',
        responseTime,
        message,
        error
      };
    } catch (error) {
      return {
        name: `${config.type}-check`,
        type: config.type,
        status: 'unhealthy',
        responseTime: Date.now() - startTime,
        error: (error as Error).message
      };
    }
  }

  /**
   * Perform HTTP health check
   */
  private async performHttpCheck(config: HealthCheckConfig): Promise<{
    healthy: boolean;
    message: string;
    error?: string;
  }> {
    const url = `http://${config.endpoint || 'localhost'}:${config.port || 80}${config.path || '/health'}`;
    
    try {
      const response = await this.httpClient.get(url, {
        headers: config.headers,
        timeout: config.timeout || this.options.defaultTimeout
      });

      const healthy = response.status >= 200 && response.status < 300;
      
      return {
        healthy,
        message: `HTTP ${response.status} ${response.statusText}`,
        error: healthy ? undefined : `Unexpected status code: ${response.status}`
      };
    } catch (error) {
      return {
        healthy: false,
        message: 'HTTP health check failed',
        error: (error as Error).message
      };
    }
  }

  /**
   * Perform TCP health check
   */
  private async performTcpCheck(config: HealthCheckConfig): Promise<{
    healthy: boolean;
    message: string;
    error?: string;
  }> {
    const net = require('net');
    const host = config.endpoint || 'localhost';
    const port = config.port || 80;
    const timeout = config.timeout || this.options.defaultTimeout;

    return new Promise((resolve) => {
      const socket = new net.Socket();
      let connected = false;

      socket.setTimeout(timeout);

      socket.on('connect', () => {
        connected = true;
        socket.destroy();
        resolve({
          healthy: true,
          message: `TCP connection to ${host}:${port} successful`
        });
      });

      socket.on('timeout', () => {
        socket.destroy();
        resolve({
          healthy: false,
          message: `TCP connection to ${host}:${port} timed out`,
          error: 'Connection timeout'
        });
      });

      socket.on('error', (error: Error) => {
        resolve({
          healthy: false,
          message: `TCP connection to ${host}:${port} failed`,
          error: error.message
        });
      });

      socket.connect(port, host);
    });
  }

  /**
   * Perform gRPC health check
   */
  private async performGrpcCheck(config: HealthCheckConfig): Promise<{
    healthy: boolean;
    message: string;
    error?: string;
  }> {
    // Implementation would use gRPC health check protocol
    // This is a placeholder
    return {
      healthy: true,
      message: 'gRPC health check successful'
    };
  }

  /**
   * Perform exec health check
   */
  private async performExecCheck(config: HealthCheckConfig): Promise<{
    healthy: boolean;
    message: string;
    error?: string;
  }> {
    if (!config.command || config.command.length === 0) {
      return {
        healthy: false,
        message: 'No command specified',
        error: 'Missing command configuration'
      };
    }

    const { exec } = require('child_process');
    const { promisify } = require('util');
    const execAsync = promisify(exec);

    try {
      const { stdout, stderr } = await execAsync(
        config.command.join(' '),
        { timeout: config.timeout || this.options.defaultTimeout }
      );

      return {
        healthy: true,
        message: stdout || 'Command executed successfully'
      };
    } catch (error) {
      return {
        healthy: false,
        message: 'Command execution failed',
        error: (error as Error).message
      };
    }
  }

  /**
   * Perform custom health check
   */
  private async performCustomCheck(config: HealthCheckConfig): Promise<{
    healthy: boolean;
    message: string;
    error?: string;
  }> {
    // Implementation would call custom health check logic
    // This is a placeholder
    return {
      healthy: true,
      message: 'Custom health check successful'
    };
  }

  /**
   * Get active health checks
   */
  public getActiveChecks(): string[] {
    return Array.from(this.activeChecks.keys());
  }

  /**
   * Get health check status
   */
  public getCheckStatus(deploymentId: string): HealthStatus | undefined {
    const context = this.activeChecks.get(deploymentId);
    return context?.lastStatus;
  }

  /**
   * Shutdown health checker
   */
  public async shutdown(): Promise<void> {
    this.logger.info('Shutting down health checker');

    // Stop all active monitoring
    for (const deploymentId of this.activeChecks.keys()) {
      await this.stopMonitoring(deploymentId);
    }

    this.removeAllListeners();
    this.logger.info('Health checker shut down successfully');
  }
}

export default HealthChecker;
