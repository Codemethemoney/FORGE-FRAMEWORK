/**
 * Validation Types
 * 
 * Type definitions for deployment validation
 * 
 * @module usa-deployment/validation/types
 * @version 1.0.0
 */

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface ValidationRule {
  name: string;
  description: string;
  severity: 'error' | 'warning';
  validate: (config: any) => boolean | Promise<boolean>;
  message: string;
}

export interface ValidationContext {
  namespace: string;
  environment: string;
  strategy: string;
  metadata?: Record<string, any>;
}

export interface ResourceValidation {
  cpu: {
    request: boolean;
    limit: boolean;
  };
  memory: {
    request: boolean;
    limit: boolean;
  };
}

export interface SecurityValidation {
  runAsNonRoot: boolean;
  readOnlyRootFilesystem: boolean;
  capabilities: boolean;
  seccompProfile: boolean;
}

export interface NetworkValidation {
  networkPolicies: boolean;
  serviceMesh: boolean;
  tls: boolean;
}

export interface ComplianceValidation {
  labels: boolean;
  annotations: boolean;
  resources: boolean;
  security: boolean;
  network: boolean;
}