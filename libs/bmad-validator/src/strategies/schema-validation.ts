/**
 * @fileoverview Schema validation strategy
 * @module @forge/bmad-validator/strategies
 */

import * as Joi from 'joi';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import * as z from 'zod';
import * as yup from 'yup';
import { BMadTask } from '@forge/bmad-core';
import {
  ValidationStrategy,
  ValidationPhase,
  ValidationReport,
  ValidationContext,
  ValidationCheckpoint,
  ValidationType,
  ValidationSeverity
} from '../types';

/**
 * Schema validation strategy using multiple validators
 */
export class SchemaValidationStrategy implements ValidationStrategy {
  name = 'SchemaValidation';
  description = 'Validates task structure against multiple schema validators';
  
  private ajv: Ajv;
  private joiSchema: Joi.Schema;
  private zodSchema: z.ZodSchema<any>;
  private yupSchema: yup.Schema<any>;

  constructor() {
    // Initialize AJV
    this.ajv = new Ajv({ 
      allErrors: true, 
      verbose: true,
      strict: false
    });
    addFormats(this.ajv);

    // Initialize schemas
    this.initializeSchemas();
  }

  /**
   * Initialize validation schemas
   */
  private initializeSchemas(): void {
    // Joi schema
    this.joiSchema = Joi.object({
      id: Joi.string().required(),
      name: Joi.string().required(),
      description: Joi.string().optional(),
      type: Joi.string().required(),
      level: Joi.number().integer().min(0).max(10).required(),
      complexity: Joi.number().min(1).max(10).required(),
      dependencies: Joi.array().items(Joi.string()).optional(),
      children: Joi.array().optional(),
      metadata: Joi.object().optional(),
      status: Joi.string().required()
    });

    // Zod schema
    this.zodSchema = z.object({
      id: z.string(),
      name: z.string(),
      description: z.string().optional(),
      type: z.string(),
      level: z.number().int().min(0).max(10),
      complexity: z.number().min(1).max(10),
      dependencies: z.array(z.string()).optional(),
      children: z.array(z.any()).optional(),
      metadata: z.record(z.any()).optional(),
      status: z.string()
    });

    // Yup schema
    this.yupSchema = yup.object({
      id: yup.string().required(),
      name: yup.string().required(),
      description: yup.string(),
      type: yup.string().required(),
      level: yup.number().integer().min(0).max(10).required(),
      complexity: yup.number().min(1).max(10).required(),
      dependencies: yup.array().of(yup.string()),
      children: yup.array(),
      metadata: yup.object(),
      status: yup.string().required()
    });
  }

  /**
   * Check if strategy supports the task and phase
   */
  supports(task: BMadTask, phase: ValidationPhase): boolean {
    return [
      ValidationPhase.PRE_EXECUTION,
      ValidationPhase.PRE_DECOMPOSITION,
      ValidationPhase.PRE_MAPPING
    ].includes(phase);
  }

  /**
   * Validate task using schema strategy
   */
  async validate(
    task: BMadTask,
    context: ValidationContext
  ): Promise<ValidationReport> {
    const startTime = Date.now();
    const errors: string[] = [];
    const warnings: string[] = [];
    let passed = true;

    // Validate with Joi
    try {
      const joiResult = this.joiSchema.validate(task, { abortEarly: false });
      if (joiResult.error) {
        errors.push(...joiResult.error.details.map(d => d.message));
        passed = false;
      }
    } catch (error) {
      errors.push(`Joi validation error: ${(error as Error).message}`);
      passed = false;
    }

    // Validate with Zod
    try {
      this.zodSchema.parse(task);
    } catch (error) {
      if (error instanceof z.ZodError) {
        errors.push(...error.errors.map(e => `${e.path.join('.')}: ${e.message}`));
        passed = false;
      }
    }

    // Validate with Yup
    try {
      await this.yupSchema.validate(task, { abortEarly: false });
    } catch (error) {
      if (error instanceof yup.ValidationError) {
        errors.push(...error.errors);
        passed = false;
      }
    }

    // Create validation report
    const report: ValidationReport = {
      taskId: task.id,
      taskName: task.name,
      level: task.level,
      depth: 0,
      timestamp: startTime,
      phase: context.phase,
      status: passed ? 'passed' : 'failed',
      passed,
      checkpoints: [
        {
          checkpointId: 'schema-validation',
          phase: context.phase,
          type: ValidationType.SCHEMA,
          status: passed ? 'passed' : 'failed',
          passed,
          criteria: errors.map((error, i) => ({
            criterionId: `schema-error-${i}`,
            passed: false,
            message: error,
            duration: 0,
            details: { severity: ValidationSeverity.ERROR }
          })),
          startTime,
          endTime: Date.now(),
          duration: Date.now() - startTime,
          confidence: passed ? 1.0 : 0.3,
          errors: errors.map(e => new Error(e)),
          warnings
        }
      ],
      childReports: [],
      confidence: passed ? 1.0 : 0.3,
      criticalFailures: 0,
      errors: errors.length,
      warnings: warnings.length,
      duration: Date.now() - startTime
    };

    return report;
  }

  /**
   * Get checkpoints for this strategy
   */
  getCheckpoints(phase: ValidationPhase): ValidationCheckpoint[] {
    return [
      {
        id: 'schema-structure',
        name: 'Structure Validation',
        description: 'Validate task structure',
        phase,
        type: ValidationType.SCHEMA,
        criteria: [
          {
            id: 'required-fields',
            name: 'Required fields present',
            check: async (task) => {
              const required = ['id', 'name', 'type', 'level', 'complexity', 'status'];
              return required.every(field => task[field as keyof BMadTask] !== undefined);
            },
            errorMessage: 'Missing required fields',
            severity: ValidationSeverity.ERROR
          },
          {
            id: 'field-types',
            name: 'Field types correct',
            check: async (task) => {
              return (
                typeof task.id === 'string' &&
                typeof task.name === 'string' &&
                typeof task.type === 'string' &&
                typeof task.level === 'number' &&
                typeof task.complexity === 'number'
              );
            },
            errorMessage: 'Invalid field types',
            severity: ValidationSeverity.ERROR
          },
          {
            id: 'field-ranges',
            name: 'Field values in valid ranges',
            check: async (task) => {
              return (
                task.level >= 0 && task.level <= 10 &&
                task.complexity >= 1 && task.complexity <= 10
              );
            },
            errorMessage: 'Field values out of range',
            severity: ValidationSeverity.WARNING
          }
        ],
        required: true,
        autoValidate: true
      }
    ];
  }

  /**
   * Calculate confidence for schema validation
   */
  calculateConfidence(report: ValidationReport): number {
    const totalChecks = report.checkpoints.reduce(
      (sum, cp) => sum + cp.criteria.length, 
      0
    );
    
    const passedChecks = report.checkpoints.reduce(
      (sum, cp) => sum + cp.criteria.filter(c => c.passed).length,
      0
    );

    return totalChecks > 0 ? passedChecks / totalChecks : 0;
  }

  /**
   * Create custom JSON schema
   */
  createJsonSchema(): object {
    return {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      required: ['id', 'name', 'type', 'level', 'complexity', 'status'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        name: { type: 'string', minLength: 1, maxLength: 255 },
        description: { type: 'string', maxLength: 1000 },
        type: { 
          type: 'string',
          enum: ['atomic', 'composite', 'aggregate', 'milestone', 'decision']
        },
        level: { type: 'integer', minimum: 0, maximum: 10 },
        complexity: { type: 'number', minimum: 1, maximum: 10 },
        dependencies: {
          type: 'array',
          items: { type: 'string' }
        },
        children: {
          type: 'array',
          items: { $ref: '#' }
        },
        metadata: {
          type: 'object',
          additionalProperties: true
        },
        status: {
          type: 'string',
          enum: ['pending', 'running', 'completed', 'failed', 'cancelled']
        }
      },
      additionalProperties: false
    };
  }

  /**
   * Validate with custom rules
   */
  async validateCustomRules(task: BMadTask): Promise<{
    valid: boolean;
    errors: string[];
  }> {
    const errors: string[] = [];

    // Custom rule: Task name should be descriptive
    if (task.name.length < 5) {
      errors.push('Task name should be at least 5 characters for clarity');
    }

    // Custom rule: Complex tasks should have description
    if (task.complexity > 5 && !task.description) {
      errors.push('Complex tasks (complexity > 5) should have a description');
    }

    // Custom rule: Tasks with children should be composite type
    if (task.children && task.children.length > 0 && task.type !== 'composite') {
      errors.push('Tasks with children should be of type "composite"');
    }

    // Custom rule: Atomic tasks shouldn't have children
    if (task.type === 'atomic' && task.children && task.children.length > 0) {
      errors.push('Atomic tasks should not have children');
    }

    // Custom rule: Dependencies should be unique
    if (task.dependencies) {
      const uniqueDeps = new Set(task.dependencies);
      if (uniqueDeps.size !== task.dependencies.length) {
        errors.push('Task dependencies contain duplicates');
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}
