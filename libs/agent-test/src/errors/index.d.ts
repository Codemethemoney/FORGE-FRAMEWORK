export declare class TestAgentError extends Error {
    readonly code: string;
    readonly context?: Record<string, any>;
    readonly timestamp: Date;
    readonly recoverable: boolean;
    constructor(message: string, code?: string, context?: Record<string, any>, recoverable?: boolean);
    toJSON(): Record<string, any>;
}
export declare class TestGenerationError extends TestAgentError {
    constructor(message: string, context?: Record<string, any>);
}
export declare class TestExecutionError extends TestAgentError {
    constructor(message: string, context?: Record<string, any>);
}
export declare class CoverageAnalysisError extends TestAgentError {
    constructor(message: string, context?: Record<string, any>);
}
export declare class TestParsingError extends TestAgentError {
    constructor(message: string, context?: Record<string, any>);
}
export declare class TestValidationError extends TestAgentError {
    constructor(message: string, context?: Record<string, any>);
}
export declare class TemplateError extends TestAgentError {
    constructor(message: string, context?: Record<string, any>);
}
export declare class MockGenerationError extends TestAgentError {
    constructor(message: string, context?: Record<string, any>);
}
export declare class AssertionGenerationError extends TestAgentError {
    constructor(message: string, context?: Record<string, any>);
}
export declare class TestTimeoutError extends TestAgentError {
    constructor(message: string, context?: Record<string, any>);
}
export declare class TestConfigurationError extends TestAgentError {
    constructor(message: string, context?: Record<string, any>);
}
export declare class UnsupportedFrameworkError extends TestAgentError {
    constructor(framework: string, supportedFrameworks: string[]);
}
export declare class UnsupportedLanguageError extends TestAgentError {
    constructor(language: string, supportedLanguages: string[]);
}
export declare class CoverageThresholdError extends TestAgentError {
    constructor(actual: number, expected: number, type: string);
}
export declare class TestFlakinessError extends TestAgentError {
    constructor(testName: string, failureRate: number);
}
export declare class ResourceLimitError extends TestAgentError {
    constructor(resource: string, limit: number, actual: number);
}
export declare class MissingDependencyError extends TestAgentError {
    constructor(dependency: string, reason?: string);
}
export declare class ParallelExecutionError extends TestAgentError {
    constructor(message: string, failedWorkers: number[]);
}
export declare class TestAggregationError extends TestAgentError {
    constructor(message: string, context?: Record<string, any>);
}
export declare class SnapshotMismatchError extends TestAgentError {
    constructor(testName: string, differences: string[]);
}
export declare function isRecoverableError(error: Error): boolean;
export declare function formatError(error: Error): string;
export declare class ErrorAggregator {
    private errors;
    private readonly maxErrors;
    constructor(maxErrors?: number);
    addError(error: TestAgentError): void;
    getErrors(): TestAgentError[];
    getErrorCount(): number;
    hasErrors(): boolean;
    getRecoverableErrors(): TestAgentError[];
    getNonRecoverableErrors(): TestAgentError[];
    clear(): void;
    generateReport(): string;
}
//# sourceMappingURL=index.d.ts.map