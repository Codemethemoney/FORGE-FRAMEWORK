/**
 * @fileoverview Error handlers for B-Mad Validator
 * @module @forge/bmad-validator/errors
 */

import { EventEmitter } from 'eventemitter3';
import { ValidationError, ValidationContext } from '../types';

/**
 * Base error class for validation errors
 */
export class BMadValidationError extends Error {
  public code: string;
  public context?: ValidationContext;
  public details?: any;
  public severity: 'error' | 'warning' | 'info';
  public recoverable: boolean;

  constructor(
    message: string,
    code: string,
    severity: 'error' | 'warning' | 'info' = 'error',
    details?: any
  ) {
    super(message);
    this.name = 'BMadValidationError';
    this.code = code;
    this.severity = severity;
    this.details = details;
    this.recoverable = severity !== 'error';
    Error.captureStackTrace(this, BMadValidationError);
  }
}

/**
 * Schema validation error
 */
export class SchemaValidationError extends BMadValidationError {
  public schemaPath: string;
  public dataPath: string;
  public schemaErrors: any[];

  constructor(
    message: string,
    schemaPath: string,
    dataPath: string,
    schemaErrors: any[] = []
  ) {
    super(message, 'SCHEMA_VALIDATION_ERROR', 'error', { schemaErrors });
    this.name = 'SchemaValidationError';
    this.schemaPath = schemaPath;
    this.dataPath = dataPath;
    this.schemaErrors = schemaErrors;
  }
}

/**
 * Business rule validation error
 */
export class BusinessRuleError extends BMadValidationError {
  public rule: string;
  public ruleSet: string;
  public violatedConstraints: string[];

  constructor(
    message: string,
    rule: string,
    ruleSet: string,
    violatedConstraints: string[] = []
  ) {
    super(message, 'BUSINESS_RULE_ERROR', 'error', { rule, ruleSet });
    this.name = 'BusinessRuleError';
    this.rule = rule;
    this.ruleSet = ruleSet;
    this.violatedConstraints = violatedConstraints;
  }
}

/**
 * Dependency validation error
 */
export class DependencyValidationError extends BMadValidationError {
  public missingDependencies: string[];
  public circularDependencies: string[][];
  public incompatibleVersions: Array<{ dependency: string; required: string; actual: string }>;

  constructor(
    message: string,
    details: {
      missing?: string[];
      circular?: string[][];
      incompatible?: Array<{ dependency: string; required: string; actual: string }>;
    }
  ) {
    super(message, 'DEPENDENCY_VALIDATION_ERROR', 'error', details);
    this.name = 'DependencyValidationError';
    this.missingDependencies = details.missing || [];
    this.circularDependencies = details.circular || [];
    this.incompatibleVersions = details.incompatible || [];
  }
}

/**
 * Performance validation error
 */
export class PerformanceValidationError extends BMadValidationError {
  public metric: string;
  public threshold: number;
  public actual: number;
  public degradation: number;

  constructor(
    message: string,
    metric: string,
    threshold: number,
    actual: number
  ) {
    const degradation = ((actual - threshold) / threshold) * 100;
    super(message, 'PERFORMANCE_VALIDATION_ERROR', 'warning', {
      metric,
      threshold,
      actual,
      degradation
    });
    this.name = 'PerformanceValidationError';
    this.metric = metric;
    this.threshold = threshold;
    this.actual = actual;
    this.degradation = degradation;
  }
}

/**
 * Checkpoint validation error
 */
export class CheckpointError extends BMadValidationError {
  public checkpoint: string;
  public stage: string;
  public failures: Array<{ check: string; reason: string }>;

  constructor(
    message: string,
    checkpoint: string,
    stage: string,
    failures: Array<{ check: string; reason: string }>
  ) {
    super(message, 'CHECKPOINT_ERROR', 'error', { checkpoint, stage, failures });
    this.name = 'CheckpointError';
    this.checkpoint = checkpoint;
    this.stage = stage;
    this.failures = failures;
  }
}

/**
 * Aggregated validation errors
 */
export class AggregateValidationError extends BMadValidationError {
  public errors: BMadValidationError[];
  public errorCount: number;
  public warningCount: number;
  public criticalCount: number;

  constructor(errors: BMadValidationError[]) {
    const errorCount = errors.filter(e => e.severity === 'error').length;
    const warningCount = errors.filter(e => e.severity === 'warning').length;
    const message = `Validation failed with ${errorCount} errors and ${warningCount} warnings`;
    
    super(message, 'AGGREGATE_VALIDATION_ERROR', 'error', { errors });
    this.name = 'AggregateValidationError';
    this.errors = errors;
    this.errorCount = errorCount;
    this.warningCount = warningCount;
    this.criticalCount = errors.filter(e => e.code.includes('CRITICAL')).length;
  }

  /**
   * Get errors by severity
   */
  getErrorsBySeverity(severity: 'error' | 'warning' | 'info'): BMadValidationError[] {
    return this.errors.filter(e => e.severity === severity);
  }

  /**
   * Get errors by code
   */
  getErrorsByCode(code: string): BMadValidationError[] {
    return this.errors.filter(e => e.code === code);
  }

  /**
   * Check if has critical errors
   */
  hasCriticalErrors(): boolean {
    return this.criticalCount > 0;
  }
}

/**
 * Validation timeout error
 */
export class ValidationTimeoutError extends BMadValidationError {
  public timeout: number;
  public elapsed: number;
  public operation: string;

  constructor(operation: string, timeout: number, elapsed: number) {
    const message = `Validation operation '${operation}' timed out after ${elapsed}ms (timeout: ${timeout}ms)`;
    super(message, 'VALIDATION_TIMEOUT', 'error', { operation, timeout, elapsed });
    this.name = 'ValidationTimeoutError';
    this.timeout = timeout;
    this.elapsed = elapsed;
    this.operation = operation;
  }
}

/**
 * Configuration error
 */
export class ConfigurationError extends BMadValidationError {
  public configPath: string;
  public missingFields: string[];
  public invalidFields: Array<{ field: string; reason: string }>;

  constructor(
    message: string,
    configPath: string,
    details: {
      missing?: string[];
      invalid?: Array<{ field: string; reason: string }>;
    }
  ) {
    super(message, 'CONFIGURATION_ERROR', 'error', details);
    this.name = 'ConfigurationError';
    this.configPath = configPath;
    this.missingFields = details.missing || [];
    this.invalidFields = details.invalid || [];
  }
}

/**
 * Error handler for validation errors
 */
export class ValidationErrorHandler extends EventEmitter {
  private errors: BMadValidationError[] = [];
  private errorHandlers: Map<string, (error: BMadValidationError) => void>;
  private recoveryStrategies: Map<string, (error: BMadValidationError) => any>;
  private maxErrors: number;
  private throwOnCritical: boolean;

  constructor(config: {
    maxErrors?: number;
    throwOnCritical?: boolean;
  } = {}) {
    super();
    this.errorHandlers = new Map();
    this.recoveryStrategies = new Map();
    this.maxErrors = config.maxErrors || 100;
    this.throwOnCritical = config.throwOnCritical !== false;
    
    this.setupDefaultHandlers();
  }

  /**
   * Setup default error handlers
   */
  private setupDefaultHandlers(): void {
    // Schema validation errors
    this.registerHandler('SCHEMA_VALIDATION_ERROR', (error) => {
      this.emit('schema:error', error);
      console.error(`Schema validation failed at ${error.dataPath}:`, error.message);
    });

    // Business rule errors
    this.registerHandler('BUSINESS_RULE_ERROR', (error) => {
      this.emit('rule:error', error);
      console.error(`Business rule '${error.rule}' violated:`, error.message);
    });

    // Dependency errors
    this.registerHandler('DEPENDENCY_VALIDATION_ERROR', (error) => {
      this.emit('dependency:error', error);
      if (error.circularDependencies.length > 0) {
        console.error('Circular dependencies detected:', error.circularDependencies);
      }
    });

    // Performance errors
    this.registerHandler('PERFORMANCE_VALIDATION_ERROR', (error) => {
      this.emit('performance:warning', error);
      console.warn(`Performance degradation: ${error.metric} is ${error.degradation.toFixed(2)}% over threshold`);
    });

    // Timeout errors
    this.registerHandler('VALIDATION_TIMEOUT', (error) => {
      this.emit('timeout:error', error);
      console.error(`Validation timeout: ${error.operation}`);
    });
  }

  /**
   * Register an error handler
   */
  registerHandler(errorCode: string, handler: (error: BMadValidationError) => void): void {
    this.errorHandlers.set(errorCode, handler);
  }

  /**
   * Register a recovery strategy
   */
  registerRecoveryStrategy(errorCode: string, strategy: (error: BMadValidationError) => any): void {
    this.recoveryStrategies.set(errorCode, strategy);
  }

  /**
   * Handle a validation error
   */
  async handleError(error: BMadValidationError): Promise<any> {
    // Check error limit
    if (this.errors.length >= this.maxErrors) {
      throw new Error(`Maximum error limit (${this.maxErrors}) exceeded`);
    }

    // Store error
    this.errors.push(error);
    this.emit('error', error);

    // Check if critical
    if (this.throwOnCritical && error.code.includes('CRITICAL')) {
      throw error;
    }

    // Execute specific handler
    const handler = this.errorHandlers.get(error.code);
    if (handler) {
      handler(error);
    }

    // Try recovery strategy
    if (error.recoverable) {
      const strategy = this.recoveryStrategies.get(error.code);
      if (strategy) {
        try {
          const result = await strategy(error);
          this.emit('recovery:success', { error, result });
          return result;
        } catch (recoveryError) {
          this.emit('recovery:failed', { error, recoveryError });
        }
      }
    }

    return null;
  }

  /**
   * Handle multiple errors
   */
  async handleErrors(errors: BMadValidationError[]): Promise<void> {
    for (const error of errors) {
      await this.handleError(error);
    }

    if (this.hasErrors()) {
      this.emit('validation:complete', {
        errors: this.errors.length,
        warnings: this.getWarnings().length
      });
    }
  }

  /**
   * Get all errors
   */
  getErrors(): BMadValidationError[] {
    return this.errors.filter(e => e.severity === 'error');
  }

  /**
   * Get all warnings
   */
  getWarnings(): BMadValidationError[] {
    return this.errors.filter(e => e.severity === 'warning');
  }

  /**
   * Get all info messages
   */
  getInfo(): BMadValidationError[] {
    return this.errors.filter(e => e.severity === 'info');
  }

  /**
   * Check if has errors
   */
  hasErrors(): boolean {
    return this.getErrors().length > 0;
  }

  /**
   * Check if has warnings
   */
  hasWarnings(): boolean {
    return this.getWarnings().length > 0;
  }

  /**
   * Clear all errors
   */
  clearErrors(): void {
    this.errors = [];
    this.emit('errors:cleared');
  }

  /**
   * Get error summary
   */
  getSummary(): {
    total: number;
    errors: number;
    warnings: number;
    info: number;
    byCode: Record<string, number>;
  } {
    const summary = {
      total: this.errors.length,
      errors: 0,
      warnings: 0,
      info: 0,
      byCode: {} as Record<string, number>
    };

    this.errors.forEach(error => {
      switch (error.severity) {
        case 'error':
          summary.errors++;
          break;
        case 'warning':
          summary.warnings++;
          break;
        case 'info':
          summary.info++;
          break;
      }

      summary.byCode[error.code] = (summary.byCode[error.code] || 0) + 1;
    });

    return summary;
  }

  /**
   * Generate error report
   */
  generateReport(): string {
    const summary = this.getSummary();
    const lines: string[] = [
      '=== Validation Error Report ===',
      `Total Issues: ${summary.total}`,
      `  Errors: ${summary.errors}`,
      `  Warnings: ${summary.warnings}`,
      `  Info: ${summary.info}`,
      '',
      'By Error Code:'
    ];

    Object.entries(summary.byCode).forEach(([code, count]) => {
      lines.push(`  ${code}: ${count}`);
    });

    lines.push('', 'Details:', '');

    this.errors.forEach((error, index) => {
      lines.push(
        `${index + 1}. [${error.severity.toUpperCase()}] ${error.code}`,
        `   Message: ${error.message}`
      );
      
      if (error.details) {
        lines.push(`   Details: ${JSON.stringify(error.details, null, 2)}`);
      }
      
      lines.push('');
    });

    return lines.join('\n');
  }

  /**
   * Export errors to JSON
   */
  exportToJSON(): any {
    return {
      summary: this.getSummary(),
      errors: this.errors.map(error => ({
        code: error.code,
        message: error.message,
        severity: error.severity,
        details: error.details,
        stack: error.stack
      }))
    };
  }

  /**
   * Create aggregate error if needed
   */
  createAggregateError(): AggregateValidationError | null {
    if (this.hasErrors()) {
      return new AggregateValidationError(this.errors);
    }
    return null;
  }
}

/**
 * Default error handler instance
 */
export const defaultErrorHandler = new ValidationErrorHandler();

/**
 * Error recovery strategies
 */
export const ErrorRecoveryStrategies = {
  /**
   * Retry with exponential backoff
   */
  retryWithBackoff: async (
    operation: () => Promise<any>,
    maxRetries: number = 3,
    baseDelay: number = 1000
  ): Promise<any> => {
    let lastError: any;
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        const delay = baseDelay * Math.pow(2, attempt);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw lastError;
  },

  /**
   * Use fallback value
   */
  useFallback: <T>(fallbackValue: T) => {
    return (error: BMadValidationError): T => {
      console.warn(`Using fallback value due to error: ${error.message}`);
      return fallbackValue;
    };
  },

  /**
   * Skip validation
   */
  skipValidation: () => {
    return (error: BMadValidationError): void => {
      console.warn(`Skipping validation due to error: ${error.message}`);
    };
  },

  /**
   * Auto-correct common issues
   */
  autoCorrect: (corrections: Record<string, any>) => {
    return (error: BMadValidationError): any => {
      const correction = corrections[error.code];
      if (correction) {
        console.info(`Auto-correcting ${error.code}`);
        return correction;
      }
      throw error;
    };
  }
};

/**
 * Error formatter for different output formats
 */
export class ErrorFormatter {
  /**
   * Format as plain text
   */
  static formatAsText(error: BMadValidationError): string {
    return `[${error.severity.toUpperCase()}] ${error.code}: ${error.message}`;
  }

  /**
   * Format as HTML
   */
  static formatAsHTML(error: BMadValidationError): string {
    const severityClass = `error-${error.severity}`;
    return `
      <div class="validation-error ${severityClass}">
        <span class="error-code">${error.code}</span>
        <span class="error-message">${error.message}</span>
        ${error.details ? `<pre class="error-details">${JSON.stringify(error.details, null, 2)}</pre>` : ''}
      </div>
    `;
  }

  /**
   * Format as Markdown
   */
  static formatAsMarkdown(error: BMadValidationError): string {
    const icon = error.severity === 'error' ? '❌' : error.severity === 'warning' ? '⚠️' : 'ℹ️';
    return `${icon} **${error.code}**: ${error.message}`;
  }

  /**
   * Format for logging
   */
  static formatForLogging(error: BMadValidationError): any {
    return {
      timestamp: new Date().toISOString(),
      level: error.severity,
      code: error.code,
      message: error.message,
      details: error.details,
      stack: error.stack
    };
  }
}
