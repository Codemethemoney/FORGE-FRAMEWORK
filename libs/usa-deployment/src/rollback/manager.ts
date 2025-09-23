/**
 * Rollback Manager
 * 
 * Manages deployment rollbacks with history tracking
 * 
 * @module usa-deployment/rollback/manager
 * @version 1.0.0
 */

import * as k8s from '@kubernetes/client-node';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';

export interface RollbackConfig {
  enabled: boolean;
  maxRetries: number;
  onFailureThreshold: number;
  automaticRollback: boolean;
  preserveData: boolean;
}

export interface RollbackHistory {
  deploymentId: string;
  timestamp: Date;
  fromVersion: string;
  toVersion: string;
  reason: string;
  success: boolean;
  duration: number;
}

/**
 * Rollback Manager Implementation
 */
export class RollbackManager {
  private logger: Logger;
  private k8sClient: k8s.AppsV1Api;
  private history: Map<string, RollbackHistory[]>;
  private activeRollbacks: Set<string>;

  constructor(k8sClient: k8s.AppsV1Api) {
    this.logger = createLogger('RollbackManager');
    this.k8sClient = k8sClient;
    this.history = new Map();
    this.activeRollbacks = new Set();
  }

  /**
   * Perform rollback
   */
  async rollback(deploymentId: string, reason: string = 'Manual rollback'): Promise<void> {
    if (this.activeRollbacks.has(deploymentId)) {
      throw new Error(`Rollback already in progress for ${deploymentId}`);
    }

    this.activeRollbacks.add(deploymentId);
    const startTime = Date.now();

    try {
      this.logger.info(`Starting rollback for ${deploymentId}: ${reason}`);

      // Parse deployment ID to get namespace and name
      const { namespace, name } = this.parseDeploymentId(deploymentId);

      // Get current deployment
      const { body: deployment } = await this.k8sClient.readNamespacedDeployment(name, namespace);
      const currentVersion = deployment.metadata?.labels?.version || 'unknown';

      // Get rollback target
      const targetRevision = await this.getRollbackTarget(namespace, name);
      
      // Perform rollback
      await this.performRollback(namespace, name, targetRevision);

      // Record history
      const historyEntry: RollbackHistory = {
        deploymentId,
        timestamp: new Date(),
        fromVersion: currentVersion,
        toVersion: targetRevision.version,
        reason,
        success: true,
        duration: Date.now() - startTime
      };

      this.recordHistory(deploymentId, historyEntry);
      this.logger.info(`Rollback completed for ${deploymentId}`);
    } catch (error) {
      const historyEntry: RollbackHistory = {
        deploymentId,
        timestamp: new Date(),
        fromVersion: 'unknown',
        toVersion: 'unknown',
        reason,
        success: false,
        duration: Date.now() - startTime
      };

      this.recordHistory(deploymentId, historyEntry);
      this.logger.error(`Rollback failed for ${deploymentId}: ${error}`);
      throw error;
    } finally {
      this.activeRollbacks.delete(deploymentId);
    }
  }

  /**
   * Get rollback target
   */
  private async getRollbackTarget(
    namespace: string,
    name: string
  ): Promise<{ revision: number; version: string }> {
    // Get replica sets for the deployment
    const { body: replicaSets } = await this.k8sClient.listNamespacedReplicaSet(
      namespace,
      undefined,
      undefined,
      undefined,
      undefined,
      `app=${name}`
    );

    if (replicaSets.items.length < 2) {
      throw new Error('No previous version available for rollback');
    }

    // Sort by revision number
    const sortedRS = replicaSets.items.sort((a, b) => {
      const revA = parseInt(a.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0');
      const revB = parseInt(b.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0');
      return revB - revA;
    });

    const targetRS = sortedRS[1]; // Previous revision
    const revision = parseInt(
      targetRS.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0'
    );
    const version = targetRS.metadata?.labels?.version || 'unknown';

    return { revision, version };
  }

  /**
   * Perform the actual rollback
   */
  private async performRollback(
    namespace: string,
    name: string,
    target: { revision: number; version: string }
  ): Promise<void> {
    // Use kubectl rollout undo equivalent
    const patch = {
      metadata: {
        annotations: {
          'deployment.forge.ai/rollback-to-revision': target.revision.toString(),
          'deployment.forge.ai/rollback-timestamp': new Date().toISOString()
        }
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

    // Trigger rollback by updating deployment
    await this.triggerRollback(namespace, name, target.revision);

    // Wait for rollback to complete
    await this.waitForRollbackComplete(namespace, name);
  }

  /**
   * Trigger deployment rollback
   */
  private async triggerRollback(
    namespace: string,
    name: string,
    targetRevision: number
  ): Promise<void> {
    // Get the target replica set
    const { body: replicaSets } = await this.k8sClient.listNamespacedReplicaSet(
      namespace,
      undefined,
      undefined,
      undefined,
      undefined,
      `app=${name}`
    );

    const targetRS = replicaSets.items.find(rs =>
      parseInt(rs.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0') === targetRevision
    );

    if (!targetRS) {
      throw new Error(`Target revision ${targetRevision} not found`);
    }

    // Update deployment with target template
    const { body: deployment } = await this.k8sClient.readNamespacedDeployment(name, namespace);
    deployment.spec!.template = targetRS.spec!.template;

    await this.k8sClient.replaceNamespacedDeployment(name, namespace, deployment);
  }

  /**
   * Wait for rollback to complete
   */
  private async waitForRollbackComplete(
    namespace: string,
    name: string,
    timeoutMs: number = 300000
  ): Promise<void> {
    const startTime = Date.now();
    const checkInterval = 5000;

    while (Date.now() - startTime < timeoutMs) {
      const { body: deployment } = await this.k8sClient.readNamespacedDeploymentStatus(
        name,
        namespace
      );

      const status = deployment.status;
      if (status?.conditions) {
        const progressingCondition = status.conditions.find(c => c.type === 'Progressing');
        
        if (progressingCondition?.status === 'True' &&
            progressingCondition?.reason === 'NewReplicaSetAvailable' &&
            status.updatedReplicas === deployment.spec?.replicas &&
            status.readyReplicas === deployment.spec?.replicas) {
          return;
        }
      }

      await new Promise(resolve => setTimeout(resolve, checkInterval));
    }

    throw new Error('Rollback timeout');
  }

  /**
   * Parse deployment ID
   */
  private parseDeploymentId(deploymentId: string): { namespace: string; name: string } {
    // Format: name-version-timestamp-random
    const parts = deploymentId.split('-');
    if (parts.length < 4) {
      throw new Error(`Invalid deployment ID: ${deploymentId}`);
    }

    // For now, extract name from the ID
    // In a real implementation, this would be stored in a database
    return {
      namespace: 'default', // This should be stored with the deployment
      name: parts[0]
    };
  }

  /**
   * Record rollback history
   */
  private recordHistory(deploymentId: string, entry: RollbackHistory): void {
    if (!this.history.has(deploymentId)) {
      this.history.set(deploymentId, []);
    }
    this.history.get(deploymentId)!.push(entry);
  }

  /**
   * Get rollback history
   */
  getHistory(deploymentId: string): RollbackHistory[] {
    return this.history.get(deploymentId) || [];
  }

  /**
   * Check if rollback is possible
   */
  async canRollback(namespace: string, name: string): Promise<boolean> {
    try {
      const { body: replicaSets } = await this.k8sClient.listNamespacedReplicaSet(
        namespace,
        undefined,
        undefined,
        undefined,
        undefined,
        `app=${name}`
      );

      return replicaSets.items.length >= 2;
    } catch (error) {
      return false;
    }
  }
}

export default RollbackManager;