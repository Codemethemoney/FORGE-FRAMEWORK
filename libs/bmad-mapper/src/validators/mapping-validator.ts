/**
 * @fileoverview Mapping validator for task-contract validation
 * @module @forge/bmad-mapper/validators
 */

import { BMadTask } from '@forge/bmad-core';
import { USAContract } from '@forge/usa-contracts';
import { MappingContext, ValidationResult } from '../types/mapper.types';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';
import Joi from 'joi';

/**
 * Validates mappings between tasks and contracts
 */
export class MappingValidator {
  private readonly logger: Logger;
  private readonly schemas: Map<string, Joi.Schema>;

  constructor() {
    this.logger = createLogger('MappingValidator');
    this.schemas = this.initializeSchemas();
  }

  /**
   * Validate mapping between task and contract
   */
  public async validate(
    task: BMadTask,
    contract: USAContract,
    context: MappingContext
  ): Promise<ValidationResult[]> {
    this.logger.debug('Validating mapping', { 
      taskId: task.id, 
      contractId: contract.id 
    });

    const results: ValidationResult[] = [];

    // Structural validation
    results.push(...await this.validateStructure(contract));

    // Semantic validation
    results.push(...await this.validateSemantics(task, contract));

    // Completeness validation
    results.push(...await this.validateCompleteness(task, contract));

    // Consistency validation
    results.push(...await this.validateConsistency(task, contract));

    // Context-specific validation
    if (context.mode === 'strict') {
      results.push(...await this.validateStrict(task, contract));
    }

    return results;
  }

  /**
   * Validate contract structure
   */
  private async validateStructure(contract: USAContract): Promise<ValidationResult[]> {
    const results: ValidationResult[] = [];

    // Validate against schema
    const schema = this.schemas.get('contract');
    if (schema) {
      const validation = schema.validate(contract, { abortEarly: false });
      
      if (validation.error) {
        for (const detail of validation.error.details) {
          results.push({
            field: detail.path.join('.'),
            valid: false,
            validator: 'structure',
            errors: [detail.message],
            warnings: [],
            severity: 'error'
          });
        }
      } else {
        results.push({
          field: 'structure',
          valid: true,
          validator: 'structure',
          errors: [],
          warnings: [],
          severity: 'info'
        });
      }
    }

    // Check required fields
    const requiredFields = ['id', 'intent', 'scope', 'validation'];
    for (const field of requiredFields) {
      const value = (contract as any)[field];
      results.push({
        field,
        valid: value !== undefined && value !== null,
        validator: 'required',
        errors: value ? [] : [`${field} is required`],
        warnings: [],
        severity: 'error'
      });
    }

    return results;
  }

  /**
   * Validate semantic correctness
   */
  private async validateSemantics(
    task: BMadTask,
    contract: USAContract
  ): Promise<ValidationResult[]> {
    const results: ValidationResult[] = [];

    // Validate intent alignment
    if (contract.intent) {
      const intentValid = this.validateIntentAlignment(task, contract);
      results.push({
        field: 'intent',
        valid: intentValid,
        validator: 'semantics',
        errors: intentValid ? [] : ['Intent does not align with task'],
        warnings: [],
        severity: 'error'
      });
    }

    // Validate scope alignment
    if (contract.scope) {
      const scopeValid = this.validateScopeAlignment(task, contract);
      results.push({
        field: 'scope',
        valid: scopeValid,
        validator: 'semantics',
        errors: scopeValid ? [] : ['Scope does not match task boundaries'],
        warnings: scopeValid ? [] : ['Scope may be too broad'],
        severity: 'warning'
      });
    }

    // Validate complexity mapping
    const complexityValid = this.validateComplexityMapping(task, contract);
    results.push({
      field: 'complexity',
      valid: complexityValid,
      validator: 'semantics',
      errors: complexityValid ? [] : ['Contract complexity mismatch'],
      warnings: [],
      severity: 'warning'
    });

    return results;
  }

  /**
   * Validate completeness of mapping
   */
  private async validateCompleteness(
    task: BMadTask,
    contract: USAContract
  ): Promise<ValidationResult[]> {
    const results: ValidationResult[] = [];

    // Check if all task requirements are covered
    const requirementsCovered = this.checkRequirementsCoverage(task, contract);
    results.push({
      field: 'requirements',
      valid: requirementsCovered.allCovered,
      validator: 'completeness',
      errors: requirementsCovered.missing.map(r => `Missing requirement: ${r}`),
      warnings: [],
      severity: 'error'
    });

    // Check if acceptance criteria are defined
    const acceptanceDefined = contract.acceptance?.criteria?.length > 0;
    results.push({
      field: 'acceptance',
      valid: acceptanceDefined,
      validator: 'completeness',
      errors: acceptanceDefined ? [] : ['No acceptance criteria defined'],
      warnings: [],
      severity: 'error'
    });

    // Check if validation is specified
    const validationDefined = contract.validation?.validators?.length > 0;
    results.push({
      field: 'validation',
      valid: validationDefined,
      validator: 'completeness',
      errors: validationDefined ? [] : ['No validators specified'],
      warnings: [],
      severity: 'warning'
    });

    return results;
  }

  /**
   * Validate consistency between task and contract
   */
  private async validateConsistency(
    task: BMadTask,
    contract: USAContract
  ): Promise<ValidationResult[]> {
    const results: ValidationResult[] = [];

    // Check ID consistency
    const idConsistent = contract.metadata?.taskId === task.id;
    results.push({
      field: 'id_mapping',
      valid: idConsistent,
      validator: 'consistency',
      errors: idConsistent ? [] : ['Task ID mismatch in contract'],
      warnings: [],
      severity: 'error'
    });

    // Check dependency consistency
    const depConsistent = this.validateDependencyConsistency(task, contract);
    results.push({
      field: 'dependencies',
      valid: depConsistent,
      validator: 'consistency',
      errors: depConsistent ? [] : ['Dependency mismatch'],
      warnings: [],
      severity: 'warning'
    });

    // Check metadata consistency
    const metaConsistent = this.validateMetadataConsistency(task, contract);
    results.push({
      field: 'metadata',
      valid: metaConsistent,
      validator: 'consistency',
      errors: metaConsistent ? [] : ['Metadata inconsistency'],
      warnings: [],
      severity: 'info'
    });

    return results;
  }

  /**
   * Strict validation for high-assurance mode
   */
  private async validateStrict(
    task: BMadTask,
    contract: USAContract
  ): Promise<ValidationResult[]> {
    const results: ValidationResult[] = [];

    // All fields must be mapped
    const taskFields = Object.keys(task);
    const contractFields = new Set(this.extractContractFields(contract));

    const unmappedFields = taskFields.filter(f => 
      !this.isFieldMapped(f, contractFields)
    );

    results.push({
      field: 'field_mapping',
      valid: unmappedFields.length === 0,
      validator: 'strict',
      errors: unmappedFields.map(f => `Unmapped field: ${f}`),
      warnings: [],
      severity: 'error'
    });

    // No ambiguity allowed
    const ambiguityCheck = this.checkForAmbiguity(contract);
    results.push({
      field: 'ambiguity',
      valid: !ambiguityCheck.hasAmbiguity,
      validator: 'strict',
      errors: ambiguityCheck.ambiguities,
      warnings: [],
      severity: 'error'
    });

    // Traceability required
    const hasTraceability = contract.metadata?.traceability !== undefined;
    results.push({
      field: 'traceability',
      valid: hasTraceability,
      validator: 'strict',
      errors: hasTraceability ? [] : ['Traceability information missing'],
      warnings: [],
      severity: 'error'
    });

    return results;
  }

  /**
   * Validate intent alignment
   */
  private validateIntentAlignment(
    task: BMadTask,
    contract: USAContract
  ): boolean {
    if (!contract.intent?.primary) {
      return false;
    }

    const taskIntent = task.name.toLowerCase();
    const contractIntent = contract.intent.primary.toLowerCase();

    // Check for semantic similarity
    return this.calculateSimilarity(taskIntent, contractIntent) > 0.6;
  }

  /**
   * Validate scope alignment
   */
  private validateScopeAlignment(
    task: BMadTask,
    contract: USAContract
  ): boolean {
    if (!contract.scope) {
      return false;
    }

    // Check if scope boundaries are reasonable for task complexity
    const boundaries = contract.scope.boundaries?.length || 0;
    const expectedBoundaries = task.complexity * 2;

    return Math.abs(boundaries - expectedBoundaries) <= 3;
  }

  /**
   * Validate complexity mapping
   */
  private validateComplexityMapping(
    task: BMadTask,
    contract: USAContract
  ): boolean {
    const contractComplexity = this.estimateContractComplexity(contract);
    return Math.abs(task.complexity - contractComplexity) <= 1;
  }

  /**
   * Check requirements coverage
   */
  private checkRequirementsCoverage(
    task: BMadTask,
    contract: USAContract
  ): { allCovered: boolean; missing: string[] } {
    const missing: string[] = [];
    
    // Check if task validation criteria are in contract
    if (task.validation?.criteria) {
      for (const criterion of task.validation.criteria) {
        const criterionName = criterion.name || criterion.description;
        const inContract = contract.acceptance?.criteria?.some(c => 
          c.includes(criterionName)
        );
        
        if (!inContract) {
          missing.push(criterionName);
        }
      }
    }

    return {
      allCovered: missing.length === 0,
      missing
    };
  }

  /**
   * Validate dependency consistency
   */
  private validateDependencyConsistency(
    task: BMadTask,
    contract: USAContract
  ): boolean {
    const taskDeps = new Set(task.dependencies || []);
    const contractDeps = new Set(contract.dependencies || []);

    // All task dependencies should be in contract
    for (const dep of taskDeps) {
      if (!contractDeps.has(dep)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Validate metadata consistency
   */
  private validateMetadataConsistency(
    task: BMadTask,
    contract: USAContract
  ): boolean {
    if (!task.metadata || !contract.metadata) {
      return true; // No metadata to validate
    }

    // Check critical metadata fields
    const criticalFields = ['priority', 'deadline', 'owner'];
    
    for (const field of criticalFields) {
      if (task.metadata[field] && 
          task.metadata[field] !== contract.metadata[field]) {
        return false;
      }
    }

    return true;
  }

  /**
   * Extract all fields from contract
   */
  private extractContractFields(contract: USAContract): string[] {
    const fields: string[] = [];
    
    const extract = (obj: any, prefix = ''): void => {
      for (const key in obj) {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        fields.push(fullKey);
        
        if (typeof obj[key] === 'object' && obj[key] !== null) {
          extract(obj[key], fullKey);
        }
      }
    };

    extract(contract);
    return fields;
  }

  /**
   * Check if field is mapped
   */
  private isFieldMapped(field: string, contractFields: Set<string>): boolean {
    // Direct mapping
    if (contractFields.has(field)) {
      return true;
    }

    // Check for renamed/transformed fields
    const mappingRules: Record<string, string[]> = {
      'name': ['intent.primary', 'title'],
      'description': ['intent.description', 'scope.context'],
      'type': ['metadata.taskType', 'category'],
      'complexity': ['metadata.complexity', 'metadata.taskComplexity'],
      'dependencies': ['dependencies', 'scope.dependencies']
    };

    const possibleMappings = mappingRules[field] || [];
    return possibleMappings.some(m => contractFields.has(m));
  }

  /**
   * Check for ambiguity in contract
   */
  private checkForAmbiguity(contract: USAContract): {
    hasAmbiguity: boolean;
    ambiguities: string[];
  } {
    const ambiguities: string[] = [];
    const ambiguousTerms = [
      'maybe', 'possibly', 'might', 'could', 'sometime',
      'eventually', 'roughly', 'approximately', 'unclear'
    ];

    const checkText = (text: string, field: string): void => {
      if (!text) return;
      
      const lowerText = text.toLowerCase();
      for (const term of ambiguousTerms) {
        if (lowerText.includes(term)) {
          ambiguities.push(`Ambiguous term "${term}" in ${field}`);
        }
      }
    };

    // Check various fields
    checkText(contract.intent?.primary || '', 'intent');
    checkText(contract.intent?.description || '', 'description');
    
    for (const boundary of contract.scope?.boundaries || []) {
      checkText(boundary, 'scope.boundaries');
    }

    return {
      hasAmbiguity: ambiguities.length > 0,
      ambiguities
    };
  }

  /**
   * Calculate similarity between two strings
   */
  private calculateSimilarity(str1: string, str2: string): number {
    const words1 = new Set(str1.split(/\s+/));
    const words2 = new Set(str2.split(/\s+/));
    
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    
    return intersection.size / union.size;
  }

  /**
   * Estimate contract complexity
   */
  private estimateContractComplexity(contract: USAContract): number {
    let complexity = 1;

    // Factor in scope size
    const boundaries = contract.scope?.boundaries?.length || 0;
    complexity += Math.floor(boundaries / 3);

    // Factor in requirements
    const requirements = contract.acceptance?.criteria?.length || 0;
    complexity += Math.floor(requirements / 5);

    // Factor in dependencies
    const dependencies = contract.dependencies?.length || 0;
    complexity += Math.floor(dependencies / 2);

    return Math.min(5, Math.max(1, complexity));
  }

  /**
   * Initialize validation schemas
   */
  private initializeSchemas(): Map<string, Joi.Schema> {
    const schemas = new Map<string, Joi.Schema>();

    // Contract schema
    schemas.set('contract', Joi.object({
      id: Joi.string().required(),
      version: Joi.string().required(),
      intent: Joi.object({
        primary: Joi.string().required(),
        description: Joi.string(),
        category: Joi.string()
      }).required(),
      scope: Joi.object({
        boundaries: Joi.array().items(Joi.string()),
        inclusions: Joi.array().items(Joi.string()),
        exclusions: Joi.array().items(Joi.string()),
        dependencies: Joi.array().items(Joi.string())
      }),
      acceptance: Joi.object({
        criteria: Joi.array().items(Joi.string())
      }),
      validation: Joi.object({
        required: Joi.boolean(),
        validators: Joi.array().items(Joi.string())
      }),
      metadata: Joi.object()
    }));

    return schemas;
  }
}
