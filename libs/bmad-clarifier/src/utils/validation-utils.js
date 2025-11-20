"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateAnswer = validateAnswer;
exports.validateAnswerType = validateAnswerType;
exports.validateRule = validateRule;
exports.validateRequirements = validateRequirements;
exports.validateSession = validateSession;
exports.validateConfig = validateConfig;
exports.normalizeAnswer = normalizeAnswer;
exports.createConfigSchema = createConfigSchema;
const tslib_1 = require("tslib");
const Joi = tslib_1.__importStar(require("joi"));
const clarification_types_1 = require("../types/clarification.types");
function validateAnswer(value, question) {
    const errors = [];
    const warnings = [];
    const suggestions = [];
    if (question.required && (value === null || value === undefined || value === '')) {
        errors.push('This question is required');
        return { isValid: false, errors };
    }
    const typeValidation = validateAnswerType(value, question.answerType);
    if (!typeValidation.isValid) {
        errors.push(...typeValidation.errors);
    }
    if (question.validationRules) {
        for (const rule of question.validationRules) {
            const ruleValidation = validateRule(value, rule);
            if (!ruleValidation.isValid) {
                errors.push(...ruleValidation.errors);
            }
        }
    }
    if (question.answerType === clarification_types_1.AnswerType.MULTIPLE_CHOICE && question.options) {
        if (!question.options.includes(value)) {
            errors.push(`Value must be one of: ${question.options.join(', ')}`);
        }
    }
    if (question.answerType === clarification_types_1.AnswerType.TEXT && typeof value === 'string') {
        if (value.length < 10) {
            warnings.push('Consider providing more details for better clarification');
        }
        if (value.toLowerCase().includes('not sure') ||
            value.toLowerCase().includes('maybe')) {
            suggestions.push('Try to be more specific if possible');
        }
    }
    return {
        isValid: errors.length === 0,
        errors,
        warnings: warnings.length > 0 ? warnings : undefined,
        suggestions: suggestions.length > 0 ? suggestions : undefined
    };
}
function validateAnswerType(value, answerType) {
    const errors = [];
    switch (answerType) {
        case clarification_types_1.AnswerType.TEXT:
            if (typeof value !== 'string') {
                errors.push('Answer must be text');
            }
            break;
        case clarification_types_1.AnswerType.NUMBER:
            if (typeof value !== 'number' && isNaN(Number(value))) {
                errors.push('Answer must be a number');
            }
            break;
        case clarification_types_1.AnswerType.YES_NO:
            if (typeof value === 'string') {
                const normalized = value.toLowerCase();
                if (!['yes', 'no', 'true', 'false', '1', '0'].includes(normalized)) {
                    errors.push('Answer must be yes or no');
                }
            }
            else if (typeof value !== 'boolean') {
                errors.push('Answer must be yes or no');
            }
            break;
        case clarification_types_1.AnswerType.DATE:
            if (!isValidDate(value)) {
                errors.push('Answer must be a valid date');
            }
            break;
        case clarification_types_1.AnswerType.LIST:
            if (!Array.isArray(value)) {
                if (typeof value === 'string') {
                    const items = value.split(/[,\n]/);
                    if (items.length === 0) {
                        errors.push('Answer must be a list');
                    }
                }
                else {
                    errors.push('Answer must be a list');
                }
            }
            break;
        case clarification_types_1.AnswerType.JSON:
            if (typeof value === 'string') {
                try {
                    JSON.parse(value);
                }
                catch {
                    errors.push('Answer must be valid JSON');
                }
            }
            else if (typeof value !== 'object') {
                errors.push('Answer must be a JSON object');
            }
            break;
        case clarification_types_1.AnswerType.URL:
            if (!isValidUrl(value)) {
                errors.push('Answer must be a valid URL');
            }
            break;
        case clarification_types_1.AnswerType.RANGE:
            if (!isValidRange(value)) {
                errors.push('Answer must be a range (e.g., "10-20" or [10, 20])');
            }
            break;
        case clarification_types_1.AnswerType.CODE:
            if (typeof value !== 'string') {
                errors.push('Answer must be code text');
            }
            break;
        case clarification_types_1.AnswerType.FILE:
            if (typeof value !== 'string' && typeof value !== 'object') {
                errors.push('Answer must be a file reference');
            }
            break;
    }
    return {
        isValid: errors.length === 0,
        errors
    };
}
function validateRule(value, rule) {
    const errors = [];
    switch (rule.type) {
        case 'required':
            if (value === null || value === undefined || value === '') {
                errors.push(rule.message);
            }
            break;
        case 'min':
            if (typeof value === 'string' && value.length < rule.value) {
                errors.push(rule.message);
            }
            else if (typeof value === 'number' && value < rule.value) {
                errors.push(rule.message);
            }
            else if (Array.isArray(value) && value.length < rule.value) {
                errors.push(rule.message);
            }
            break;
        case 'max':
            if (typeof value === 'string' && value.length > rule.value) {
                errors.push(rule.message);
            }
            else if (typeof value === 'number' && value > rule.value) {
                errors.push(rule.message);
            }
            else if (Array.isArray(value) && value.length > rule.value) {
                errors.push(rule.message);
            }
            break;
        case 'pattern':
            if (typeof value === 'string') {
                const regex = new RegExp(rule.value);
                if (!regex.test(value)) {
                    errors.push(rule.message);
                }
            }
            break;
        case 'custom':
            if (rule.validator && !rule.validator(value)) {
                errors.push(rule.message);
            }
            break;
    }
    return {
        isValid: errors.length === 0,
        errors
    };
}
function validateRequirements(requirements) {
    const errors = [];
    const warnings = [];
    if (requirements.functional.length === 0) {
        errors.push('At least one functional requirement is needed');
    }
    if (requirements.userContext.targetUsers.length === 0) {
        warnings.push('No target users specified');
    }
    if (requirements.successCriteria.length === 0) {
        warnings.push('No success criteria defined');
    }
    requirements.functional.forEach((req, index) => {
        if (!req.title || req.title.length === 0) {
            errors.push(`Functional requirement ${index + 1} missing title`);
        }
        if (!req.description || req.description.length === 0) {
            errors.push(`Functional requirement ${index + 1} missing description`);
        }
    });
    requirements.nonFunctional.forEach((req, index) => {
        if (!req.requirement || req.requirement.length === 0) {
            errors.push(`Non-functional requirement ${index + 1} missing requirement`);
        }
        if (!req.metric) {
            warnings.push(`Non-functional requirement ${index + 1} missing metric`);
        }
    });
    requirements.constraints.forEach((constraint, index) => {
        if (!constraint.description || constraint.description.length === 0) {
            errors.push(`Constraint ${index + 1} missing description`);
        }
    });
    requirements.successCriteria.forEach((criterion, index) => {
        if (!criterion.description || criterion.description.length === 0) {
            errors.push(`Success criterion ${index + 1} missing description`);
        }
        if (!criterion.verificationMethod) {
            warnings.push(`Success criterion ${index + 1} missing verification method`);
        }
    });
    return {
        isValid: errors.length === 0,
        errors,
        warnings: warnings.length > 0 ? warnings : undefined
    };
}
function validateSession(session) {
    const errors = [];
    const warnings = [];
    const suggestions = [];
    if (!session.isActive && session.state !== 'completed' && session.state !== 'cancelled') {
        warnings.push('Session is inactive but not completed');
    }
    const requiredQuestions = session.questions.filter(q => q.required);
    const answeredRequired = requiredQuestions.filter(q => session.answers.find(a => a.questionId === q.id));
    if (answeredRequired.length < requiredQuestions.length) {
        const unanswered = requiredQuestions.length - answeredRequired.length;
        errors.push(`${unanswered} required question(s) not answered`);
    }
    const answerRate = session.answers.length / Math.max(1, session.questions.length);
    if (answerRate < 0.5) {
        warnings.push('Less than 50% of questions answered');
        suggestions.push('Consider reducing the number of questions');
    }
    const latestConfidence = session.requirements.confidence;
    if (latestConfidence < 0.6) {
        warnings.push('Low confidence in requirements');
        suggestions.push('More clarification may be needed');
    }
    if (session.expiresAt && new Date() > session.expiresAt) {
        errors.push('Session has expired');
    }
    return {
        isValid: errors.length === 0,
        errors,
        warnings: warnings.length > 0 ? warnings : undefined,
        suggestions: suggestions.length > 0 ? suggestions : undefined
    };
}
function validateConfig(config, schema) {
    const result = schema.validate(config, { abortEarly: false });
    if (result.error) {
        const errors = result.error.details.map(d => d.message);
        return { isValid: false, errors };
    }
    return { isValid: true, errors: [] };
}
function isValidDate(value) {
    if (value instanceof Date) {
        return !isNaN(value.getTime());
    }
    if (typeof value === 'string') {
        const date = new Date(value);
        return !isNaN(date.getTime());
    }
    return false;
}
function isValidUrl(value) {
    if (typeof value !== 'string')
        return false;
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol);
    }
    catch {
        return false;
    }
}
function isValidRange(value) {
    if (typeof value === 'string') {
        return /^\d+\s*-\s*\d+$/.test(value);
    }
    if (Array.isArray(value)) {
        return value.length === 2 &&
            typeof value[0] === 'number' &&
            typeof value[1] === 'number';
    }
    if (typeof value === 'object' && value !== null) {
        return 'min' in value && 'max' in value &&
            typeof value.min === 'number' &&
            typeof value.max === 'number';
    }
    return false;
}
function normalizeAnswer(value, answerType) {
    switch (answerType) {
        case clarification_types_1.AnswerType.TEXT:
            return String(value).trim();
        case clarification_types_1.AnswerType.NUMBER:
            return Number(value);
        case clarification_types_1.AnswerType.YES_NO:
            if (typeof value === 'string') {
                const normalized = value.toLowerCase();
                return ['yes', 'true', '1'].includes(normalized);
            }
            return Boolean(value);
        case clarification_types_1.AnswerType.DATE:
            if (value instanceof Date)
                return value;
            return new Date(value);
        case clarification_types_1.AnswerType.LIST:
            if (Array.isArray(value))
                return value;
            if (typeof value === 'string') {
                return value.split(/[,\n]/).map(item => item.trim()).filter(Boolean);
            }
            return [value];
        case clarification_types_1.AnswerType.JSON:
            if (typeof value === 'string') {
                try {
                    return JSON.parse(value);
                }
                catch {
                    return value;
                }
            }
            return value;
        case clarification_types_1.AnswerType.RANGE:
            if (typeof value === 'string') {
                const match = value.match(/(\d+)\s*-\s*(\d+)/);
                if (match) {
                    return [Number(match[1]), Number(match[2])];
                }
            }
            return value;
        default:
            return value;
    }
}
function createConfigSchema() {
    return Joi.object({
        maxQuestions: Joi.number().integer().min(1).max(50).required(),
        maxRounds: Joi.number().integer().min(1).max(10).required(),
        questionTimeout: Joi.number().integer().min(1000).required(),
        sessionTimeout: Joi.number().integer().min(60000).required(),
        minConfidence: Joi.number().min(0).max(1).required(),
        enableLearning: Joi.boolean().required(),
        enableLLM: Joi.boolean().required(),
        llmConfig: Joi.object({
            provider: Joi.string().valid('openai', 'anthropic', 'local').required(),
            model: Joi.string().required(),
            apiKey: Joi.string().when('provider', {
                is: 'local',
                then: Joi.optional(),
                otherwise: Joi.required()
            }),
            temperature: Joi.number().min(0).max(2).optional(),
            maxTokens: Joi.number().integer().min(1).optional(),
            systemPrompt: Joi.string().optional(),
            retryConfig: Joi.object({
                maxRetries: Joi.number().integer().min(0).max(10).required(),
                retryDelay: Joi.number().integer().min(100).required(),
                backoffMultiplier: Joi.number().min(1).required()
            }).optional()
        }).when('enableLLM', {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional()
        }),
        cacheEnabled: Joi.boolean().required(),
        cacheTTL: Joi.number().integer().min(1000).required(),
        persistence: Joi.object({
            enabled: Joi.boolean().required(),
            path: Joi.string().when('enabled', {
                is: true,
                then: Joi.required(),
                otherwise: Joi.optional()
            }),
            autoSave: Joi.boolean().required(),
            saveInterval: Joi.number().integer().min(1000).required()
        }).required(),
        analytics: Joi.object({
            enabled: Joi.boolean().required(),
            trackPatterns: Joi.boolean().required(),
            trackSuccess: Joi.boolean().required()
        }).required()
    });
}
