/**
 * @fileoverview Validation Patterns for B-MAD Templates
 * @module @forge/bmad-templates/patterns/validation
 */

import type { BMadTask, BMadResult } from '../../types';

/**
 * Validation result interface
 */
export interface ValidationResult {
  passed: boolean;
  confidence: number;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  suggestions: string[];
  metadata?: Record<string, any>;
}

/**
 * Validation error
 */
export interface ValidationError {
  code: string;
  message: string;
  severity: 'critical' | 'error';
  location?: string;
}

/**
 * Validation warning
 */
export interface ValidationWarning {
  code: string;
  message: string;
  severity: 'warning' | 'info';
  location?: string;
}

/**
 * Validation pattern interface
 */
export interface ValidationPattern {
  id: string;
  name: string;
  description: string;
  validate: (task: BMadTask, result?: BMadResult) => ValidationResult;
  applicability: (task: BMadTask) => boolean;
  priority?: number;
}

/**
 * Schema validation pattern
 * Validates against predefined schemas
 */
export class SchemaValidationPattern implements ValidationPattern {
  id = 'schema-validation';
  name = 'Schema Validation';
  description = 'Validate task/result against schema';
  priority = 1;
  
  private schemas: Map<string, any> = new Map();
  
  constructor() {
    this.registerDefaultSchemas();
  }
  
  applicability(task: BMadTask): boolean {
    return task.metadata?.schema !== undefined ||
           this.schemas.has(task.type);
  }
  
  validate(task: BMadTask, result?: BMadResult): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const suggestions: string[] = [];
    
    // Get appropriate schema
    const schema = this.getSchema(task);
    if (!schema) {
      return {
        passed: true,
        confidence: 0.5,
        errors,
        warnings: [{
          code: 'NO_SCHEMA',
          message: 'No schema found for validation',
          severity: 'info'
        }],
        suggestions
      };
    }
    
    // Validate task structure
    this.validateStructure(task, schema.task, errors, warnings);
    
    // Validate result if provided
    if (result && schema.result) {
      this.validateStructure(result, schema.result, errors, warnings);
    }
    
    // Generate suggestions
    if (errors.length > 0) {
      suggestions.push('Fix structural errors before proceeding');
    }
    
    return {
      passed: errors.length === 0,
      confidence: this.calculateConfidence(errors, warnings),
      errors,
      warnings,
      suggestions
    };
  }
  
  private registerDefaultSchemas(): void {
    // Task schemas
    this.schemas.set('atomic', {
      task: {
        required: ['id', 'name', 'type'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string', minLength: 1 },
          type: { type: 'string', enum: ['atomic'] },
          description: { type: 'string' }
        }
      },
      result: {
        required: ['taskId', 'success'],
        properties: {
          taskId: { type: 'string' },
          success: { type: 'boolean' },
          outputs: { type: 'array' }
        }
      }
    });
    
    this.schemas.set('composite', {
      task: {
        required: ['id', 'name', 'type'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string', minLength: 1 },
          type: { type: 'string', enum: ['composite'] },
          children: { type: 'array', minItems: 1 }
        }
      },
      result: {
        required: ['taskId', 'success'],
        properties: {
          taskId: { type: 'string' },
          success: { type: 'boolean' },
          outputs: { type: 'array' },
          metrics: { type: 'object' }
        }
      }
    });
  }
  
  private getSchema(task: BMadTask): any {
    if (task.metadata?.schema) {
      return task.metadata.schema;
    }
    return this.schemas.get(task.type);
  }
  
  private validateStructure(
    obj: any,
    schema: any,
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): void {
    // Check required fields
    if (schema.required) {
      schema.required.forEach((field: string) => {
        if (!(field in obj)) {
          errors.push({
            code: 'MISSING_FIELD',
            message: `Required field '${field}' is missing`,
            severity: 'error',
            location: field
          });
        }
      });
    }
    
    // Check property types
    if (schema.properties) {
      Object.entries(schema.properties).forEach(([key, prop]: [string, any]) => {
        if (key in obj) {
          const value = obj[key];
          
          // Type check
          if (prop.type && typeof value !== prop.type) {
            errors.push({
              code: 'TYPE_MISMATCH',
              message: `Field '${key}' should be ${prop.type} but is ${typeof value}`,
              severity: 'error',
              location: key
            });
          }
          
          // Enum check
          if (prop.enum && !prop.enum.includes(value)) {
            errors.push({
              code: 'INVALID_VALUE',
              message: `Field '${key}' must be one of: ${prop.enum.join(', ')}`,
              severity: 'error',
              location: key
            });
          }
          
          // Length checks
          if (prop.minLength && value.length < prop.minLength) {
            warnings.push({
              code: 'MIN_LENGTH',
              message: `Field '${key}' should have at least ${prop.minLength} characters`,
              severity: 'warning',
              location: key
            });
          }
          
          // Array checks
          if (prop.type === 'array' && prop.minItems && value.length < prop.minItems) {
            warnings.push({
              code: 'MIN_ITEMS',
              message: `Array '${key}' should have at least ${prop.minItems} items`,
              severity: 'warning',
              location: key
            });
          }
        }
      });
    }
  }
  
  private calculateConfidence(errors: ValidationError[], warnings: ValidationWarning[]): number {
    if (errors.length === 0 && warnings.length === 0) return 1.0;
    if (errors.length > 0) return Math.max(0.1, 0.5 - errors.length * 0.1);
    return Math.max(0.5, 1.0 - warnings.length * 0.1);
  }
}

/**
 * Business rule validation pattern
 * Validates against business logic rules
 */
export class BusinessRuleValidationPattern implements ValidationPattern {
  id = 'business-rule-validation';
  name = 'Business Rule Validation';
  description = 'Validate against business rules';
  priority = 2;
  
  private rules: Map<string, (task: BMadTask, result?: BMadResult) => ValidationResult> = new Map();
  
  constructor() {
    this.registerDefaultRules();
  }
  
  applicability(task: BMadTask): boolean {
    return task.metadata?.businessRules !== undefined ||
           task.metadata?.domain !== undefined;
  }
  
  validate(task: BMadTask, result?: BMadResult): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const suggestions: string[] = [];
    
    // Apply domain-specific rules
    const domain = task.metadata?.domain;
    if (domain && this.rules.has(domain)) {
      const ruleValidator = this.rules.get(domain)!;
      const ruleResult = ruleValidator(task, result);
      errors.push(...ruleResult.errors);
      warnings.push(...ruleResult.warnings);
      suggestions.push(...ruleResult.suggestions);
    }
    
    // Apply custom business rules
    if (task.metadata?.businessRules) {
      this.validateCustomRules(task, result, errors, warnings, suggestions);
    }
    
    return {
      passed: errors.length === 0,
      confidence: this.calculateConfidence(errors, warnings),
      errors,
      warnings,
      suggestions
    };
  }
  
  private registerDefaultRules(): void {
    // E-commerce rules
    this.rules.set('e-commerce', (task, result) => {
      const errors: ValidationError[] = [];
      const warnings: ValidationWarning[] = [];
      const suggestions: string[] = [];
      
      // Check for payment security
      if (task.name.toLowerCase().includes('payment')) {
        if (!task.metadata?.security?.encryption) {
          errors.push({
            code: 'PAYMENT_SECURITY',
            message: 'Payment processing must include encryption',
            severity: 'critical'
          });
        }
        suggestions.push('Implement PCI compliance standards');
      }
      
      // Check for inventory management
      if (task.name.toLowerCase().includes('order')) {
        if (!task.metadata?.inventory?.check) {
          warnings.push({
            code: 'INVENTORY_CHECK',
            message: 'Order processing should include inventory verification',
            severity: 'warning'
          });
        }
      }
      
      return { 
        passed: errors.length === 0,
        confidence: 0.8,
        errors, 
        warnings, 
        suggestions 
      };
    });
    
    // Healthcare rules
    this.rules.set('healthcare', (task, result) => {
      const errors: ValidationError[] = [];
      const warnings: ValidationWarning[] = [];
      const suggestions: string[] = [];
      
      // HIPAA compliance
      if (task.metadata?.data?.includes('patient')) {
        if (!task.metadata?.compliance?.hipaa) {
          errors.push({
            code: 'HIPAA_COMPLIANCE',
            message: 'Patient data handling must be HIPAA compliant',
            severity: 'critical'
          });
        }
        suggestions.push('Implement data encryption and access controls');
      }
      
      // Audit trail requirement
      if (!task.metadata?.audit?.enabled) {
        warnings.push({
          code: 'AUDIT_TRAIL',
          message: 'Healthcare systems should maintain audit trails',
          severity: 'warning'
        });
      }
      
      return {
        passed: errors.length === 0,
        confidence: 0.85,
        errors,
        warnings,
        suggestions
      };
    });
    
    // Finance rules
    this.rules.set('finance', (task, result) => {
      const errors: ValidationError[] = [];
      const warnings: ValidationWarning[] = [];
      const suggestions: string[] = [];
      
      // Transaction integrity
      if (task.name.toLowerCase().includes('transaction')) {
        if (!task.metadata?.integrity?.atomicity) {
          errors.push({
            code: 'TRANSACTION_INTEGRITY',
            message: 'Financial transactions must be atomic',
            severity: 'critical'
          });
        }
        suggestions.push('Implement two-phase commit protocol');
      }
      
      // Regulatory compliance
      if (!task.metadata?.compliance?.regulatory) {
        warnings.push({
          code: 'REGULATORY_COMPLIANCE',
          message: 'Financial systems should specify regulatory compliance',
          severity: 'warning'
        });
      }
      
      return {
        passed: errors.length === 0,
        confidence: 0.9,
        errors,
        warnings,
        suggestions
      };
    });
  }
  
  private validateCustomRules(
    task: BMadTask,
    result: BMadResult | undefined,
    errors: ValidationError[],
    warnings: ValidationWarning[],
    suggestions: string[]
  ): void {
    const rules = task.metadata?.businessRules;
    
    rules.forEach((rule: any) => {
      const passed = this.evaluateRule(rule, task, result);
      
      if (!passed) {
        if (rule.severity === 'critical' || rule.severity === 'error') {
          errors.push({
            code: rule.code || 'BUSINESS_RULE',
            message: rule.message || 'Business rule violation',
            severity: rule.severity
          });
        } else {
          warnings.push({
            code: rule.code || 'BUSINESS_RULE',
            message: rule.message || 'Business rule warning',
            severity: rule.severity || 'warning'
          });
        }
        
        if (rule.suggestion) {
          suggestions.push(rule.suggestion);
        }
      }
    });
  }
  
  private evaluateRule(rule: any, task: BMadTask, result?: BMadResult): boolean {
    // Simple rule evaluation (would be more complex in production)
    if (rule.condition) {
      try {
        // WARNING: This is simplified - use proper expression evaluation in production
        const context = { task, result };
        return new Function('context', `return ${rule.condition}`)(context);
      } catch {
        return false;
      }
    }
    return true;
  }
  
  private calculateConfidence(errors: ValidationError[], warnings: ValidationWarning[]): number {
    const criticalErrors = errors.filter(e => e.severity === 'critical').length;
    const normalErrors = errors.filter(e => e.severity === 'error').length;
    
    if (criticalErrors > 0) return 0.1;
    if (normalErrors > 0) return 0.5 - normalErrors * 0.1;
    return Math.max(0.7, 1.0 - warnings.length * 0.05);
  }
}

/**
 * Dependency validation pattern
 * Validates task dependencies
 */
export class DependencyValidationPattern implements ValidationPattern {
  id = 'dependency-validation';
  name = 'Dependency Validation';
  description = 'Validate task dependencies and ordering';
  priority = 3;
  
  applicability(task: BMadTask): boolean {
    return task.dependencies && task.dependencies.length > 0;
  }
  
  validate(task: BMadTask, result?: BMadResult): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const suggestions: string[] = [];
    
    if (!task.dependencies || task.dependencies.length === 0) {
      return {
        passed: true,
        confidence: 1.0,
        errors,
        warnings,
        suggestions
      };
    }
    
    // Check for circular dependencies
    if (this.hasCircularDependency(task)) {
      errors.push({
        code: 'CIRCULAR_DEPENDENCY',
        message: 'Task has circular dependencies',
        severity: 'critical'
      });
      suggestions.push('Refactor task structure to remove circular dependencies');
    }
    
    // Check for missing dependencies
    const missingDeps = this.findMissingDependencies(task);
    missingDeps.forEach(dep => {
      errors.push({
        code: 'MISSING_DEPENDENCY',
        message: `Dependency '${dep}' not found`,
        severity: 'error',
        location: dep
      });
    });
    
    // Check for excessive dependencies
    if (task.dependencies.length > 5) {
      warnings.push({
        code: 'EXCESSIVE_DEPENDENCIES',
        message: `Task has ${task.dependencies.length} dependencies (recommended: ≤5)`,
        severity: 'warning'
      });
      suggestions.push('Consider decomposing the task to reduce dependencies');
    }
    
    // Check dependency completion if result provided
    if (result && result.metadata?.dependencyStatus) {
      const incomplete = Object.entries(result.metadata.dependencyStatus)
        .filter(([_, status]) => status !== 'completed')
        .map(([dep]) => dep);
      
      incomplete.forEach(dep => {
        warnings.push({
          code: 'INCOMPLETE_DEPENDENCY',
          message: `Dependency '${dep}' is not completed`,
          severity: 'warning',
          location: dep
        });
      });
    }
    
    return {
      passed: errors.length === 0,
      confidence: this.calculateConfidence(errors, warnings),
      errors,
      warnings,
      suggestions
    };
  }
  
  private hasCircularDependency(task: BMadTask): boolean {
    // Simplified check - would need full task graph in production
    return task.dependencies?.includes(task.id) || false;
  }
  
  private findMissingDependencies(task: BMadTask): string[] {
    // Would check against actual task registry in production
    return [];
  }
  
  private calculateConfidence(errors: ValidationError[], warnings: ValidationWarning[]): number {
    if (errors.length === 0 && warnings.length === 0) return 1.0;
    if (errors.length > 0) return 0.3;
    return Math.max(0.6, 1.0 - warnings.length * 0.1);
  }
}

/**
 * Performance validation pattern
 * Validates performance requirements
 */
export class PerformanceValidationPattern implements ValidationPattern {
  id = 'performance-validation';
  name = 'Performance Validation';
  description = 'Validate performance requirements and metrics';
  priority = 4;
  
  applicability(task: BMadTask): boolean {
    return task.metadata?.performance !== undefined ||
           task.metadata?.sla !== undefined;
  }
  
  validate(task: BMadTask, result?: BMadResult): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const suggestions: string[] = [];
    
    const requirements = task.metadata?.performance || task.metadata?.sla;
    if (!requirements) {
      return {
        passed: true,
        confidence: 0.5,
        errors,
        warnings,
        suggestions
      };
    }
    
    // Validate against result metrics if available
    if (result && result.metrics) {
      // Check latency
      if (requirements.maxLatency && result.metrics.duration > requirements.maxLatency) {
        errors.push({
          code: 'LATENCY_EXCEEDED',
          message: `Latency ${result.metrics.duration}ms exceeds limit ${requirements.maxLatency}ms`,
          severity: 'error'
        });
        suggestions.push('Optimize performance or adjust requirements');
      }
      
      // Check throughput
      if (requirements.minThroughput && result.metrics.throughput < requirements.minThroughput) {
        errors.push({
          code: 'THROUGHPUT_LOW',
          message: `Throughput ${result.metrics.throughput} below minimum ${requirements.minThroughput}`,
          severity: 'error'
        });
        suggestions.push('Scale resources or optimize processing');
      }
      
      // Check memory usage
      if (requirements.maxMemory && result.metrics.memory > requirements.maxMemory) {
        warnings.push({
          code: 'MEMORY_HIGH',
          message: `Memory usage ${result.metrics.memory}MB exceeds recommendation ${requirements.maxMemory}MB`,
          severity: 'warning'
        });
        suggestions.push('Consider memory optimization');
      }
      
      // Check error rate
      if (requirements.maxErrorRate) {
        const errorRate = result.metrics.errors / result.metrics.operations;
        if (errorRate > requirements.maxErrorRate) {
          errors.push({
            code: 'ERROR_RATE_HIGH',
            message: `Error rate ${(errorRate * 100).toFixed(2)}% exceeds limit ${(requirements.maxErrorRate * 100).toFixed(2)}%`,
            severity: 'critical'
          });
        }
      }
    } else if (!result) {
      // Pre-execution validation
      if (requirements.maxLatency < 10) {
        warnings.push({
          code: 'AGGRESSIVE_LATENCY',
          message: 'Very low latency requirement may be difficult to achieve',
          severity: 'warning'
        });
      }
      
      if (requirements.minThroughput > 10000) {
        warnings.push({
          code: 'HIGH_THROUGHPUT',
          message: 'High throughput requirement may require special optimization',
          severity: 'info'
        });
      }
    }
    
    return {
      passed: errors.length === 0,
      confidence: this.calculateConfidence(errors, warnings),
      errors,
      warnings,
      suggestions
    };
  }
  
  private calculateConfidence(errors: ValidationError[], warnings: ValidationWarning[]): number {
    const criticalErrors = errors.filter(e => e.severity === 'critical').length;
    if (criticalErrors > 0) return 0.2;
    if (errors.length > 0) return 0.5;
    return Math.max(0.7, 1.0 - warnings.length * 0.1);
  }
}

/**
 * Security validation pattern
 * Validates security requirements
 */
export class SecurityValidationPattern implements ValidationPattern {
  id = 'security-validation';
  name = 'Security Validation';
  description = 'Validate security requirements and best practices';
  priority = 5;
  
  applicability(task: BMadTask): boolean {
    const keywords = ['auth', 'security', 'password', 'token', 'encrypt', 'private'];
    const text = `${task.name} ${task.description}`.toLowerCase();
    
    return keywords.some(kw => text.includes(kw)) ||
           task.metadata?.security !== undefined;
  }
  
  validate(task: BMadTask, result?: BMadResult): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const suggestions: string[] = [];
    
    // Check for authentication
    if (this.requiresAuth(task) && !task.metadata?.security?.authentication) {
      errors.push({
        code: 'MISSING_AUTH',
        message: 'Task requires authentication but none specified',
        severity: 'critical'
      });
      suggestions.push('Implement proper authentication mechanism');
    }
    
    // Check for encryption
    if (this.requiresEncryption(task) && !task.metadata?.security?.encryption) {
      errors.push({
        code: 'MISSING_ENCRYPTION',
        message: 'Sensitive data requires encryption',
        severity: 'critical'
      });
      suggestions.push('Implement end-to-end encryption');
    }
    
    // Check for authorization
    if (task.metadata?.security?.authentication && !task.metadata?.security?.authorization) {
      warnings.push({
        code: 'MISSING_AUTHZ',
        message: 'Authentication without authorization may be insufficient',
        severity: 'warning'
      });
      suggestions.push('Implement role-based access control');
    }
    
    // Check for audit logging
    if (this.requiresAudit(task) && !task.metadata?.security?.audit) {
      warnings.push({
        code: 'MISSING_AUDIT',
        message: 'Security-critical operations should have audit logging',
        severity: 'warning'
      });
    }
    
    // Check for input validation
    if (task.metadata?.inputs && !task.metadata?.security?.inputValidation) {
      warnings.push({
        code: 'INPUT_VALIDATION',
        message: 'Input validation not specified',
        severity: 'warning'
      });
      suggestions.push('Implement input sanitization and validation');
    }
    
    return {
      passed: errors.length === 0,
      confidence: this.calculateConfidence(errors, warnings),
      errors,
      warnings,
      suggestions,
      metadata: {
        securityScore: this.calculateSecurityScore(task)
      }
    };
  }
  
  private requiresAuth(task: BMadTask): boolean {
    const authKeywords = ['login', 'auth', 'user', 'account', 'session'];
    const text = `${task.name} ${task.description}`.toLowerCase();
    return authKeywords.some(kw => text.includes(kw));
  }
  
  private requiresEncryption(task: BMadTask): boolean {
    const encryptKeywords = ['password', 'secret', 'private', 'sensitive', 'payment'];
    const text = `${task.name} ${task.description}`.toLowerCase();
    return encryptKeywords.some(kw => text.includes(kw));
  }
  
  private requiresAudit(task: BMadTask): boolean {
    return task.metadata?.critical === true ||
           task.metadata?.security?.level === 'high';
  }
  
  private calculateSecurityScore(task: BMadTask): number {
    let score = 0;
    const security = task.metadata?.security;
    
    if (security?.authentication) score += 20;
    if (security?.authorization) score += 20;
    if (security?.encryption) score += 20;
    if (security?.audit) score += 15;
    if (security?.inputValidation) score += 15;
    if (security?.rateLimit) score += 10;
    
    return score;
  }
  
  private calculateConfidence(errors: ValidationError[], warnings: ValidationWarning[]): number {
    const criticalErrors = errors.filter(e => e.severity === 'critical').length;
    if (criticalErrors > 0) return 0.1;
    if (errors.length > 0) return 0.4;
    return Math.max(0.6, 1.0 - warnings.length * 0.05);
  }
}

/**
 * Validation pattern registry
 */
export class ValidationPatternRegistry {
  private patterns: Map<string, ValidationPattern> = new Map();
  
  constructor() {
    this.registerDefaultPatterns();
  }
  
  private registerDefaultPatterns(): void {
    this.register(new SchemaValidationPattern());
    this.register(new BusinessRuleValidationPattern());
    this.register(new DependencyValidationPattern());
    this.register(new PerformanceValidationPattern());
    this.register(new SecurityValidationPattern());
  }
  
  register(pattern: ValidationPattern): void {
    this.patterns.set(pattern.id, pattern);
  }
  
  get(id: string): ValidationPattern | undefined {
    return this.patterns.get(id);
  }
  
  findApplicable(task: BMadTask): ValidationPattern[] {
    return Array.from(this.patterns.values())
      .filter(pattern => pattern.applicability(task))
      .sort((a, b) => (b.priority || 0) - (a.priority || 0));
  }
  
  validateAll(task: BMadTask, result?: BMadResult): ValidationResult[] {
    const applicable = this.findApplicable(task);
    return applicable.map(pattern => pattern.validate(task, result));
  }
  
  getAll(): ValidationPattern[] {
    return Array.from(this.patterns.values());
  }
}

// Export patterns and registry
export {
  SchemaValidationPattern,
  BusinessRuleValidationPattern,
  DependencyValidationPattern,
  PerformanceValidationPattern,
  SecurityValidationPattern,
  ValidationPatternRegistry
};
