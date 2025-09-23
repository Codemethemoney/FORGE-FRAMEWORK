/**
 * @forge/usa-validator - US-A Contract Validation Module
 * Validates contracts against US-A specification rules
 */

import { USAContract } from '@forge/usa-contracts';

export * from './types';
export * from './validator';
export * from './rules';

// Validator version
export const USA_VALIDATOR_VERSION = '0.0.0';

// Main validator interface
export interface ContractValidator {
  validate(contract: any): ValidationResult;
  validateSchema(contract: any, schema: any): ValidationResult;
  validateRules(contract: any, rules: ValidationRule[]): ValidationResult;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  metadata?: Record<string, any>;
}

export interface ValidationError {
  code: string;
  message: string;
  path?: string;
  value?: any;
}

export interface ValidationWarning {
  code: string;
  message: string;
  path?: string;
}

export interface ValidationRule {
  id: string;
  name: string;
  description: string;
  validate: (value: any, context?: any) => boolean | ValidationError;
}

// Placeholder exports
export const types = {};
export const validator = {};
export const rules = {};
