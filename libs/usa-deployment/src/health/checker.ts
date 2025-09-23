/**
 * Health Checker
 * 
 * Monitors and validates deployment health
 * 
 * @module usa-deployment/health/checker
 * @version 1.0.0
 */

import * as k8s from '@kubernetes/client-node';
import axios from 'axios';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';

export interface HealthCheckResult {
  healthy: boolean;
  readyPods: number;
  totalPods: number;
  checks: HealthCheckDetail[];
  message?: string;
  duration: number;
}

export interface HealthCheckDetail {
  podName: string;
  ready: boolean;
  status: string;
  restarts: number;
  age: number;
  conditions: any[];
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

/**
 * Health Checker Implementation
 */
export class HealthChecker {
  private logger: Logger;
  private coreClient: k8s.CoreV1Api;

  constructor(coreClient: k8s.CoreV1Api) {
    this.logger = createLogger('HealthChecker');
    this.coreClient = coreClient;
  }

  /**
   * Wait for pods to be healthy
   */
  async waitForHealthy(
    namespace: string,
    appName: string,
    expectedReplicas: number,
    config?: HealthCheckConfig
  ): Promise<HealthCheckResult> {
    const startTime = Date.now();
    const maxWaitTime = 300000; // 5 minutes
    const checkInterval = 5000; // 5 seconds
    
    this.logger.info(`Waiting for ${expectedReplicas} healthy pods for ${appName}`);
    
    while (Date.now() - startTime < maxWaitTime) {
      const result = await this.checkHealth(namespace, appName);
      
      if (result.healthy && result.readyPods >= expectedReplicas) {
        result.duration = Date.now() - startTime;
        this.logger.info(`All pods healthy: ${result.readyPods}/${expectedReplicas}`);
        return result;
      }
      
      this.logger.info(
        `Health check in progress: ${result.readyPods}/${expectedReplicas} pods ready`
      );
      
      await new Promise(resolve => setTimeout(resolve, checkInterval));
    }
    
    return {
      healthy: false,
      readyPods: 0,
      totalPods: expectedReplicas,
      checks: [],
      message: `Timeout waiting for healthy pods after ${maxWaitTime}ms`,
      duration: Date.now() - startTime
    };
  }

  /**
   * Check current health status
   */
  async checkHealth(namespace: string, appName: string): Promise<HealthCheckResult> {
    try {
      // Get pods for the application
      const { body: pods } = await this.coreClient.listNamespacedPod(
        namespace,
        undefined,
        undefined,
        undefined,
        undefined,
        `app=${appName}`
      );
      
      const checks: HealthCheckDetail[] = [];
      let readyPods = 0;
      
      for (const pod of pods.items) {
        const podName = pod.metadata?.name || 'unknown';
        const status = pod.status;
        
        // Check if pod is ready
        const isReady = status?.conditions?.find(c => c.type === 'Ready')?.status === 'True';
        if (isReady) readyPods++;
        
        // Calculate pod age
        const creationTime = pod.metadata?.creationTimestamp;
        const age = creationTime ? Date.now() - new Date(creationTime).getTime() : 0;
        
        // Count container restarts
        const restarts = status?.containerStatuses?.reduce(
          (sum, cs) => sum + (cs.restartCount || 0),
          0
        ) || 0;
        
        checks.push({
          podName,
          ready: isReady,
          status: status?.phase || 'Unknown',
          restarts,
          age,
          conditions: status?.conditions || []
        });
      }
      
      const healthy = readyPods === pods.items.length && pods.items.length > 0;
      
      return {
        healthy,
        readyPods,
        totalPods: pods.items.length,
        checks,
        duration: 0
      };
    } catch (error) {
      this.logger.error(`Health check failed: ${error}`);
      return {
        healthy: false,
        readyPods: 0,
        totalPods: 0,
        checks: [],
        message: `Health check error: ${error}`,
        duration: 0
      };
    }
  }

  /**
   * Perform HTTP health check
   */
  async performHttpHealthCheck(
    endpoint: string,
    config: HealthCheckConfig
  ): Promise<boolean> {
    try {
      const response = await axios.get(endpoint, {
        timeout: config.timeoutSeconds * 1000,
        validateStatus: status => status >= 200 && status < 400
      });
      
      return response.status >= 200 && response.status < 300;
    } catch (error) {
      this.logger.warn(`HTTP health check failed for ${endpoint}: ${error}`);
      return false;
    }
  }

  /**
   * Check service endpoints
   */
  async checkServiceEndpoints(
    namespace: string,
    serviceName: string
  ): Promise<{ available: boolean; endpoints: number }> {
    try {
      const { body: endpoints } = await this.coreClient.readNamespacedEndpoints(
        serviceName,
        namespace
      );
      
      const endpointCount = endpoints.subsets?.reduce(
        (sum, subset) => sum + (subset.addresses?.length || 0),
        0
      ) || 0;
      
      return {
        available: endpointCount > 0,
        endpoints: endpointCount
      };
    } catch (error) {
      this.logger.warn(`Failed to check endpoints for ${serviceName}: ${error}`);
      return {
        available: false,
        endpoints: 0
      };
    }
  }

  /**
   * Monitor pod events
   */
  async monitorPodEvents(
    namespace: string,
    appName: string,
    duration: number
  ): Promise<any[]> {
    const events: any[] = [];
    const startTime = Date.now();
    
    while (Date.now() - startTime < duration) {
      try {
        const { body: eventList } = await this.coreClient.listNamespacedEvent(
          namespace,
          undefined,
          undefined,
          undefined,
          `involvedObject.name=${appName}`
        );
        
        // Filter recent events
        const recentEvents = eventList.items.filter(event => {
          const eventTime = event.firstTimestamp || event.eventTime;
          if (!eventTime) return false;
          
          const eventAge = Date.now() - new Date(eventTime).getTime();
          return eventAge < duration;
        });
        
        events.push(...recentEvents);
      } catch (error) {
        this.logger.warn(`Failed to fetch events: ${error}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
    
    return events;
  }

  /**
   * Validate pod resources
   */
  async validatePodResources(
    namespace: string,
    appName: string
  ): Promise<{ valid: boolean; issues: string[] }> {
    const issues: string[] = [];
    
    try {
      const { body: pods } = await this.coreClient.listNamespacedPod(
        namespace,
        undefined,
        undefined,
        undefined,
        undefined,
        `app=${appName}`
      );
      
      for (const pod of pods.items) {
        const status = pod.status;
        
        // Check for pending pods
        if (status?.phase === 'Pending') {
          const reason = status.conditions?.find(c => c.type === 'PodScheduled')?.reason;
          issues.push(`Pod ${pod.metadata?.name} is pending: ${reason}`);
        }
        
        // Check for container issues
        for (const containerStatus of status?.containerStatuses || []) {
          if (containerStatus.state?.waiting) {
            issues.push(
              `Container ${containerStatus.name} is waiting: ${containerStatus.state.waiting.reason}`
            );
          }
          
          if (containerStatus.state?.terminated && containerStatus.state.terminated.exitCode !== 0) {
            issues.push(
              `Container ${containerStatus.name} terminated with exit code ${containerStatus.state.terminated.exitCode}`
            );
          }
          
          if (containerStatus.restartCount > 5) {
            issues.push(
              `Container ${containerStatus.name} has restarted ${containerStatus.restartCount} times`
            );
          }
        }
        
        // Check resource limits
        for (const container of pod.spec?.containers || []) {
          if (!container.resources?.limits) {
            issues.push(`Container ${container.name} has no resource limits`);
          }
          if (!container.resources?.requests) {
            issues.push(`Container ${container.name} has no resource requests`);
          }
        }
      }
    } catch (error) {
      issues.push(`Failed to validate resources: ${error}`);
    }
    
    return {
      valid: issues.length === 0,
      issues
    };
  }
}

export default HealthChecker;