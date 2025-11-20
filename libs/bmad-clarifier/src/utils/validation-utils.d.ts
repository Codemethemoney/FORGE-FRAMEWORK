/**
 * @file validation-utils.ts
 * @description Validation utilities for the Clarification Engine
 * @version 1.0.0
 * @license MIT
 */
import * as Joi from 'joi';
import { Question, AnswerType, ValidationRule, RequirementContext, ConversationSession } from '../types/clarification.types';
/**
 * Validation result
 */
export interface ValidationResult {
    isValid: boolean;
    errors: string[];
    warnings?: string[];
    suggestions?: string[];
}
/**
 * Validate an answer against a question
 */
export declare function validateAnswer(value: any, question: Question): ValidationResult;
/**
 * Validate answer type
 */
export declare function validateAnswerType(value: any, answerType: AnswerType): ValidationResult;
/**
 * Validate a single rule
 */
export declare function validateRule(value: any, rule: ValidationRule): ValidationResult;
/**
 * Validate requirements context
 */
export declare function validateRequirements(requirements: RequirementContext): ValidationResult;
/**
 * Validate session completeness
 */
export declare function validateSession(session: ConversationSession): ValidationResult;
/**
 * Validate configuration using Joi
 */
export declare function validateConfig<T>(config: any, schema: Joi.Schema): ValidationResult;
/**
 * Normalize answer value
 */
export declare function normalizeAnswer(value: any, answerType: AnswerType): any;
/**
 * Create validation schema for clarification config
 */
export declare function createConfigSchema(): Joi.Schema;
//# sourceMappingURL=validation-utils.d.ts.map