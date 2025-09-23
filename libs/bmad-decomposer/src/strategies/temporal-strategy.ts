/**
 * Temporal Decomposition Strategy
 * @module bmad-decomposer/strategies/temporal
 * @description Breaks down tasks by time phases
 */

import { v4 as uuidv4 } from 'uuid';
import {
  BMadTask,
  ComplexityLevel,
  TaskType,
  TaskStatus
} from '@forge/bmad-core';
import { DecompositionStrategy, TaskPhase } from '../types/decomposition.types';

/**
 * Temporal decomposition strategy implementation
 */
export class TemporalDecompositionStrategy implements DecompositionStrategy {
  name = 'temporal';
  maxDepth = 3;

  /**
   * Check if task can be decomposed temporally
   */
  canDecompose(task: BMadTask): boolean {
    return task.metadata.estimatedDuration > 3600 && // More than 1 hour
           task.type !== TaskType.ATOMIC &&
           task.level < this.maxDepth;
  }

  /**
   * Decompose task into temporal phases
   */
  async decompose(task: BMadTask): Promise<BMadTask[]> {
    const phases = this.identifyPhases(task);
    
    if (phases.length === 0) {
      return [this.markAsAtomic(task)];
    }

    return this.createPhasedSubtasks(task, phases);
  }

  /**
   * Estimate task complexity
   */
  estimateComplexity(task: BMadTask): ComplexityLevel {
    const duration = task.metadata.estimatedDuration || 0;
    
    if (duration < 1800) return ComplexityLevel.TRIVIAL;  // < 30 min
    if (duration < 7200) return ComplexityLevel.SIMPLE;   // < 2 hours
    if (duration < 28800) return ComplexityLevel.MODERATE; // < 8 hours
    if (duration < 86400) return ComplexityLevel.COMPLEX;  // < 24 hours
    return ComplexityLevel.VERY_COMPLEX;
  }

  /**
   * Identify temporal phases in task
   */
  private identifyPhases(task: BMadTask): TaskPhase[] {
    const totalDuration = task.metadata.estimatedDuration || 3600;
    const phases: TaskPhase[] = [];

    // Determine phase structure based on task characteristics
    if (this.isIterativeTask(task)) {
      phases.push(...this.createIterativePhases(task, totalDuration));
    } else if (this.isDataProcessingTask(task)) {
      phases.push(...this.createETLPhases(totalDuration));
    } else if (this.isDeploymentTask(task)) {
      phases.push(...this.createDeploymentPhases(totalDuration));
    } else {
      phases.push(...this.createStandardPhases(totalDuration));
    }

    return phases;
  }

  /**
   * Create standard project phases
   */
  private createStandardPhases(totalDuration: number): TaskPhase[] {
    const phases: TaskPhase[] = [
      {
        order: 1,
        name: 'Planning & Analysis',
        description: 'Requirements gathering, analysis, and planning',
        duration: totalDuration * 0.2,
        criticalPath: true
      },
      {
        order: 2,
        name: 'Design & Architecture',
        description: 'System design and architecture decisions',
        duration: totalDuration * 0.15,
        dependencies: ['phase-1'],
        criticalPath: true
      },
      {
        order: 3,
        name: 'Implementation',
        description: 'Core implementation and development',
        duration: totalDuration * 0.4,
        dependencies: ['phase-2'],
        criticalPath: true
      },
      {
        order: 4,
        name: 'Testing & Validation',
        description: 'Testing, validation, and quality assurance',
        duration: totalDuration * 0.15,
        dependencies: ['phase-3'],
        criticalPath: true
      },
      {
        order: 5,
        name: 'Deployment & Release',
        description: 'Deployment, release, and documentation',
        duration: totalDuration * 0.1,
        dependencies: ['phase-4'],
        criticalPath: true
      }
    ];

    return phases;
  }

  /**
   * Create iterative development phases
   */
  private createIterativePhases(task: BMadTask, totalDuration: number): TaskPhase[] {
    const iterationCount = this.estimateIterations(task);
    const iterationDuration = totalDuration / (iterationCount + 1); // +1 for setup
    const phases: TaskPhase[] = [];

    // Initial setup phase
    phases.push({
      order: 0,
      name: 'Initial Setup',
      description: 'Environment setup and preparation',
      duration: iterationDuration,
      criticalPath: true
    });

    // Iteration phases
    for (let i = 1; i <= iterationCount; i++) {
      phases.push({
        order: i,
        name: `Iteration ${i}`,
        description: `Development iteration ${i}`,
        duration: iterationDuration,
        dependencies: [`phase-${i - 1}`],
        criticalPath: true
      });
    }

    return phases;
  }

  /**
   * Create ETL phases for data processing
   */
  private createETLPhases(totalDuration: number): TaskPhase[] {
    return [
      {
        order: 1,
        name: 'Data Extraction',
        description: 'Extract data from source systems',
        duration: totalDuration * 0.25,
        criticalPath: true
      },
      {
        order: 2,
        name: 'Data Transformation',
        description: 'Transform and clean data',
        duration: totalDuration * 0.5,
        dependencies: ['phase-1'],
        criticalPath: true
      },
      {
        order: 3,
        name: 'Data Loading',
        description: 'Load data to target systems',
        duration: totalDuration * 0.2,
        dependencies: ['phase-2'],
        criticalPath: true
      },
      {
        order: 4,
        name: 'Validation & Reporting',
        description: 'Validate results and generate reports',
        duration: totalDuration * 0.05,
        dependencies: ['phase-3'],
        criticalPath: false
      }
    ];
  }

  /**
   * Create deployment phases
   */
  private createDeploymentPhases(totalDuration: number): TaskPhase[] {
    return [
      {
        order: 1,
        name: 'Pre-deployment Checks',
        description: 'Validate environment and prerequisites',
        duration: totalDuration * 0.1,
        criticalPath: true
      },
      {
        order: 2,
        name: 'Staging Deployment',
        description: 'Deploy to staging environment',
        duration: totalDuration * 0.2,
        dependencies: ['phase-1'],
        criticalPath: true
      },
      {
        order: 3,
        name: 'Staging Validation',
        description: 'Validate staging deployment',
        duration: totalDuration * 0.2,
        dependencies: ['phase-2'],
        criticalPath: true
      },
      {
        order: 4,
        name: 'Production Deployment',
        description: 'Deploy to production environment',
        duration: totalDuration * 0.3,
        dependencies: ['phase-3'],
        criticalPath: true
      },
      {
        order: 5,
        name: 'Post-deployment Monitoring',
        description: 'Monitor and validate production',
        duration: totalDuration * 0.2,
        dependencies: ['phase-4'],
        criticalPath: false
      }
    ];
  }

  /**
   * Create phased subtasks with dependencies
   */
  private createPhasedSubtasks(parent: BMadTask, phases: TaskPhase[]): BMadTask[] {
    const subtasks: BMadTask[] = [];
    const phaseIdMap = new Map<string, string>();

    for (const phase of phases) {
      const phaseId = uuidv4();
      phaseIdMap.set(`phase-${phase.order}`, phaseId);

      const dependencies = phase.dependencies?.map(dep => 
        phaseIdMap.get(dep) || ''
      ).filter(id => id) || [];

      const subtask: BMadTask = {
        id: phaseId,
        parentId: parent.id,
        level: parent.level + 1,
        type: phase.criticalPath ? TaskType.SEQUENTIAL : TaskType.PARALLEL,
        name: phase.name,
        description: phase.description,
        complexity: this.estimatePhaseComplexity(phase.duration),
        dependencies,
        children: [],
        metadata: {
          ...parent.metadata,
          estimatedDuration: phase.duration,
          tags: [...parent.metadata.tags, 'temporal-decomposition', `phase-${phase.order}`]
        },
        status: TaskStatus.PENDING,
        confidence: 0.85 * parent.confidence,
        constraints: {
          ...parent.constraints,
          maxExecutionTime: phase.duration * 1.5
        }
      };

      subtasks.push(subtask);
    }

    return subtasks;
  }

  /**
   * Check if task is iterative
   */
  private isIterativeTask(task: BMadTask): boolean {
    const iterativeKeywords = [
      'iterate', 'sprint', 'cycle', 'loop', 'repeat',
      'incremental', 'agile', 'scrum'
    ];
    
    const description = task.description.toLowerCase();
    return iterativeKeywords.some(kw => description.includes(kw));
  }

  /**
   * Check if task is data processing
   */
  private isDataProcessingTask(task: BMadTask): boolean {
    const dataKeywords = [
      'etl', 'data', 'pipeline', 'transform', 'process',
      'extract', 'load', 'migrate', 'sync'
    ];
    
    const description = task.description.toLowerCase();
    return dataKeywords.some(kw => description.includes(kw));
  }

  /**
   * Check if task is deployment related
   */
  private isDeploymentTask(task: BMadTask): boolean {
    const deployKeywords = [
      'deploy', 'release', 'rollout', 'publish', 'launch',
      'production', 'staging', 'environment'
    ];
    
    const description = task.description.toLowerCase();
    return deployKeywords.some(kw => description.includes(kw));
  }

  /**
   * Estimate iterations for iterative tasks
   */
  private estimateIterations(task: BMadTask): number {
    const duration = task.metadata.estimatedDuration || 3600;
    const weekInSeconds = 604800;
    
    if (duration < weekInSeconds) return 2;
    if (duration < weekInSeconds * 2) return 3;
    if (duration < weekInSeconds * 4) return 4;
    return Math.min(8, Math.floor(duration / weekInSeconds));
  }

  /**
   * Estimate phase complexity based on duration
   */
  private estimatePhaseComplexity(duration: number): ComplexityLevel {
    if (duration < 1800) return ComplexityLevel.TRIVIAL;
    if (duration < 7200) return ComplexityLevel.SIMPLE;
    if (duration < 28800) return ComplexityLevel.MODERATE;
    if (duration < 86400) return ComplexityLevel.COMPLEX;
    return ComplexityLevel.VERY_COMPLEX;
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
