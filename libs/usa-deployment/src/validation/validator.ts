/**
 * Deployment Validator
 * 
 * Validates deployments before, during, and after execution
 * 
 * @module usa-deployment/validation/validator
 * @version 1.0.0
 */

import * as k8s from '@kubernetes/client-node';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';
import { IValidator } from '@forge/usa-interfaces';
import { ValidationResult } from './types';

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

/**
 * Deployment Validator Implementation
 */
export class DeploymentValidator implements IValidator {
  private logger: Logger;
  private k8sClient: k8s.AppsV1Api;
  private errors: string[] = [];

  constructor(k8sClient: k8s.AppsV1Api) {
    this.logger = createLogger('DeploymentValidator');
    this.k8sClient = k8sClient;
  }

  /**
   * Validate before deployment
   */
  async validatePreDeployment(config: DeploymentConfig): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate namespace exists
    try {
      const kc = new k8s.KubeConfig();
      kc.loadFromDefault();
      const coreClient = kc.makeApiClient(k8s.CoreV1Api);
      
      await coreClient.readNamespace(config.namespace);
    } catch (error: any) {
      if (error.response?.statusCode === 404) {
        errors.push(`Namespace '${config.namespace}' does not exist`);
      }
    }

    // Validate image format
    if (!this.isValidImageFormat(config.image)) {
      errors.push(`Invalid image format: ${config.image}`);
    }

    // Validate version format
    if (!this.isValidVersionFormat(config.version)) {
      warnings.push(`Non-standard version format: ${config.version}`);
    }

    // Validate replica count
    if (config.replicas < 1) {
      errors.push(`Invalid replica count: ${config.replicas}`);
    } else if (config.replicas > 100) {
      warnings.push(`High replica count: ${config.replicas}`);
    }

    // Validate resources
    if (config.resources) {
      const resourceValidation = this.validateResources(config.resources);
      errors.push(...resourceValidation.errors);
      warnings.push(...resourceValidation.warnings);
    }

    // Check for conflicting deployments
    const conflictCheck = await this.checkForConflicts(config);
    if (!conflictCheck.valid) {
      errors.push(...conflictCheck.errors);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate after deployment
   */
  async validatePostDeployment(config: DeploymentConfig): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Check deployment exists
      const { body: deployment } = await this.k8sClient.readNamespacedDeployment(
        config.name,
        config.namespace
      );

      // Validate deployment status
      const status = deployment.status;
      
      if (!status) {
        errors.push('Deployment has no status');
      } else {
        // Check replica status
        if (status.replicas !== config.replicas) {
          warnings.push(
            `Replica mismatch: expected ${config.replicas}, got ${status.replicas}`
          );
        }

        if (status.unavailableReplicas && status.unavailableReplicas > 0) {
          errors.push(`${status.unavailableReplicas} replicas are unavailable`);
        }

        // Check conditions
        if (status.conditions) {
          for (const condition of status.conditions) {
            if (condition.type === 'Progressing' && condition.status === 'False') {
              if (condition.reason === 'ProgressDeadlineExceeded') {
                errors.push('Deployment progress deadline exceeded');
              }
            }
            
            if (condition.type === 'Available' && condition.status === 'False') {
              warnings.push('Deployment is not available');
            }
          }
        }
      }

      // Validate labels
      if (!deployment.metadata?.labels?.version) {
        warnings.push('Deployment missing version label');
      }

      // Validate pod template
      const podTemplate = deployment.spec?.template;
      if (!podTemplate) {
        errors.push('Deployment has no pod template');
      } else {
        // Check containers
        const containers = podTemplate.spec?.containers || [];
        if (containers.length === 0) {
          errors.push('No containers defined in pod template');
        }

        for (const container of containers) {
          // Check image
          if (!container.image) {
            errors.push(`Container ${container.name} has no image`);
          }

          // Check probes
          if (!container.livenessProbe) {
            warnings.push(`Container ${container.name} has no liveness probe`);
          }
          if (!container.readinessProbe) {
            warnings.push(`Container ${container.name} has no readiness probe`);
          }

          // Check resources
          if (!container.resources?.limits) {
            warnings.push(`Container ${container.name} has no resource limits`);
          }
          if (!container.resources?.requests) {
            warnings.push(`Container ${container.name} has no resource requests`);
          }
        }
      }
    } catch (error: any) {
      if (error.response?.statusCode === 404) {
        errors.push('Deployment not found after creation');
      } else {
        errors.push(`Validation error: ${error.message}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate image format
   */
  private isValidImageFormat(image: string): boolean {
    // Basic image format validation
    const imageRegex = /^[a-z0-9]+(?:[._-][a-z0-9]+)*(?:\/[a-z0-9]+(?:[._-][a-z0-9]+)*)*(?::[a-z0-9]+(?:[._-][a-z0-9]+)*)?$/i;
    return imageRegex.test(image);
  }

  /**
   * Validate version format
   */
  private isValidVersionFormat(version: string): boolean {
    // Semantic versioning format
    const semverRegex = /^v?\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?(\+[a-zA-Z0-9.-]+)?$/;
    return semverRegex.test(version);
  }

  /**
   * Validate resource specifications
   */
  private validateResources(resources: any): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Parse and validate CPU
    if (resources.cpu) {
      if (!this.isValidResourceQuantity(resources.cpu.request)) {
        errors.push(`Invalid CPU request: ${resources.cpu.request}`);
      }
      if (!this.isValidResourceQuantity(resources.cpu.limit)) {
        errors.push(`Invalid CPU limit: ${resources.cpu.limit}`);
      }

      // Check if limit is less than request
      const request = this.parseResourceQuantity(resources.cpu.request);
      const limit = this.parseResourceQuantity(resources.cpu.limit);
      if (limit < request) {
        errors.push('CPU limit is less than request');
      }
    }

    // Parse and validate memory
    if (resources.memory) {
      if (!this.isValidResourceQuantity(resources.memory.request)) {
        errors.push(`Invalid memory request: ${resources.memory.request}`);
      }
      if (!this.isValidResourceQuantity(resources.memory.limit)) {
        errors.push(`Invalid memory limit: ${resources.memory.limit}`);
      }

      // Check if limit is less than request
      const request = this.parseResourceQuantity(resources.memory.request);
      const limit = this.parseResourceQuantity(resources.memory.limit);
      if (limit < request) {
        errors.push('Memory limit is less than request');
      }
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  /**
   * Check if resource quantity is valid
   */
  private isValidResourceQuantity(quantity: string): boolean {
    const quantityRegex = /^\d+(\.\d+)?([EPTGMK]i?)?$/;
    return quantityRegex.test(quantity);
  }

  /**
   * Parse resource quantity to bytes
   */
  private parseResourceQuantity(quantity: string): number {
    const match = quantity.match(/^(\d+(?:\.\d+)?)([EPTGMK]i?)?$/);
    if (!match) return 0;

    const value = parseFloat(match[1]);
    const unit = match[2] || '';

    const multipliers: Record<string, number> = {
      '': 1,
      'K': 1000,
      'Ki': 1024,
      'M': 1000000,
      'Mi': 1048576,
      'G': 1000000000,
      'Gi': 1073741824,
      'T': 1000000000000,
      'Ti': 1099511627776
    };

    return value * (multipliers[unit] || 1);
  }

  /**
   * Check for deployment conflicts
   */
  private async checkForConflicts(config: DeploymentConfig): Promise<ValidationResult> {
    const errors: string[] = [];

    try {
      // Check if deployment already exists
      await this.k8sClient.readNamespacedDeployment(config.name, config.namespace);
      
      // Deployment exists, check if it's safe to update
      // For blue-green and canary, this might be expected
      if (config.strategy === 'recreate') {
        errors.push(`Deployment ${config.name} already exists`);
      }
    } catch (error: any) {
      if (error.response?.statusCode !== 404) {
        errors.push(`Error checking for conflicts: ${error.message}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings: []
    };
  }

  /**
   * Validate rollback capability
   */
  async validateRollback(namespace: string, name: string): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Get replica sets
      const { body: replicaSets } = await this.k8sClient.listNamespacedReplicaSet(
        namespace,
        undefined,
        undefined,
        undefined,
        undefined,
        `app=${name}`
      );

      if (replicaSets.items.length < 2) {
        errors.push('No previous version available for rollback');
      }

      // Check if previous version is healthy
      if (replicaSets.items.length >= 2) {
        const sortedRS = replicaSets.items.sort((a, b) => {
          const revA = parseInt(
            a.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0'
          );
          const revB = parseInt(
            b.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0'
          );
          return revB - revA;
        });

        const previousRS = sortedRS[1];
        if (previousRS.status?.replicas === 0) {
          warnings.push('Previous version has no replicas');
        }
      }
    } catch (error) {
      errors.push(`Failed to validate rollback capability: ${error}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Interface implementation: validate data
   */
  async validate(data: any, schema?: any): Promise<boolean> {
    this.errors = [];
    if (!data) {
      this.errors.push('Data is required');
      return false;
    }

    // Basic validation
    if (data.name && data.namespace && data.image && data.version) {
      return true;
    }

    this.errors.push('Missing required fields: name, namespace, image, or version');
    return false;
  }

  /**
   * Interface implementation: get errors
   */
  getErrors(): string[] {
    return [...this.errors];
  }

  /**
   * Interface implementation: clear errors
   */
  clearErrors(): void {
    this.errors = [];
  }
}

export default DeploymentValidator;