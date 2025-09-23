/**
 * @fileoverview Graph validation utilities for B-Mad task graphs
 * @module @forge/bmad-graph/utils
 */

import { Graph } from 'graphlib';
import {
  GraphNode,
  GraphEdge,
  TaskGraph,
  NodeStatus,
  EdgeType,
  OptimizationConstraint,
  ConstraintOperator
} from '../types';
import { BMadTask } from '@forge/bmad-core';

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  info: string[];
}

/**
 * Validation rule
 */
export interface ValidationRule {
  name: string;
  description: string;
  severity: 'error' | 'warning' | 'info';
  validate: (graph: Graph, nodes: Map<string, GraphNode>, edges: Map<string, GraphEdge>) => string[];
}

/**
 * Graph validator for ensuring graph integrity
 */
export class GraphValidator {
  private rules: ValidationRule[] = [];

  constructor() {
    this.initializeDefaultRules();
  }

  /**
   * Initialize default validation rules
   */
  private initializeDefaultRules(): void {
    // Cycle detection rule
    this.addRule({
      name: 'no_cycles',
      description: 'Graph should not contain cycles',
      severity: 'error',
      validate: (graph) => {
        const cycles = this.detectCycles(graph);
        return cycles.length > 0 ? [`Graph contains ${cycles.length} cycle(s)`] : [];
      }
    });

    // Connectivity rule
    this.addRule({
      name: 'connected',
      description: 'Graph should be connected',
      severity: 'warning',
      validate: (graph) => {
        const components = this.findComponents(graph);
        return components > 1 ? [`Graph has ${components} disconnected components`] : [];
      }
    });

    // Node validation rule
    this.addRule({
      name: 'valid_nodes',
      description: 'All nodes should have valid properties',
      severity: 'error',
      validate: (_, nodes) => {
        const errors: string[] = [];
        nodes.forEach((node, id) => {
          if (!node.task) {
            errors.push(`Node ${id} missing task property`);
          }
          if (node.metadata.estimatedDuration < 0) {
            errors.push(`Node ${id} has negative duration`);
          }
        });
        return errors;
      }
    });

    // Edge validation rule
    this.addRule({
      name: 'valid_edges',
      description: 'All edges should have valid properties',
      severity: 'error',
      validate: (graph, nodes, edges) => {
        const errors: string[] = [];
        edges.forEach((edge, id) => {
          if (!nodes.has(edge.source)) {
            errors.push(`Edge ${id} has invalid source: ${edge.source}`);
          }
          if (!nodes.has(edge.target)) {
            errors.push(`Edge ${id} has invalid target: ${edge.target}`);
          }
          if (edge.weight < 0) {
            errors.push(`Edge ${id} has negative weight`);
          }
        });
        return errors;
      }
    });

    // Resource constraint rule
    this.addRule({
      name: 'resource_constraints',
      description: 'Resource requirements should be within limits',
      severity: 'warning',
      validate: (_, nodes) => {
        const warnings: string[] = [];
        let totalCPU = 0;
        let totalMemory = 0;
        
        nodes.forEach((node, id) => {
          const resources = node.metadata.resourceRequirements;
          totalCPU += resources.cpu || 0;
          totalMemory += resources.memory || 0;
          
          if ((resources.cpu || 0) > 1) {
            warnings.push(`Node ${id} requires more than 100% CPU`);
          }
          if ((resources.memory || 0) > 1) {
            warnings.push(`Node ${id} requires more than 100% memory`);
          }
        });
        
        if (totalCPU > 4) {
          warnings.push(`Total CPU requirement (${totalCPU}) exceeds 4 cores`);
        }
        if (totalMemory > 4) {
          warnings.push(`Total memory requirement (${totalMemory}) exceeds 4GB`);
        }
        
        return warnings;
      }
    });

    // Dependency depth rule
    this.addRule({
      name: 'dependency_depth',
      description: 'Dependency chains should not be too deep',
      severity: 'warning',
      validate: (graph) => {
        const maxDepth = this.calculateMaxDepth(graph);
        return maxDepth > 10 ? [`Maximum dependency depth (${maxDepth}) exceeds recommended limit of 10`] : [];
      }
    });

    // Parallelization opportunity rule
    this.addRule({
      name: 'parallelization',
      description: 'Check for parallelization opportunities',
      severity: 'info',
      validate: (graph, nodes) => {
        const opportunities = this.findParallelizationOpportunities(graph, nodes);
        return opportunities.length > 0 
          ? [`Found ${opportunities.length} parallelization opportunities`]
          : [];
      }
    });

    // Critical path rule
    this.addRule({
      name: 'critical_path',
      description: 'Critical path should not be too long',
      severity: 'warning',
      validate: (graph, nodes) => {
        const criticalLength = this.calculateCriticalPathLength(graph, nodes);
        return criticalLength > 20 
          ? [`Critical path has ${criticalLength} nodes, consider optimization`]
          : [];
      }
    });
  }

  /**
   * Add a validation rule
   */
  addRule(rule: ValidationRule): void {
    this.rules.push(rule);
  }

  /**
   * Remove a validation rule
   */
  removeRule(name: string): void {
    this.rules = this.rules.filter(rule => rule.name !== name);
  }

  /**
   * Validate a graph
   */
  validate(graph: Graph, nodes: Map<string, GraphNode>, edges: Map<string, GraphEdge>): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const info: string[] = [];

    this.rules.forEach(rule => {
      const messages = rule.validate(graph, nodes, edges);
      
      switch (rule.severity) {
        case 'error':
          errors.push(...messages);
          break;
        case 'warning':
          warnings.push(...messages);
          break;
        case 'info':
          info.push(...messages);
          break;
      }
    });

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      info
    };
  }

  /**
   * Validate a single task
   */
  validateTask(task: BMadTask): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const info: string[] = [];

    // Required fields
    if (!task.id) {
      errors.push('Task missing required field: id');
    }
    if (!task.type) {
      errors.push('Task missing required field: type');
    }

    // Valid ID format
    if (task.id && !/^[a-zA-Z0-9-_]+$/.test(task.id)) {
      errors.push('Task ID contains invalid characters');
    }

    // Duration validation
    if (task.estimatedDuration !== undefined) {
      if (task.estimatedDuration < 0) {
        errors.push('Task has negative estimated duration');
      }
      if (task.estimatedDuration > 86400000) { // 24 hours
        warnings.push('Task duration exceeds 24 hours');
      }
    }

    // Complexity validation
    if (task.complexity) {
      const validComplexities = ['low', 'medium', 'high', 'critical'];
      if (!validComplexities.includes(task.complexity)) {
        warnings.push(`Invalid complexity: ${task.complexity}`);
      }
    }

    // Dependency validation
    if (task.dependencies && task.dependencies.length > 10) {
      warnings.push('Task has more than 10 dependencies');
    }

    // Resource validation
    if (task.resourceRequirements) {
      const resources = task.resourceRequirements;
      if (resources.cpu && resources.cpu > 1) {
        warnings.push('Task requires more than 100% CPU');
      }
      if (resources.memory && resources.memory > 1) {
        warnings.push('Task requires more than 100% memory');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      info
    };
  }

  /**
   * Validate constraints
   */
  validateConstraints(constraints: OptimizationConstraint[], values: Map<string, any>): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const info: string[] = [];

    constraints.forEach(constraint => {
      const value = values.get(constraint.type);
      
      if (value === undefined) {
        warnings.push(`Missing value for constraint: ${constraint.type}`);
        return;
      }

      const satisfied = this.evaluateConstraint(constraint, value);
      
      if (!satisfied) {
        errors.push(`Constraint violated: ${constraint.type} ${constraint.operator} ${constraint.value}`);
      }
    });

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      info
    };
  }

  /**
   * Validate graph structure
   */
  validateStructure(graph: Graph): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const info: string[] = [];

    // Check for isolated nodes
    const isolatedNodes = this.findIsolatedNodes(graph);
    if (isolatedNodes.length > 0) {
      warnings.push(`Found ${isolatedNodes.length} isolated node(s): ${isolatedNodes.join(', ')}`);
    }

    // Check for duplicate edges
    const duplicates = this.findDuplicateEdges(graph);
    if (duplicates.length > 0) {
      errors.push(`Found ${duplicates.length} duplicate edge(s)`);
    }

    // Check for self-loops
    const selfLoops = this.findSelfLoops(graph);
    if (selfLoops.length > 0) {
      warnings.push(`Found ${selfLoops.length} self-loop(s): ${selfLoops.join(', ')}`);
    }

    // Check graph density
    const density = this.calculateDensity(graph);
    if (density > 0.8) {
      warnings.push(`Graph is very dense (${(density * 100).toFixed(2)}%), may impact performance`);
    }

    // Check for bottlenecks
    const bottlenecks = this.findBottlenecks(graph);
    if (bottlenecks.length > 0) {
      info.push(`Found ${bottlenecks.length} potential bottleneck(s): ${bottlenecks.join(', ')}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      info
    };
  }

  // Helper methods

  private detectCycles(graph: Graph): string[][] {
    const cycles: string[][] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const path: string[] = [];

    const dfs = (node: string): boolean => {
      visited.add(node);
      recursionStack.add(node);
      path.push(node);

      const successors = graph.successors(node) || [];
      for (const successor of successors) {
        if (!visited.has(successor)) {
          if (dfs(successor)) {
            return true;
          }
        } else if (recursionStack.has(successor)) {
          // Found a cycle
          const cycleStart = path.indexOf(successor);
          cycles.push(path.slice(cycleStart));
          return true;
        }
      }

      path.pop();
      recursionStack.delete(node);
      return false;
    };

    graph.nodes().forEach(node => {
      if (!visited.has(node)) {
        dfs(node);
      }
    });

    return cycles;
  }

  private findComponents(graph: Graph): number {
    const visited = new Set<string>();
    let components = 0;

    const dfs = (node: string): void => {
      visited.add(node);
      const neighbors = [
        ...(graph.successors(node) || []),
        ...(graph.predecessors(node) || [])
      ];
      
      neighbors.forEach(neighbor => {
        if (!visited.has(neighbor)) {
          dfs(neighbor);
        }
      });
    };

    graph.nodes().forEach(node => {
      if (!visited.has(node)) {
        components++;
        dfs(node);
      }
    });

    return components;
  }

  private calculateMaxDepth(graph: Graph): number {
    let maxDepth = 0;
    const depths = new Map<string, number>();

    const calculateDepth = (node: string): number => {
      if (depths.has(node)) {
        return depths.get(node)!;
      }

      const predecessors = graph.predecessors(node) || [];
      const depth = predecessors.length === 0 
        ? 0 
        : Math.max(...predecessors.map(pred => calculateDepth(pred))) + 1;
      
      depths.set(node, depth);
      maxDepth = Math.max(maxDepth, depth);
      
      return depth;
    };

    graph.nodes().forEach(calculateDepth);
    
    return maxDepth;
  }

  private findParallelizationOpportunities(graph: Graph, nodes: Map<string, GraphNode>): string[][] {
    const opportunities: string[][] = [];
    const levels = new Map<number, string[]>();

    // Group nodes by level
    nodes.forEach((node, id) => {
      const level = node.level || 0;
      if (!levels.has(level)) {
        levels.set(level, []);
      }
      levels.get(level)!.push(id);
    });

    // Find independent nodes at each level
    levels.forEach((levelNodes, level) => {
      if (levelNodes.length > 1) {
        const independent: string[] = [];
        
        for (let i = 0; i < levelNodes.length; i++) {
          let isIndependent = true;
          
          for (let j = 0; j < levelNodes.length; j++) {
            if (i !== j) {
              if (graph.hasEdge(levelNodes[i], levelNodes[j]) || 
                  graph.hasEdge(levelNodes[j], levelNodes[i])) {
                isIndependent = false;
                break;
              }
            }
          }
          
          if (isIndependent) {
            independent.push(levelNodes[i]);
          }
        }
        
        if (independent.length > 1) {
          opportunities.push(independent);
        }
      }
    });

    return opportunities;
  }

  private calculateCriticalPathLength(graph: Graph, nodes: Map<string, GraphNode>): number {
    let criticalLength = 0;
    
    nodes.forEach(node => {
      if (node.metadata.criticalPath) {
        criticalLength++;
      }
    });
    
    return criticalLength;
  }

  private evaluateConstraint(constraint: OptimizationConstraint, value: any): boolean {
    switch (constraint.operator) {
      case ConstraintOperator.EQUALS:
        return value === constraint.value;
      case ConstraintOperator.NOT_EQUALS:
        return value !== constraint.value;
      case ConstraintOperator.LESS_THAN:
        return value < constraint.value;
      case ConstraintOperator.LESS_THAN_OR_EQUAL:
        return value <= constraint.value;
      case ConstraintOperator.GREATER_THAN:
        return value > constraint.value;
      case ConstraintOperator.GREATER_THAN_OR_EQUAL:
        return value >= constraint.value;
      default:
        return false;
    }
  }

  private findIsolatedNodes(graph: Graph): string[] {
    return graph.nodes().filter(node => {
      const predecessors = graph.predecessors(node) || [];
      const successors = graph.successors(node) || [];
      return predecessors.length === 0 && successors.length === 0;
    });
  }

  private findDuplicateEdges(graph: Graph): Array<{ source: string; target: string }> {
    const duplicates: Array<{ source: string; target: string }> = [];
    const seen = new Set<string>();
    
    graph.edges().forEach(edge => {
      const key = `${edge.v}->${edge.w}`;
      if (seen.has(key)) {
        duplicates.push({ source: edge.v, target: edge.w });
      }
      seen.add(key);
    });
    
    return duplicates;
  }

  private findSelfLoops(graph: Graph): string[] {
    return graph.nodes().filter(node => graph.hasEdge(node, node));
  }

  private calculateDensity(graph: Graph): number {
    const nodeCount = graph.nodeCount();
    const edgeCount = graph.edgeCount();
    const maxEdges = nodeCount * (nodeCount - 1);
    
    return maxEdges > 0 ? edgeCount / maxEdges : 0;
  }

  private findBottlenecks(graph: Graph): string[] {
    const bottlenecks: string[] = [];
    
    graph.nodes().forEach(node => {
      const inDegree = (graph.predecessors(node) || []).length;
      const outDegree = (graph.successors(node) || []).length;
      
      // High fan-in or fan-out indicates potential bottleneck
      if (inDegree > 5 || outDegree > 5) {
        bottlenecks.push(node);
      }
    });
    
    return bottlenecks;
  }
}
