/**
 * @fileoverview Business rule validation strategy
 * @module @forge/bmad-validator/strategies
 */

import { BMadTask } from '@forge/bmad-core';
import {
  ValidationStrategy,
  ValidationPhase,
  ValidationReport,
  ValidationContext,
  ValidationCheckpoint,
  ValidationType,
  ValidationSeverity,
  ValidationStatus
} from '../types';

/**
 * Business rule definition
 */
interface BusinessRule {
  id: string;
  name: string;
  description: string;
  condition: (task: BMadTask, context: ValidationContext) => boolean | Promise<boolean>;
  severity: ValidationSeverity;
  category: string;
  tags?: string[];
}

/**
 * Business rule validation strategy
 */
export class BusinessRuleValidationStrategy implements ValidationStrategy {
  name = 'BusinessRuleValidation';
  description = 'Validates tasks against configurable business rules';
  
  private rules: Map<string, BusinessRule> = new Map();
  private rulesByCategory: Map<string, Set<string>> = new Map();

  constructor() {
    this.initializeDefaultRules();
  }

  /**
   * Initialize default business rules
   */
  private initializeDefaultRules(): void {
    // Task complexity rules
    this.addRule({
      id: 'max-complexity',
      name: 'Maximum Task Complexity',
      description: 'Task complexity should not exceed organizational limits',
      condition: (task) => task.complexity <= 8,
      severity: ValidationSeverity.WARNING,
      category: 'complexity'
    });

    // Task depth rules
    this.addRule({
      id: 'max-depth',
      name: 'Maximum Recursion Depth',
      description: 'Task depth should not exceed system limits',
      condition: (task) => task.level <= 10,
      severity: ValidationSeverity.ERROR,
      category: 'structure'
    });

    // Task naming rules
    this.addRule({
      id: 'naming-convention',
      name: 'Task Naming Convention',
      description: 'Task names should follow naming conventions',
      condition: (task) => {
        const namePattern = /^[A-Z][a-zA-Z0-9\s\-_]{2,}$/;
        return namePattern.test(task.name);
      },
      severity: ValidationSeverity.INFO,
      category: 'naming'
    });

    // Dependency rules
    this.addRule({
      id: 'max-dependencies',
      name: 'Maximum Dependencies',
      description: 'Tasks should not have too many dependencies',
      condition: (task) => !task.dependencies || task.dependencies.length <= 10,
      severity: ValidationSeverity.WARNING,
      category: 'dependencies'
    });

    // Child task rules
    this.addRule({
      id: 'max-children',
      name: 'Maximum Child Tasks',
      description: 'Parent tasks should not have too many children',
      condition: (task) => !task.children || task.children.length <= 20,
      severity: ValidationSeverity.WARNING,
      category: 'structure'
    });

    // Metadata rules
    this.addRule({
      id: 'required-metadata',
      name: 'Required Metadata Fields',
      description: 'Tasks should have required metadata fields',
      condition: (task) => {
        if (!task.metadata) return false;
        const required = ['createdAt', 'updatedAt', 'priority'];
        return required.every(field => task.metadata![field] !== undefined);
      },
      severity: ValidationSeverity.ERROR,
      category: 'metadata'
    });

    // Priority rules
    this.addRule({
      id: 'priority-range',
      name: 'Priority Range',
      description: 'Task priority should be within valid range',
      condition: (task) => {
        const priority = task.metadata?.priority;
        return priority !== undefined && priority >= 1 && priority <= 10;
      },
      severity: ValidationSeverity.WARNING,
      category: 'priority'
    });

    // Time estimation rules
    this.addRule({
      id: 'time-estimation',
      name: 'Time Estimation Required',
      description: 'Complex tasks should have time estimates',
      condition: (task) => {
        if (task.complexity <= 3) return true;
        return task.metadata?.estimatedTime !== undefined;
      },
      severity: ValidationSeverity.WARNING,
      category: 'planning'
    });

    // Resource allocation rules
    this.addRule({
      id: 'resource-assignment',
      name: 'Resource Assignment',
      description: 'Tasks should have assigned resources',
      condition: (task) => {
        if (task.type === 'milestone') return true;
        return task.metadata?.assignedTo !== undefined;
      },
      severity: ValidationSeverity.INFO,
      category: 'resources'
    });

    // Workflow rules
    this.addRule({
      id: 'workflow-state',
      name: 'Valid Workflow State',
      description: 'Task status should be valid for current phase',
      condition: (task, context) => {
        const validTransitions: Record<string, string[]> = {
          'pending': ['running', 'cancelled'],
          'running': ['completed', 'failed', 'cancelled'],
          'completed': [],
          'failed': ['pending', 'cancelled'],
          'cancelled': []
        };
        
        const currentStatus = task.status;
        const allowedTransitions = validTransitions[currentStatus] || [];
        
        // Check if transition is valid if there's a target status
        const targetStatus = context.variables['targetStatus'];
        if (targetStatus) {
          return allowedTransitions.includes(targetStatus);
        }
        
        return true;
      },
      severity: ValidationSeverity.ERROR,
      category: 'workflow'
    });
  }

  /**
   * Add a business rule
   */
  addRule(rule: BusinessRule): void {
    this.rules.set(rule.id, rule);
    
    // Update category index
    if (!this.rulesByCategory.has(rule.category)) {
      this.rulesByCategory.set(rule.category, new Set());
    }
    this.rulesByCategory.get(rule.category)!.add(rule.id);
  }

  /**
   * Remove a business rule
   */
  removeRule(ruleId: string): void {
    const rule = this.rules.get(ruleId);
    if (rule) {
      this.rules.delete(ruleId);
      this.rulesByCategory.get(rule.category)?.delete(ruleId);
    }
  }

  /**
   * Check if strategy supports the task and phase
   */
  supports(task: BMadTask, phase: ValidationPhase): boolean {
    return true; // Business rules apply to all phases
  }

  /**
   * Validate task against business rules
   */
  async validate(
    task: BMadTask,
    context: ValidationContext
  ): Promise<ValidationReport> {
    const startTime = Date.now();
    const violations: Array<{
      rule: BusinessRule;
      passed: boolean;
      message?: string;
    }> = [];

    // Apply all rules
    for (const rule of this.rules.values()) {
      try {
        const passed = await rule.condition(task, context);
        violations.push({
          rule,
          passed,
          message: passed ? undefined : rule.description
        });
      } catch (error) {
        violations.push({
          rule,
          passed: false,
          message: `Rule evaluation failed: ${(error as Error).message}`
        });
      }
    }

    // Count violations by severity
    const criticalCount = violations.filter(
      v => !v.passed && v.rule.severity === ValidationSeverity.CRITICAL
    ).length;
    
    const errorCount = violations.filter(
      v => !v.passed && v.rule.severity === ValidationSeverity.ERROR
    ).length;
    
    const warningCount = violations.filter(
      v => !v.passed && v.rule.severity === ValidationSeverity.WARNING
    ).length;

    const passed = criticalCount === 0 && errorCount === 0;

    // Create validation report
    const report: ValidationReport = {
      taskId: task.id,
      taskName: task.name,
      level: task.level,
      depth: 0,
      timestamp: startTime,
      phase: context.phase,
      status: passed ? ValidationStatus.PASSED : ValidationStatus.FAILED,
      passed,
      checkpoints: [
        {
          checkpointId: 'business-rules',
          phase: context.phase,
          type: ValidationType.BUSINESS_RULE,
          status: passed ? ValidationStatus.PASSED : ValidationStatus.FAILED,
          passed,
          criteria: violations.map(v => ({
            criterionId: v.rule.id,
            passed: v.passed,
            message: v.message,
            duration: 0,
            details: {
              severity: v.rule.severity,
              category: v.rule.category,
              tags: v.rule.tags
            }
          })),
          startTime,
          endTime: Date.now(),
          duration: Date.now() - startTime,
          confidence: this.calculateRuleConfidence(violations),
          errors: violations.filter(v => !v.passed).map(v => new Error(v.message!)),
          warnings: violations.filter(v => !v.passed && v.rule.severity === ValidationSeverity.WARNING)
            .map(v => v.message!)
        }
      ],
      childReports: [],
      confidence: this.calculateRuleConfidence(violations),
      criticalFailures: criticalCount,
      errors: errorCount,
      warnings: warningCount,
      duration: Date.now() - startTime
    };

    return report;
  }

  /**
   * Get checkpoints for business rule validation
   */
  getCheckpoints(phase: ValidationPhase): ValidationCheckpoint[] {
    const categories = Array.from(this.rulesByCategory.keys());
    
    return categories.map(category => ({
      id: `business-rules-${category}`,
      name: `Business Rules - ${category}`,
      description: `Validate ${category} business rules`,
      phase,
      type: ValidationType.BUSINESS_RULE,
      criteria: Array.from(this.rulesByCategory.get(category) || [])
        .map(ruleId => {
          const rule = this.rules.get(ruleId)!;
          return {
            id: rule.id,
            name: rule.name,
            check: rule.condition,
            errorMessage: rule.description,
            severity: rule.severity
          };
        }),
      required: false,
      autoValidate: true
    }));
  }

  /**
   * Calculate confidence based on rule violations
   */
  calculateConfidence(report: ValidationReport): number {
    const checkpoint = report.checkpoints[0];
    if (!checkpoint) return 0;

    const totalRules = checkpoint.criteria.length;
    if (totalRules === 0) return 1;

    let score = 0;
    
    for (const criterion of checkpoint.criteria) {
      if (criterion.passed) {
        score += 1;
      } else {
        // Deduct based on severity
        const severity = criterion.details?.severity;
        switch (severity) {
          case ValidationSeverity.CRITICAL:
            score -= 0.5;
            break;
          case ValidationSeverity.ERROR:
            score -= 0.3;
            break;
          case ValidationSeverity.WARNING:
            score -= 0.1;
            break;
          default:
            score -= 0.05;
        }
      }
    }

    return Math.max(0, Math.min(1, score / totalRules));
  }

  /**
   * Calculate rule confidence
   */
  private calculateRuleConfidence(violations: Array<{ rule: BusinessRule; passed: boolean }>): number {
    if (violations.length === 0) return 1;

    let weightedScore = 0;
    let totalWeight = 0;

    for (const violation of violations) {
      const weight = this.getSeverityWeight(violation.rule.severity);
      totalWeight += weight;
      
      if (violation.passed) {
        weightedScore += weight;
      }
    }

    return totalWeight > 0 ? weightedScore / totalWeight : 0;
  }

  /**
   * Get weight for severity level
   */
  private getSeverityWeight(severity: ValidationSeverity): number {
    switch (severity) {
      case ValidationSeverity.CRITICAL:
        return 5;
      case ValidationSeverity.ERROR:
        return 3;
      case ValidationSeverity.WARNING:
        return 1.5;
      case ValidationSeverity.INFO:
        return 0.5;
      case ValidationSeverity.DEBUG:
        return 0.1;
      default:
        return 1;
    }
  }

  /**
   * Get rules by category
   */
  getRulesByCategory(category: string): BusinessRule[] {
    const ruleIds = this.rulesByCategory.get(category) || new Set();
    return Array.from(ruleIds)
      .map(id => this.rules.get(id)!)
      .filter(Boolean);
  }

  /**
   * Get all rules
   */
  getAllRules(): BusinessRule[] {
    return Array.from(this.rules.values());
  }

  /**
   * Get rule categories
   */
  getCategories(): string[] {
    return Array.from(this.rulesByCategory.keys());
  }

  /**
   * Validate specific category
   */
  async validateCategory(
    task: BMadTask,
    category: string,
    context: ValidationContext
  ): Promise<{ passed: boolean; violations: string[] }> {
    const rules = this.getRulesByCategory(category);
    const violations: string[] = [];
    
    for (const rule of rules) {
      try {
        const passed = await rule.condition(task, context);
        if (!passed) {
          violations.push(`${rule.name}: ${rule.description}`);
        }
      } catch (error) {
        violations.push(`${rule.name}: Evaluation failed - ${(error as Error).message}`);
      }
    }

    return {
      passed: violations.length === 0,
      violations
    };
  }
}
