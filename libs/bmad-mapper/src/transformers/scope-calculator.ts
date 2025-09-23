/**
 * @fileoverview Scope calculator for contract generation
 * @module @forge/bmad-mapper/transformers
 */

import { BMadTask } from '@forge/bmad-core';
import { RequirementExtraction, ScopeCalculation } from '../types/mapper.types';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';

/**
 * Calculates scope from tasks and requirements
 */
export class ScopeCalculator {
  private readonly logger: Logger;

  constructor() {
    this.logger = createLogger('ScopeCalculator');
  }

  /**
   * Calculate scope from task and requirements
   */
  public calculate(
    task: BMadTask,
    requirements: RequirementExtraction
  ): ScopeCalculation {
    this.logger.debug('Calculating scope', { taskId: task.id });

    const scope: ScopeCalculation = {
      boundaries: this.defineBoundaries(task, requirements),
      inclusions: this.defineInclusions(task, requirements),
      exclusions: this.defineExclusions(task, requirements),
      dependencies: this.identifyDependencies(task),
      assumptions: this.identifyAssumptions(task, requirements),
      risks: this.identifyRisks(task, requirements)
    };

    return scope;
  }

  /**
   * Define scope boundaries
   */
  private defineBoundaries(
    task: BMadTask,
    requirements: RequirementExtraction
  ): string[] {
    const boundaries: string[] = [];

    // Add functional boundaries
    for (const func of requirements.functional.slice(0, 5)) {
      boundaries.push(`Implement: ${this.summarize(func)}`);
    }

    // Add component boundaries based on task type
    if (task.type === 'feature') {
      boundaries.push('New functionality implementation');
      boundaries.push('User interface updates if required');
      boundaries.push('Backend service modifications');
    } else if (task.type === 'bugfix') {
      boundaries.push('Issue identification and resolution');
      boundaries.push('Affected component analysis');
      boundaries.push('Regression prevention measures');
    } else if (task.type === 'refactor') {
      boundaries.push('Code structure improvements');
      boundaries.push('Performance optimizations');
      boundaries.push('Technical debt reduction');
    }

    // Add complexity-based boundaries
    if (task.complexity >= 4) {
      boundaries.push('Architectural documentation');
      boundaries.push('Design review process');
      boundaries.push('Performance impact analysis');
    }

    return [...new Set(boundaries)]; // Remove duplicates
  }

  /**
   * Define inclusions
   */
  private defineInclusions(
    task: BMadTask,
    requirements: RequirementExtraction
  ): string[] {
    const inclusions: string[] = [];

    // Standard inclusions
    inclusions.push('Unit test coverage');
    inclusions.push('Code documentation');
    inclusions.push('Error handling');

    // Add from non-functional requirements
    for (const nfr of requirements.nonFunctional) {
      if (this.isInclusionRequirement(nfr)) {
        inclusions.push(this.summarize(nfr));
      }
    }

    // Type-specific inclusions
    if (task.type === 'feature') {
      inclusions.push('Feature flag implementation');
      inclusions.push('User acceptance criteria');
    } else if (task.type === 'bugfix') {
      inclusions.push('Root cause analysis');
      inclusions.push('Fix verification tests');
    }

    // Complexity-based inclusions
    if (task.complexity >= 3) {
      inclusions.push('Integration tests');
      inclusions.push('Performance benchmarks');
    }

    return inclusions;
  }

  /**
   * Define exclusions
   */
  private defineExclusions(
    task: BMadTask,
    requirements: RequirementExtraction
  ): string[] {
    const exclusions: string[] = [];

    // Standard exclusions
    exclusions.push('Out-of-scope feature requests');
    exclusions.push('Unrelated bug fixes');

    // Type-specific exclusions
    if (task.type === 'bugfix') {
      exclusions.push('Feature enhancements');
      exclusions.push('Non-critical refactoring');
    } else if (task.type === 'refactor') {
      exclusions.push('Functional changes');
      exclusions.push('New feature additions');
    }

    // Complexity-based exclusions
    if (task.complexity <= 2) {
      exclusions.push('Major architectural changes');
      exclusions.push('Breaking API changes');
    }

    // Extract from requirements
    for (const constraint of requirements.constraints) {
      if (constraint.toLowerCase().includes('not') || 
          constraint.toLowerCase().includes('exclude')) {
        exclusions.push(this.summarize(constraint));
      }
    }

    return exclusions;
  }

  /**
   * Identify dependencies
   */
  private identifyDependencies(task: BMadTask): string[] {
    const dependencies: string[] = [];

    // Task dependencies
    if (task.dependencies && task.dependencies.length > 0) {
      for (const dep of task.dependencies) {
        dependencies.push(`Task dependency: ${dep}`);
      }
    }

    // System dependencies based on task type
    if (task.type === 'feature') {
      dependencies.push('Stable development environment');
      dependencies.push('Access to required APIs');
    } else if (task.type === 'bugfix') {
      dependencies.push('Bug reproduction environment');
      dependencies.push('Access to production logs');
    }

    // Technical dependencies
    if (task.metadata?.techStack) {
      const techs = Array.isArray(task.metadata.techStack) 
        ? task.metadata.techStack 
        : [task.metadata.techStack];
      
      for (const tech of techs) {
        dependencies.push(`Technology: ${tech}`);
      }
    }

    return dependencies;
  }

  /**
   * Identify assumptions
   */
  private identifyAssumptions(
    task: BMadTask,
    requirements: RequirementExtraction
  ): string[] {
    const assumptions: string[] = [];

    // Standard assumptions
    assumptions.push('Development environment is available');
    assumptions.push('Required permissions are granted');
    assumptions.push('Dependencies are accessible');

    // Complexity-based assumptions
    if (task.complexity <= 2) {
      assumptions.push('No major technical obstacles');
      assumptions.push('Standard development practices apply');
    } else {
      assumptions.push('Technical spike may be required');
      assumptions.push('Multiple iterations expected');
    }

    // Requirements-based assumptions
    if (requirements.functional.length > 10) {
      assumptions.push('Requirements may need prioritization');
      assumptions.push('Phased delivery approach may be needed');
    }

    // Type-specific assumptions
    if (task.type === 'bugfix') {
      assumptions.push('Bug is reproducible');
      assumptions.push('Root cause can be identified');
    }

    return assumptions;
  }

  /**
   * Identify risks
   */
  private identifyRisks(
    task: BMadTask,
    requirements: RequirementExtraction
  ): string[] {
    const risks: string[] = [];

    // Complexity-based risks
    if (task.complexity >= 4) {
      risks.push('High complexity may lead to delays');
      risks.push('Integration issues possible');
      risks.push('Performance impact risk');
    }

    // Dependency risks
    if (task.dependencies && task.dependencies.length > 3) {
      risks.push('Multiple dependency coordination risk');
      risks.push('Blocking dependency risk');
    }

    // Requirements risks
    if (requirements.functional.length > 10) {
      risks.push('Scope creep risk');
      risks.push('Requirement interpretation risk');
    }

    if (requirements.nonFunctional.some(nfr => 
      nfr.toLowerCase().includes('performance') || 
      nfr.toLowerCase().includes('scalability'))) {
      risks.push('Performance target risk');
      risks.push('Scalability challenge risk');
    }

    // Type-specific risks
    if (task.type === 'refactor') {
      risks.push('Regression risk');
      risks.push('Breaking change risk');
    } else if (task.type === 'feature') {
      risks.push('User adoption risk');
      risks.push('Backward compatibility risk');
    }

    // Add generic risks if none identified
    if (risks.length === 0) {
      risks.push('Unexpected technical challenges');
      risks.push('Timeline estimation uncertainty');
    }

    return risks;
  }

  /**
   * Check if requirement is an inclusion
   */
  private isInclusionRequirement(requirement: string): boolean {
    const inclusionKeywords = [
      'include', 'must have', 'required', 'essential',
      'critical', 'mandatory', 'ensure', 'guarantee'
    ];

    const lowerReq = requirement.toLowerCase();
    return inclusionKeywords.some(keyword => lowerReq.includes(keyword));
  }

  /**
   * Summarize text to key points
   */
  private summarize(text: string): string {
    if (!text) return '';

    // Remove common words and keep key terms
    const stopWords = [
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 
      'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as',
      'is', 'are', 'was', 'were', 'be', 'been', 'being'
    ];

    const words = text.toLowerCase().split(/\s+/);
    const filtered = words.filter(word => 
      !stopWords.includes(word) && word.length > 2
    );

    // Take first 5 key words
    const summary = filtered.slice(0, 5).join(' ');
    
    // Capitalize first letter
    return summary.charAt(0).toUpperCase() + summary.slice(1);
  }
}
