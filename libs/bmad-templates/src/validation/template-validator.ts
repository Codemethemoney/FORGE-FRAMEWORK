/**
 * Template Validator
 * @module @forge/bmad-templates/validation
 * @version 1.0.0
 */

import { EventEmitter } from 'eventemitter3';
import * as Joi from 'joi';
import {
  BMadTemplate,
  TemplateValidationResult,
  ValidationError,
  ValidationWarning,
  TemplateQuestion,
  ContractTemplate,
  ValidationRule
} from '../types';
import { createLogger } from '../utils/logger';

/**
 * Template validator configuration
 */
export interface TemplateValidatorConfig {
  strictMode?: boolean;
  validateQuestions?: boolean;
  validateContracts?: boolean;
  validateDecomposition?: boolean;
  maxValidationTime?: number;
}

/**
 * Template validator for validating template definitions
 */
export class TemplateValidator extends EventEmitter {
  private config: Required<TemplateValidatorConfig>;
  private logger: ReturnType<typeof createLogger>;
  private templateSchema: Joi.Schema;
  private questionSchema: Joi.Schema;
  private contractSchema: Joi.Schema;

  constructor(config: TemplateValidatorConfig = {}) {
    super();
    
    this.config = {
      strictMode: config.strictMode ?? true,
      validateQuestions: config.validateQuestions ?? true,
      validateContracts: config.validateContracts ?? true,
      validateDecomposition: config.validateDecomposition ?? true,
      maxValidationTime: config.maxValidationTime || 5000
    };
    
    this.logger = createLogger('TemplateValidator');
    
    // Initialize validation schemas
    this.templateSchema = this.createTemplateSchema();
    this.questionSchema = this.createQuestionSchema();
    this.contractSchema = this.createContractSchema();
  }

  /**
   * Validate a template
   */
  async validateTemplate(
    template: BMadTemplate
  ): Promise<TemplateValidationResult> {
    const startTime = Date.now();
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const suggestions: string[] = [];

    try {
      // Set timeout for validation
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(
          () => reject(new Error('Validation timeout')),
          this.config.maxValidationTime
        );
      });

      // Run validation with timeout
      await Promise.race([
        this.performValidation(template, errors, warnings, suggestions),
        timeoutPromise
      ]);

      // Calculate overall score
      const overallScore = this.calculateOverallScore(errors, warnings);

      const result: TemplateValidationResult = {
        valid: errors.length === 0,
        errors,
        warnings,
        suggestions,
        overallScore
      };

      const duration = Date.now() - startTime;
      this.logger.info('Template validation completed', {
        templateId: template.id,
        valid: result.valid,
        errorCount: errors.length,
        warningCount: warnings.length,
        duration
      });

      this.emit('validation:complete', {
        templateId: template.id,
        result,
        duration
      });

      return result;

    } catch (error) {
      this.logger.error('Template validation failed', error as Error);
      
      errors.push({
        code: 'VALIDATION_ERROR',
        message: (error as Error).message,
        severity: 'critical'
      });

      return {
        valid: false,
        errors,
        warnings,
        suggestions,
        overallScore: 0
      };
    }
  }

  /**
   * Perform validation checks
   */
  private async performValidation(
    template: BMadTemplate,
    errors: ValidationError[],
    warnings: ValidationWarning[],
    suggestions: string[]
  ): Promise<void> {
    // Validate template structure
    await this.validateTemplateStructure(template, errors, warnings);

    // Validate questions if enabled
    if (this.config.validateQuestions) {
      await this.validateQuestions(template.questions, errors, warnings);
    }

    // Validate contracts if enabled
    if (this.config.validateContracts) {
      await this.validateContracts(template.contracts, errors, warnings);
    }

    // Validate decomposition strategy if enabled
    if (this.config.validateDecomposition) {
      await this.validateDecomposition(template, errors, warnings);
    }

    // Validate custom validation rules
    await this.validateCustomRules(template.validations, errors, warnings);

    // Check for best practices
    this.checkBestPractices(template, warnings, suggestions);

    // Check for performance issues
    this.checkPerformance(template, warnings, suggestions);

    // Check for security concerns
    this.checkSecurity(template, warnings, suggestions);
  }

  /**
   * Validate template structure
   */
  private async validateTemplateStructure(
    template: BMadTemplate,
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): Promise<void> {
    // Validate against schema
    const { error, warning } = this.templateSchema.validate(template, {
      abortEarly: false,
      warnings: true
    });

    if (error) {
      error.details.forEach(detail => {
        errors.push({
          code: 'SCHEMA_VALIDATION',
          message: detail.message,
          field: detail.path.join('.'),
          severity: 'error'
        });
      });
    }

    if (warning) {
      warning.details.forEach(detail => {
        warnings.push({
          code: 'SCHEMA_WARNING',
          message: detail.message,
          field: detail.path.join('.')
        });
      });
    }

    // Additional structural checks
    if (!template.id) {
      errors.push({
        code: 'MISSING_ID',
        message: 'Template must have a unique ID',
        field: 'id',
        severity: 'critical'
      });
    }

    if (!template.version.match(/^\d+\.\d+\.\d+$/)) {
      errors.push({
        code: 'INVALID_VERSION',
        message: 'Version must follow semantic versioning (x.y.z)',
        field: 'version',
        severity: 'error'
      });
    }

    if (template.deprecated && !template.replacedBy) {
      warnings.push({
        code: 'DEPRECATED_WITHOUT_REPLACEMENT',
        message: 'Deprecated template should specify replacement',
        field: 'replacedBy'
      });
    }
  }

  /**
   * Validate questions
   */
  private async validateQuestions(
    questions: TemplateQuestion[],
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): Promise<void> {
    const questionIds = new Set<string>();

    for (const question of questions) {
      // Validate against schema
      const { error } = this.questionSchema.validate(question);
      
      if (error) {
        errors.push({
          code: 'INVALID_QUESTION',
          message: `Question ${question.id}: ${error.message}`,
          field: `questions.${question.id}`,
          severity: 'error'
        });
      }

      // Check for duplicate IDs
      if (questionIds.has(question.id)) {
        errors.push({
          code: 'DUPLICATE_QUESTION_ID',
          message: `Duplicate question ID: ${question.id}`,
          field: `questions.${question.id}`,
          severity: 'error'
        });
      }
      questionIds.add(question.id);

      // Validate options for select/multiselect
      if (['select', 'multiselect'].includes(question.type)) {
        if (!question.options || question.options.length === 0) {
          errors.push({
            code: 'MISSING_OPTIONS',
            message: `Question ${question.id} requires options`,
            field: `questions.${question.id}.options`,
            severity: 'error'
          });
        }
      }

      // Validate dependencies
      if (question.dependsOn) {
        if (!questionIds.has(question.dependsOn)) {
          errors.push({
            code: 'INVALID_DEPENDENCY',
            message: `Question ${question.id} depends on non-existent question: ${question.dependsOn}`,
            field: `questions.${question.id}.dependsOn`,
            severity: 'error'
          });
        }
      }

      // Validate follow-up questions recursively
      if (question.followUp) {
        await this.validateQuestions(question.followUp, errors, warnings);
      }
    }

    // Check for circular dependencies
    this.checkCircularDependencies(questions, errors);
  }

  /**
   * Validate contracts
   */
  private async validateContracts(
    contracts: ContractTemplate[],
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): Promise<void> {
    const contractIds = new Set<string>();

    for (const contract of contracts) {
      // Validate against schema
      const { error } = this.contractSchema.validate(contract);
      
      if (error) {
        errors.push({
          code: 'INVALID_CONTRACT',
          message: `Contract ${contract.id}: ${error.message}`,
          field: `contracts.${contract.id}`,
          severity: 'error'
        });
      }

      // Check for duplicate IDs
      if (contractIds.has(contract.id)) {
        errors.push({
          code: 'DUPLICATE_CONTRACT_ID',
          message: `Duplicate contract ID: ${contract.id}`,
          field: `contracts.${contract.id}`,
          severity: 'error'
        });
      }
      contractIds.add(contract.id);

      // Validate base contract
      if (!contract.baseContract.intent) {
        errors.push({
          code: 'MISSING_INTENT',
          message: `Contract ${contract.id} missing intent`,
          field: `contracts.${contract.id}.baseContract.intent`,
          severity: 'error'
        });
      }

      // Validate scope
      if (contract.baseContract.scope) {
        const scope = contract.baseContract.scope;
        
        if (!scope.included || scope.included.length === 0) {
          warnings.push({
            code: 'EMPTY_SCOPE',
            message: `Contract ${contract.id} has empty included scope`,
            field: `contracts.${contract.id}.baseContract.scope.included`
          });
        }

        if (scope.estimatedLOC && scope.estimatedLOC < 0) {
          errors.push({
            code: 'INVALID_LOC',
            message: `Contract ${contract.id} has negative LOC estimate`,
            field: `contracts.${contract.id}.baseContract.scope.estimatedLOC`,
            severity: 'error'
          });
        }
      }

      // Validate parameters
      for (const param of contract.parameters) {
        if (!param.name || !param.type) {
          errors.push({
            code: 'INVALID_PARAMETER',
            message: `Contract ${contract.id} has invalid parameter`,
            field: `contracts.${contract.id}.parameters`,
            severity: 'error'
          });
        }
      }
    }
  }

  /**
   * Validate decomposition strategy
   */
  private async validateDecomposition(
    template: BMadTemplate,
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): Promise<void> {
    const strategy = template.decompositionStrategy;

    if (!strategy) {
      warnings.push({
        code: 'MISSING_DECOMPOSITION',
        message: 'Template lacks decomposition strategy',
        field: 'decompositionStrategy'
      });
      return;
    }

    // Validate max depth
    if (strategy.maxDepth < 1 || strategy.maxDepth > 10) {
      warnings.push({
        code: 'INVALID_MAX_DEPTH',
        message: `Max depth ${strategy.maxDepth} may cause issues`,
        field: 'decompositionStrategy.maxDepth',
        impact: 'Performance degradation or stack overflow'
      });
    }

    // Validate rules
    for (let i = 0; i < strategy.rules.length; i++) {
      const rule = strategy.rules[i];
      
      if (!rule.condition || !rule.action) {
        errors.push({
          code: 'INVALID_DECOMPOSITION_RULE',
          message: `Decomposition rule ${i} is invalid`,
          field: `decompositionStrategy.rules[${i}]`,
          severity: 'error'
        });
      }

      // Check for conflicting rules
      for (let j = i + 1; j < strategy.rules.length; j++) {
        if (rule.priority === strategy.rules[j].priority) {
          warnings.push({
            code: 'DUPLICATE_PRIORITY',
            message: `Rules ${i} and ${j} have same priority`,
            field: 'decompositionStrategy.rules'
          });
        }
      }
    }
  }

  /**
   * Validate custom validation rules
   */
  private async validateCustomRules(
    validations: ValidationRule[],
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): Promise<void> {
    const ruleIds = new Set<string>();

    for (const rule of validations) {
      // Check for duplicate IDs
      if (ruleIds.has(rule.id)) {
        errors.push({
          code: 'DUPLICATE_VALIDATION_RULE',
          message: `Duplicate validation rule ID: ${rule.id}`,
          field: `validations.${rule.id}`,
          severity: 'error'
        });
      }
      ruleIds.add(rule.id);

      // Validate rule structure
      if (!rule.validator || typeof rule.validator !== 'function') {
        errors.push({
          code: 'INVALID_VALIDATOR',
          message: `Validation rule ${rule.id} has invalid validator`,
          field: `validations.${rule.id}.validator`,
          severity: 'error'
        });
      }

      // Check severity levels
      if (!['error', 'warning', 'info'].includes(rule.severity)) {
        warnings.push({
          code: 'INVALID_SEVERITY',
          message: `Rule ${rule.id} has invalid severity: ${rule.severity}`,
          field: `validations.${rule.id}.severity`
        });
      }
    }
  }

  /**
   * Check for best practices
   */
  private checkBestPractices(
    template: BMadTemplate,
    warnings: ValidationWarning[],
    suggestions: string[]
  ): void {
    // Check question count
    if (template.questions.length > 20) {
      warnings.push({
        code: 'TOO_MANY_QUESTIONS',
        message: 'Template has too many questions, consider splitting',
        impact: 'User fatigue and lower completion rates'
      });
      suggestions.push('Consider grouping related questions or using progressive disclosure');
    }

    // Check for required questions
    const requiredCount = template.questions.filter(q => q.required).length;
    if (requiredCount / template.questions.length > 0.8) {
      suggestions.push('Consider making some questions optional to improve user experience');
    }

    // Check for descriptions
    if (!template.description || template.description.length < 20) {
      suggestions.push('Add a more detailed description to help users understand the template');
    }

    // Check for tags
    if (template.tags.length < 3) {
      suggestions.push('Add more tags to improve template discoverability');
    }

    // Check for examples
    if (template.contracts.length > 0) {
      const hasExamples = template.contracts.some(c => 
        c.description && c.description.length > 50
      );
      if (!hasExamples) {
        suggestions.push('Add detailed descriptions to contracts for better understanding');
      }
    }
  }

  /**
   * Check for performance issues
   */
  private checkPerformance(
    template: BMadTemplate,
    warnings: ValidationWarning[],
    suggestions: string[]
  ): void {
    // Check decomposition depth
    if (template.decompositionStrategy?.maxDepth > 5) {
      warnings.push({
        code: 'DEEP_DECOMPOSITION',
        message: 'Deep decomposition may impact performance',
        impact: 'Increased processing time and memory usage'
      });
    }

    // Check parallelization
    if (!template.decompositionStrategy?.parallelizable) {
      suggestions.push('Consider enabling parallelization for better performance');
    }

    // Check estimated execution time
    if (template.avgExecutionTime > 7200) {
      suggestions.push('Consider optimizing the template to reduce execution time');
    }

    // Check contract count
    if (template.contracts.length > 10) {
      warnings.push({
        code: 'MANY_CONTRACTS',
        message: 'Large number of contracts may slow down processing',
        impact: 'Increased validation and mapping time'
      });
    }
  }

  /**
   * Check for security concerns
   */
  private checkSecurity(
    template: BMadTemplate,
    warnings: ValidationWarning[],
    suggestions: string[]
  ): void {
    // Check for sensitive data in questions
    const sensitiveKeywords = ['password', 'secret', 'key', 'token', 'credential'];
    
    for (const question of template.questions) {
      const questionLower = question.question.toLowerCase();
      
      for (const keyword of sensitiveKeywords) {
        if (questionLower.includes(keyword)) {
          warnings.push({
            code: 'SENSITIVE_DATA',
            message: `Question "${question.id}" may handle sensitive data`,
            field: `questions.${question.id}`,
            impact: 'Security risk if not properly handled'
          });
          
          suggestions.push(
            `Ensure proper encryption and secure handling for question "${question.id}"`
          );
        }
      }
    }

    // Check for validation
    const hasValidation = template.questions.some(q => q.validation);
    if (!hasValidation) {
      suggestions.push('Add input validation to questions for better security');
    }
  }

  /**
   * Check for circular dependencies
   */
  private checkCircularDependencies(
    questions: TemplateQuestion[],
    errors: ValidationError[]
  ): void {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const checkCycle = (questionId: string): boolean => {
      if (recursionStack.has(questionId)) {
        return true; // Cycle detected
      }

      if (visited.has(questionId)) {
        return false; // Already checked
      }

      visited.add(questionId);
      recursionStack.add(questionId);

      const question = questions.find(q => q.id === questionId);
      if (question?.dependsOn) {
        if (checkCycle(question.dependsOn)) {
          errors.push({
            code: 'CIRCULAR_DEPENDENCY',
            message: `Circular dependency detected involving question ${questionId}`,
            field: `questions.${questionId}`,
            severity: 'critical'
          });
          return true;
        }
      }

      recursionStack.delete(questionId);
      return false;
    };

    for (const question of questions) {
      checkCycle(question.id);
    }
  }

  /**
   * Calculate overall score
   */
  private calculateOverallScore(
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): number {
    let score = 100;

    // Deduct for errors
    for (const error of errors) {
      if (error.severity === 'critical') {
        score -= 20;
      } else {
        score -= 10;
      }
    }

    // Deduct for warnings
    score -= warnings.length * 2;

    return Math.max(0, score);
  }

  /**
   * Create template schema
   */
  private createTemplateSchema(): Joi.Schema {
    return Joi.object({
      id: Joi.string().required(),
      name: Joi.string().min(3).max(100).required(),
      version: Joi.string().pattern(/^\d+\.\d+\.\d+$/).required(),
      domain: Joi.string().required(),
      pattern: Joi.string().required(),
      description: Joi.string().min(10).max(500).required(),
      tags: Joi.array().items(Joi.string()).min(1).required(),
      questions: Joi.array().required(),
      contracts: Joi.array().required(),
      validations: Joi.array().required(),
      decompositionStrategy: Joi.object().required(),
      avgExecutionTime: Joi.number().positive().required(),
      successRate: Joi.number().min(0).max(1).required(),
      usageCount: Joi.number().min(0).required(),
      author: Joi.string().required(),
      created: Joi.date().required(),
      updated: Joi.date().required(),
      deprecated: Joi.boolean().optional(),
      replacedBy: Joi.string().optional(),
      lastUsed: Joi.date().optional()
    });
  }

  /**
   * Create question schema
   */
  private createQuestionSchema(): Joi.Schema {
    return Joi.object({
      id: Joi.string().required(),
      category: Joi.string().required(),
      question: Joi.string().min(5).max(200).required(),
      type: Joi.string()
        .valid('text', 'select', 'multiselect', 'boolean', 'number')
        .required(),
      options: Joi.array().items(Joi.string()).optional(),
      required: Joi.boolean().required(),
      default: Joi.any().optional(),
      validation: Joi.function().optional(),
      dependsOn: Joi.string().optional(),
      followUp: Joi.array().optional()
    });
  }

  /**
   * Create contract schema
   */
  private createContractSchema(): Joi.Schema {
    return Joi.object({
      id: Joi.string().required(),
      name: Joi.string().required(),
      description: Joi.string().required(),
      baseContract: Joi.object({
        intent: Joi.string().optional(),
        scope: Joi.object().optional()
      }).required(),
      parameters: Joi.array().required(),
      constraints: Joi.array().required(),
      validations: Joi.array().required()
    });
  }
}
