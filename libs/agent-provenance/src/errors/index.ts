/**
 * @fileoverview Error handling for the Provenance Agent
 * @module @forge/agent-provenance/errors
 * @description Comprehensive error system with recovery mechanisms
 */

/**
 * Base provenance error class
 */
export class ProvenanceError extends Error {
  public readonly code: string;
  public readonly timestamp: Date;
  public readonly context?: Record<string, any>;
  public readonly recoverable: boolean;

  constructor(
    message: string,
    code: string,
    recoverable = false,
    context?: Record<string, any>
  ) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.timestamp = new Date();
    this.context = context;
    this.recoverable = recoverable;
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON(): Record<string, any> {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      timestamp: this.timestamp,
      context: this.context,
      recoverable: this.recoverable,
      stack: this.stack
    };
  }
}

/**
 * Storage-related errors
 */
export class ProvenanceStorageError extends ProvenanceError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'PROV_STORAGE_ERROR', true, context);
  }
}

/**
 * Validation errors
 */
export class ProvenanceValidationError extends ProvenanceError {
  public readonly validationErrors: Array<{
    field: string;
    value: any;
    rule: string;
    message: string;
  }>;

  constructor(
    message: string,
    validationErrors: Array<{
      field: string;
      value: any;
      rule: string;
      message: string;
    }>,
    context?: Record<string, any>
  ) {
    super(message, 'PROV_VALIDATION_ERROR', false, context);
    this.validationErrors = validationErrors;
  }
}

/**
 * Lineage tracking errors
 */
export class LineageError extends ProvenanceError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'LINEAGE_ERROR', false, context);
  }
}

/**
 * Circular dependency error in lineage
 */
export class CircularDependencyError extends LineageError {
  public readonly cycle: string[];

  constructor(cycle: string[], context?: Record<string, any>) {
    const message = `Circular dependency detected: ${cycle.join(' -> ')}`;
    super(message, context);
    this.cycle = cycle;
  }
}

/**
 * Audit trail errors
 */
export class AuditTrailError extends ProvenanceError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'AUDIT_TRAIL_ERROR', false, context);
  }
}

/**
 * Sealed audit trail modification error
 */
export class SealedAuditTrailError extends AuditTrailError {
  constructor(auditTrailId: string, context?: Record<string, any>) {
    super(
      `Cannot modify sealed audit trail: ${auditTrailId}`,
      { ...context, auditTrailId }
    );
  }
}

/**
 * Compliance-related errors
 */
export class ComplianceError extends ProvenanceError {
  public readonly standard: string;
  public readonly requirement?: string;

  constructor(
    message: string,
    standard: string,
    requirement?: string,
    context?: Record<string, any>
  ) {
    super(message, 'COMPLIANCE_ERROR', false, context);
    this.standard = standard;
    this.requirement = requirement;
  }
}

/**
 * Version control integration errors
 */
export class VersionControlError extends ProvenanceError {
  public readonly system: string;
  public readonly operation: string;

  constructor(
    message: string,
    system: string,
    operation: string,
    context?: Record<string, any>
  ) {
    super(message, 'VERSION_CONTROL_ERROR', true, context);
    this.system = system;
    this.operation = operation;
  }
}

/**
 * Decision recording errors
 */
export class DecisionRecordError extends ProvenanceError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'DECISION_RECORD_ERROR', false, context);
  }
}

/**
 * Attribution errors
 */
export class AttributionError extends ProvenanceError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'ATTRIBUTION_ERROR', false, context);
  }
}

/**
 * Query errors
 */
export class QueryError extends ProvenanceError {
  public readonly query: any;

  constructor(message: string, query: any, context?: Record<string, any>) {
    super(message, 'QUERY_ERROR', true, context);
    this.query = query;
  }
}

/**
 * Export/Import errors
 */
export class ExportError extends ProvenanceError {
  public readonly format: string;

  constructor(message: string, format: string, context?: Record<string, any>) {
    super(message, 'EXPORT_ERROR', true, context);
    this.format = format;
  }
}

export class ImportError extends ProvenanceError {
  public readonly format: string;
  public readonly line?: number;

  constructor(
    message: string,
    format: string,
    line?: number,
    context?: Record<string, any>
  ) {
    super(message, 'IMPORT_ERROR', false, context);
    this.format = format;
    this.line = line;
  }
}

/**
 * Integrity verification errors
 */
export class IntegrityError extends ProvenanceError {
  public readonly expected: string;
  public readonly actual: string;

  constructor(
    message: string,
    expected: string,
    actual: string,
    context?: Record<string, any>
  ) {
    super(message, 'INTEGRITY_ERROR', false, context);
    this.expected = expected;
    this.actual = actual;
  }
}

/**
 * Signature verification errors
 */
export class SignatureError extends ProvenanceError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'SIGNATURE_ERROR', false, context);
  }
}

/**
 * Performance-related errors
 */
export class PerformanceError extends ProvenanceError {
  public readonly metric: string;
  public readonly threshold: number;
  public readonly actual: number;

  constructor(
    metric: string,
    threshold: number,
    actual: number,
    context?: Record<string, any>
  ) {
    const message = `Performance threshold exceeded for ${metric}: ${actual}ms > ${threshold}ms`;
    super(message, 'PERFORMANCE_ERROR', true, context);
    this.metric = metric;
    this.threshold = threshold;
    this.actual = actual;
  }
}

/**
 * Configuration errors
 */
export class ConfigurationError extends ProvenanceError {
  public readonly parameter: string;

  constructor(
    message: string,
    parameter: string,
    context?: Record<string, any>
  ) {
    super(message, 'CONFIGURATION_ERROR', false, context);
    this.parameter = parameter;
  }
}

/**
 * Network-related errors
 */
export class NetworkError extends ProvenanceError {
  public readonly statusCode?: number;
  public readonly url?: string;

  constructor(
    message: string,
    statusCode?: number,
    url?: string,
    context?: Record<string, any>
  ) {
    super(message, 'NETWORK_ERROR', true, context);
    this.statusCode = statusCode;
    this.url = url;
  }
}

/**
 * Resource limit errors
 */
export class ResourceLimitError extends ProvenanceError {
  public readonly resource: string;
  public readonly limit: number;
  public readonly requested: number;

  constructor(
    resource: string,
    limit: number,
    requested: number,
    context?: Record<string, any>
  ) {
    const message = `Resource limit exceeded for ${resource}: requested ${requested}, limit ${limit}`;
    super(message, 'RESOURCE_LIMIT_ERROR', false, context);
    this.resource = resource;
    this.limit = limit;
    this.requested = requested;
  }
}

/**
 * Timeout errors
 */
export class TimeoutError extends ProvenanceError {
  public readonly operation: string;
  public readonly timeout: number;

  constructor(
    operation: string,
    timeout: number,
    context?: Record<string, any>
  ) {
    const message = `Operation '${operation}' timed out after ${timeout}ms`;
    super(message, 'TIMEOUT_ERROR', true, context);
    this.operation = operation;
    this.timeout = timeout;
  }
}

/**
 * Error handler utility class
 */
export class ErrorHandler {
  private static readonly retryableErrors = new Set([
    'PROV_STORAGE_ERROR',
    'VERSION_CONTROL_ERROR',
    'QUERY_ERROR',
    'EXPORT_ERROR',
    'PERFORMANCE_ERROR',
    'NETWORK_ERROR',
    'TIMEOUT_ERROR'
  ]);

  /**
   * Check if an error is retryable
   */
  static isRetryable(error: Error): boolean {
    if (error instanceof ProvenanceError) {
      return error.recoverable || this.retryableErrors.has(error.code);
    }
    return false;
  }

  /**
   * Extract error details for logging
   */
  static extractDetails(error: Error): Record<string, any> {
    if (error instanceof ProvenanceError) {
      return error.toJSON();
    }
    return {
      name: error.name,
      message: error.message,
      stack: error.stack
    };
  }

  /**
   * Create a user-friendly error message
   */
  static getUserMessage(error: Error): string {
    if (error instanceof ProvenanceValidationError) {
      const fields = error.validationErrors.map(e => e.field).join(', ');
      return `Validation failed for fields: ${fields}`;
    }
    if (error instanceof CircularDependencyError) {
      return 'A circular dependency was detected in the lineage graph';
    }
    if (error instanceof SealedAuditTrailError) {
      return 'Cannot modify a sealed audit trail';
    }
    if (error instanceof ComplianceError) {
      return `Compliance check failed for ${error.standard}`;
    }
    if (error instanceof IntegrityError) {
      return 'Data integrity verification failed';
    }
    if (error instanceof SignatureError) {
      return 'Digital signature verification failed';
    }
    if (error instanceof PerformanceError) {
      return `Performance threshold exceeded for ${error.metric}`;
    }
    if (error instanceof ResourceLimitError) {
      return `Resource limit exceeded for ${error.resource}`;
    }
    if (error instanceof TimeoutError) {
      return `Operation timed out: ${error.operation}`;
    }
    if (error instanceof NetworkError) {
      return 'Network request failed';
    }
    return error.message;
  }

  /**
   * Get recovery suggestions for an error
   */
  static getRecoverySuggestions(error: Error): string[] {
    const suggestions: string[] = [];

    if (error instanceof ProvenanceStorageError) {
      suggestions.push(
        'Check storage backend availability',
        'Verify storage permissions',
        'Check available disk space',
        'Review storage configuration'
      );
    } else if (error instanceof ProvenanceValidationError) {
      suggestions.push(
        'Review validation rules',
        'Check input data format',
        'Verify required fields are present'
      );
    } else if (error instanceof CircularDependencyError) {
      suggestions.push(
        'Review dependency relationships',
        'Remove circular references',
        'Restructure the lineage graph'
      );
    } else if (error instanceof VersionControlError) {
      suggestions.push(
        'Check version control credentials',
        'Verify repository access',
        'Ensure network connectivity',
        'Check branch permissions'
      );
    } else if (error instanceof NetworkError) {
      suggestions.push(
        'Check network connectivity',
        'Verify API endpoint',
        'Review authentication credentials',
        'Check firewall settings'
      );
    } else if (error instanceof TimeoutError) {
      suggestions.push(
        'Increase timeout value',
        'Optimize operation performance',
        'Check system resources',
        'Consider batch processing'
      );
    } else if (error instanceof ResourceLimitError) {
      suggestions.push(
        'Increase resource limits',
        'Optimize resource usage',
        'Enable resource pooling',
        'Implement pagination'
      );
    }

    return suggestions;
  }
}

export default {
  ProvenanceError,
  ProvenanceStorageError,
  ProvenanceValidationError,
  LineageError,
  CircularDependencyError,
  AuditTrailError,
  SealedAuditTrailError,
  ComplianceError,
  VersionControlError,
  DecisionRecordError,
  AttributionError,
  QueryError,
  ExportError,
  ImportError,
  IntegrityError,
  SignatureError,
  PerformanceError,
  ConfigurationError,
  NetworkError,
  ResourceLimitError,
  TimeoutError,
  ErrorHandler
};
