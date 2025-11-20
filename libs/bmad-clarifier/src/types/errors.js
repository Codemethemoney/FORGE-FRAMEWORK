"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ErrorCodes = exports.InvalidConfigError = exports.ConfigurationError = exports.RequirementValidationError = exports.ValidationError = exports.LLMRateLimitError = exports.LLMError = exports.IntegrationError = exports.PatternNotFoundError = exports.LearningError = exports.InvalidAnswerError = exports.QuestionTimeoutError = exports.QuestionGenerationError = exports.QuestionError = exports.AmbiguityThresholdError = exports.InvalidPromptError = exports.AnalysisError = exports.SessionNotFoundError = exports.SessionExpiredError = exports.SessionError = exports.ClarificationError = void 0;
exports.isClarificationError = isClarificationError;
exports.isRecoverableError = isRecoverableError;
class ClarificationError extends Error {
    code;
    details;
    recoverable;
    constructor(message, code, details, recoverable = true) {
        super(message);
        this.name = 'ClarificationError';
        this.code = code;
        this.details = details;
        this.recoverable = recoverable;
        Object.setPrototypeOf(this, ClarificationError.prototype);
    }
}
exports.ClarificationError = ClarificationError;
class SessionError extends ClarificationError {
    constructor(message, details) {
        super(message, 'SESSION_ERROR', details);
        this.name = 'SessionError';
    }
}
exports.SessionError = SessionError;
class SessionExpiredError extends SessionError {
    constructor(sessionId) {
        super(`Session ${sessionId} has expired`, { sessionId });
        this.name = 'SessionExpiredError';
    }
}
exports.SessionExpiredError = SessionExpiredError;
class SessionNotFoundError extends SessionError {
    constructor(sessionId) {
        super(`Session ${sessionId} not found`, { sessionId });
        this.name = 'SessionNotFoundError';
    }
}
exports.SessionNotFoundError = SessionNotFoundError;
class AnalysisError extends ClarificationError {
    constructor(message, details) {
        super(message, 'ANALYSIS_ERROR', details);
        this.name = 'AnalysisError';
    }
}
exports.AnalysisError = AnalysisError;
class InvalidPromptError extends AnalysisError {
    constructor(reason) {
        super(`Invalid prompt: ${reason}`, { reason });
        this.name = 'InvalidPromptError';
    }
}
exports.InvalidPromptError = InvalidPromptError;
class AmbiguityThresholdError extends AnalysisError {
    constructor(score, threshold) {
        super(`Ambiguity score ${score} exceeds threshold ${threshold}`, { score, threshold });
        this.name = 'AmbiguityThresholdError';
    }
}
exports.AmbiguityThresholdError = AmbiguityThresholdError;
class QuestionError extends ClarificationError {
    constructor(message, details) {
        super(message, 'QUESTION_ERROR', details);
        this.name = 'QuestionError';
    }
}
exports.QuestionError = QuestionError;
class QuestionGenerationError extends QuestionError {
    constructor(reason) {
        super(`Failed to generate questions: ${reason}`, { reason });
        this.name = 'QuestionGenerationError';
    }
}
exports.QuestionGenerationError = QuestionGenerationError;
class QuestionTimeoutError extends QuestionError {
    constructor(questionId, timeout) {
        super(`Question ${questionId} timed out after ${timeout}ms`, { questionId, timeout });
        this.name = 'QuestionTimeoutError';
    }
}
exports.QuestionTimeoutError = QuestionTimeoutError;
class InvalidAnswerError extends QuestionError {
    constructor(questionId, reason) {
        super(`Invalid answer for question ${questionId}: ${reason}`, { questionId, reason });
        this.name = 'InvalidAnswerError';
    }
}
exports.InvalidAnswerError = InvalidAnswerError;
class LearningError extends ClarificationError {
    constructor(message, details) {
        super(message, 'LEARNING_ERROR', details);
        this.name = 'LearningError';
    }
}
exports.LearningError = LearningError;
class PatternNotFoundError extends LearningError {
    constructor(patternId) {
        super(`Pattern ${patternId} not found`, { patternId });
        this.name = 'PatternNotFoundError';
    }
}
exports.PatternNotFoundError = PatternNotFoundError;
class IntegrationError extends ClarificationError {
    constructor(message, details) {
        super(message, 'INTEGRATION_ERROR', details, false);
        this.name = 'IntegrationError';
    }
}
exports.IntegrationError = IntegrationError;
class LLMError extends IntegrationError {
    constructor(provider, reason) {
        super(`LLM error (${provider}): ${reason}`, { provider, reason });
        this.name = 'LLMError';
    }
}
exports.LLMError = LLMError;
class LLMRateLimitError extends IntegrationError {
    constructor(provider, retryAfter) {
        super(`LLM error (${provider}): Rate limit exceeded`, {
            provider,
            reason: 'Rate limit exceeded',
            retryAfter
        });
        this.name = 'LLMRateLimitError';
    }
}
exports.LLMRateLimitError = LLMRateLimitError;
class ValidationError extends ClarificationError {
    constructor(message, details) {
        super(message, 'VALIDATION_ERROR', details);
        this.name = 'ValidationError';
    }
}
exports.ValidationError = ValidationError;
class RequirementValidationError extends ValidationError {
    constructor(requirement, reason) {
        super(`Requirement validation failed for ${requirement}: ${reason}`, { requirement, reason });
        this.name = 'RequirementValidationError';
    }
}
exports.RequirementValidationError = RequirementValidationError;
class ConfigurationError extends ClarificationError {
    constructor(message, details) {
        super(message, 'CONFIGURATION_ERROR', details, false);
        this.name = 'ConfigurationError';
    }
}
exports.ConfigurationError = ConfigurationError;
class InvalidConfigError extends ConfigurationError {
    constructor(field, value, reason) {
        super(`Invalid configuration for ${field}: ${reason}`, { field, value, reason });
        this.name = 'InvalidConfigError';
    }
}
exports.InvalidConfigError = InvalidConfigError;
exports.ErrorCodes = {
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
};
function isClarificationError(error) {
    return error instanceof ClarificationError;
}
function isRecoverableError(error) {
    return isClarificationError(error) && error.recoverable;
}
