/**
 * @fileoverview Checkpoint manager for validation system
 * @module @forge/bmad-validator/checkpoints
 */

import { Graph, alg } from 'graphlib';
import { 
  ValidationCheckpoint, 
  ValidationPhase,
  ValidationType,
  ValidationConfig,
  CheckpointNotFoundError,
  CircularDependencyError
} from '../types';

/**
 * Manages validation checkpoints
 */
export class CheckpointManager {
  private checkpoints: Map<string, ValidationCheckpoint> = new Map();
  private phaseCheckpoints: Map<ValidationPhase, Set<string>> = new Map();
  private typeCheckpoints: Map<string, Set<string>> = new Map();
  private dependencyGraph: Graph;
  private config: ValidationConfig;

  constructor(config: ValidationConfig) {
    this.config = config;
    this.dependencyGraph = new Graph({ directed: true });
    this.initializePhaseCheckpoints();
    this.registerBuiltInCheckpoints();
  }

  /**
   * Initialize phase checkpoint sets
   */
  private initializePhaseCheckpoints(): void {
    Object.values(ValidationPhase).forEach(phase => {
      this.phaseCheckpoints.set(phase, new Set());
    });
  }

  /**
   * Register a validation checkpoint
   */
  registerCheckpoint(checkpoint: ValidationCheckpoint): void {
    // Add to main registry
    this.checkpoints.set(checkpoint.id, checkpoint);

    // Add to phase index
    const phaseSet = this.phaseCheckpoints.get(checkpoint.phase);
    if (phaseSet) {
      phaseSet.add(checkpoint.id);
    }

    // Add to type index
    if (!this.typeCheckpoints.has(checkpoint.type)) {
      this.typeCheckpoints.set(checkpoint.type, new Set());
    }
    this.typeCheckpoints.get(checkpoint.type)!.add(checkpoint.id);

    // Update dependency graph
    this.dependencyGraph.setNode(checkpoint.id);
    
    if (checkpoint.dependencies) {
      checkpoint.dependencies.forEach(dep => {
        this.dependencyGraph.setEdge(checkpoint.id, dep);
      });
    }

    // Check for circular dependencies
    if (!alg.isAcyclic(this.dependencyGraph)) {
      const cycles = alg.findCycles(this.dependencyGraph);
      throw new CircularDependencyError(cycles[0]);
    }
  }

  /**
   * Get checkpoint by ID
   */
  getCheckpoint(id: string): ValidationCheckpoint {
    const checkpoint = this.checkpoints.get(id);
    if (!checkpoint) {
      throw new CheckpointNotFoundError(id);
    }
    return checkpoint;
  }

  /**
   * Get checkpoints for a phase
   */
  getCheckpoints(
    phase: ValidationPhase, 
    taskType?: string
  ): ValidationCheckpoint[] {
    const phaseSet = this.phaseCheckpoints.get(phase) || new Set();
    let checkpoints = Array.from(phaseSet)
      .map(id => this.checkpoints.get(id)!)
      .filter(cp => {
        // Filter by excluded phases
        if (this.config.excludedPhases?.includes(cp.phase)) {
          return false;
        }
        // Filter by excluded types
        if (this.config.excludedTypes?.includes(cp.type as ValidationType)) {
          return false;
        }
        // Filter by task type if provided
        if (taskType && cp.metadata?.supportedTaskTypes) {
          return cp.metadata.supportedTaskTypes.includes(taskType);
        }
        return true;
      });

    // Sort by dependencies and order
    checkpoints = this.sortByDependencies(checkpoints);
    
    // Then sort by explicit order
    checkpoints.sort((a, b) => (a.order || 0) - (b.order || 0));

    return checkpoints;
  }

  /**
   * Sort checkpoints by dependencies
   */
  private sortByDependencies(checkpoints: ValidationCheckpoint[]): ValidationCheckpoint[] {
    const subgraph = new Graph({ directed: true });
    
    // Build subgraph
    checkpoints.forEach(cp => {
      subgraph.setNode(cp.id);
      if (cp.dependencies) {
        cp.dependencies.forEach(dep => {
          if (checkpoints.find(c => c.id === dep)) {
            subgraph.setEdge(cp.id, dep);
          }
        });
      }
    });

    // Topological sort
    try {
      const sorted = alg.topsort(subgraph);
      return sorted
        .map(id => checkpoints.find(cp => cp.id === id)!)
        .filter(Boolean);
    } catch (error) {
      // If cyclic, return original order
      return checkpoints;
    }
  }

  /**
   * Register built-in checkpoints
   */
  private registerBuiltInCheckpoints(): void {
    // Schema validation checkpoints
    this.registerCheckpoint({
      id: 'schema-validation',
      name: 'Schema Validation',
      description: 'Validate task structure against schema',
      phase: ValidationPhase.PRE_EXECUTION,
      type: ValidationType.SCHEMA,
      criteria: [
        {
          id: 'has-id',
          name: 'Task has ID',
          check: async (task) => !!task.id,
          errorMessage: 'Task must have an ID',
          severity: 'error'
        },
        {
          id: 'has-name',
          name: 'Task has name',
          check: async (task) => !!task.name,
          errorMessage: 'Task must have a name',
          severity: 'error'
        },
        {
          id: 'has-type',
          name: 'Task has type',
          check: async (task) => !!task.type,
          errorMessage: 'Task must have a type',
          severity: 'error'
        }
      ],
      required: true,
      autoValidate: true,
      order: 1
    });

    // Business rule validation checkpoints
    this.registerCheckpoint({
      id: 'business-rules',
      name: 'Business Rule Validation',
      description: 'Validate task against business rules',
      phase: ValidationPhase.PRE_EXECUTION,
      type: ValidationType.BUSINESS_RULE,
      criteria: [
        {
          id: 'complexity-limit',
          name: 'Complexity within limits',
          check: async (task) => task.complexity <= 10,
          errorMessage: 'Task complexity exceeds maximum allowed (10)',
          severity: 'warning'
        },
        {
          id: 'depth-limit',
          name: 'Depth within limits',
          check: async (task) => task.level <= this.config.maxRecursionDepth,
          errorMessage: `Task depth exceeds maximum (${this.config.maxRecursionDepth})`,
          severity: 'error'
        }
      ],
      required: false,
      autoValidate: true,
      order: 2
    });

    // Dependency validation checkpoints
    this.registerCheckpoint({
      id: 'dependency-validation',
      name: 'Dependency Validation',
      description: 'Validate task dependencies',
      phase: ValidationPhase.PRE_EXECUTION,
      type: ValidationType.DEPENDENCY,
      criteria: [
        {
          id: 'dependencies-exist',
          name: 'Dependencies exist',
          check: async (task, context) => {
            if (!task.dependencies || task.dependencies.length === 0) {
              return true;
            }
            // Check if all dependencies are in context
            return task.dependencies.every(dep => 
              context?.variables[dep] !== undefined
            );
          },
          errorMessage: 'Some task dependencies are not satisfied',
          severity: 'error'
        }
      ],
      required: true,
      autoValidate: true,
      order: 3
    });

    // Performance validation checkpoints
    this.registerCheckpoint({
      id: 'performance-validation',
      name: 'Performance Validation',
      description: 'Validate task performance requirements',
      phase: ValidationPhase.POST_EXECUTION,
      type: ValidationType.PERFORMANCE,
      criteria: [
        {
          id: 'execution-time',
          name: 'Execution time within limits',
          check: async (task, context) => {
            const duration = context?.variables['executionDuration'];
            if (!duration) return true;
            const maxDuration = task.metadata?.maxDuration || 60000;
            return duration <= maxDuration;
          },
          errorMessage: 'Task execution time exceeded maximum allowed',
          severity: 'warning'
        }
      ],
      required: false,
      autoValidate: true,
      order: 10
    });

    // Completeness validation checkpoints
    this.registerCheckpoint({
      id: 'completeness-validation',
      name: 'Completeness Validation',
      description: 'Validate task completion',
      phase: ValidationPhase.POST_EXECUTION,
      type: ValidationType.COMPLETENESS,
      criteria: [
        {
          id: 'has-result',
          name: 'Task has result',
          check: async (task, context) => 
            context?.variables['result'] !== undefined,
          errorMessage: 'Task execution did not produce a result',
          severity: 'error'
        },
        {
          id: 'all-children-complete',
          name: 'All children completed',
          check: async (task, context) => {
            if (!task.children || task.children.length === 0) {
              return true;
            }
            const childResults = context?.variables['childResults'] as any[];
            return childResults?.length === task.children.length;
          },
          errorMessage: 'Not all child tasks completed',
          severity: 'error'
        }
      ],
      required: true,
      autoValidate: true,
      order: 11
    });

    // Security validation checkpoints
    this.registerCheckpoint({
      id: 'security-validation',
      name: 'Security Validation',
      description: 'Validate task security requirements',
      phase: ValidationPhase.PRE_EXECUTION,
      type: ValidationType.SECURITY,
      criteria: [
        {
          id: 'no-sensitive-data',
          name: 'No sensitive data in logs',
          check: async (task) => {
            const description = task.description || '';
            const sensitivePatterns = [
              /password/i,
              /secret/i,
              /token/i,
              /api[_-]?key/i,
              /private[_-]?key/i
            ];
            return !sensitivePatterns.some(pattern => 
              pattern.test(description)
            );
          },
          errorMessage: 'Task may contain sensitive data',
          severity: 'warning'
        }
      ],
      required: false,
      autoValidate: true,
      order: 4
    });
  }

  /**
   * Remove a checkpoint
   */
  removeCheckpoint(id: string): void {
    const checkpoint = this.checkpoints.get(id);
    if (!checkpoint) return;

    // Remove from all indexes
    this.checkpoints.delete(id);
    this.phaseCheckpoints.get(checkpoint.phase)?.delete(id);
    this.typeCheckpoints.get(checkpoint.type)?.delete(id);
    this.dependencyGraph.removeNode(id);
  }

  /**
   * Clear all checkpoints
   */
  clearCheckpoints(): void {
    this.checkpoints.clear();
    this.phaseCheckpoints.clear();
    this.typeCheckpoints.clear();
    this.dependencyGraph = new Graph({ directed: true });
    this.initializePhaseCheckpoints();
  }

  /**
   * Get all checkpoints
   */
  getAllCheckpoints(): ValidationCheckpoint[] {
    return Array.from(this.checkpoints.values());
  }

  /**
   * Get checkpoints by type
   */
  getCheckpointsByType(type: ValidationType): ValidationCheckpoint[] {
    const ids = this.typeCheckpoints.get(type) || new Set();
    return Array.from(ids).map(id => this.checkpoints.get(id)!).filter(Boolean);
  }

  /**
   * Check if checkpoint exists
   */
  hasCheckpoint(id: string): boolean {
    return this.checkpoints.has(id);
  }

  /**
   * Get checkpoint count
   */
  getCheckpointCount(): number {
    return this.checkpoints.size;
  }

  /**
   * Export checkpoints as JSON
   */
  exportCheckpoints(): string {
    const checkpoints = Array.from(this.checkpoints.values());
    return JSON.stringify(checkpoints, null, 2);
  }

  /**
   * Import checkpoints from JSON
   */
  importCheckpoints(json: string): void {
    const checkpoints = JSON.parse(json) as ValidationCheckpoint[];
    checkpoints.forEach(cp => this.registerCheckpoint(cp));
  }
}
