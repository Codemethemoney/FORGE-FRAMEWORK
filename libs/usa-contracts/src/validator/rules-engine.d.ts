/**
 * Validation Rules Engine
 * Manages validation rules with parallel execution and priority handling
 */
import { USAContract } from '../types/contract.types';
import { ValidationRule, ValidationRuleResult } from './contract-validator';
import { EventEmitter } from 'events';
/**
 * Rule execution context
 */
export interface RuleContext {
    contract: USAContract;
    previousResults: Map<string, ValidationRuleResult>;
    metadata: Record<string, any>;
}
/**
 * Rule set configuration
 */
export interface RuleSet {
    id: string;
    name: string;
    description: string;
    rules: ValidationRule[];
    enabled: boolean;
}
/**
 * Rule execution options
 */
export interface ExecutionOptions {
    parallel?: boolean;
    maxConcurrency?: number;
    timeout?: number;
    failFast?: boolean;
    categories?: string[];
    severities?: ('error' | 'warning' | 'info')[];
    skipRules?: string[];
    onlyRules?: string[];
}
/**
 * Rule execution result
 */
export interface ExecutionResult {
    ruleId: string;
    category: string;
    duration: number;
    result: ValidationRuleResult;
    error?: Error;
}
/**
 * Validation report
 */
export interface ValidationReport {
    contractId: string;
    timestamp: string;
    summary: {
        totalRules: number;
        passed: number;
        failed: number;
        errors: number;
        warnings: number;
        info: number;
    };
    duration: number;
    categories: Record<string, {
        total: number;
        passed: number;
        failed: number;
    }>;
    rules: ExecutionResult[];
    suggestions: string[];
    score: number;
}
/**
 * Rule priority levels
 */
export declare enum RulePriority {
    CRITICAL = 0,
    HIGH = 1,
    MEDIUM = 2,
    LOW = 3
}
/**
 * Enhanced validation rule with priority
 */
export interface EnhancedValidationRule extends ValidationRule {
    priority?: RulePriority;
    tags?: string[];
    enabled?: boolean;
    dependencies?: string[];
    timeout?: number;
}
/**
 * Validation Rules Engine
 * Advanced rule management and execution
 */
export declare class ValidationRulesEngine extends EventEmitter {
    private rules;
    private ruleSets;
    private executionHistory;
    private customValidators;
    constructor();
    /**
     * Initialize default validation rules
     */
    private initializeDefaultRules;
    /**
     * Initialize default rule sets
     */
    private initializeDefaultRuleSets;
    /**
     * Add a validation rule
     */
    addRule(rule: EnhancedValidationRule): void;
    /**
     * Remove a validation rule
     */
    removeRule(ruleId: string): boolean;
    /**
     * Add a rule set
     */
    addRuleSet(ruleSet: RuleSet): void;
    /**
     * Execute validation rules
     */
    execute(contract: USAContract, options?: ExecutionOptions): Promise<ValidationReport>;
    /**
     * Execute rules in parallel
     */
    private executeParallel;
    /**
     * Execute rules sequentially
     */
    private executeSequential;
    /**
     * Execute a single rule
     */
    private executeRule;
    /**
     * Filter rules based on options
     */
    private filterRules;
    /**
     * Sort rules by priority
     */
    private sortRulesByPriority;
    /**
     * Check rule dependencies
     */
    private checkDependencies;
    /**
     * Generate validation report
     */
    private generateReport;
    /**
     * Chunk array for parallel processing
     */
    private chunkArray;
    /**
     * Register custom validator function
     */
    registerCustomValidator(name: string, validator: (contract: USAContract) => ValidationRuleResult): void;
    /**
     * Get custom validator
     */
    getCustomValidator(name: string): ((contract: USAContract) => ValidationRuleResult) | undefined;
    /**
     * Get execution history
     */
    getExecutionHistory(limit?: number): ExecutionResult[];
    /**
     * Clear execution history
     */
    clearHistory(): void;
    /**
     * Get rule by ID
     */
    getRule(ruleId: string): EnhancedValidationRule | undefined;
    /**
     * Get all rules
     */
    getAllRules(): EnhancedValidationRule[];
    /**
     * Enable/disable rule
     */
    setRuleEnabled(ruleId: string, enabled: boolean): boolean;
    /**
     * Get rule set
     */
    getRuleSet(setId: string): RuleSet | undefined;
    /**
     * Execute rule set
     */
    executeRuleSet(contract: USAContract, setId: string, options?: ExecutionOptions): Promise<ValidationReport>;
    /**
     * Export rules to JSON
     */
    exportRules(): string;
    /**
     * Import rules from JSON
     */
    importRules(json: string): void;
}
//# sourceMappingURL=rules-engine.d.ts.map