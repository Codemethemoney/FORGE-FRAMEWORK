/**
 * @fileoverview Requirement extractor for task analysis
 * @module @forge/bmad-mapper/transformers
 */

import { BMadTask } from '@forge/bmad-core';
import { ClarificationResult } from '@forge/bmad-clarifier';
import { RequirementExtraction } from '../types/mapper.types';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';

/**
 * Extracts requirements from tasks and clarifications
 */
export class RequirementExtractor {
  private readonly logger: Logger;
  private readonly patterns: Map<string, RegExp>;

  constructor() {
    this.logger = createLogger('RequirementExtractor');
    this.patterns = this.initializePatterns();
  }

  /**
   * Extract requirements from clarification result
   */
  public extractFromClarification(
    clarification: ClarificationResult
  ): RequirementExtraction {
    this.logger.debug('Extracting requirements from clarification');

    const extraction: RequirementExtraction = {
      functional: [],
      nonFunctional: [],
      constraints: [],
      acceptanceCriteria: [],
      metadata: {}
    };

    // Extract from clarification requirements
    if (clarification.requirements) {
      extraction.functional = clarification.requirements.functional || [];
      extraction.nonFunctional = clarification.requirements.nonFunctional || [];
      extraction.constraints = clarification.requirements.constraints || [];
    }

    // Extract from clarified prompt
    const additionalReqs = this.analyzeText(clarification.clarifiedPrompt);
    
    // Merge requirements
    extraction.functional = [...new Set([
      ...extraction.functional,
      ...additionalReqs.functional
    ])];
    
    extraction.nonFunctional = [...new Set([
      ...extraction.nonFunctional,
      ...additionalReqs.nonFunctional
    ])];

    // Generate acceptance criteria
    extraction.acceptanceCriteria = this.generateAcceptanceCriteria(
      extraction.functional,
      extraction.nonFunctional
    );

    // Add metadata
    extraction.metadata = {
      source: 'clarification',
      confidence: clarification.confidence || 0.8,
      timestamp: Date.now()
    };

    return extraction;
  }

  /**
   * Extract requirements from task
   */
  public extractFromTask(task: BMadTask): RequirementExtraction {
    this.logger.debug('Extracting requirements from task', { taskId: task.id });

    const extraction: RequirementExtraction = {
      functional: [],
      nonFunctional: [],
      constraints: [],
      acceptanceCriteria: [],
      metadata: {}
    };

    // Analyze task description
    const descriptionReqs = this.analyzeText(task.description);
    extraction.functional.push(...descriptionReqs.functional);
    extraction.nonFunctional.push(...descriptionReqs.nonFunctional);

    // Extract from task properties
    if (task.validation) {
      extraction.constraints.push('Must pass validation criteria');
      
      if (task.validation.criteria) {
        extraction.acceptanceCriteria.push(
          ...task.validation.criteria.map(c => c.description || c.name)
        );
      }
    }

    // Analyze complexity
    if (task.complexity >= 4) {
      extraction.nonFunctional.push('High complexity - requires modular approach');
      extraction.constraints.push('Must maintain code quality standards');
    }

    // Analyze dependencies
    if (task.dependencies && task.dependencies.length > 0) {
      extraction.constraints.push(
        `Dependencies on: ${task.dependencies.join(', ')}`
      );
    }

    // Generate acceptance criteria if not present
    if (extraction.acceptanceCriteria.length === 0) {
      extraction.acceptanceCriteria = this.generateAcceptanceCriteria(
        extraction.functional,
        extraction.nonFunctional
      );
    }

    // Add metadata
    extraction.metadata = {
      source: 'task',
      taskType: task.type,
      complexity: task.complexity,
      confidence: 0.6,
      timestamp: Date.now()
    };

    return extraction;
  }

  /**
   * Analyze text for requirements
   */
  private analyzeText(text: string): {
    functional: string[];
    nonFunctional: string[];
  } {
    const functional: string[] = [];
    const nonFunctional: string[] = [];

    if (!text) {
      return { functional, nonFunctional };
    }

    const sentences = text.split(/[.!?]+/).map(s => s.trim()).filter(s => s);

    for (const sentence of sentences) {
      const lowerSentence = sentence.toLowerCase();

      // Check for functional requirements
      if (this.isFunctionalRequirement(lowerSentence)) {
        functional.push(this.cleanRequirement(sentence));
      }

      // Check for non-functional requirements
      if (this.isNonFunctionalRequirement(lowerSentence)) {
        nonFunctional.push(this.cleanRequirement(sentence));
      }
    }

    return { functional, nonFunctional };
  }

  /**
   * Check if sentence is a functional requirement
   */
  private isFunctionalRequirement(sentence: string): boolean {
    const functionalKeywords = [
      'must', 'should', 'shall', 'will', 'need',
      'create', 'build', 'implement', 'add', 'remove',
      'update', 'delete', 'process', 'calculate', 'display',
      'allow', 'enable', 'provide', 'support', 'integrate'
    ];

    return functionalKeywords.some(keyword => sentence.includes(keyword));
  }

  /**
   * Check if sentence is a non-functional requirement
   */
  private isNonFunctionalRequirement(sentence: string): boolean {
    const nfKeywords = [
      'performance', 'scalability', 'security', 'reliability',
      'availability', 'maintainability', 'usability', 'accessibility',
      'response time', 'throughput', 'latency', 'uptime',
      'concurrent', 'load', 'stress', 'compliance', 'audit'
    ];

    return nfKeywords.some(keyword => sentence.includes(keyword));
  }

  /**
   * Clean requirement text
   */
  private cleanRequirement(text: string): string {
    // Remove leading/trailing whitespace
    let cleaned = text.trim();

    // Capitalize first letter
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);

    // Ensure ends with period
    if (!cleaned.match(/[.!?]$/)) {
      cleaned += '.';
    }

    return cleaned;
  }

  /**
   * Generate acceptance criteria from requirements
   */
  private generateAcceptanceCriteria(
    functional: string[],
    nonFunctional: string[]
  ): string[] {
    const criteria: string[] = [];

    // Generate from functional requirements
    for (const req of functional.slice(0, 5)) {
      criteria.push(`GIVEN the system is operational, WHEN ${this.extractAction(req)}, THEN ${this.extractOutcome(req)}`);
    }

    // Add non-functional criteria
    for (const nfReq of nonFunctional.slice(0, 3)) {
      criteria.push(`The system ${nfReq.toLowerCase()}`);
    }

    // Add default criteria if none generated
    if (criteria.length === 0) {
      criteria.push(
        'All functionality works as specified',
        'All tests pass successfully',
        'Documentation is complete'
      );
    }

    return criteria;
  }

  /**
   * Extract action from requirement
   */
  private extractAction(requirement: string): string {
    const actionPatterns = [
      /(?:must|should|shall|will)\s+(.+?)(?:\s+to|\s+for|\s+with|$)/i,
      /(?:create|build|implement|add)\s+(.+?)(?:\s+to|\s+for|$)/i,
      /(?:the\s+)?(.+?)\s+(?:is|are|must be|should be)/i
    ];

    for (const pattern of actionPatterns) {
      const match = requirement.match(pattern);
      if (match && match[1]) {
        return match[1].trim().toLowerCase();
      }
    }

    return 'the action is performed';
  }

  /**
   * Extract expected outcome from requirement
   */
  private extractOutcome(requirement: string): string {
    const outcomePatterns = [
      /then\s+(.+?)(?:\.|$)/i,
      /(?:result in|produce|output|return)\s+(.+?)(?:\.|$)/i,
      /(?:to|for)\s+(.+?)(?:\.|$)/i
    ];

    for (const pattern of outcomePatterns) {
      const match = requirement.match(pattern);
      if (match && match[1]) {
        return match[1].trim().toLowerCase();
      }
    }

    return 'the expected result is achieved';
  }

  /**
   * Initialize extraction patterns
   */
  private initializePatterns(): Map<string, RegExp> {
    const patterns = new Map<string, RegExp>();

    // Functional patterns
    patterns.set('user_story', /as a\s+(.+?),?\s+i (?:want|need)\s+(.+?)\s+so that\s+(.+)/i);
    patterns.set('requirement', /(?:the system|it)\s+(?:must|should|shall)\s+(.+)/i);
    patterns.set('feature', /(?:implement|create|build|add)\s+(?:a\s+)?(.+)/i);

    // Non-functional patterns
    patterns.set('performance', /(?:response time|latency|throughput)\s+(?:must be|should be|<|>)\s+(.+)/i);
    patterns.set('scalability', /(?:support|handle)\s+(?:up to)?\s*(\d+)\s+(?:users|requests|connections)/i);
    patterns.set('availability', /(?:uptime|availability)\s+(?:of|must be|should be)\s+([\d.]+)%/i);

    return patterns;
  }

  /**
   * Extract structured requirements using patterns
   */
  public extractStructured(text: string): {
    userStories: string[];
    features: string[];
    performance: string[];
  } {
    const result = {
      userStories: [] as string[],
      features: [] as string[],
      performance: [] as string[]
    };

    // Extract user stories
    const userStoryPattern = this.patterns.get('user_story');
    if (userStoryPattern) {
      const matches = text.matchAll(new RegExp(userStoryPattern, 'gi'));
      for (const match of matches) {
        result.userStories.push(match[0]);
      }
    }

    // Extract features
    const featurePattern = this.patterns.get('feature');
    if (featurePattern) {
      const matches = text.matchAll(new RegExp(featurePattern, 'gi'));
      for (const match of matches) {
        result.features.push(match[1] || match[0]);
      }
    }

    // Extract performance requirements
    const perfPattern = this.patterns.get('performance');
    if (perfPattern) {
      const matches = text.matchAll(new RegExp(perfPattern, 'gi'));
      for (const match of matches) {
        result.performance.push(match[0]);
      }
    }

    return result;
  }
}
