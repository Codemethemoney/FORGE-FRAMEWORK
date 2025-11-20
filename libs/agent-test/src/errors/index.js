export class TestAgentError extends Error {
    code;
    context;
    timestamp;
    recoverable;
    constructor(message, code = 'TEST_AGENT_ERROR', context, recoverable = false) {
        super(message);
        this.name = 'TestAgentError';
        this.code = code;
        this.context = context;
        this.timestamp = new Date();
        this.recoverable = recoverable;
        Error.captureStackTrace(this, this.constructor);
    }
    toJSON() {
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
export class TestGenerationError extends TestAgentError {
    constructor(message, context) {
        super(message, 'TEST_GENERATION_ERROR', context, true);
        this.name = 'TestGenerationError';
    }
}
export class TestExecutionError extends TestAgentError {
    constructor(message, context) {
        super(message, 'TEST_EXECUTION_ERROR', context, true);
        this.name = 'TestExecutionError';
    }
}
export class CoverageAnalysisError extends TestAgentError {
    constructor(message, context) {
        super(message, 'COVERAGE_ANALYSIS_ERROR', context, true);
        this.name = 'CoverageAnalysisError';
    }
}
export class TestParsingError extends TestAgentError {
    constructor(message, context) {
        super(message, 'TEST_PARSING_ERROR', context, false);
        this.name = 'TestParsingError';
    }
}
export class TestValidationError extends TestAgentError {
    constructor(message, context) {
        super(message, 'TEST_VALIDATION_ERROR', context, false);
        this.name = 'TestValidationError';
    }
}
export class TemplateError extends TestAgentError {
    constructor(message, context) {
        super(message, 'TEMPLATE_ERROR', context, true);
        this.name = 'TemplateError';
    }
}
export class MockGenerationError extends TestAgentError {
    constructor(message, context) {
        super(message, 'MOCK_GENERATION_ERROR', context, true);
        this.name = 'MockGenerationError';
    }
}
export class AssertionGenerationError extends TestAgentError {
    constructor(message, context) {
        super(message, 'ASSERTION_GENERATION_ERROR', context, true);
        this.name = 'AssertionGenerationError';
    }
}
export class TestTimeoutError extends TestAgentError {
    constructor(message, context) {
        super(message, 'TEST_TIMEOUT_ERROR', context, true);
        this.name = 'TestTimeoutError';
    }
}
export class TestConfigurationError extends TestAgentError {
    constructor(message, context) {
        super(message, 'TEST_CONFIGURATION_ERROR', context, false);
        this.name = 'TestConfigurationError';
    }
}
export class UnsupportedFrameworkError extends TestAgentError {
    constructor(framework, supportedFrameworks) {
        super(`Framework '${framework}' is not supported. Supported frameworks: ${supportedFrameworks.join(', ')}`, 'UNSUPPORTED_FRAMEWORK_ERROR', { framework, supportedFrameworks }, false);
        this.name = 'UnsupportedFrameworkError';
    }
}
export class UnsupportedLanguageError extends TestAgentError {
    constructor(language, supportedLanguages) {
        super(`Language '${language}' is not supported. Supported languages: ${supportedLanguages.join(', ')}`, 'UNSUPPORTED_LANGUAGE_ERROR', { language, supportedLanguages }, false);
        this.name = 'UnsupportedLanguageError';
    }
}
export class CoverageThresholdError extends TestAgentError {
    constructor(actual, expected, type) {
        super(`Coverage threshold not met for ${type}: actual ${actual}%, expected ${expected}%`, 'COVERAGE_THRESHOLD_ERROR', { actual, expected, type }, false);
        this.name = 'CoverageThresholdError';
    }
}
export class TestFlakinessError extends TestAgentError {
    constructor(testName, failureRate) {
        super(`Test '${testName}' is flaky with failure rate of ${failureRate}%`, 'TEST_FLAKINESS_ERROR', { testName, failureRate }, true);
        this.name = 'TestFlakinessError';
    }
}
export class ResourceLimitError extends TestAgentError {
    constructor(resource, limit, actual) {
        super(`Resource limit exceeded for ${resource}: limit ${limit}, actual ${actual}`, 'RESOURCE_LIMIT_ERROR', { resource, limit, actual }, true);
        this.name = 'ResourceLimitError';
    }
}
export class MissingDependencyError extends TestAgentError {
    constructor(dependency, reason) {
        super(`Missing required dependency: ${dependency}${reason ? `. ${reason}` : ''}`, 'MISSING_DEPENDENCY_ERROR', { dependency, reason }, false);
        this.name = 'MissingDependencyError';
    }
}
export class ParallelExecutionError extends TestAgentError {
    constructor(message, failedWorkers) {
        super(message, 'PARALLEL_EXECUTION_ERROR', { failedWorkers }, true);
        this.name = 'ParallelExecutionError';
    }
}
export class TestAggregationError extends TestAgentError {
    constructor(message, context) {
        super(message, 'TEST_AGGREGATION_ERROR', context, true);
        this.name = 'TestAggregationError';
    }
}
export class SnapshotMismatchError extends TestAgentError {
    constructor(testName, differences) {
        super(`Snapshot mismatch in test '${testName}'`, 'SNAPSHOT_MISMATCH_ERROR', { testName, differences }, false);
        this.name = 'SnapshotMismatchError';
    }
}
export function isRecoverableError(error) {
    return error instanceof TestAgentError && error.recoverable;
}
export function formatError(error) {
    if (error instanceof TestAgentError) {
        return JSON.stringify(error.toJSON(), null, 2);
    }
    return `${error.name}: ${error.message}\n${error.stack}`;
}
export class ErrorAggregator {
    errors = [];
    maxErrors;
    constructor(maxErrors = 100) {
        this.maxErrors = maxErrors;
    }
    addError(error) {
        if (this.errors.length < this.maxErrors) {
            this.errors.push(error);
        }
    }
    getErrors() {
        return [...this.errors];
    }
    getErrorCount() {
        return this.errors.length;
    }
    hasErrors() {
        return this.errors.length > 0;
    }
    getRecoverableErrors() {
        return this.errors.filter(error => error.recoverable);
    }
    getNonRecoverableErrors() {
        return this.errors.filter(error => !error.recoverable);
    }
    clear() {
        this.errors = [];
    }
    generateReport() {
        const report = [
            `Error Report: ${this.errors.length} error(s)`,
            '='.repeat(50),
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
