/**
 * @fileoverview Intent formulator for contract generation
 * @module @forge/bmad-mapper/transformers
 */

import { BMadTask } from '@forge/bmad-core';
import { RequirementExtraction, IntentFormulation } from '../types/mapper.types';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';

/**
 * Formulates intent from tasks and requirements
 */
export class IntentFormulator {
  private readonly logger: Logger;

  constructor() {
    this.logger = createLogger('IntentFormulator');
  }

  /**
   * Formulate intent from task and requirements
   */
  public formulate(
    task: BMadTask,
    requirements: RequirementExtraction
  ): IntentFormulation {
    this.logger.debug('Formulating intent', { taskId: task.id });

    const intent: IntentFormulation = {
      primary: this.extractPrimaryIntent(task, requirements),
      secondary: this.extractSecondaryIntents(task, requirements),
      context: this.buildContext(task, requirements),
      goals: this.extractGoals(task, requirements),
      constraints: this.extractConstraints(task, requirements)
    };

    return intent;
  }

  /**
   * Extract primary intent
   */
  private extractPrimaryIntent(
    task: BMadTask,
    requirements: RequirementExtraction
  ): string {
    // Priority: task name > first functional requirement > description
    if (task.name && task.name.length > 0) {
      return this.formatIntent(task.name);
    }

    if (requirements.functional.length > 0) {
      return this.formatIntent(requirements.functional[0]);
    }

    if (task.description) {
      const firstSentence = task.description.split(/[.!?]/)[0];
      return this.formatIntent(firstSentence);
    }

    return 'Execute task';
  }

  /**
   * Extract secondary intents
   */
  private extractSecondaryIntents(
    task: BMadTask,
    requirements: RequirementExtraction
  ): string[] {
    const secondary: string[] = [];

    // Add remaining functional requirements
    if (requirements.functional.length > 1) {
      secondary.push(...requirements.functional.slice(1, 4).map(r => 
        this.formatIntent(r)
      ));
    }

    // Add important non-functional requirements
    const importantNF = requirements.nonFunctional
      .filter(nf => this.isImportantNFR(nf))
      .slice(0, 2)
      .map(nf => this.formatIntent(nf));
    
    secondary.push(...importantNF);

    return secondary;
  }

  /**
   * Build context description
   */
  private buildContext(
    task: BMadTask,
    requirements: RequirementExtraction
  ): string {
    const contextParts: string[] = [];

    // Add task type context
    if (task.type) {
      contextParts.push(`Task type: ${task.type}`);
    }

    // Add complexity context
    contextParts.push(`Complexity: ${this.getComplexityLabel(task.complexity)}`);

    // Add dependency context
    if (task.dependencies && task.dependencies.length > 0) {
      contextParts.push(`Dependencies: ${task.dependencies.length} tasks`);
    }

    // Add requirement context
    const totalReqs = 
      requirements.functional.length + 
      requirements.nonFunctional.length;
    
    if (totalReqs > 0) {
      contextParts.push(`Requirements: ${totalReqs} identified`);
    }

    return contextParts.join('. ');
  }

  /**
   * Extract goals from requirements
   */
  private extractGoals(
    task: BMadTask,
    requirements: RequirementExtraction
  ): string[] {
    const goals: string[] = [];

    // Extract goals from acceptance criteria
    for (const criterion of requirements.acceptanceCriteria.slice(0, 5)) {
      const goal = this.extractGoalFromCriterion(criterion);
      if (goal) {
        goals.push(goal);
      }
    }

    // Add default goals based on task type
    if (task.type === 'feature') {
      goals.push('Deliver functional feature');
      goals.push('Ensure backward compatibility');
    } else if (task.type === 'bugfix') {
      goals.push('Fix identified issue');
      goals.push('Prevent regression');
    } else if (task.type === 'refactor') {
      goals.push('Improve code quality');
      goals.push('Maintain functionality');
    }

    return [...new Set(goals)]; // Remove duplicates
  }

  /**
   * Extract constraints
   */
  private extractConstraints(
    task: BMadTask,
    requirements: RequirementExtraction
  ): string[] {
    const constraints: string[] = [];

    // Add explicit constraints
    constraints.push(...requirements.constraints);

    // Add complexity-based constraints
    if (task.complexity >= 4) {
      constraints.push('Requires senior developer review');
      constraints.push('Must include comprehensive testing');
    }

    // Add time constraints if present
    if (task.metadata?.deadline) {
      constraints.push(`Must complete by ${new Date(task.metadata.deadline).toISOString()}`);
    }

    // Add dependency constraints
    if (task.dependencies && task.dependencies.length > 0) {
      constraints.push(`Blocked by ${task.dependencies.length} dependencies`);
    }

    return constraints;
  }

  /**
   * Format intent string
   */
  private formatIntent(text: string): string {
    if (!text) return '';

    // Clean and format
    let formatted = text.trim();
    
    // Remove common prefixes
    formatted = formatted.replace(/^(must|should|shall|will)\s+/i, '');
    
    // Capitalize first letter
    formatted = formatted.charAt(0).toUpperCase() + formatted.slice(1);
    
    // Remove trailing punctuation
    formatted = formatted.replace(/[.!?]+$/, '');

    return formatted;
  }

  /**
   * Check if NFR is important
   */
  private isImportantNFR(nfr: string): boolean {
    const importantKeywords = [
      'critical', 'essential', 'mandatory', 'required',
      'security', 'performance', 'compliance', 'legal'
    ];

    const lowerNFR = nfr.toLowerCase();
    return importantKeywords.some(keyword => lowerNFR.includes(keyword));
  }

  /**
   * Get complexity label
   */
  private getComplexityLabel(complexity: number): string {
    const labels: Record<number, string> = {
      1: 'Trivial',
      2: 'Simple',
      3: 'Moderate',
      4: 'Complex',
      5: 'Epic'
    };

    return labels[complexity] || 'Unknown';
  }

  /**
   * Extract goal from acceptance criterion
   */
  private extractGoalFromCriterion(criterion: string): string | null {
    // Look for THEN clause in BDD format
    const thenMatch = criterion.match(/THEN\s+(.+?)(?:\.|$)/i);
    if (thenMatch) {
      return this.formatIntent(thenMatch[1]);
    }

    // Look for outcome patterns
    const outcomeMatch = criterion.match(/(?:must|should|will)\s+(.+?)(?:\.|$)/i);
    if (outcomeMatch) {
      return this.formatIntent(outcomeMatch[1]);
    }

    return null;
  }
}
