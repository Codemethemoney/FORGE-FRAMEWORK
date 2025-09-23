/**
 * @fileoverview Error classes for Audit Agent
 * @module @forge/agent-audit/errors
 * @version 1.0.0
 */

/**
 * Base error class for audit operations
 */
export class AuditError extends Error {
  public readonly code: string;
  public readonly recoverable: boolean;
  public readonly context?: Record<string, any>;

  constructor(
    message: string,
    code: string = 'AUDIT_ERROR',
    recoverable: boolean = false,
    context?: Record<string, any>
  ) {
    super(message);
    this.name = 'AuditError';
    this.code = code;
    this.recoverable = recoverable;
    this.context = context;
    Error.captureStackTrace(this, this.constructor);
  }

  /**
   * Convert to JSON
   */
  public toJSON(): Record<string, any> {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      recoverable: this.recoverable,
      context: this.context,
      stack: this.stack,
    };
  }
}

/**
 * Error for static analysis failures
 */
export class StaticAnalysisError extends AuditError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'STATIC_ANALYSIS_ERROR', true, context);
    this.name = 'StaticAnalysisError';
  }
}

/**
 * Error for security scan failures
 */
export class SecurityScanError extends AuditError {
  public readonly vulnerabilities?: any[];

  constructor(message: string, vulnerabilities?: any[], context?: Record<string, any>) {
    super(message, 'SECURITY_SCAN_ERROR', false, context);
    this.name = 'SecurityScanError';
    this.vulnerabilities = vulnerabilities;
  }
}

/**
 * Error for compliance check failures
 */
export class ComplianceError extends AuditError {
  public readonly standard: string;
  public readonly violations: string[];

  constructor(
    message: string,
    standard: string,
    violations: string[] = [],
    context?: Record<string, any>
  ) {
    super(message, 'COMPLIANCE_ERROR', false, context);
    this.name = 'ComplianceError';
    this.standard = standard;
    this.violations = violations;
  }
}

/**
 * Error for performance analysis failures
 */
export class PerformanceError extends AuditError {
  public readonly metric: string;
  public readonly threshold: number;
  public readonly actual: number;

  constructor(
    message: string,
    metric: string,
    threshold: number,
    actual: number,
    context?: Record<string, any>
  ) {
    super(message, 'PERFORMANCE_ERROR', true, context);
    this.name = 'PerformanceError';
    this.metric = metric;
    this.threshold = threshold;
    this.actual = actual;
  }
}

/**
 * Error for documentation validation failures
 */
export class DocumentationError extends AuditError {
  public readonly missing: string[];
  public readonly invalid: string[];

  constructor(
    message: string,
    missing: string[] = [],
    invalid: string[] = [],
    context?: Record<string, any>
  ) {
    super(message, 'DOCUMENTATION_ERROR', true, context);
    this.name = 'DocumentationError';
    this.missing = missing;
    this.invalid = invalid;
  }
}

/**
 * Error for dependency audit failures
 */
export class DependencyError extends AuditError {
  public readonly dependency: string;
  public readonly issues: string[];

  constructor(
    message: string,
    dependency: string,
    issues: string[] = [],
    context?: Record<string, any>
  ) {
    super(message, 'DEPENDENCY_ERROR', true, context);
    this.name = 'DependencyError';
    this.dependency = dependency;
    this.issues = issues;
  }
}

/**
 * Error for parsing failures
 */
export class ParseError extends AuditError {
  public readonly file: string;
  public readonly line?: number;
  public readonly column?: number;

  constructor(
    message: string,
    file: string,
    line?: number,
    column?: number,
    context?: Record<string, any>
  ) {
    super(message, 'PARSE_ERROR', false, context);
    this.name = 'ParseError';
    this.file = file;
    this.line = line;
    this.column = column;
  }
}

/**
 * Error for rule execution failures
 */
export class RuleExecutionError extends AuditError {
  public readonly ruleId: string;
  public readonly ruleName: string;

  constructor(
    message: string,
    ruleId: string,
    ruleName: string,
    context?: Record<string, any>
  ) {
    super(message, 'RULE_EXECUTION_ERROR', true, context);
    this.name = 'RuleExecutionError';
    this.ruleId = ruleId;
    this.ruleName = ruleName;
  }
}

/**
 * Error for configuration validation failures
 */
export class ConfigurationError extends AuditError {
  public readonly field: string;
  public readonly value: any;

  constructor(
    message: string,
    field: string,
    value: any,
    context?: Record<string, any>
  ) {
    super(message, 'CONFIGURATION_ERROR', false, context);
    this.name = 'ConfigurationError';
    this.field = field;
    this.value = value;
  }
}

/**
 * Error for threshold violations
 */
export class ThresholdViolationError extends AuditError {
  public readonly threshold: string;
  public readonly expected: number;
  public readonly actual: number;

  constructor(
    message: string,
    threshold: string,
    expected: number,
    actual: number,
    context?: Record<string, any>
  ) {
    super(message, 'THRESHOLD_VIOLATION', false, context);
    this.name = 'ThresholdViolationError';
    this.threshold = threshold;
    this.expected = expected;
    this.actual = actual;
  }
}

/**
 * Error for auto-fix failures
 */
export class AutoFixError extends AuditError {
  public readonly findingId: string;
  public readonly attemptedFix: string;

  constructor(
    message: string,
    findingId: string,
    attemptedFix: string,
    context?: Record<string, any>
  ) {
    super(message, 'AUTOFIX_ERROR', true, context);
    this.name = 'AutoFixError';
    this.findingId = findingId;
    this.attemptedFix = attemptedFix;
  }
}

/**
 * Error for report generation failures
 */
export class ReportGenerationError extends AuditError {
  public readonly format: string;
  public readonly outputPath?: string;

  constructor(
    message: string,
    format: string,
    outputPath?: string,
    context?: Record<string, any>
  ) {
    super(message, 'REPORT_GENERATION_ERROR', true, context);
    this.name = 'ReportGenerationError';
    this.format = format;
    this.outputPath = outputPath;
  }
}

/**
 * Error for cache operations
 */
export class CacheError extends AuditError {
  public readonly operation: 'read' | 'write' | 'clear';

  constructor(
    message: string,
    operation: 'read' | 'write' | 'clear',
    context?: Record<string, any>
  ) {
    super(message, 'CACHE_ERROR', true, context);
    this.name = 'CacheError';
    this.operation = operation;
  }
}

/**
 * Error for plugin loading failures
 */
export class PluginError extends AuditError {
  public readonly plugin: string;
  public readonly phase: 'load' | 'initialize' | 'execute' | 'shutdown';

  constructor(
    message: string,
    plugin: string,
    phase: 'load' | 'initialize' | 'execute' | 'shutdown',
    context?: Record<string, any>
  ) {
    super(message, 'PLUGIN_ERROR', true, context);
    this.name = 'PluginError';
    this.plugin = plugin;
    this.phase = phase;
  }
}

/**
 * Error aggregator for multiple errors
 */
export class AggregateAuditError extends AuditError {
  public readonly errors: Error[];

  constructor(message: string, errors: Error[], context?: Record<string, any>) {
    super(message, 'AGGREGATE_ERROR', false, context);
    this.name = 'AggregateAuditError';
    this.errors = errors;
  }

  /**
   * Get all error messages
   */
  public getMessages(): string[] {
    return this.errors.map(e => e.message);
  }

  /**
   * Check if any error is recoverable
   */
  public hasRecoverableError(): boolean {
    return this.errors.some(e => e instanceof AuditError && e.recoverable);
  }

  /**
   * Get errors by type
   */
  public getErrorsByType<T extends Error>(type: new (...args: any[]) => T): T[] {
    return this.errors.filter(e => e instanceof type) as T[];
  }
}
