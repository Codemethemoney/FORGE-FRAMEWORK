/**
 * @fileoverview Dependency validation strategy
 * @module @forge/bmad-validator/strategies
 */

import { Graph, alg } from 'graphlib';
import { BMadTask } from '@forge/bmad-core';
import {
  ValidationStrategy,
  ValidationPhase,
  ValidationReport,
  ValidationContext,
  ValidationCheckpoint,
  ValidationType,
  ValidationSeverity,
  ValidationStatus,
  CircularDependencyError
} from '../types';

/**
 * Dependency validation strategy
 */
export class DependencyValidationStrategy implements ValidationStrategy {
  name = 'DependencyValidation';
  description = 'Validates task dependencies and dependency graph integrity';
  
  private dependencyGraph: Graph;
  private taskRegistry: Map<string, BMadTask>;

  constructor() {
    this.dependencyGraph = new Graph({ directed: true });
    this.taskRegistry = new Map();
  }

  /**
   * Check if strategy supports the task and phase
   */
  supports(task: BMadTask, phase: ValidationPhase): boolean {
    return [
      ValidationPhase.PRE_EXECUTION,
      ValidationPhase.PRE_DECOMPOSITION,
      ValidationPhase.POST_DECOMPOSITION
    ].includes(phase);
  }

  /**
   * Validate task dependencies
   */
  async validate(
    task: BMadTask,
    context: ValidationContext
  ): Promise<ValidationReport> {
    const startTime = Date.now();
    
    // Build dependency graph
    this.buildDependencyGraph(task);
    
    // Perform validations
    const validations = await Promise.all([
      this.validateCycles(),
      this.validateDependencyExistence(task, context),
      this.validateDependencyCompletion(task, context),
      this.validateDependencyOrder(task),
      this.validateTransitiveDependencies(task),
      this.validateDependencyDepth(task)
    ]);

    // Aggregate results
    const allPassed = validations.every(v => v.passed);
    const errors = validations.filter(v => !v.passed).map(v => v.error);
    const warnings = validations.filter(v => v.warning).map(v => v.warning!);

    // Create validation report
    const report: ValidationReport = {
      taskId: task.id,
      taskName: task.name,
      level: task.level,
      depth: 0,
      timestamp: startTime,
      phase: context.phase,
      status: allPassed ? ValidationStatus.PASSED : ValidationStatus.FAILED,
      passed: allPassed,
      checkpoints: [
        {
          checkpointId: 'dependency-validation',
          phase: context.phase,
          type: ValidationType.DEPENDENCY,
          status: allPassed ? ValidationStatus.PASSED : ValidationStatus.FAILED,
          passed: allPassed,
          criteria: validations.map((v, i) => ({
            criterionId: `dep-check-${i}`,
            passed: v.passed,
            message: v.message,
            duration: 0,
            details: {
              severity: v.passed ? ValidationSeverity.INFO : ValidationSeverity.ERROR,
              checkType: v.type
            }
          })),
          startTime,
          endTime: Date.now(),
          duration: Date.now() - startTime,
          confidence: this.calculateDependencyConfidence(validations),
          errors: errors.filter(Boolean).map(e => new Error(e!)),
          warnings
        }
      ],
      childReports: [],
      confidence: this.calculateDependencyConfidence(validations),
      criticalFailures: validations.filter(v => v.critical && !v.passed).length,
      errors: errors.filter(Boolean).length,
      warnings: warnings.length,
      duration: Date.now() - startTime
    };

    return report;
  }

  /**
   * Build dependency graph from task
   */
  private buildDependencyGraph(task: BMadTask): void {
    this.dependencyGraph = new Graph({ directed: true });
    this.taskRegistry.clear();
    
    this.addTaskToGraph(task);
  }

  /**
   * Recursively add task and its children to graph
   */
  private addTaskToGraph(task: BMadTask): void {
    this.taskRegistry.set(task.id, task);
    this.dependencyGraph.setNode(task.id);

    // Add dependencies as edges
    if (task.dependencies) {
      task.dependencies.forEach(dep => {
        this.dependencyGraph.setEdge(task.id, dep);
      });
    }

    // Recursively add children
    if (task.children) {
      task.children.forEach(child => {
        this.addTaskToGraph(child);
        // Child depends on parent completion
        this.dependencyGraph.setEdge(child.id, task.id);
      });
    }
  }

  /**
   * Validate for circular dependencies
   */
  private async validateCycles(): Promise<{
    passed: boolean;
    type: string;
    message: string;
    error?: string;
    warning?: string;
    critical?: boolean;
  }> {
    if (!alg.isAcyclic(this.dependencyGraph)) {
      const cycles = alg.findCycles(this.dependencyGraph);
      return {
        passed: false,
        type: 'cycle-check',
        message: `Circular dependency detected: ${cycles[0].join(' -> ')}`,
        error: `Circular dependencies found in task graph`,
        critical: true
      };
    }

    return {
      passed: true,
      type: 'cycle-check',
      message: 'No circular dependencies detected'
    };
  }

  /**
   * Validate that all dependencies exist
   */
  private async validateDependencyExistence(
    task: BMadTask,
    context: ValidationContext
  ): Promise<{
    passed: boolean;
    type: string;
    message: string;
    error?: string;
    warning?: string;
    critical?: boolean;
  }> {
    if (!task.dependencies || task.dependencies.length === 0) {
      return {
        passed: true,
        type: 'existence-check',
        message: 'No dependencies to validate'
      };
    }

    const missing: string[] = [];
    
    for (const dep of task.dependencies) {
      // Check in task registry
      if (!this.taskRegistry.has(dep)) {
        // Check in context variables
        if (!context.variables[dep]) {
          missing.push(dep);
        }
      }
    }

    if (missing.length > 0) {
      return {
        passed: false,
        type: 'existence-check',
        message: `Missing dependencies: ${missing.join(', ')}`,
        error: `Dependencies not found in task graph or context`,
        critical: true
      };
    }

    return {
      passed: true,
      type: 'existence-check',
      message: 'All dependencies exist'
    };
  }

  /**
   * Validate that dependencies are completed
   */
  private async validateDependencyCompletion(
    task: BMadTask,
    context: ValidationContext
  ): Promise<{
    passed: boolean;
    type: string;
    message: string;
    error?: string;
    warning?: string;
    critical?: boolean;
  }> {
    if (!task.dependencies || context.phase !== ValidationPhase.PRE_EXECUTION) {
      return {
        passed: true,
        type: 'completion-check',
        message: 'Dependency completion check not applicable'
      };
    }

    const incomplete: string[] = [];
    
    for (const dep of task.dependencies) {
      const depTask = this.taskRegistry.get(dep);
      if (depTask && depTask.status !== 'completed') {
        incomplete.push(dep);
      }
    }

    if (incomplete.length > 0) {
      return {
        passed: false,
        type: 'completion-check',
        message: `Incomplete dependencies: ${incomplete.join(', ')}`,
        error: `Cannot execute task with incomplete dependencies`,
        critical: false
      };
    }

    return {
      passed: true,
      type: 'completion-check',
      message: 'All dependencies completed'
    };
  }

  /**
   * Validate dependency execution order
   */
  private async validateDependencyOrder(task: BMadTask): Promise<{
    passed: boolean;
    type: string;
    message: string;
    error?: string;
    warning?: string;
    critical?: boolean;
  }> {
    try {
      // Topological sort to check if valid order exists
      const sorted = alg.topsort(this.dependencyGraph);
      
      // Check if task appears after its dependencies
      const taskIndex = sorted.indexOf(task.id);
      
      if (task.dependencies) {
        for (const dep of task.dependencies) {
          const depIndex = sorted.indexOf(dep);
          if (depIndex > taskIndex) {
            return {
              passed: false,
              type: 'order-check',
              message: `Invalid dependency order: ${dep} should execute before ${task.id}`,
              error: 'Dependency order violation detected',
              critical: false
            };
          }
        }
      }

      return {
        passed: true,
        type: 'order-check',
        message: 'Valid dependency execution order'
      };
    } catch (error) {
      return {
        passed: false,
        type: 'order-check',
        message: 'Cannot determine valid execution order',
        error: (error as Error).message,
        critical: true
      };
    }
  }

  /**
   * Validate transitive dependencies
   */
  private async validateTransitiveDependencies(task: BMadTask): Promise<{
    passed: boolean;
    type: string;
    message: string;
    error?: string;
    warning?: string;
    critical?: boolean;
  }> {
    const transitiveDeps = this.getTransitiveDependencies(task.id);
    
    // Check for excessive transitive dependencies
    if (transitiveDeps.size > 50) {
      return {
        passed: false,
        type: 'transitive-check',
        message: `Excessive transitive dependencies: ${transitiveDeps.size}`,
        warning: 'Task has too many indirect dependencies',
        critical: false
      };
    }

    // Check for redundant direct dependencies
    if (task.dependencies) {
      const redundant: string[] = [];
      
      for (const dep of task.dependencies) {
        const depTransitive = this.getTransitiveDependencies(dep);
        
        // Check if any other dependency already includes this one
        for (const otherDep of task.dependencies) {
          if (otherDep !== dep && depTransitive.has(otherDep)) {
            redundant.push(dep);
            break;
          }
        }
      }

      if (redundant.length > 0) {
        return {
          passed: true,
          type: 'transitive-check',
          message: 'No transitive dependency issues',
          warning: `Redundant dependencies detected: ${redundant.join(', ')}`
        };
      }
    }

    return {
      passed: true,
      type: 'transitive-check',
      message: 'Transitive dependencies validated'
    };
  }

  /**
   * Validate dependency depth
   */
  private async validateDependencyDepth(task: BMadTask): Promise<{
    passed: boolean;
    type: string;
    message: string;
    error?: string;
    warning?: string;
    critical?: boolean;
  }> {
    const depth = this.calculateDependencyDepth(task.id);
    
    if (depth > 10) {
      return {
        passed: false,
        type: 'depth-check',
        message: `Dependency depth too high: ${depth}`,
        error: 'Maximum dependency depth exceeded',
        critical: false
      };
    }

    if (depth > 5) {
      return {
        passed: true,
        type: 'depth-check',
        message: `Dependency depth: ${depth}`,
        warning: 'High dependency depth detected'
      };
    }

    return {
      passed: true,
      type: 'depth-check',
      message: `Dependency depth: ${depth}`
    };
  }

  /**
   * Get transitive dependencies for a task
   */
  private getTransitiveDependencies(taskId: string): Set<string> {
    const visited = new Set<string>();
    const queue = [taskId];
    
    while (queue.length > 0) {
      const current = queue.shift()!;
      
      if (visited.has(current)) continue;
      visited.add(current);
      
      const successors = this.dependencyGraph.successors(current) || [];
      queue.push(...successors);
    }
    
    visited.delete(taskId); // Remove self
    return visited;
  }

  /**
   * Calculate dependency depth for a task
   */
  private calculateDependencyDepth(taskId: string): number {
    const distances = alg.dijkstra(
      this.dependencyGraph,
      taskId,
      () => 1,
      (v) => this.dependencyGraph.successors(v) || []
    );
    
    let maxDepth = 0;
    for (const [, distance] of Object.entries(distances)) {
      if (distance.distance !== Infinity && distance.distance > maxDepth) {
        maxDepth = distance.distance;
      }
    }
    
    return maxDepth;
  }

  /**
   * Calculate confidence based on dependency validations
   */
  private calculateDependencyConfidence(validations: any[]): number {
    const weights = {
      'cycle-check': 0.3,
      'existence-check': 0.25,
      'completion-check': 0.2,
      'order-check': 0.15,
      'transitive-check': 0.05,
      'depth-check': 0.05
    };

    let weightedScore = 0;
    let totalWeight = 0;

    for (const validation of validations) {
      const weight = weights[validation.type as keyof typeof weights] || 0.1;
      totalWeight += weight;
      
      if (validation.passed) {
        weightedScore += weight;
      } else if (validation.warning && !validation.error) {
        weightedScore += weight * 0.5; // Partial credit for warnings
      }
    }

    return totalWeight > 0 ? weightedScore / totalWeight : 0;
  }

  /**
   * Get checkpoints for dependency validation
   */
  getCheckpoints(phase: ValidationPhase): ValidationCheckpoint[] {
    return [
      {
        id: 'dependency-integrity',
        name: 'Dependency Integrity',
        description: 'Validate dependency graph integrity',
        phase,
        type: ValidationType.DEPENDENCY,
        criteria: [
          {
            id: 'no-cycles',
            name: 'No circular dependencies',
            check: async () => alg.isAcyclic(this.dependencyGraph),
            errorMessage: 'Circular dependencies detected',
            severity: ValidationSeverity.CRITICAL
          },
          {
            id: 'dependencies-exist',
            name: 'All dependencies exist',
            check: async (task) => {
              if (!task.dependencies) return true;
              return task.dependencies.every(dep => 
                this.taskRegistry.has(dep) || this.dependencyGraph.hasNode(dep)
              );
            },
            errorMessage: 'Some dependencies do not exist',
            severity: ValidationSeverity.ERROR
          },
          {
            id: 'valid-order',
            name: 'Valid dependency order',
            check: async () => {
              try {
                alg.topsort(this.dependencyGraph);
                return true;
              } catch {
                return false;
              }
            },
            errorMessage: 'Invalid dependency execution order',
            severity: ValidationSeverity.ERROR
          }
        ],
        required: true,
        autoValidate: true
      }
    ];
  }

  /**
   * Calculate confidence for dependency validation
   */
  calculateConfidence(report: ValidationReport): number {
    return this.calculateDependencyConfidence(
      report.checkpoints[0]?.criteria.map(c => ({
        type: c.details?.checkType || 'unknown',
        passed: c.passed
      })) || []
    );
  }

  /**
   * Get dependency path between two tasks
   */
  getDependencyPath(fromTask: string, toTask: string): string[] | null {
    const path = alg.dijkstra(
      this.dependencyGraph,
      fromTask,
      () => 1,
      (v) => this.dependencyGraph.successors(v) || []
    );

    if (path[toTask]?.distance === Infinity) {
      return null;
    }

    // Reconstruct path
    const result: string[] = [];
    let current = toTask;
    
    while (current && current !== fromTask) {
      result.unshift(current);
      current = path[current]?.predecessor;
    }
    
    if (current === fromTask) {
      result.unshift(fromTask);
      return result;
    }
    
    return null;
  }

  /**
   * Check if one task depends on another
   */
  dependsOn(task: string, dependency: string): boolean {
    return this.getTransitiveDependencies(task).has(dependency);
  }

  /**
   * Get all tasks that depend on a given task
   */
  getDependents(taskId: string): string[] {
    const dependents: string[] = [];
    
    for (const node of this.dependencyGraph.nodes()) {
      if (this.dependsOn(node, taskId)) {
        dependents.push(node);
      }
    }
    
    return dependents;
  }
}
