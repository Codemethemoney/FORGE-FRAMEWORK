/**
 * @fileoverview Template selector for pattern-based mapping
 * @module @forge/bmad-mapper/patterns
 */

import { BMadTask } from '@forge/bmad-core';
import { USAContract } from '@forge/usa-contracts';
import { 
  MappingTemplate, 
  TemplateSelection,
  PatternMatch,
  TemplateStrategy,
  RuleCondition 
} from '../types/mapper.types';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * Template selector for intelligent template selection
 */
export class TemplateSelector {
  private templates: Map<string, MappingTemplate>;
  private patterns: Map<string, PatternMatch[]>;
  private readonly logger: Logger;
  private readonly templateDir: string;

  constructor() {
    this.templates = new Map();
    this.patterns = new Map();
    this.logger = createLogger('TemplateSelector');
    this.templateDir = path.join(__dirname, '../templates');
  }

  /**
   * Load templates from storage
   */
  public async loadTemplates(): Promise<void> {
    this.logger.info('Loading mapping templates');

    // Load built-in templates
    this.loadBuiltInTemplates();

    // Load custom templates from directory
    try {
      const files = await fs.readdir(this.templateDir);
      const templateFiles = files.filter(f => f.endsWith('.template.json'));

      for (const file of templateFiles) {
        const content = await fs.readFile(path.join(this.templateDir, file), 'utf-8');
        const template = JSON.parse(content) as MappingTemplate;
        this.templates.set(template.id, template);
      }

      this.logger.info(`Loaded ${this.templates.size} templates`);
    } catch (error) {
      this.logger.warn('Could not load custom templates', { error });
    }
  }

  /**
   * Select best template for given context
   */
  public async selectTemplate(context: any): Promise<MappingTemplate> {
    this.logger.debug('Selecting template', { context });

    const candidates: TemplateSelection[] = [];

    // Evaluate each template
    for (const template of this.templates.values()) {
      const confidence = await this.evaluateTemplate(template, context);
      
      if (confidence > 0) {
        candidates.push({
          template,
          confidence,
          reason: this.getSelectionReason(template, context),
          alternatives: []
        });
      }
    }

    // Sort by confidence
    candidates.sort((a, b) => b.confidence - a.confidence);

    if (candidates.length === 0) {
      // Return default template
      return this.getDefaultTemplate();
    }

    // Add alternatives
    const selected = candidates[0];
    selected.alternatives = candidates.slice(1, 4).map(c => ({
      template: c.template,
      confidence: c.confidence
    }));

    this.logger.info('Template selected', { 
      templateId: selected.template.id,
      confidence: selected.confidence 
    });

    return selected.template;
  }

  /**
   * Extract patterns from successful mapping
   */
  public async extractPatterns(
    task: BMadTask,
    contract: USAContract
  ): Promise<PatternMatch[]> {
    const patterns: PatternMatch[] = [];

    // Extract task type pattern
    if (task.type) {
      patterns.push({
        pattern: `task_type:${task.type}`,
        confidence: 0.9,
        matches: [task.type],
        metadata: { source: 'task.type' }
      });
    }

    // Extract complexity pattern
    patterns.push({
      pattern: `complexity:${task.complexity}`,
      confidence: 0.8,
      matches: [String(task.complexity)],
      metadata: { source: 'task.complexity' }
    });

    // Extract domain patterns from description
    const domainPatterns = this.extractDomainPatterns(task.description);
    patterns.push(...domainPatterns);

    // Extract contract patterns
    if (contract.intent?.category) {
      patterns.push({
        pattern: `contract_category:${contract.intent.category}`,
        confidence: 0.85,
        matches: [contract.intent.category],
        metadata: { source: 'contract.intent.category' }
      });
    }

    // Store patterns for learning
    const patternKey = `${task.type}:${task.complexity}`;
    const existing = this.patterns.get(patternKey) || [];
    existing.push(...patterns);
    this.patterns.set(patternKey, existing);

    return patterns;
  }

  /**
   * Evaluate template against context
   */
  private async evaluateTemplate(
    template: MappingTemplate,
    context: any
  ): Promise<number> {
    let confidence = template.confidence || 0.5;

    // Check applicability conditions
    for (const condition of template.applicability) {
      if (!this.evaluateCondition(condition, context)) {
        return 0; // Template not applicable
      }
    }

    // Boost confidence based on pattern matches
    const patterns = this.findPatternMatches(template, context);
    confidence += patterns.length * 0.1;

    // Factor in priority
    confidence *= (template.priority / 100);

    return Math.min(1.0, confidence);
  }

  /**
   * Evaluate a single condition
   */
  private evaluateCondition(condition: RuleCondition, context: any): boolean {
    const fieldValue = this.getFieldValue(condition.field, context);

    let result = false;
    switch (condition.operator) {
      case 'equals':
        result = fieldValue === condition.value;
        break;
      case 'contains':
        result = String(fieldValue).includes(String(condition.value));
        break;
      case 'matches':
        result = new RegExp(condition.value).test(String(fieldValue));
        break;
      case 'exists':
        result = fieldValue !== undefined && fieldValue !== null;
        break;
      case 'gt':
        result = Number(fieldValue) > Number(condition.value);
        break;
      case 'lt':
        result = Number(fieldValue) < Number(condition.value);
        break;
      case 'in':
        result = Array.isArray(condition.value) && 
                condition.value.includes(fieldValue);
        break;
    }

    return condition.negate ? !result : result;
  }

  /**
   * Get field value from context
   */
  private getFieldValue(field: string, context: any): any {
    const parts = field.split('.');
    let value = context;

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
   * Find pattern matches
   */
  private findPatternMatches(
    template: MappingTemplate,
    context: any
  ): PatternMatch[] {
    const matches: PatternMatch[] = [];
    const contextStr = JSON.stringify(context).toLowerCase();

    // Check category patterns
    if (template.category && contextStr.includes(template.category.toLowerCase())) {
      matches.push({
        pattern: `category:${template.category}`,
        confidence: 0.7,
        matches: [template.category],
        metadata: { source: 'template.category' }
      });
    }

    // Check stored patterns
    for (const [key, patterns] of this.patterns.entries()) {
      if (contextStr.includes(key.toLowerCase())) {
        matches.push(...patterns);
      }
    }

    return matches;
  }

  /**
   * Get selection reason
   */
  private getSelectionReason(template: MappingTemplate, context: any): string {
    const reasons: string[] = [];

    if (template.category) {
      reasons.push(`Category match: ${template.category}`);
    }

    if (context.taskType && template.name.toLowerCase().includes(context.taskType)) {
      reasons.push(`Task type match: ${context.taskType}`);
    }

    if (template.priority > 80) {
      reasons.push('High priority template');
    }

    return reasons.join('; ') || 'Default selection';
  }

  /**
   * Extract domain patterns from text
   */
  private extractDomainPatterns(text: string): PatternMatch[] {
    const patterns: PatternMatch[] = [];
    
    // Common domain keywords
    const domains = [
      'api', 'database', 'frontend', 'backend', 'authentication',
      'payment', 'notification', 'analytics', 'security', 'performance',
      'ui', 'ux', 'mobile', 'web', 'cloud', 'devops', 'testing'
    ];

    const lowerText = text.toLowerCase();
    
    for (const domain of domains) {
      if (lowerText.includes(domain)) {
        patterns.push({
          pattern: `domain:${domain}`,
          confidence: 0.6,
          matches: [domain],
          metadata: { source: 'text_analysis' }
        });
      }
    }

    return patterns;
  }

  /**
   * Load built-in templates
   */
  private loadBuiltInTemplates(): void {
    // Feature template
    this.templates.set('feature-template', {
      id: 'feature-template',
      name: 'Feature Development',
      description: 'Template for new feature development',
      category: 'feature',
      applicability: [
        { field: 'taskType', operator: 'equals', value: 'feature' }
      ],
      mappings: [
        {
          source: 'name',
          target: 'intent.primary',
          required: true
        },
        {
          source: 'description',
          target: 'intent.description',
          required: true
        },
        {
          source: 'requirements',
          target: 'acceptance.criteria',
          required: true
        }
      ],
      transformers: ['requirement-extractor', 'intent-formulator'],
      validators: ['requirement-validator', 'scope-validator'],
      priority: 90,
      confidence: 0.8
    });

    // Bugfix template
    this.templates.set('bugfix-template', {
      id: 'bugfix-template',
      name: 'Bug Fix',
      description: 'Template for bug fixes',
      category: 'bugfix',
      applicability: [
        { field: 'taskType', operator: 'in', value: ['bugfix', 'fix', 'patch'] }
      ],
      mappings: [
        {
          source: 'issue',
          target: 'intent.primary',
          required: true
        },
        {
          source: 'reproduction',
          target: 'scope.context',
          required: false
        },
        {
          source: 'solution',
          target: 'implementation.approach',
          required: true
        }
      ],
      transformers: ['bug-analyzer', 'solution-validator'],
      validators: ['regression-validator', 'fix-validator'],
      priority: 85,
      confidence: 0.75
    });

    // Refactoring template
    this.templates.set('refactor-template', {
      id: 'refactor-template',
      name: 'Code Refactoring',
      description: 'Template for refactoring tasks',
      category: 'refactor',
      applicability: [
        { field: 'taskType', operator: 'equals', value: 'refactor' }
      ],
      mappings: [
        {
          source: 'target',
          target: 'scope.boundaries',
          required: true
        },
        {
          source: 'reason',
          target: 'intent.rationale',
          required: true
        },
        {
          source: 'approach',
          target: 'implementation.strategy',
          required: true
        }
      ],
      transformers: ['code-analyzer', 'impact-assessor'],
      validators: ['regression-validator', 'performance-validator'],
      priority: 80,
      confidence: 0.7
    });

    // Generic template (default)
    this.templates.set('generic-template', {
      id: 'generic-template',
      name: 'Generic Task',
      description: 'Default template for generic tasks',
      category: 'generic',
      applicability: [
        { field: 'taskType', operator: 'exists', value: true }
      ],
      mappings: [
        {
          source: 'name',
          target: 'intent.primary',
          required: true,
          defaultValue: 'Task'
        },
        {
          source: 'description',
          target: 'intent.description',
          required: false,
          defaultValue: ''
        },
        {
          source: 'metadata',
          target: 'metadata',
          required: false
        }
      ],
      transformers: ['generic-transformer'],
      validators: ['basic-validator'],
      priority: 50,
      confidence: 0.5
    });

    this.logger.info(`Loaded ${this.templates.size} built-in templates`);
  }

  /**
   * Get default template
   */
  private getDefaultTemplate(): MappingTemplate {
    return this.templates.get('generic-template') || {
      id: 'fallback-template',
      name: 'Fallback Template',
      description: 'Fallback template when no other matches',
      category: 'fallback',
      applicability: [],
      mappings: [
        {
          source: '*',
          target: '*',
          required: false
        }
      ],
      transformers: [],
      validators: [],
      priority: 1,
      confidence: 0.1
    };
  }

  /**
   * Add custom template
   */
  public addTemplate(template: MappingTemplate): void {
    this.templates.set(template.id, template);
    this.logger.info('Added custom template', { templateId: template.id });
  }

  /**
   * Remove template
   */
  public removeTemplate(templateId: string): boolean {
    const result = this.templates.delete(templateId);
    if (result) {
      this.logger.info('Removed template', { templateId });
    }
    return result;
  }

  /**
   * Get all templates
   */
  public getTemplates(): MappingTemplate[] {
    return Array.from(this.templates.values());
  }

  /**
   * Clear patterns
   */
  public clearPatterns(): void {
    this.patterns.clear();
    this.logger.info('Cleared learned patterns');
  }
}
