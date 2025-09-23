/**
 * @fileoverview Scope optimizer for contract optimization
 * @module @forge/bmad-mapper/optimization
 */

import { USAContract } from '@forge/usa-contracts';
import { BMadTask } from '@forge/bmad-core';
import { OptimizationSuggestion } from '../types/mapper.types';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';

/**
 * Optimizes contract scope and boundaries
 */
export class ScopeOptimizer {
  private readonly logger: Logger;
  private readonly optimizationRules: Map<string, (c: USAContract, t: BMadTask) => OptimizationSuggestion | null>;

  constructor() {
    this.logger = createLogger('ScopeOptimizer');
    this.optimizationRules = this.initializeRules();
  }

  /**
   * Optimize contract based on task
   */
  public async optimize(
    contract: USAContract,
    task: BMadTask
  ): Promise<OptimizationSuggestion[]> {
    this.logger.debug('Optimizing contract', { contractId: contract.id });

    const suggestions: OptimizationSuggestion[] = [];

    // Apply each optimization rule
    for (const [ruleName, rule] of this.optimizationRules) {
      try {
        const suggestion = rule(contract, task);
        if (suggestion) {
          suggestions.push(suggestion);
          this.logger.debug(`Optimization suggested: ${ruleName}`);
        }
      } catch (error) {
        this.logger.error(`Optimization rule failed: ${ruleName}`, { error });
      }
    }

    // Sort by confidence
    suggestions.sort((a, b) => b.confidence - a.confidence);

    return suggestions;
  }

  /**
   * Apply optimizations to contract
   */
  public async applyOptimizations(
    contract: USAContract,
    suggestions: OptimizationSuggestion[]
  ): Promise<USAContract> {
    let optimized = { ...contract };

    for (const suggestion of suggestions) {
      if (suggestion.confidence < 0.7) {
        continue; // Skip low-confidence suggestions
      }

      optimized = this.applySuggestion(optimized, suggestion);
      this.logger.info('Applied optimization', { 
        type: suggestion.type,
        confidence: suggestion.confidence 
      });
    }

    return optimized;
  }

  /**
   * Initialize optimization rules
   */
  private initializeRules(): Map<string, (c: USAContract, t: BMadTask) => OptimizationSuggestion | null> {
    const rules = new Map();

    // Boundary optimization
    rules.set('optimize-boundaries', (contract: USAContract, task: BMadTask) => {
      if (!contract.scope?.boundaries) {
        return null;
      }

      const currentBoundaries = contract.scope.boundaries.length;
      const optimalBoundaries = Math.min(10, task.complexity * 2);

      if (currentBoundaries > optimalBoundaries + 3) {
        return {
          type: 'boundary',
          current: contract.scope.boundaries,
          suggested: contract.scope.boundaries.slice(0, optimalBoundaries),
          impact: 'Reduces scope complexity without losing essential coverage',
          confidence: 0.8
        };
      }

      return null;
    });

    // Constraint optimization
    rules.set('optimize-constraints', (contract: USAContract, task: BMadTask) => {
      if (!contract.acceptance?.constraints) {
        return null;
      }

      // Remove duplicate constraints
      const unique = [...new Set(contract.acceptance.constraints)];
      
      if (unique.length < contract.acceptance.constraints.length) {
        return {
          type: 'constraint',
          current: contract.acceptance.constraints,
          suggested: unique,
          impact: 'Removes duplicate constraints',
          confidence: 0.95
        };
      }

      return null;
    });

    // Requirement optimization
    rules.set('optimize-requirements', (contract: USAContract, task: BMadTask) => {
      if (!contract.acceptance?.criteria) {
        return null;
      }

      // Group similar requirements
      const grouped = this.groupSimilarRequirements(contract.acceptance.criteria);
      
      if (grouped.length < contract.acceptance.criteria.length * 0.8) {
        return {
          type: 'requirement',
          current: contract.acceptance.criteria,
          suggested: grouped,
          impact: 'Consolidates similar requirements',
          confidence: 0.75
        };
      }

      return null;
    });

    // Validation optimization
    rules.set('optimize-validation', (contract: USAContract, task: BMadTask) => {
      if (!contract.validation?.validators) {
        return null;
      }

      // Add essential validators based on task type
      const essentialValidators = this.getEssentialValidators(task.type);
      const missing = essentialValidators.filter(v => 
        !contract.validation!.validators.includes(v)
      );

      if (missing.length > 0) {
        return {
          type: 'validation',
          current: contract.validation.validators,
          suggested: [...contract.validation.validators, ...missing],
          impact: 'Adds essential validators for task type',
          confidence: 0.85
        };
      }

      return null;
    });

    // Dependency optimization
    rules.set('optimize-dependencies', (contract: USAContract, task: BMadTask) => {
      if (!contract.dependencies || contract.dependencies.length === 0) {
        return null;
      }

      // Check for circular dependencies
      const circular = this.findCircularDependencies(contract.dependencies);
      
      if (circular.length > 0) {
        const filtered = contract.dependencies.filter(d => !circular.includes(d));
        return {
          type: 'constraint',
          current: contract.dependencies,
          suggested: filtered,
          impact: 'Removes circular dependencies',
          confidence: 0.9
        };
      }

      return null;
    });

    // Scope inclusion optimization
    rules.set('optimize-inclusions', (contract: USAContract, task: BMadTask) => {
      if (!contract.scope?.inclusions) {
        return {
          type: 'boundary',
          current: [],
          suggested: this.getDefaultInclusions(task.type),
          impact: 'Adds standard inclusions for task type',
          confidence: 0.7
        };
      }

      return null;
    });

    // Scope exclusion optimization
    rules.set('optimize-exclusions', (contract: USAContract, task: BMadTask) => {
      if (!contract.scope?.exclusions) {
        return {
          type: 'boundary',
          current: [],
          suggested: this.getDefaultExclusions(task.type),
          impact: 'Adds standard exclusions to prevent scope creep',
          confidence: 0.75
        };
      }

      return null;
    });

    return rules;
  }

  /**
   * Apply a single suggestion
   */
  private applySuggestion(
    contract: USAContract,
    suggestion: OptimizationSuggestion
  ): USAContract {
    const optimized = { ...contract };

    switch (suggestion.type) {
      case 'boundary':
        if (!optimized.scope) {
          optimized.scope = {};
        }
        if (suggestion.suggested && Array.isArray(suggestion.suggested)) {
          if (suggestion.current === optimized.scope.boundaries) {
            optimized.scope.boundaries = suggestion.suggested;
          } else if (suggestion.current === optimized.scope.inclusions) {
            optimized.scope.inclusions = suggestion.suggested;
          } else if (suggestion.current === optimized.scope.exclusions) {
            optimized.scope.exclusions = suggestion.suggested;
          }
        }
        break;

      case 'constraint':
        if (optimized.acceptance && suggestion.suggested) {
          if (Array.isArray(suggestion.suggested)) {
            optimized.acceptance.constraints = suggestion.suggested;
          }
        }
        if (optimized.dependencies && suggestion.current === optimized.dependencies) {
          optimized.dependencies = suggestion.suggested as string[];
        }
        break;

      case 'requirement':
        if (optimized.acceptance && suggestion.suggested) {
          if (Array.isArray(suggestion.suggested)) {
            optimized.acceptance.criteria = suggestion.suggested;
          }
        }
        break;

      case 'validation':
        if (!optimized.validation) {
          optimized.validation = {};
        }
        if (suggestion.suggested && Array.isArray(suggestion.suggested)) {
          optimized.validation.validators = suggestion.suggested;
        }
        break;
    }

    // Add optimization metadata
    if (!optimized.metadata) {
      optimized.metadata = {};
    }
    if (!optimized.metadata.optimizations) {
      optimized.metadata.optimizations = [];
    }
    optimized.metadata.optimizations.push({
      type: suggestion.type,
      impact: suggestion.impact,
      confidence: suggestion.confidence,
      timestamp: Date.now()
    });

    return optimized;
  }

  /**
   * Group similar requirements
   */
  private groupSimilarRequirements(requirements: string[]): string[] {
    const groups: Map<string, string[]> = new Map();

    for (const req of requirements) {
      const key = this.getRequirementKey(req);
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(req);
    }

    // Consolidate each group
    const consolidated: string[] = [];
    for (const [key, group] of groups) {
      if (group.length > 1) {
        // Merge similar requirements
        consolidated.push(this.mergeRequirements(group));
      } else {
        consolidated.push(group[0]);
      }
    }

    return consolidated;
  }

  /**
   * Get requirement key for grouping
   */
  private getRequirementKey(requirement: string): string {
    // Extract key terms for grouping
    const keywords = requirement
      .toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 3)
      .slice(0, 3)
      .sort()
      .join('-');

    return keywords || 'misc';
  }

  /**
   * Merge similar requirements
   */
  private mergeRequirements(requirements: string[]): string {
    // Find common terms
    const allWords = requirements.flatMap(r => r.split(/\s+/));
    const wordCount = new Map<string, number>();

    for (const word of allWords) {
      wordCount.set(word, (wordCount.get(word) || 0) + 1);
    }

    // Build merged requirement from common terms
    const commonWords = Array.from(wordCount.entries())
      .filter(([word, count]) => count >= requirements.length / 2)
      .map(([word]) => word);

    if (commonWords.length > 0) {
      return commonWords.join(' ');
    }

    // Fallback to longest requirement
    return requirements.reduce((longest, current) => 
      current.length > longest.length ? current : longest
    );
  }

  /**
   * Get essential validators for task type
   */
  private getEssentialValidators(taskType: string): string[] {
    const validators: Record<string, string[]> = {
      'feature': ['functionality', 'integration', 'user-acceptance'],
      'bugfix': ['regression', 'fix-verification', 'side-effects'],
      'refactor': ['functionality-preserved', 'performance', 'code-quality'],
      'security': ['vulnerability', 'penetration', 'compliance'],
      'performance': ['benchmark', 'load-test', 'resource-usage']
    };

    return validators[taskType] || ['basic', 'smoke-test'];
  }

  /**
   * Find circular dependencies
   */
  private findCircularDependencies(dependencies: string[]): string[] {
    const circular: string[] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const hasCycle = (node: string): boolean => {
      if (recursionStack.has(node)) {
        return true;
      }
      if (visited.has(node)) {
        return false;
      }

      visited.add(node);
      recursionStack.add(node);

      // Check dependencies of this node
      // (In real implementation, would need dependency graph)
      
      recursionStack.delete(node);
      return false;
    };

    for (const dep of dependencies) {
      if (hasCycle(dep)) {
        circular.push(dep);
      }
    }

    return circular;
  }

  /**
   * Get default inclusions for task type
   */
  private getDefaultInclusions(taskType: string): string[] {
    const inclusions: Record<string, string[]> = {
      'feature': [
        'Unit tests',
        'Integration tests',
        'Documentation',
        'User guide'
      ],
      'bugfix': [
        'Root cause analysis',
        'Fix verification',
        'Regression tests'
      ],
      'refactor': [
        'Performance benchmarks',
        'Code coverage report',
        'Architecture documentation'
      ]
    };

    return inclusions[taskType] || ['Tests', 'Documentation'];
  }

  /**
   * Get default exclusions for task type
   */
  private getDefaultExclusions(taskType: string): string[] {
    const exclusions: Record<string, string[]> = {
      'feature': [
        'Unrelated bug fixes',
        'Infrastructure changes',
        'Out-of-scope enhancements'
      ],
      'bugfix': [
        'New features',
        'Non-critical refactoring',
        'UI enhancements'
      ],
      'refactor': [
        'Functional changes',
        'New features',
        'Breaking API changes'
      ]
    };

    return exclusions[taskType] || ['Out-of-scope changes'];
  }
}
