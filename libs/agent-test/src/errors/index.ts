/**
 * @fileoverview Error definitions for the Test Agent
 * @module @forge/agent-test/errors
 * @version 1.0.0
 */

/**
 * Base error class for Test Agent errors
 */
export class TestAgentError extends Error {
  public readonly code: string;
  public readonly context?: Record<string, any>;
  public readonly timestamp: Date;
  public readonly recoverable: boolean;

  constructor(
    message: string,
    code: string = 'TEST_AGENT_ERROR',
    context?: Record<string, any>,
    recoverable: boolean = false
  ) {
    super(message);
    this.name = 'TestAgentError';
    this.code = code;
    this.context = context;
    this.timestamp = new Date();
    this.recoverable = recoverable;
    Error.captureStackTrace(this, this.constructor);
  }

  /**
   * Convert error to JSON
   */
  public toJSON(): Record<string, any> {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      context: this.context,
      timestamp: this.timestamp.toISOString(),
      recoverable: this.recoverable,
      stack: this.stack
    };
  }
}

/**
 * Error thrown when test generation fails
 */
export class TestGenerationError extends TestAgentError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'TEST_GENERATION_ERROR', context, true);
    this.name = 'TestGenerationError';
  }
}

/**
 * Error thrown when test execution fails
 */
export class TestExecutionError extends TestAgentError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'TEST_EXECUTION_ERROR', context, true);
    this.name = 'TestExecutionError';
  }
}

/**
 * Error thrown when coverage analysis fails
 */
export class CoverageAnalysisError extends TestAgentError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'COVERAGE_ANALYSIS_ERROR', context, true);
    this.name = 'CoverageAnalysisError';
  }
}

/**
 * Error thrown when test parsing fails
 */
export class TestParsingError extends TestAgentError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'TEST_PARSING_ERROR', context, false);
    this.name = 'TestParsingError';
  }
}

/**
 * Error thrown when test validation fails
 */
export class TestValidationError extends TestAgentError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'TEST_VALIDATION_ERROR', context, false);
    this.name = 'TestValidationError';
  }
}

/**
 * Error thrown when template processing fails
 */
export class TemplateError extends TestAgentError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'TEMPLATE_ERROR', context, true);
    this.name = 'TemplateError';
  }
}

/**
 * Error thrown when mock generation fails
 */
export class MockGenerationError extends TestAgentError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'MOCK_GENERATION_ERROR', context, true);
    this.name = 'MockGenerationError';
  }
}

/**
 * Error thrown when assertion generation fails
 */
export class AssertionGenerationError extends TestAgentError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'ASSERTION_GENERATION_ERROR', context, true);
    this.name = 'AssertionGenerationError';
  }
}

/**
 * Error thrown when test timeout occurs
 */
export class TestTimeoutError extends TestAgentError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'TEST_TIMEOUT_ERROR', context, true);
    this.name = 'TestTimeoutError';
  }
}

/**
 * Error thrown when test configuration is invalid
 */
export class TestConfigurationError extends TestAgentError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'TEST_CONFIGURATION_ERROR', context, false);
    this.name = 'TestConfigurationError';
  }
}

/**
 * Error thrown when framework is unsupported
 */
export class UnsupportedFrameworkError extends TestAgentError {
  constructor(framework: string, supportedFrameworks: string[]) {
    super(
      `Framework '${framework}' is not supported. Supported frameworks: ${supportedFrameworks.join(', ')}`,
      'UNSUPPORTED_FRAMEWORK_ERROR',
      { framework, supportedFrameworks },
      false
    );
    this.name = 'UnsupportedFrameworkError';
  }
}

/**
 * Error thrown when language is unsupported
 */
export class UnsupportedLanguageError extends TestAgentError {
  constructor(language: string, supportedLanguages: string[]) {
    super(
      `Language '${language}' is not supported. Supported languages: ${supportedLanguages.join(', ')}`,
      'UNSUPPORTED_LANGUAGE_ERROR',
      { language, supportedLanguages },
      false
    );
    this.name = 'UnsupportedLanguageError';
  }
}

/**
 * Error thrown when coverage threshold is not met
 */
export class CoverageThresholdError extends TestAgentError {
  constructor(
    actual: number,
    expected: number,
    type: string
  ) {
    super(
      `Coverage threshold not met for ${type}: actual ${actual}%, expected ${expected}%`,
      'COVERAGE_THRESHOLD_ERROR',
      { actual, expected, type },
      false
    );
    this.name = 'CoverageThresholdError';
  }
}

/**
 * Error thrown when test flakiness is detected
 */
export class TestFlakinessError extends TestAgentError {
  constructor(testName: string, failureRate: number) {
    super(
      `Test '${testName}' is flaky with failure rate of ${failureRate}%`,
      'TEST_FLAKINESS_ERROR',
      { testName, failureRate },
      true
    );
    this.name = 'TestFlakinessError';
  }
}

/**
 * Error thrown when resource limit is exceeded
 */
export class ResourceLimitError extends TestAgentError {
  constructor(resource: string, limit: number, actual: number) {
    super(
      `Resource limit exceeded for ${resource}: limit ${limit}, actual ${actual}`,
      'RESOURCE_LIMIT_ERROR',
      { resource, limit, actual },
      true
    );
    this.name = 'ResourceLimitError';
  }
}

/**
 * Error thrown when dependency is missing
 */
export class MissingDependencyError extends TestAgentError {
  constructor(dependency: string, reason?: string) {
    super(
      `Missing required dependency: ${dependency}${reason ? `. ${reason}` : ''}`,
      'MISSING_DEPENDENCY_ERROR',
      { dependency, reason },
      false
    );
    this.name = 'MissingDependencyError';
  }
}

/**
 * Error thrown when parallel execution fails
 */
export class ParallelExecutionError extends TestAgentError {
  constructor(message: string, failedWorkers: number[]) {
    super(
      message,
      'PARALLEL_EXECUTION_ERROR',
      { failedWorkers },
      true
    );
    this.name = 'ParallelExecutionError';
  }
}

/**
 * Error thrown when test aggregation fails
 */
export class TestAggregationError extends TestAgentError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 'TEST_AGGREGATION_ERROR', context, true);
    this.name = 'TestAggregationError';
  }
}

/**
 * Error thrown when snapshot comparison fails
 */
export class SnapshotMismatchError extends TestAgentError {
  constructor(testName: string, differences: string[]) {
    super(
      `Snapshot mismatch in test '${testName}'`,
      'SNAPSHOT_MISMATCH_ERROR',
      { testName, differences },
      false
    );
    this.name = 'SnapshotMismatchError';
  }
}

/**
 * Helper function to determine if an error is recoverable
 */
export function isRecoverableError(error: Error): boolean {
  return error instanceof TestAgentError && error.recoverable;
}

/**
 * Helper function to format error for logging
 */
export function formatError(error: Error): string {
  if (error instanceof TestAgentError) {
    return JSON.stringify(error.toJSON(), null, 2);
  }
  return `${error.name}: ${error.message}\n${error.stack}`;
}

/**
 * Error aggregator for collecting multiple errors
 */
export class ErrorAggregator {
  private errors: TestAgentError[] = [];
  private readonly maxErrors: number;

  constructor(maxErrors: number = 100) {
    this.maxErrors = maxErrors;
  }

  /**
   * Add an error to the aggregator
   */
  public addError(error: TestAgentError): void {
    if (this.errors.length < this.maxErrors) {
      this.errors.push(error);
    }
  }

  /**
   * Get all errors
   */
  public getErrors(): TestAgentError[] {
    return [...this.errors];
  }

  /**
   * Get error count
   */
  public getErrorCount(): number {
    return this.errors.length;
  }

  /**
   * Check if any errors are present
   */
  public hasErrors(): boolean {
    return this.errors.length > 0;
  }

  /**
   * Get recoverable errors
   */
  public getRecoverableErrors(): TestAgentError[] {
    return this.errors.filter(error => error.recoverable);
  }

  /**
   * Get non-recoverable errors
   */
  public getNonRecoverableErrors(): TestAgentError[] {
    return this.errors.filter(error => !error.recoverable);
  }

  /**
   * Clear all errors
   */
  public clear(): void {
    this.errors = [];
  }

  /**
   * Generate error report
   */
  public generateReport(): string {
    const report = [
      `Error Report: ${this.errors.length} error(s)`,
      '=' .repeat(50),
      ''
    ];

    this.errors.forEach((error, index) => {
      report.push(`Error ${index + 1}: ${error.name}`);
      report.push(`Code: ${error.code}`);
      report.push(`Message: ${error.message}`);
      report.push(`Recoverable: ${error.recoverable}`);
      report.push(`Timestamp: ${error.timestamp.toISOString()}`);
      if (error.context) {
        report.push(`Context: ${JSON.stringify(error.context, null, 2)}`);
      }
      report.push('-'.repeat(50));
      report.push('');
    });

    return report.join('\n');
  }
}

/**
 * Export all error classes
 */
export {
  TestAgentError,
  TestGenerationError,
  TestExecutionError,
  CoverageAnalysisError,
  TestParsingError,
  TestValidationError,
  TemplateError,
  MockGenerationError,
  AssertionGenerationError,
  TestTimeoutError,
  TestConfigurationError,
  UnsupportedFrameworkError,
  UnsupportedLanguageError,
  CoverageThresholdError,
  TestFlakinessError,
  ResourceLimitError,
  MissingDependencyError,
  ParallelExecutionError,
  TestAggregationError,
  SnapshotMismatchError
};
