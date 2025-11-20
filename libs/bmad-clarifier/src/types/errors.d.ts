/**
 * @file errors.ts
 * @description Custom error definitions for the Clarification Engine
 * @version 1.0.0
 * @license MIT
 */
/**
 * Base clarification error
 */
export declare class ClarificationError extends Error {
    readonly code: string;
    readonly details?: any;
    readonly recoverable: boolean;
    constructor(message: string, code: string, details?: any, recoverable?: boolean);
}
/**
 * Session-related errors
 */
export declare class SessionError extends ClarificationError {
    constructor(message: string, details?: any);
}
export declare class SessionExpiredError extends SessionError {
    constructor(sessionId: string);
}
export declare class SessionNotFoundError extends SessionError {
    constructor(sessionId: string);
}
/**
 * Analysis-related errors
 */
export declare class AnalysisError extends ClarificationError {
    constructor(message: string, details?: any);
}
export declare class InvalidPromptError extends AnalysisError {
    constructor(reason: string);
}
export declare class AmbiguityThresholdError extends AnalysisError {
    constructor(score: number, threshold: number);
}
/**
 * Question-related errors
 */
export declare class QuestionError extends ClarificationError {
    constructor(message: string, details?: any);
}
export declare class QuestionGenerationError extends QuestionError {
    constructor(reason: string);
}
export declare class QuestionTimeoutError extends QuestionError {
    constructor(questionId: string, timeout: number);
}
export declare class InvalidAnswerError extends QuestionError {
    constructor(questionId: string, reason: string);
}
/**
 * Learning-related errors
 */
export declare class LearningError extends ClarificationError {
    constructor(message: string, details?: any);
}
export declare class PatternNotFoundError extends LearningError {
    constructor(patternId: string);
}
/**
 * Integration-related errors
 */
export declare class IntegrationError extends ClarificationError {
    constructor(message: string, details?: any);
}
export declare class LLMError extends IntegrationError {
    constructor(provider: string, reason: string);
}
export declare class LLMRateLimitError extends LLMError {
    constructor(provider: string, retryAfter?: number);
}
/**
 * Validation-related errors
 */
export declare class ValidationError extends ClarificationError {
    constructor(message: string, details?: any);
}
export declare class RequirementValidationError extends ValidationError {
    constructor(requirement: string, reason: string);
}
/**
 * Configuration-related errors
 */
export declare class ConfigurationError extends ClarificationError {
    constructor(message: string, details?: any);
}
export declare class InvalidConfigError extends ConfigurationError {
    constructor(field: string, value: any, reason: string);
}
/**
 * Error codes for quick reference
 */
export declare const ErrorCodes: {
    readonly SESSION_ERROR: "SESSION_ERROR";
    readonly SESSION_EXPIRED: "SESSION_EXPIRED";
    readonly SESSION_NOT_FOUND: "SESSION_NOT_FOUND";
    readonly ANALYSIS_ERROR: "ANALYSIS_ERROR";
    readonly INVALID_PROMPT: "INVALID_PROMPT";
    readonly AMBIGUITY_THRESHOLD: "AMBIGUITY_THRESHOLD";
    readonly QUESTION_ERROR: "QUESTION_ERROR";
    readonly QUESTION_GENERATION: "QUESTION_GENERATION";
    readonly QUESTION_TIMEOUT: "QUESTION_TIMEOUT";
    readonly INVALID_ANSWER: "INVALID_ANSWER";
    readonly LEARNING_ERROR: "LEARNING_ERROR";
    readonly PATTERN_NOT_FOUND: "PATTERN_NOT_FOUND";
    readonly INTEGRATION_ERROR: "INTEGRATION_ERROR";
    readonly LLM_ERROR: "LLM_ERROR";
    readonly LLM_RATE_LIMIT: "LLM_RATE_LIMIT";
    readonly VALIDATION_ERROR: "VALIDATION_ERROR";
    readonly REQUIREMENT_VALIDATION: "REQUIREMENT_VALIDATION";
    readonly CONFIGURATION_ERROR: "CONFIGURATION_ERROR";
    readonly INVALID_CONFIG: "INVALID_CONFIG";
};
/**
 * Type guard for clarification errors
 */
export declare function isClarificationError(error: any): error is ClarificationError;
/**
 * Type guard for recoverable errors
 */
export declare function isRecoverableError(error: any): boolean;
//# sourceMappingURL=errors.d.ts.map