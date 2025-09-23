/**
 * Complexity-Based Decomposition Strategy
 * @module bmad-decomposer/strategies/complexity-based
 * @description Breaks down tasks when complexity exceeds threshold
 */

import { v4 as uuidv4 } from 'uuid';
import {
  BMadTask,
  ComplexityLevel,
  TaskType,
  TaskStatus
} from '@forge/bmad-core';
import { 
  DecompositionStrategy, 
  ComplexityAnalysis,
  ComplexityFactor 
} from '../types/decomposition.types';

/**
 * Complexity-based decomposition strategy implementation
 */
export class ComplexityBasedDecompositionStrategy implements DecompositionStrategy {
  name = 'complexity-based';
  maxDepth = 5;
  private complexityThreshold = ComplexityLevel.MODERATE;

  /**
   * Check if task should be decomposed based on complexity
   */
  canDecompose(task: BMadTask): boolean {
    return task.complexity > this.complexityThreshold &&
           task.type !== TaskType.ATOMIC &&
           task.level < this.maxDepth;
  }

  /**
   * Decompose task based on complexity analysis
   */
  async decompose(task: BMadTask): Promise<BMadTask[]> {
    const analysis = this.analyzeComplexity(task);
    
    if (analysis.level <= this.complexityThreshold) {
      return [this.markAsAtomic(task)];
    }

    return this.createComplexitySubtasks(task, analysis);
  }

  /**
   * Estimate task complexity
   */
  estimateComplexity(task: BMadTask): ComplexityLevel {
    const analysis = this.analyzeComplexity(task);
    return analysis.level;
  }

  /**
   * Analyze task complexity in detail
   */
  private analyzeComplexity(task: BMadTask): ComplexityAnalysis {
    const factors = this.identifyComplexityFactors(task);
    const score = this.calculateComplexityScore(factors);
    const level = this.scoreToLevel(score);
    
    return {
      score,
      level,
      factors,
      recommendations: this.generateRecommendations(factors),
      estimatedTime: this.estimateTimeFromComplexity(score),
      confidence: this.calculateConfidence(factors)
    };
  }

  /**
   * Identify complexity factors in task
   */
  private identifyComplexityFactors(task: BMadTask): ComplexityFactor[] {
    const factors: ComplexityFactor[] = [];

    // Technical complexity
    factors.push({
      name: 'Technical Complexity',
      weight: 0.3,
      value: this.assessTechnicalComplexity(task),
      contribution: 0,
      description: 'Technical difficulty and implementation complexity'
    });

    // Integration complexity
    factors.push({
      name: 'Integration Complexity',
      weight: 0.25,
      value: this.assessIntegrationComplexity(task),
      contribution: 0,
      description: 'Number and complexity of integrations'
    });

    // Data complexity
    factors.push({
      name: 'Data Complexity',
      weight: 0.2,
      value: this.assessDataComplexity(task),
      contribution: 0,
      description: 'Data volume and transformation complexity'
    });

    // Business logic complexity
    factors.push({
      name: 'Business Logic',
      weight: 0.15,
      value: this.assessBusinessLogicComplexity(task),
      contribution: 0,
      description: 'Business rules and decision complexity'
    });

    // Performance requirements
    factors.push({
      name: 'Performance Requirements',
      weight: 0.1,
      value: this.assessPerformanceRequirements(task),
      contribution: 0,
      description: 'Performance and scalability requirements'
    });

    // Calculate contributions
    factors.forEach(factor => {
      factor.contribution = factor.weight * factor.value;
    });

    return factors;
  }

  /**
   * Assess technical complexity
   */
  private assessTechnicalComplexity(task: BMadTask): number {
    const description = task.description.toLowerCase();
    let score = 0;

    // Complex technical keywords
    const complexKeywords = [
      'distributed', 'concurrent', 'parallel', 'async', 'reactive',
      'microservice', 'blockchain', 'machine learning', 'ai', 'neural',
      'quantum', 'cryptographic', 'real-time', 'low-latency'
    ];

    complexKeywords.forEach(keyword => {
      if (description.includes(keyword)) score += 2;
    });

    // Moderate technical keywords
    const moderateKeywords = [
      'api', 'database', 'cache', 'queue', 'stream',
      'authentication', 'authorization', 'encryption', 'compression'
    ];

    moderateKeywords.forEach(keyword => {
      if (description.includes(keyword)) score += 1;
    });

    return Math.min(10, score);
  }

  /**
   * Assess integration complexity
   */
  private assessIntegrationComplexity(task: BMadTask): number {
    const dependencyCount = task.dependencies.length;
    const description = task.description.toLowerCase();
    
    let score = Math.min(5, dependencyCount);

    // Integration keywords
    const integrationKeywords = [
      'integrate', 'connect', 'sync', 'interface', 'bridge',
      'adapter', 'connector', 'gateway', 'proxy', 'middleware'
    ];

    integrationKeywords.forEach(keyword => {
      if (description.includes(keyword)) score += 1;
    });

    return Math.min(10, score);
  }

  /**
   * Assess data complexity
   */
  private assessDataComplexity(task: BMadTask): number {
    const description = task.description.toLowerCase();
    let score = 0;

    // Data volume indicators
    if (description.match(/\bmillions?\b|\bbillions?\b|\bterabytes?\b/)) score += 4;
    else if (description.match(/\bthousands?\b|\bgigabytes?\b/)) score += 2;
    else if (description.match(/\bhundreds?\b|\bmegabytes?\b/)) score += 1;

    // Data processing complexity
    const dataOperations = [
      'transform', 'aggregate', 'join', 'merge', 'pivot',
      'normalize', 'denormalize', 'cleanse', 'enrich'
    ];

    dataOperations.forEach(op => {
      if (description.includes(op)) score += 1;
    });

    return Math.min(10, score);
  }

  /**
   * Assess business logic complexity
   */
  private assessBusinessLogicComplexity(task: BMadTask): number {
    const description = task.description.toLowerCase();
    let score = 0;

    // Business rule indicators
    const ruleIndicators = [
      'if', 'when', 'then', 'else', 'condition', 'rule',
      'policy', 'workflow', 'approval', 'validation', 'calculate'
    ];

    ruleIndicators.forEach(indicator => {
      const matches = description.match(new RegExp(`\\b${indicator}\\b`, 'g'));
      if (matches) score += matches.length * 0.5;
    });

    return Math.min(10, score);
  }

  /**
   * Assess performance requirements
   */
  private assessPerformanceRequirements(task: BMadTask): number {
    const description = task.description.toLowerCase();
    let score = 0;

    // Performance keywords
    if (description.includes('real-time') || description.includes('realtime')) score += 4;
    if (description.includes('low-latency') || description.includes('low latency')) score += 3;
    if (description.includes('high-throughput') || description.includes('high throughput')) score += 3;
    if (description.includes('scalable') || description.includes('scale')) score += 2;
    if (description.includes('performance') || description.includes('optimize')) score += 1;

    // SLA requirements
    if (description.match(/\d+ms|\d+\s*milliseconds?/)) score += 2;
    if (description.match(/99\.9+%/)) score += 2;

    return Math.min(10, score);
  }

  /**
   * Calculate overall complexity score
   */
  private calculateComplexityScore(factors: ComplexityFactor[]): number {
    return factors.reduce((sum, factor) => sum + factor.contribution, 0);
  }

  /**
   * Convert score to complexity level
   */
  private scoreToLevel(score: number): ComplexityLevel {
    if (score < 2) return ComplexityLevel.TRIVIAL;
    if (score < 4) return ComplexityLevel.SIMPLE;
    if (score < 6) return ComplexityLevel.MODERATE;
    if (score < 8) return ComplexityLevel.COMPLEX;
    return ComplexityLevel.VERY_COMPLEX;
  }

  /**
   * Generate recommendations based on complexity factors
   */
  private generateRecommendations(factors: ComplexityFactor[]): string[] {
    const recommendations: string[] = [];
    
    factors.forEach(factor => {
      if (factor.contribution > 2) {
        recommendations.push(`High ${factor.name}: Consider breaking down ${factor.name.toLowerCase()}`);
      }
    });

    if (recommendations.length === 0) {
      recommendations.push('Task complexity is manageable as a single unit');
    }

    return recommendations;
  }

  /**
   * Estimate time from complexity score
   */
  private estimateTimeFromComplexity(score: number): number {
    // Base time: 1 hour, exponential growth with complexity
    return Math.floor(3600 * Math.pow(1.5, score));
  }

  /**
   * Calculate confidence based on factors
   */
  private calculateConfidence(factors: ComplexityFactor[]): number {
    // Higher complexity = lower confidence
    const avgComplexity = factors.reduce((sum, f) => sum + f.value, 0) / factors.length;
    return Math.max(0.5, 1 - (avgComplexity / 20));
  }

  /**
   * Create subtasks based on complexity analysis
   */
  private createComplexitySubtasks(task: BMadTask, analysis: ComplexityAnalysis): BMadTask[] {
    const subtasks: BMadTask[] = [];
    
    // Create subtask for each high-complexity factor
    analysis.factors
      .filter(factor => factor.contribution > 1.5)
      .forEach(factor => {
        subtasks.push(this.createFactorSubtask(task, factor));
      });

    // If no high-complexity factors, split evenly
    if (subtasks.length === 0) {
      const splitCount = Math.ceil(analysis.score / 2);
      for (let i = 0; i < splitCount; i++) {
        subtasks.push(this.createSplitSubtask(task, i, splitCount));
      }
    }

    return subtasks;
  }

  /**
   * Create subtask for specific complexity factor
   */
  private createFactorSubtask(parent: BMadTask, factor: ComplexityFactor): BMadTask {
    return {
      id: uuidv4(),
      parentId: parent.id,
      level: parent.level + 1,
      type: TaskType.COMPOSITE,
      name: `${factor.name} - ${parent.name}`,
      description: `Handle ${factor.name.toLowerCase()} for ${parent.name}`,
      complexity: this.scoreToLevel(factor.contribution * 2),
      dependencies: [],
      children: [],
      metadata: {
        ...parent.metadata,
        estimatedDuration: this.estimateTimeFromComplexity(factor.contribution),
        tags: [...parent.metadata.tags, 'complexity-decomposition', factor.name.toLowerCase().replace(/\s+/g, '-')]
      },
      status: TaskStatus.PENDING,
      confidence: 0.9 * parent.confidence
    };
  }

  /**
   * Create evenly split subtask
   */
  private createSplitSubtask(parent: BMadTask, index: number, total: number): BMadTask {
    const portion = 1 / total;
    
    return {
      id: uuidv4(),
      parentId: parent.id,
      level: parent.level + 1,
      type: TaskType.COMPOSITE,
      name: `Part ${index + 1}/${total} - ${parent.name}`,
      description: `Component ${index + 1} of ${total} for ${parent.name}`,
      complexity: ComplexityLevel.MODERATE,
      dependencies: index > 0 ? [`part-${index - 1}`] : [],
      children: [],
      metadata: {
        ...parent.metadata,
        estimatedDuration: Math.floor(parent.metadata.estimatedDuration * portion),
        tags: [...parent.metadata.tags, 'complexity-decomposition', `part-${index + 1}`]
      },
      status: TaskStatus.PENDING,
      confidence: 0.85 * parent.confidence
    };
  }

  /**
   * Mark task as atomic
   */
  private markAsAtomic(task: BMadTask): BMadTask {
    return {
      ...task,
      type: TaskType.ATOMIC,
      children: []
    };
  }
}
