/**
 * Contract Validator
 * Comprehensive validation for US-A contracts with binary pass/fail results
 */
import { USAContract, USAContractValidationResult } from '../types/contract.types';
/**
 * Validation rule interface
 */
export interface ValidationRule {
    id: string;
    name: string;
    description: string;
    category: 'structure' | 'intent' | 'scope' | 'compliance' | 'acceptance' | 'execution';
    severity: 'error' | 'warning' | 'info';
    validate: (contract: USAContract) => ValidationRuleResult;
}
/**
 * Validation rule result
 */
export interface ValidationRuleResult {
    passed: boolean;
    message?: string;
    details?: any;
    suggestions?: string[];
}
/**
 * Validation configuration
 */
export interface ValidatorConfig {
    /** Enable schema validation (default: true) */
    schemaValidation?: boolean;
    /** Enable intent validation (default: true) */
    intentValidation?: boolean;
    /** Enable scope validation (default: true) */
    scopeValidation?: boolean;
    /** Enable compliance validation (default: true) */
    complianceValidation?: boolean;
    /** Enable acceptance criteria validation (default: true) */
    acceptanceValidation?: boolean;
    /** Maximum validation time in ms (default: 500) */
    timeout?: number;
    /** Custom validation rules */
    customRules?: ValidationRule[];
    /** Parallel rule execution (default: true) */
    parallel?: boolean;
    /** Fail fast on first error (default: false) */
    failFast?: boolean;
}
/**
 * Contract Validator Class
 * Provides comprehensive validation with deterministic pass/fail results
 */
export declare class ContractValidator {
    private config;
    private parser;
    private rules;
    private ruleCategories;
    constructor(config?: ValidatorConfig);
    /**
     * Validate a contract
     */
    validate(contract: USAContract): Promise<USAContractValidationResult>;
    /**
     * Validate contract from file
     */
    validateFile(filePath: string): Promise<USAContractValidationResult>;
    /**
     * Initialize built-in validation rules
     */
    private initializeBuiltInRules;
    /**
     * Add a validation rule
     */
    addRule(rule: ValidationRule): void;
    /**
     * Remove a validation rule
     */
    removeRule(ruleId: string): boolean;
    /**
     * Validate a specific category
     */
    private validateCategory;
    /**
     * Check if category should be validated
     */
    private shouldValidateCategory;
    /**
     * Generate suggestions based on validation results
     */
    private generateSuggestions;
    /**
     * Create a failure result
     */
    private createFailureResult;
    /**
     * Get all registered rules
     */
    getRules(): ValidationRule[];
    /**
     * Get rules by category
     */
    getRulesByCategory(category: ValidationRule['category']): ValidationRule[];
    /**
     * Validate contract integrity
     */
    validateIntegrity(contract: USAContract): Promise<{
        valid: boolean;
        hash: string;
        expectedHash?: string;
    }>;
}
//# sourceMappingURL=contract-validator.d.ts.map