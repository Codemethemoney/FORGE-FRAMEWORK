/**
 * @fileoverview Rule engine for mapping rules
 * @module @forge/bmad-mapper/rules
 */

import { 
  MappingRule, 
  RuleCondition, 
  RuleAction,
  MappingResult,
  MappingTemplate 
} from '../types/mapper.types';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * Rule engine for applying mapping rules
 */
export class RuleEngine {
  private rules: Map<string, MappingRule>;
  private ruleWeights: Map<string, number>;
  private readonly logger: Logger;
  private readonly rulesDir: string;

  constructor() {
    this.rules = new Map();
    this.ruleWeights = new Map();
    this.logger = createLogger('RuleEngine');
    this.rulesDir = path.join(__dirname, '../rules');
  }

  /**
   * Load rules from storage
   */
  public async loadRules(): Promise<void> {
    this.logger.info('Loading mapping rules');

    // Load built-in rules
    this.loadBuiltInRules();

    // Load custom rules from directory
    try {
      const files = await fs.readdir(this.rulesDir);
      const ruleFiles = files.filter(f => f.endsWith('.rule.json'));

      for (const file of ruleFiles) {
        const content = await fs.readFile(path.join(this.rulesDir, file), 'utf-8');
        const rule = JSON.parse(content) as MappingRule;
        this.rules.set(rule.id, rule);
        this.ruleWeights.set(rule.id, 1.0);
      }

      this.logger.info(`Loaded ${this.rules.size} rules`);
    } catch (error) {
      this.logger.warn('Could not load custom rules', { error });
    }
  }

  /**
   * Apply rules to data with template
   */
  public async applyRules(
    data: any,
    template: MappingTemplate
  ): Promise<any> {
    this.logger.debug('Applying rules', { templateId: template.id });

    let processed = { ...data };
    const appliedRules: string[] = [];

    // Get applicable rules sorted by priority
    const applicableRules = this.getApplicableRules(processed, template);
    
    // Apply each rule
    for (const rule of applicableRules) {
      try {
        processed = await this.applyRule(rule, processed);
        appliedRules.push(rule.id);
      } catch (error) {
        this.logger.error('Failed to apply rule', { 
          ruleId: rule.id, 
          error 
        });
      }
    }

    this.logger.info(`Applied ${appliedRules.length} rules`, { appliedRules });
    
    return processed;
  }

  /**
   * Update rule weights based on mapping result
   */
  public async updateWeights(result: MappingResult): Promise<void> {
    if (!result.success || result.confidence < 0.7) {
      return;
    }

    // Increase weights for rules that contributed to successful mapping
    for (const trace of result.mappings) {
      if (trace.transformation?.name) {
        const currentWeight = this.ruleWeights.get(trace.transformation.name) || 1.0;
        const newWeight = Math.min(2.0, currentWeight * 1.1);
        this.ruleWeights.set(trace.transformation.name, newWeight);
      }
    }

    this.logger.debug('Updated rule weights', { 
      confidence: result.confidence 
    });
  }

  /**
   * Get applicable rules for context
   */
  private getApplicableRules(
    data: any,
    template: MappingTemplate
  ): MappingRule[] {
    const applicable: MappingRule[] = [];

    for (const rule of this.rules.values()) {
      if (!rule.enabled) continue;

      // Check if rule category matches template
      if (rule.category && template.category && 
          rule.category !== template.category && 
          rule.category !== 'universal') {
        continue;
      }

      // Check if all conditions are met
      if (this.checkConditions(rule.conditions, data)) {
        applicable.push(rule);
      }
    }

    // Sort by priority (weighted)
    applicable.sort((a, b) => {
      const weightA = this.ruleWeights.get(a.id) || 1.0;
      const weightB = this.ruleWeights.get(b.id) || 1.0;
      return (b.priority * weightB) - (a.priority * weightA);
    });

    return applicable;
  }

  /**
   * Check if all conditions are met
   */
  private checkConditions(conditions: RuleCondition[], data: any): boolean {
    for (const condition of conditions) {
      if (!this.evaluateCondition(condition, data)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Evaluate a single condition
   */
  private evaluateCondition(condition: RuleCondition, data: any): boolean {
    const value = this.getFieldValue(condition.field, data);
    
    let result = false;
    switch (condition.operator) {
      case 'equals':
        result = value === condition.value;
        break;
      case 'contains':
        result = String(value).includes(String(condition.value));
        break;
      case 'matches':
        result = new RegExp(condition.value).test(String(value));
        break;
      case 'exists':
        result = value !== undefined && value !== null;
        break;
      case 'gt':
        result = Number(value) > Number(condition.value);
        break;
      case 'lt':
        result = Number(value) < Number(condition.value);
        break;
      case 'in':
        result = Array.isArray(condition.value) && 
                condition.value.includes(value);
        break;
    }

    return condition.negate ? !result : result;
  }

  /**
   * Apply a single rule
   */
  private async applyRule(rule: MappingRule, data: any): Promise<any> {
    let processed = { ...data };

    for (const action of rule.actions) {
      processed = await this.executeAction(action, processed, rule);
    }

    return processed;
  }

  /**
   * Execute a rule action
   */
  private async executeAction(
    action: RuleAction,
    data: any,
    rule: MappingRule
  ): Promise<any> {
    let processed = { ...data };

    switch (action.type) {
      case 'set':
        this.setFieldValue(action.target, action.value, processed);
        break;

      case 'append':
        const current = this.getFieldValue(action.target, processed) || [];
        if (Array.isArray(current)) {
          this.setFieldValue(action.target, [...current, action.value], processed);
        }
        break;

      case 'transform':
        if (action.transformer) {
          const transformed = await this.transform(
            action.transformer, 
            this.getFieldValue(action.target, processed),
            processed
          );
          this.setFieldValue(action.target, transformed, processed);
        }
        break;

      case 'validate':
        if (action.validator) {
          const valid = await this.validate(
            action.validator,
            this.getFieldValue(action.target, processed),
            processed
          );
          if (!valid) {
            this.logger.warn('Validation failed', { 
              ruleId: rule.id, 
              field: action.target 
            });
          }
        }
        break;
    }

    return processed;
  }

  /**
   * Get field value using dot notation
   */
  private getFieldValue(field: string, data: any): any {
    const parts = field.split('.');
    let value = data;

    for (const part of parts) {
      if (value && typeof value === 'object') {
        value = value[part];
      } else {
        return undefined;
      }
    }

    return value;
  }

  /**
   * Set field value using dot notation
   */
  private setFieldValue(field: string, value: any, data: any): void {
    const parts = field.split('.');
    let current = data;

    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!current[part] || typeof current[part] !== 'object') {
        current[part] = {};
      }
      current = current[part];
    }

    current[parts[parts.length - 1]] = value;
  }

  /**
   * Transform value using named transformer
   */
  private async transform(
    transformerName: string,
    value: any,
    context: any
  ): Promise<any> {
    // Built-in transformers
    switch (transformerName) {
      case 'uppercase':
        return String(value).toUpperCase();
      
      case 'lowercase':
        return String(value).toLowerCase();
      
      case 'trim':
        return String(value).trim();
      
      case 'sanitize':
        return String(value).replace(/[^a-zA-Z0-9-_]/g, '');
      
      case 'timestamp':
        return Date.now();
      
      case 'uuid':
        return `${transformerName}-${Date.now()}-${Math.random()}`;
      
      case 'array':
        return Array.isArray(value) ? value : [value];
      
      case 'object':
        return typeof value === 'object' ? value : { value };
      
      default:
        this.logger.warn('Unknown transformer', { transformerName });
        return value;
    }
  }

  /**
   * Validate value using named validator
   */
  private async validate(
    validatorName: string,
    value: any,
    context: any
  ): Promise<boolean> {
    // Built-in validators
    switch (validatorName) {
      case 'required':
        return value !== undefined && value !== null && value !== '';
      
      case 'email':
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value));
      
      case 'url':
        try {
          new URL(String(value));
          return true;
        } catch {
          return false;
        }
      
      case 'number':
        return !isNaN(Number(value));
      
      case 'positive':
        return Number(value) > 0;
      
      case 'array':
        return Array.isArray(value);
      
      case 'object':
        return typeof value === 'object' && value !== null;
      
      default:
        this.logger.warn('Unknown validator', { validatorName });
        return true;
    }
  }

  /**
   * Load built-in rules
   */
  private loadBuiltInRules(): void {
    // Intent extraction rule
    this.rules.set('extract-intent', {
      id: 'extract-intent',
      name: 'Extract Intent',
      description: 'Extract intent from task name and description',
      priority: 100,
      conditions: [
        { field: 'name', operator: 'exists', value: true }
      ],
      actions: [
        { type: 'set', target: 'intent.primary', value: null },
        { type: 'transform', target: 'intent.primary', transformer: 'extract-intent' }
      ],
      enabled: true,
      category: 'universal',
      tags: ['intent', 'extraction']
    });

    // Scope boundary rule
    this.rules.set('define-scope', {
      id: 'define-scope',
      name: 'Define Scope',
      description: 'Define scope boundaries from task properties',
      priority: 95,
      conditions: [
        { field: 'scope', operator: 'exists', value: false }
      ],
      actions: [
        { type: 'set', target: 'scope.boundaries', value: [] },
        { type: 'set', target: 'scope.inclusions', value: [] },
        { type: 'set', target: 'scope.exclusions', value: [] }
      ],
      enabled: true,
      category: 'universal',
      tags: ['scope', 'boundaries']
    });

    // Metadata enrichment rule
    this.rules.set('enrich-metadata', {
      id: 'enrich-metadata',
      name: 'Enrich Metadata',
      description: 'Add metadata to contract',
      priority: 90,
      conditions: [
        { field: 'metadata', operator: 'exists', value: false }
      ],
      actions: [
        { type: 'set', target: 'metadata', value: {} },
        { type: 'set', target: 'metadata.createdAt', value: null },
        { type: 'transform', target: 'metadata.createdAt', transformer: 'timestamp' },
        { type: 'set', target: 'metadata.engine', value: 'TaskContractMapper' }
      ],
      enabled: true,
      category: 'universal',
      tags: ['metadata']
    });

    // Validation requirements rule
    this.rules.set('add-validation', {
      id: 'add-validation',
      name: 'Add Validation Requirements',
      description: 'Ensure validation requirements exist',
      priority: 85,
      conditions: [
        { field: 'validation', operator: 'exists', value: false }
      ],
      actions: [
        { type: 'set', target: 'validation', value: {} },
        { type: 'set', target: 'validation.required', value: true },
        { type: 'set', target: 'validation.validators', value: ['syntax', 'semantics'] }
      ],
      enabled: true,
      category: 'universal',
      tags: ['validation']
    });

    // Compliance check rule
    this.rules.set('check-compliance', {
      id: 'check-compliance',
      name: 'Check Compliance',
      description: 'Add compliance requirements',
      priority: 80,
      conditions: [
        { field: 'compliance', operator: 'exists', value: false }
      ],
      actions: [
        { type: 'set', target: 'compliance', value: {} },
        { type: 'set', target: 'compliance.standards', value: [] },
        { type: 'set', target: 'compliance.required', value: false }
      ],
      enabled: true,
      category: 'universal',
      tags: ['compliance']
    });

    this.logger.info(`Loaded ${this.rules.size} built-in rules`);
  }

  /**
   * Add custom rule
   */
  public addRule(rule: MappingRule): void {
    this.rules.set(rule.id, rule);
    this.ruleWeights.set(rule.id, 1.0);
    this.logger.info('Added custom rule', { ruleId: rule.id });
  }

  /**
   * Remove rule
   */
  public removeRule(ruleId: string): boolean {
    const result = this.rules.delete(ruleId);
    if (result) {
      this.ruleWeights.delete(ruleId);
      this.logger.info('Removed rule', { ruleId });
    }
    return result;
  }

  /**
   * Get all rules
   */
  public getRules(): MappingRule[] {
    return Array.from(this.rules.values());
  }

  /**
   * Reset rule weights
   */
  public resetWeights(): void {
    for (const ruleId of this.ruleWeights.keys()) {
      this.ruleWeights.set(ruleId, 1.0);
    }
    this.logger.info('Reset rule weights');
  }
}
