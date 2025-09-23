/**
 * Validation Utilities for Confidence System
 * Validation and verification functions
 */

import { ConfidenceScore, ConfidenceResult } from '../types/confidence-types';
import { BMadTask } from '../core/confidence-engine';

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  metadata?: Record<string, any>;
}

export interface ValidationError {
  field: string;
  value: any;
  message: string;
  code: string;
}

export interface ValidationWarning {
  field: string;
  value: any;
  message: string;
  code: string;
}

export interface ValidationRules {
  required?: string[];
  ranges?: Record<string, { min?: number; max?: number }>;
  patterns?: Record<string, RegExp>;
  custom?: Array<(data: any) => ValidationResult>;
}

/**
 * Validate a BMad task
 */
export function validateTask(task: BMadTask): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  // Required fields
  if (!task.id) {
    errors.push({
      field: 'id',
      value: task.id,
      message: 'Task ID is required',
      code: 'REQUIRED_FIELD',
    });
  }

  if (!task.type) {
    errors.push({
      field: 'type',
      value: task.type,
      message: 'Task type is required',
      code: 'REQUIRED_FIELD',
    });
  }

  // Validate complexity
  if (task.complexity !== undefined) {
    if (task.complexity < 0 || task.complexity > 10) {
      errors.push({
        field: 'complexity',
        value: task.complexity,
        message: 'Complexity must be between 0 and 10',
        code: 'OUT_OF_RANGE',
      });
    }
  }

  // Validate dependencies
  if (task.dependencies) {
    if (!Array.isArray(task.dependencies)) {
      errors.push({
        field: 'dependencies',
        value: task.dependencies,
        message: 'Dependencies must be an array',
        code: 'INVALID_TYPE',
      });
    } else if (task.dependencies.includes(task.id)) {
      errors.push({
        field: 'dependencies',
        value: task.dependencies,
        message: 'Task cannot depend on itself',
        code: 'CIRCULAR_DEPENDENCY',
      });
    }
  }

  // Validate clarification result
  if (task.clarificationResult) {
    const clarification = task.clarificationResult;
    
    if (clarification.confidence < 0 || clarification.confidence > 1) {
      errors.push({
        field: 'clarificationResult.confidence',
        value: clarification.confidence,
        message: 'Confidence must be between 0 and 1',
        code: 'OUT_OF_RANGE',
      });
    }

    if (clarification.completeness < 0 || clarification.completeness > 1) {
      errors.push({
        field: 'clarificationResult.completeness',
        value: clarification.completeness,
        message: 'Completeness must be between 0 and 1',
        code: 'OUT_OF_RANGE',
      });
    }

    if (clarification.questionsAnswered > clarification.questionsAsked) {
      warnings.push({
        field: 'clarificationResult',
        value: clarification,
        message: 'Questions answered exceeds questions asked',
        code: 'INCONSISTENT_DATA',
      });
    }
  }

  // Validate validation results
  if (task.validationResults) {
    if (!Array.isArray(task.validationResults)) {
      errors.push({
        field: 'validationResults',
        value: task.validationResults,
        message: 'Validation results must be an array',
        code: 'INVALID_TYPE',
      });
    } else {
      task.validationResults.forEach((result, index) => {
        if (result.score < 0 || result.score > 1) {
          errors.push({
            field: `validationResults[${index}].score`,
            value: result.score,
            message: 'Score must be between 0 and 1',
            code: 'OUT_OF_RANGE',
          });
        }
      });
    }
  }

  // Check for warnings
  if (task.complexity && task.complexity > 8) {
    warnings.push({
      field: 'complexity',
      value: task.complexity,
      message: 'High complexity task - consider decomposition',
      code: 'HIGH_COMPLEXITY',
    });
  }

  if (task.dependencies && task.dependencies.length > 10) {
    warnings.push({
      field: 'dependencies',
      value: task.dependencies.length,
      message: 'Many dependencies - consider simplification',
      code: 'MANY_DEPENDENCIES',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate confidence result
 */
export function validateConfidenceResult(
  result: ConfidenceResult
): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  // Validate confidence score
  if (!isValidConfidenceScore(result.confidence)) {
    errors.push({
      field: 'confidence',
      value: result.confidence,
      message: 'Invalid confidence score',
      code: 'INVALID_CONFIDENCE',
    });
  }

  // Validate factors
  if (result.factors) {
    let totalWeight = 0;
    
    for (const [name, factor] of result.factors) {
      if (!isValidConfidenceScore(factor.value)) {
        errors.push({
          field: `factors.${name}.value`,
          value: factor.value,
          message: 'Invalid factor value',
          code: 'INVALID_FACTOR_VALUE',
        });
      }
      
      if (factor.weight < 0 || factor.weight > 1) {
        errors.push({
          field: `factors.${name}.weight`,
          value: factor.weight,
          message: 'Factor weight must be between 0 and 1',
          code: 'INVALID_FACTOR_WEIGHT',
        });
      }
      
      totalWeight += factor.weight;
    }
    
    // Check if weights sum to 1 (with tolerance)
    if (Math.abs(totalWeight - 1) > 0.01) {
      warnings.push({
        field: 'factors',
        value: totalWeight,
        message: `Factor weights sum to ${totalWeight.toFixed(3)}, expected 1.0`,
        code: 'UNBALANCED_WEIGHTS',
      });
    }
  }

  // Validate trends
  if (result.trend) {
    if (result.trend.data.length === 0) {
      warnings.push({
        field: 'trend.data',
        value: result.trend.data,
        message: 'Empty trend data',
        code: 'EMPTY_TREND',
      });
    }
    
    for (const point of result.trend.data) {
      if (!isValidConfidenceScore(point.score)) {
        errors.push({
          field: 'trend.data',
          value: point.score,
          message: 'Invalid score in trend data',
          code: 'INVALID_TREND_SCORE',
        });
      }
    }
  }

  // Validate checkpoints
  if (result.checkpoints) {
    for (const checkpoint of result.checkpoints) {
      if (!checkpoint.name) {
        errors.push({
          field: 'checkpoint.name',
          value: checkpoint.name,
          message: 'Checkpoint name is required',
          code: 'MISSING_CHECKPOINT_NAME',
        });
      }
      
      if (!isValidConfidenceScore(checkpoint.confidence)) {
        errors.push({
          field: 'checkpoint.confidence',
          value: checkpoint.confidence,
          message: 'Invalid checkpoint confidence',
          code: 'INVALID_CHECKPOINT_CONFIDENCE',
        });
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate configuration object
 */
export function validateConfig(
  config: any,
  rules: ValidationRules
): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  // Check required fields
  if (rules.required) {
    for (const field of rules.required) {
      const value = getNestedValue(config, field);
      if (value === undefined || value === null) {
        errors.push({
          field,
          value,
          message: `${field} is required`,
          code: 'REQUIRED_FIELD',
        });
      }
    }
  }

  // Check ranges
  if (rules.ranges) {
    for (const [field, range] of Object.entries(rules.ranges)) {
      const value = getNestedValue(config, field);
      
      if (value !== undefined && value !== null) {
        if (typeof value !== 'number') {
          errors.push({
            field,
            value,
            message: `${field} must be a number`,
            code: 'INVALID_TYPE',
          });
        } else {
          if (range.min !== undefined && value < range.min) {
            errors.push({
              field,
              value,
              message: `${field} must be >= ${range.min}`,
              code: 'BELOW_MIN',
            });
          }
          if (range.max !== undefined && value > range.max) {
            errors.push({
              field,
              value,
              message: `${field} must be <= ${range.max}`,
              code: 'ABOVE_MAX',
            });
          }
        }
      }
    }
  }

  // Check patterns
  if (rules.patterns) {
    for (const [field, pattern] of Object.entries(rules.patterns)) {
      const value = getNestedValue(config, field);
      
      if (value !== undefined && value !== null) {
        if (typeof value !== 'string') {
          errors.push({
            field,
            value,
            message: `${field} must be a string`,
            code: 'INVALID_TYPE',
          });
        } else if (!pattern.test(value)) {
          errors.push({
            field,
            value,
            message: `${field} does not match pattern ${pattern}`,
            code: 'PATTERN_MISMATCH',
          });
        }
      }
    }
  }

  // Run custom validators
  if (rules.custom) {
    for (const validator of rules.custom) {
      const result = validator(config);
      errors.push(...result.errors);
      warnings.push(...result.warnings);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Check if value is a valid confidence score
 */
export function isValidConfidenceScore(value: any): value is ConfidenceScore {
  return (
    typeof value === 'number' &&
    !isNaN(value) &&
    value >= 0 &&
    value <= 1
  );
}

/**
 * Validate array of confidence scores
 */
export function validateScoreArray(
  scores: any[],
  options?: {
    minLength?: number;
    maxLength?: number;
    allowEmpty?: boolean;
  }
): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];
  const opts = {
    minLength: 0,
    maxLength: Infinity,
    allowEmpty: true,
    ...options,
  };

  if (!Array.isArray(scores)) {
    errors.push({
      field: 'scores',
      value: scores,
      message: 'Scores must be an array',
      code: 'INVALID_TYPE',
    });
    return { valid: false, errors, warnings };
  }

  if (!opts.allowEmpty && scores.length === 0) {
    errors.push({
      field: 'scores',
      value: scores,
      message: 'Scores array cannot be empty',
      code: 'EMPTY_ARRAY',
    });
  }

  if (scores.length < opts.minLength) {
    errors.push({
      field: 'scores.length',
      value: scores.length,
      message: `Array must have at least ${opts.minLength} elements`,
      code: 'BELOW_MIN_LENGTH',
    });
  }

  if (scores.length > opts.maxLength) {
    errors.push({
      field: 'scores.length',
      value: scores.length,
      message: `Array must have at most ${opts.maxLength} elements`,
      code: 'ABOVE_MAX_LENGTH',
    });
  }

  scores.forEach((score, index) => {
    if (!isValidConfidenceScore(score)) {
      errors.push({
        field: `scores[${index}]`,
        value: score,
        message: 'Invalid confidence score',
        code: 'INVALID_SCORE',
      });
    }
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate parameter bounds
 */
export function validateParameterBounds(
  params: Record<string, number>,
  bounds: Record<string, { min?: number; max?: number }>
): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  for (const [param, value] of Object.entries(params)) {
    const bound = bounds[param];
    
    if (!bound) {
      warnings.push({
        field: param,
        value,
        message: `No bounds defined for parameter ${param}`,
        code: 'NO_BOUNDS',
      });
      continue;
    }

    if (typeof value !== 'number' || isNaN(value)) {
      errors.push({
        field: param,
        value,
        message: `${param} must be a valid number`,
        code: 'INVALID_NUMBER',
      });
      continue;
    }

    if (bound.min !== undefined && value < bound.min) {
      errors.push({
        field: param,
        value,
        message: `${param} = ${value} is below minimum ${bound.min}`,
        code: 'BELOW_MIN',
      });
    }

    if (bound.max !== undefined && value > bound.max) {
      errors.push({
        field: param,
        value,
        message: `${param} = ${value} is above maximum ${bound.max}`,
        code: 'ABOVE_MAX',
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate task dependencies
 */
export function validateDependencies(
  taskId: string,
  dependencies: string[],
  allTasks: Map<string, BMadTask>
): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  // Check for self-dependency
  if (dependencies.includes(taskId)) {
    errors.push({
      field: 'dependencies',
      value: taskId,
      message: 'Task cannot depend on itself',
      code: 'SELF_DEPENDENCY',
    });
  }

  // Check for non-existent dependencies
  for (const depId of dependencies) {
    if (!allTasks.has(depId)) {
      errors.push({
        field: 'dependencies',
        value: depId,
        message: `Dependency ${depId} does not exist`,
        code: 'MISSING_DEPENDENCY',
      });
    }
  }

  // Check for circular dependencies
  const visited = new Set<string>();
  const stack = new Set<string>();
  
  function hasCycle(id: string): boolean {
    if (stack.has(id)) {
      return true;
    }
    if (visited.has(id)) {
      return false;
    }
    
    visited.add(id);
    stack.add(id);
    
    const task = allTasks.get(id);
    if (task && task.dependencies) {
      for (const dep of task.dependencies) {
        if (hasCycle(dep)) {
          return true;
        }
      }
    }
    
    stack.delete(id);
    return false;
  }

  if (hasCycle(taskId)) {
    errors.push({
      field: 'dependencies',
      value: dependencies,
      message: 'Circular dependency detected',
      code: 'CIRCULAR_DEPENDENCY',
    });
  }

  // Check for deep dependency chains
  function getDepthChain(id: string, depth: number = 0): number {
    if (depth > 100) return depth; // Prevent infinite recursion
    
    const task = allTasks.get(id);
    if (!task || !task.dependencies || task.dependencies.length === 0) {
      return depth;
    }
    
    return Math.max(
      ...task.dependencies.map(dep => getDepthChain(dep, depth + 1))
    );
  }

  const maxDepth = getDepthChain(taskId);
  if (maxDepth > 10) {
    warnings.push({
      field: 'dependencies',
      value: maxDepth,
      message: `Deep dependency chain detected (depth: ${maxDepth})`,
      code: 'DEEP_DEPENDENCY_CHAIN',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate time constraints
 */
export function validateTimeConstraints(
  estimatedTime: number,
  deadline: number,
  currentTime: number = Date.now()
): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  if (estimatedTime <= 0) {
    errors.push({
      field: 'estimatedTime',
      value: estimatedTime,
      message: 'Estimated time must be positive',
      code: 'INVALID_TIME',
    });
  }

  if (deadline <= currentTime) {
    errors.push({
      field: 'deadline',
      value: deadline,
      message: 'Deadline has already passed',
      code: 'PAST_DEADLINE',
    });
  }

  const availableTime = deadline - currentTime;
  if (estimatedTime > availableTime) {
    warnings.push({
      field: 'estimatedTime',
      value: estimatedTime,
      message: 'Estimated time exceeds available time',
      code: 'INSUFFICIENT_TIME',
    });
  }

  if (estimatedTime > availableTime * 0.8) {
    warnings.push({
      field: 'estimatedTime',
      value: estimatedTime,
      message: 'Tight deadline - less than 20% buffer',
      code: 'TIGHT_DEADLINE',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Create a custom validator
 */
export function createValidator(
  name: string,
  validate: (value: any) => boolean,
  errorMessage: string,
  errorCode: string = 'CUSTOM_VALIDATION'
): (data: any) => ValidationResult {
  return (data: any) => {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    
    if (!validate(data)) {
      errors.push({
        field: name,
        value: data,
        message: errorMessage,
        code: errorCode,
      });
    }
    
    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  };
}

/**
 * Combine multiple validation results
 */
export function combineValidationResults(
  ...results: ValidationResult[]
): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];
  
  for (const result of results) {
    errors.push(...result.errors);
    warnings.push(...result.warnings);
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Get nested value from object using dot notation
 */
function getNestedValue(obj: any, path: string): any {
  const keys = path.split('.');
  let value = obj;
  
  for (const key of keys) {
    if (value === null || value === undefined) {
      return undefined;
    }
    value = value[key];
  }
  
  return value;
}
