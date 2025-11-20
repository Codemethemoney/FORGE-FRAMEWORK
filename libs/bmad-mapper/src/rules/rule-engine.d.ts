/**
 * @fileoverview Rule engine for mapping rules
 * @module @forge/bmad-mapper/rules
 */
import { MappingRule, MappingResult, MappingTemplate } from '../types/mapper.types';
/**
 * Rule engine for applying mapping rules
 */
export declare class RuleEngine {
    private rules;
    private ruleWeights;
    private readonly logger;
    private readonly rulesDir;
    constructor();
    /**
     * Load rules from storage
     */
    loadRules(): Promise<void>;
    /**
     * Apply rules to data with template
     */
    applyRules(data: any, template: MappingTemplate): Promise<any>;
    /**
     * Update rule weights based on mapping result
     */
    updateWeights(result: MappingResult): Promise<void>;
    /**
     * Get applicable rules for context
     */
    private getApplicableRules;
    /**
     * Check if all conditions are met
     */
    private checkConditions;
    /**
     * Evaluate a single condition
     */
    private evaluateCondition;
    /**
     * Apply a single rule
     */
    private applyRule;
    /**
     * Execute a rule action
     */
    private executeAction;
    /**
     * Get field value using dot notation
     */
    private getFieldValue;
    /**
     * Set field value using dot notation
     */
    private setFieldValue;
    /**
     * Transform value using named transformer
     */
    private transform;
    /**
     * Validate value using named validator
     */
    private validate;
    /**
     * Load built-in rules
     */
    private loadBuiltInRules;
    /**
     * Add custom rule
     */
    addRule(rule: MappingRule): void;
    /**
     * Remove rule
     */
    removeRule(ruleId: string): boolean;
    /**
     * Get all rules
     */
    getRules(): MappingRule[];
    /**
     * Reset rule weights
     */
    resetWeights(): void;
}
//# sourceMappingURL=rule-engine.d.ts.map