/**
 * @file errors.ts
 * @description Custom error definitions for the Clarification Engine
 * @version 1.0.0
 * @license MIT
 */

/**
 * Base clarification error
 */
export class ClarificationError extends Error {
  public readonly code: string;
  public readonly details?: any;
  public readonly recoverable: boolean;
  
  constructor(
    message: string,
    code: string,
    details?: any,
    recoverable = true
  ) {
    super(message);
    this.name = 'ClarificationError';
    this.code = code;
    this.details = details;
    this.recoverable = recoverable;
    Object.setPrototypeOf(this, ClarificationError.prototype);
  }
}

/**
 * Session-related errors
 */
export class SessionError extends ClarificationError {
  constructor(message: string, details?: any) {
    super(message, 'SESSION_ERROR', details);
    this.name = 'SessionError';
  }
}

export class SessionExpiredError extends SessionError {
  constructor(sessionId: string) {
    super(`Session ${sessionId} has expired`, { sessionId });
    this.name = 'SessionExpiredError';
  }
}

export class SessionNotFoundError extends SessionError {
  constructor(sessionId: string) {
    super(`Session ${sessionId} not found`, { sessionId });
    this.name = 'SessionNotFoundError';
  }
}

/**
 * Analysis-related errors
 */
export class AnalysisError extends ClarificationError {
  constructor(message: string, details?: any) {
    super(message, 'ANALYSIS_ERROR', details);
    this.name = 'AnalysisError';
  }
}

export class InvalidPromptError extends AnalysisError {
  constructor(reason: string) {
    super(`Invalid prompt: ${reason}`, { reason });
    this.name = 'InvalidPromptError';
  }
}

export class AmbiguityThresholdError extends AnalysisError {
  constructor(score: number, threshold: number) {
    super(
      `Ambiguity score ${score} exceeds threshold ${threshold}`,
      { score, threshold }
    );
    this.name = 'AmbiguityThresholdError';
  }
}

/**
 * Question-related errors
 */
export class QuestionError extends ClarificationError {
  constructor(message: string, details?: any) {
    super(message, 'QUESTION_ERROR', details);
    this.name = 'QuestionError';
  }
}

export class QuestionGenerationError extends QuestionError {
  constructor(reason: string) {
    super(`Failed to generate questions: ${reason}`, { reason });
    this.name = 'QuestionGenerationError';
  }
}

export class QuestionTimeoutError extends QuestionError {
  constructor(questionId: string, timeout: number) {
    super(
      `Question ${questionId} timed out after ${timeout}ms`,
      { questionId, timeout }
    );
    this.name = 'QuestionTimeoutError';
  }
}

export class InvalidAnswerError extends QuestionError {
  constructor(questionId: string, reason: string) {
    super(
      `Invalid answer for question ${questionId}: ${reason}`,
      { questionId, reason }
    );
    this.name = 'InvalidAnswerError';
  }
}

/**
 * Learning-related errors
 */
export class LearningError extends ClarificationError {
  constructor(message: string, details?: any) {
    super(message, 'LEARNING_ERROR', details);
    this.name = 'LearningError';
  }
}

export class PatternNotFoundError extends LearningError {
  constructor(patternId: string) {
    super(`Pattern ${patternId} not found`, { patternId });
    this.name = 'PatternNotFoundError';
  }
}

/**
 * Integration-related errors
 */
export class IntegrationError extends ClarificationError {
  constructor(message: string, details?: any) {
    super(message, 'INTEGRATION_ERROR', details, false);
    this.name = 'IntegrationError';
  }
}

export class LLMError extends IntegrationError {
  constructor(provider: string, reason: string) {
    super(`LLM error (${provider}): ${reason}`, { provider, reason });
    this.name = 'LLMError';
  }
}

export class LLMRateLimitError extends LLMError {
  constructor(provider: string, retryAfter?: number) {
    super(provider, 'Rate limit exceeded');
    this.name = 'LLMRateLimitError';
    this.details = { ...this.details, retryAfter };
  }
}

/**
 * Validation-related errors
 */
export class ValidationError extends ClarificationError {
  constructor(message: string, details?: any) {
    super(message, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

export class RequirementValidationError extends ValidationError {
  constructor(requirement: string, reason: string) {
    super(
      `Requirement validation failed for ${requirement}: ${reason}`,
      { requirement, reason }
    );
    this.name = 'RequirementValidationError';
  }
}

/**
 * Configuration-related errors
 */
export class ConfigurationError extends ClarificationError {
  constructor(message: string, details?: any) {
    super(message, 'CONFIGURATION_ERROR', details, false);
    this.name = 'ConfigurationError';
  }
}

export class InvalidConfigError extends ConfigurationError {
  constructor(field: string, value: any, reason: string) {
    super(
      `Invalid configuration for ${field}: ${reason}`,
      { field, value, reason }
    );
    this.name = 'InvalidConfigError';
  }
}

/**
 * Error codes for quick reference
 */
export const ErrorCodes = {
  SESSION_ERROR: 'SESSION_ERROR',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  SESSION_NOT_FOUND: 'SESSION_NOT_FOUND',
  ANALYSIS_ERROR: 'ANALYSIS_ERROR',
  INVALID_PROMPT: 'INVALID_PROMPT',
  AMBIGUITY_THRESHOLD: 'AMBIGUITY_THRESHOLD',
  QUESTION_ERROR: 'QUESTION_ERROR',
  QUESTION_GENERATION: 'QUESTION_GENERATION',
  QUESTION_TIMEOUT: 'QUESTION_TIMEOUT',
  INVALID_ANSWER: 'INVALID_ANSWER',
  LEARNING_ERROR: 'LEARNING_ERROR',
  PATTERN_NOT_FOUND: 'PATTERN_NOT_FOUND',
  INTEGRATION_ERROR: 'INTEGRATION_ERROR',
  LLM_ERROR: 'LLM_ERROR',
  LLM_RATE_LIMIT: 'LLM_RATE_LIMIT',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  REQUIREMENT_VALIDATION: 'REQUIREMENT_VALIDATION',
  CONFIGURATION_ERROR: 'CONFIGURATION_ERROR',
  INVALID_CONFIG: 'INVALID_CONFIG'
} as const;

/**
 * Type guard for clarification errors
 */
export function isClarificationError(error: any): error is ClarificationError {
  return error instanceof ClarificationError;
}

/**
 * Type guard for recoverable errors
 */
export function isRecoverableError(error: any): boolean {
  return isClarificationError(error) && error.recoverable;
}
