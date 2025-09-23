/**
 * Functional Decomposition Strategy
 * @module bmad-decomposer/strategies/functional
 * @description Breaks down tasks by feature/capability
 */

import { v4 as uuidv4 } from 'uuid';
import {
  BMadTask,
  ComplexityLevel,
  TaskType,
  TaskStatus,
  BMadMetadata
} from '@forge/bmad-core';
import { DecompositionStrategy, TaskFunction } from '../types/decomposition.types';

/**
 * Functional decomposition strategy implementation
 */
export class FunctionalDecompositionStrategy implements DecompositionStrategy {
  name = 'functional';
  maxDepth = 5;

  /**
   * Check if task can be decomposed functionally
   */
  canDecompose(task: BMadTask): boolean {
    return task.complexity > ComplexityLevel.SIMPLE && 
           task.type !== TaskType.ATOMIC &&
           task.level < this.maxDepth;
  }

  /**
   * Decompose task into functional components
   */
  async decompose(task: BMadTask): Promise<BMadTask[]> {
    const functions = this.identifyFunctions(task);
    
    if (functions.length === 0) {
      return [this.markAsAtomic(task)];
    }

    return functions.map(func => this.createSubtask(task, func));
  }

  /**
   * Estimate task complexity
   */
  estimateComplexity(task: BMadTask): ComplexityLevel {
    const factors = {
      time: task.metadata.estimatedDuration || 3600,
      dependencies: task.dependencies?.length || 0,
      description: task.description?.length || 0
    };

    const score = (factors.time / 3600) + 
                  (factors.dependencies * 0.5) +
                  (factors.description / 100);

    if (score < 1) return ComplexityLevel.TRIVIAL;
    if (score < 2) return ComplexityLevel.SIMPLE;
    if (score < 4) return ComplexityLevel.MODERATE;
    if (score < 8) return ComplexityLevel.COMPLEX;
    return ComplexityLevel.VERY_COMPLEX;
  }

  /**
   * Identify functional components in task
   */
  private identifyFunctions(task: BMadTask): TaskFunction[] {
    const functions: TaskFunction[] = [];
    const keywords = [
      'create', 'update', 'delete', 'fetch', 'process',
      'validate', 'transform', 'aggregate', 'analyze',
      'compute', 'generate', 'render', 'export', 'import'
    ];

    // Analyze task description for functional keywords
    const description = task.description.toLowerCase();
    const name = task.name.toLowerCase();

    for (const keyword of keywords) {
      if (description.includes(keyword) || name.includes(keyword)) {
        functions.push({
          id: `${keyword}-${uuidv4().substring(0, 8)}`,
          name: `${this.capitalize(keyword)} ${this.extractSubject(task, keyword)}`,
          description: `${this.capitalize(keyword)} operation for ${task.name}`,
          inputs: this.identifyInputs(task, keyword),
          outputs: this.identifyOutputs(task, keyword),
          complexity: this.estimateFunctionComplexity(keyword),
          estimatedTime: this.estimateFunctionTime(keyword),
          dependencies: [],
          confidence: 0.85
        });
      }
    }

    // If no keywords found, try to decompose by logical components
    if (functions.length === 0) {
      functions.push(...this.decomposeByComponents(task));
    }

    return functions;
  }

  /**
   * Decompose by logical components when no keywords found
   */
  private decomposeByComponents(task: BMadTask): TaskFunction[] {
    const components: TaskFunction[] = [];

    // Common software components
    const patterns = [
      { name: 'Data Layer', keywords: ['data', 'database', 'storage'] },
      { name: 'Business Logic', keywords: ['logic', 'rules', 'process'] },
      { name: 'API/Interface', keywords: ['api', 'interface', 'endpoint'] },
      { name: 'UI/Frontend', keywords: ['ui', 'frontend', 'display'] },
      { name: 'Authentication', keywords: ['auth', 'login', 'security'] },
      { name: 'Validation', keywords: ['validate', 'check', 'verify'] }
    ];

    const description = task.description.toLowerCase();

    for (const pattern of patterns) {
      if (pattern.keywords.some(kw => description.includes(kw))) {
        components.push({
          id: `${pattern.name.toLowerCase().replace(/\s+/g, '-')}-${uuidv4().substring(0, 8)}`,
          name: `${pattern.name} for ${task.name}`,
          description: `Implement ${pattern.name}`,
          inputs: this.getDefaultInputs(pattern.name),
          outputs: this.getDefaultOutputs(pattern.name),
          complexity: ComplexityLevel.MODERATE,
          estimatedTime: 3600,
          dependencies: [],
          confidence: 0.75
        });
      }
    }

    // Fallback to generic decomposition
    if (components.length === 0) {
      components.push(
        this.createGenericFunction(task, 'Initialization'),
        this.createGenericFunction(task, 'Processing'),
        this.createGenericFunction(task, 'Finalization')
      );
    }

    return components;
  }

  /**
   * Create a subtask from a function
   */
  private createSubtask(parent: BMadTask, func: TaskFunction): BMadTask {
    const subtask: BMadTask = {
      id: uuidv4(),
      parentId: parent.id,
      level: parent.level + 1,
      type: TaskType.COMPOSITE,
      name: func.name,
      description: func.description,
      complexity: func.complexity,
      dependencies: func.dependencies || [],
      children: [],
      metadata: {
        ...parent.metadata,
        estimatedDuration: func.estimatedTime,
        tags: [...parent.metadata.tags, 'functional-decomposition']
      },
      status: TaskStatus.PENDING,
      confidence: func.confidence * parent.confidence,
      input: func.inputs,
      expectedOutput: func.outputs,
      constraints: parent.constraints
    };

    return subtask;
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

  /**
   * Helper methods
   */
  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  private extractSubject(task: BMadTask, keyword: string): string {
    const description = task.description.toLowerCase();
    const index = description.indexOf(keyword);
    if (index === -1) return 'component';

    const afterKeyword = description.substring(index + keyword.length).trim();
    const words = afterKeyword.split(' ').slice(0, 3);
    return words.join(' ') || 'component';
  }

  private identifyInputs(task: BMadTask, keyword: string): string[] {
    const inputPatterns: Record<string, string[]> = {
      'create': ['data', 'configuration', 'template'],
      'update': ['id', 'data', 'patch'],
      'delete': ['id', 'confirmation'],
      'fetch': ['query', 'filters', 'pagination'],
      'process': ['input', 'rules', 'context'],
      'validate': ['data', 'schema', 'rules'],
      'transform': ['source', 'mapping', 'format'],
      'aggregate': ['data[]', 'groupBy', 'metrics'],
      'analyze': ['dataset', 'parameters', 'model'],
      'compute': ['values', 'formula', 'precision'],
      'generate': ['template', 'data', 'options'],
      'render': ['component', 'props', 'context'],
      'export': ['data', 'format', 'destination'],
      'import': ['source', 'parser', 'validation']
    };

    return inputPatterns[keyword] || ['input'];
  }

  private identifyOutputs(task: BMadTask, keyword: string): string[] {
    const outputPatterns: Record<string, string[]> = {
      'create': ['id', 'entity', 'timestamp'],
      'update': ['success', 'updated', 'changes'],
      'delete': ['success', 'deletedId'],
      'fetch': ['data', 'count', 'pagination'],
      'process': ['result', 'metrics', 'logs'],
      'validate': ['isValid', 'errors', 'warnings'],
      'transform': ['transformed', 'mapping', 'stats'],
      'aggregate': ['aggregated', 'summary', 'groups'],
      'analyze': ['analysis', 'insights', 'recommendations'],
      'compute': ['result', 'performance', 'precision'],
      'generate': ['generated', 'artifacts', 'metadata'],
      'render': ['rendered', 'html', 'assets'],
      'export': ['file', 'url', 'checksum'],
      'import': ['imported', 'processed', 'rejected']
    };

    return outputPatterns[keyword] || ['output'];
  }

  private estimateFunctionComplexity(keyword: string): ComplexityLevel {
    const complexityMap: Record<string, ComplexityLevel> = {
      'create': ComplexityLevel.MODERATE,
      'update': ComplexityLevel.MODERATE,
      'delete': ComplexityLevel.SIMPLE,
      'fetch': ComplexityLevel.SIMPLE,
      'process': ComplexityLevel.COMPLEX,
      'validate': ComplexityLevel.SIMPLE,
      'transform': ComplexityLevel.MODERATE,
      'aggregate': ComplexityLevel.COMPLEX,
      'analyze': ComplexityLevel.VERY_COMPLEX,
      'compute': ComplexityLevel.MODERATE,
      'generate': ComplexityLevel.COMPLEX,
      'render': ComplexityLevel.MODERATE,
      'export': ComplexityLevel.SIMPLE,
      'import': ComplexityLevel.MODERATE
    };

    return complexityMap[keyword] || ComplexityLevel.MODERATE;
  }

  private estimateFunctionTime(keyword: string): number {
    const timeMap: Record<string, number> = {
      'create': 1800,
      'update': 1200,
      'delete': 600,
      'fetch': 600,
      'process': 3600,
      'validate': 300,
      'transform': 1800,
      'aggregate': 2400,
      'analyze': 7200,
      'compute': 1800,
      'generate': 3600,
      'render': 1200,
      'export': 900,
      'import': 1800
    };

    return timeMap[keyword] || 1800;
  }

  private getDefaultInputs(componentName: string): string[] {
    const inputMap: Record<string, string[]> = {
      'Data Layer': ['schema', 'connection', 'queries'],
      'Business Logic': ['data', 'rules', 'context'],
      'API/Interface': ['request', 'headers', 'params'],
      'UI/Frontend': ['props', 'state', 'theme'],
      'Authentication': ['credentials', 'session', 'permissions'],
      'Validation': ['input', 'schema', 'constraints']
    };

    return inputMap[componentName] || ['input'];
  }

  private getDefaultOutputs(componentName: string): string[] {
    const outputMap: Record<string, string[]> = {
      'Data Layer': ['data', 'cursor', 'metadata'],
      'Business Logic': ['result', 'events', 'state'],
      'API/Interface': ['response', 'status', 'headers'],
      'UI/Frontend': ['html', 'css', 'events'],
      'Authentication': ['token', 'user', 'permissions'],
      'Validation': ['isValid', 'errors', 'sanitized']
    };

    return outputMap[componentName] || ['output'];
  }

  private createGenericFunction(task: BMadTask, phase: string): TaskFunction {
    return {
      id: `${phase.toLowerCase()}-${uuidv4().substring(0, 8)}`,
      name: `${phase} - ${task.name}`,
      description: `${phase} phase for ${task.name}`,
      inputs: ['context', 'config'],
      outputs: ['result', 'state'],
      complexity: ComplexityLevel.SIMPLE,
      estimatedTime: 1200,
      dependencies: [],
      confidence: 0.7
    };
  }
}
