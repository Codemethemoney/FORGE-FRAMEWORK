/**
 * @fileoverview Core graph management engine for B-Mad task graphs
 * @module @forge/bmad-graph/core
 */

import { Graph, alg, json } from 'graphlib';
import { EventEmitter } from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';
import {
  GraphNode,
  GraphEdge,
  TaskGraph,
  GraphMetadata,
  GraphStatistics,
  NodeStatus,
  EdgeType,
  GraphEvent,
  GraphOperationResult,
  TraversalResult,
  TraversalOrder,
  GraphAnalysis,
  CriticalPath,
  Bottleneck,
  Cycle,
  Component,
  ComponentType,
  CycleType,
  BottleneckType,
  Recommendation,
  RecommendationType,
  GraphComplexity
} from '../types';
import { BMadTask } from '@forge/bmad-core';
import { PerformanceMonitor } from '../monitoring/performance-monitor';
import { GraphValidator } from '../utils/graph-validator';

/**
 * Core graph management engine
 */
export class GraphManager extends EventEmitter {
  private graph: Graph;
  private nodes: Map<string, GraphNode>;
  private edges: Map<string, GraphEdge>;
  private metadata: GraphMetadata;
  private performanceMonitor: PerformanceMonitor;
  private validator: GraphValidator;
  private readonly id: string;

  constructor(name: string = 'default', metadata?: Partial<GraphMetadata>) {
    super();
    this.id = uuidv4();
    this.graph = new Graph({ directed: true, multigraph: false });
    this.nodes = new Map();
    this.edges = new Map();
    this.metadata = {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      version: '1.0.0',
      ...metadata
    };
    this.performanceMonitor = new PerformanceMonitor();
    this.validator = new GraphValidator();
  }

  /**
   * Add a node to the graph
   */
  async addNode(task: BMadTask): Promise<GraphOperationResult<GraphNode>> {
    const startTime = Date.now();

    try {
      // Validate task
      const validation = await this.validator.validateTask(task);
      if (!validation.valid) {
        throw new Error(`Invalid task: ${validation.errors.join(', ')}`);
      }

      // Create graph node
      const node: GraphNode = {
        id: task.id,
        task,
        depth: this.calculateDepth(task),
        level: task.level || 0,
        inDegree: 0,
        outDegree: 0,
        metadata: {
          estimatedDuration: task.estimatedDuration || 1000,
          criticalPath: false,
          slack: 0,
          resourceRequirements: task.resourceRequirements || {},
          performance: {
            throughput: 0,
            latency: 0,
            errorRate: 0,
            successRate: 0,
            retryCount: 0
          },
          risk: {
            level: 'low' as any,
            factors: [],
            impact: 0,
            probability: 0
          }
        },
        status: NodeStatus.PENDING
      };

      // Add to graph
      this.graph.setNode(task.id, node);
      this.nodes.set(task.id, node);

      // Update metadata
      this.metadata.updatedAt = Date.now();

      // Emit event
      this.emit(GraphEvent.NODE_ADDED, node);

      return {
        success: true,
        data: node,
        timestamp: Date.now(),
        duration: Date.now() - startTime
      };
    } catch (error) {
      return {
        success: false,
        error: error as Error,
        timestamp: Date.now(),
        duration: Date.now() - startTime
      };
    }
  }

  /**
   * Add an edge to the graph
   */
  async addEdge(
    sourceId: string,
    targetId: string,
    type: EdgeType = EdgeType.DEPENDENCY,
    metadata?: Partial<GraphEdge>
  ): Promise<GraphOperationResult<GraphEdge>> {
    const startTime = Date.now();

    try {
      // Validate nodes exist
      if (!this.nodes.has(sourceId)) {
        throw new Error(`Source node ${sourceId} not found`);
      }
      if (!this.nodes.has(targetId)) {
        throw new Error(`Target node ${targetId} not found`);
      }

      // Check for cycles (if not allowed)
      this.graph.setEdge(sourceId, targetId);
      if (!alg.isAcyclic(this.graph)) {
        this.graph.removeEdge(sourceId, targetId);
        throw new Error('Adding edge would create a cycle');
      }

      // Create edge
      const edge: GraphEdge = {
        id: `${sourceId}->${targetId}`,
        source: sourceId,
        target: targetId,
        type,
        weight: 1,
        metadata: {
          strength: 'normal' as any,
          transferCost: 0,
          latency: 0,
          reliability: 1,
          optional: false,
          ...metadata?.metadata
        },
        ...metadata
      };

      // Add to graph
      this.graph.setEdge(sourceId, targetId, edge);
      this.edges.set(edge.id, edge);

      // Update node degrees
      const sourceNode = this.nodes.get(sourceId)!;
      const targetNode = this.nodes.get(targetId)!;
      sourceNode.outDegree++;
      targetNode.inDegree++;

      // Update metadata
      this.metadata.updatedAt = Date.now();

      // Emit event
      this.emit(GraphEvent.EDGE_ADDED, edge);

      return {
        success: true,
        data: edge,
        timestamp: Date.now(),
        duration: Date.now() - startTime
      };
    } catch (error) {
      return {
        success: false,
        error: error as Error,
        timestamp: Date.now(),
        duration: Date.now() - startTime
      };
    }
  }

  /**
   * Remove a node from the graph
   */
  async removeNode(nodeId: string): Promise<GraphOperationResult<void>> {
    const startTime = Date.now();

    try {
      if (!this.nodes.has(nodeId)) {
        throw new Error(`Node ${nodeId} not found`);
      }

      // Remove associated edges
      const inEdges = this.graph.inEdges(nodeId) || [];
      const outEdges = this.graph.outEdges(nodeId) || [];
      
      [...inEdges, ...outEdges].forEach(edge => {
        if (edge) {
          const edgeId = `${edge.v}->${edge.w}`;
          this.edges.delete(edgeId);
        }
      });

      // Remove node
      this.graph.removeNode(nodeId);
      this.nodes.delete(nodeId);

      // Update metadata
      this.metadata.updatedAt = Date.now();

      // Emit event
      this.emit(GraphEvent.NODE_REMOVED, nodeId);

      return {
        success: true,
        timestamp: Date.now(),
        duration: Date.now() - startTime
      };
    } catch (error) {
      return {
        success: false,
        error: error as Error,
        timestamp: Date.now(),
        duration: Date.now() - startTime
      };
    }
  }

  /**
   * Perform topological sort
   */
  topologicalSort(): TraversalResult {
    const startTime = Date.now();

    try {
      if (!alg.isAcyclic(this.graph)) {
        throw new Error('Graph contains cycles, topological sort not possible');
      }

      const sorted = alg.topsort(this.graph);

      return {
        path: sorted,
        visited: new Set(sorted),
        order: TraversalOrder.TOPOLOGICAL,
        metadata: {
          duration: Date.now() - startTime
        }
      };
    } catch (error) {
      return {
        path: [],
        visited: new Set(),
        order: TraversalOrder.TOPOLOGICAL,
        metadata: {
          error: (error as Error).message,
          duration: Date.now() - startTime
        }
      };
    }
  }

  /**
   * Find critical path
   */
  findCriticalPath(): CriticalPath {
    const startTime = Date.now();

    try {
      // Perform topological sort first
      const sorted = alg.topsort(this.graph);
      
      // Calculate earliest start times
      const earliestStart: Map<string, number> = new Map();
      const earliestFinish: Map<string, number> = new Map();
      
      sorted.forEach(nodeId => {
        const node = this.nodes.get(nodeId);
        if (!node) return;

        const predecessors = this.graph.predecessors(nodeId) || [];
        const maxPredecessorFinish = predecessors.reduce((max, predId) => {
          return Math.max(max, earliestFinish.get(predId) || 0);
        }, 0);

        earliestStart.set(nodeId, maxPredecessorFinish);
        earliestFinish.set(nodeId, maxPredecessorFinish + (node.metadata.estimatedDuration || 0));
      });

      // Calculate latest start times (backward pass)
      const latestStart: Map<string, number> = new Map();
      const latestFinish: Map<string, number> = new Map();
      const projectDuration = Math.max(...Array.from(earliestFinish.values()));

      sorted.reverse().forEach(nodeId => {
        const node = this.nodes.get(nodeId);
        if (!node) return;

        const successors = this.graph.successors(nodeId) || [];
        
        if (successors.length === 0) {
          latestFinish.set(nodeId, projectDuration);
        } else {
          const minSuccessorStart = successors.reduce((min, succId) => {
            return Math.min(min, latestStart.get(succId) || projectDuration);
          }, projectDuration);
          latestFinish.set(nodeId, minSuccessorStart);
        }
        
        latestStart.set(nodeId, latestFinish.get(nodeId)! - (node.metadata.estimatedDuration || 0));
      });

      // Identify critical path nodes (zero slack)
      const criticalNodes: string[] = [];
      const criticalEdges: string[] = [];
      
      sorted.reverse().forEach(nodeId => {
        const slack = (latestStart.get(nodeId) || 0) - (earliestStart.get(nodeId) || 0);
        
        if (Math.abs(slack) < 0.001) { // Float comparison tolerance
          criticalNodes.push(nodeId);
          const node = this.nodes.get(nodeId)!;
          node.metadata.criticalPath = true;
          node.metadata.slack = 0;
        } else {
          const node = this.nodes.get(nodeId)!;
          node.metadata.criticalPath = false;
          node.metadata.slack = slack;
        }
      });

      // Find critical edges
      criticalNodes.forEach((nodeId, index) => {
        if (index < criticalNodes.length - 1) {
          const nextNode = criticalNodes[index + 1];
          if (this.graph.hasEdge(nodeId, nextNode)) {
            criticalEdges.push(`${nodeId}->${nextNode}`);
          }
        }
      });

      return {
        nodes: criticalNodes,
        edges: criticalEdges,
        duration: projectDuration,
        slack: 0
      };
    } catch (error) {
      console.error('Error finding critical path:', error);
      return {
        nodes: [],
        edges: [],
        duration: 0,
        slack: 0
      };
    }
  }

  /**
   * Detect cycles in the graph
   */
  detectCycles(): Cycle[] {
    const cycles: Cycle[] = [];

    try {
      // Use Tarjan's algorithm for finding strongly connected components
      const components = alg.tarjan(this.graph);
      
      components.forEach(component => {
        if (component.length > 1) {
          // Found a cycle
          const cycleEdges: string[] = [];
          
          for (let i = 0; i < component.length; i++) {
            const current = component[i];
            const next = component[(i + 1) % component.length];
            
            if (this.graph.hasEdge(current, next)) {
              cycleEdges.push(`${current}->${next}`);
            }
          }

          cycles.push({
            nodes: component,
            edges: cycleEdges,
            type: component.length === 2 ? CycleType.SIMPLE : CycleType.COMPLEX
          });
        } else {
          // Check for self-loops
          const node = component[0];
          if (this.graph.hasEdge(node, node)) {
            cycles.push({
              nodes: [node],
              edges: [`${node}->${node}`],
              type: CycleType.SELF_LOOP
            });
          }
        }
      });
    } catch (error) {
      console.error('Error detecting cycles:', error);
    }

    return cycles;
  }

  /**
   * Find connected components
   */
  findComponents(): Component[] {
    const components: Component[] = [];

    try {
      // Find strongly connected components
      const strongComponents = alg.tarjan(this.graph);
      
      strongComponents.forEach((nodes, index) => {
        const edges: string[] = [];
        
        // Find edges within the component
        nodes.forEach(source => {
          nodes.forEach(target => {
            if (this.graph.hasEdge(source, target)) {
              edges.push(`${source}->${target}`);
            }
          });
        });

        components.push({
          id: `component-${index}`,
          nodes,
          edges,
          type: nodes.length > 1 ? ComponentType.STRONGLY_CONNECTED : ComponentType.ISOLATED
        });
      });
    } catch (error) {
      console.error('Error finding components:', error);
    }

    return components;
  }

  /**
   * Identify bottlenecks
   */
  identifyBottlenecks(): Bottleneck[] {
    const bottlenecks: Bottleneck[] = [];

    try {
      this.nodes.forEach((node, nodeId) => {
        // High in-degree bottleneck (many dependencies)
        if (node.inDegree > 5) {
          bottlenecks.push({
            nodeId,
            type: BottleneckType.DEPENDENCY,
            severity: node.inDegree / 10,
            impact: node.inDegree * 0.1,
            suggestion: 'Consider parallelizing or reducing dependencies'
          });
        }

        // High out-degree bottleneck (many dependents)
        if (node.outDegree > 5) {
          bottlenecks.push({
            nodeId,
            type: BottleneckType.DEPENDENCY,
            severity: node.outDegree / 10,
            impact: node.outDegree * 0.1,
            suggestion: 'Consider splitting into smaller tasks'
          });
        }

        // Resource bottleneck
        const resources = node.metadata.resourceRequirements;
        if (resources.cpu && resources.cpu > 0.8) {
          bottlenecks.push({
            nodeId,
            type: BottleneckType.RESOURCE,
            severity: resources.cpu,
            impact: resources.cpu * 0.5,
            suggestion: 'High CPU usage detected, consider optimization'
          });
        }

        // Performance bottleneck
        if (node.metadata.performance.errorRate && node.metadata.performance.errorRate > 0.1) {
          bottlenecks.push({
            nodeId,
            type: BottleneckType.PERFORMANCE,
            severity: node.metadata.performance.errorRate,
            impact: node.metadata.performance.errorRate * 0.8,
            suggestion: 'High error rate detected, review implementation'
          });
        }
      });
    } catch (error) {
      console.error('Error identifying bottlenecks:', error);
    }

    return bottlenecks;
  }

  /**
   * Analyze the graph
   */
  async analyzeGraph(): Promise<GraphAnalysis> {
    const startTime = Date.now();

    try {
      const analysis: GraphAnalysis = {
        criticalPath: this.findCriticalPath(),
        bottlenecks: this.identifyBottlenecks(),
        cycles: this.detectCycles(),
        components: this.findComponents(),
        recommendations: this.generateRecommendations()
      };

      this.emit(GraphEvent.GRAPH_ANALYZED, analysis);

      return analysis;
    } catch (error) {
      console.error('Error analyzing graph:', error);
      throw error;
    }
  }

  /**
   * Generate optimization recommendations
   */
  private generateRecommendations(): Recommendation[] {
    const recommendations: Recommendation[] = [];

    try {
      // Check for parallelization opportunities
      const sorted = alg.topsort(this.graph);
      const levels = new Map<number, string[]>();
      
      sorted.forEach(nodeId => {
        const node = this.nodes.get(nodeId);
        if (!node) return;
        
        const level = node.level || 0;
        if (!levels.has(level)) {
          levels.set(level, []);
        }
        levels.get(level)!.push(nodeId);
      });

      levels.forEach((nodes, level) => {
        if (nodes.length > 1) {
          recommendations.push({
            type: RecommendationType.PARALLELIZE,
            priority: nodes.length,
            description: `Level ${level} has ${nodes.length} independent tasks that can run in parallel`,
            impact: nodes.length * 0.2,
            effort: 0.3,
            implementation: `Execute tasks ${nodes.join(', ')} in parallel`
          });
        }
      });

      // Check for optimization opportunities
      this.nodes.forEach((node, nodeId) => {
        if (node.metadata.estimatedDuration > 5000) {
          recommendations.push({
            type: RecommendationType.OPTIMIZE,
            priority: node.metadata.estimatedDuration / 1000,
            description: `Task ${nodeId} has long duration (${node.metadata.estimatedDuration}ms)`,
            impact: 0.5,
            effort: 0.6,
            implementation: 'Consider breaking down or optimizing this task'
          });
        }
      });

    } catch (error) {
      console.error('Error generating recommendations:', error);
    }

    return recommendations;
  }

  /**
   * Calculate graph statistics
   */
  getStatistics(): GraphStatistics {
    const nodeCount = this.nodes.size;
    const edgeCount = this.edges.size;
    
    // Calculate depth (longest path)
    let depth = 0;
    try {
      const sorted = alg.topsort(this.graph);
      const distances = new Map<string, number>();
      
      sorted.forEach(nodeId => {
        const predecessors = this.graph.predecessors(nodeId) || [];
        const maxDist = predecessors.reduce((max, predId) => {
          return Math.max(max, (distances.get(predId) || 0) + 1);
        }, 0);
        distances.set(nodeId, maxDist);
        depth = Math.max(depth, maxDist);
      });
    } catch (error) {
      console.error('Error calculating depth:', error);
    }

    // Calculate width (max nodes at any level)
    const levelCounts = new Map<number, number>();
    this.nodes.forEach(node => {
      const level = node.level || 0;
      levelCounts.set(level, (levelCounts.get(level) || 0) + 1);
    });
    const width = Math.max(...Array.from(levelCounts.values()), 0);

    // Calculate density
    const maxEdges = nodeCount * (nodeCount - 1);
    const density = maxEdges > 0 ? edgeCount / maxEdges : 0;

    // Calculate average degree
    const totalDegree = Array.from(this.nodes.values()).reduce(
      (sum, node) => sum + node.inDegree + node.outDegree,
      0
    );
    const averageDegree = nodeCount > 0 ? totalDegree / nodeCount : 0;

    // Calculate critical path length
    const criticalPath = this.findCriticalPath();
    const criticalPathLength = criticalPath.nodes.length;

    // Calculate parallelization factor
    const parallelizationFactor = width > 0 ? nodeCount / (depth * width) : 0;

    // Calculate complexity
    const complexity = this.calculateComplexity();

    return {
      nodeCount,
      edgeCount,
      depth,
      width,
      density,
      averageDegree,
      criticalPathLength,
      parallelizationFactor,
      complexity
    };
  }

  /**
   * Calculate graph complexity metrics
   */
  private calculateComplexity(): GraphComplexity {
    const nodeCount = this.nodes.size;
    const edgeCount = this.edges.size;

    // Cyclomatic complexity (edges - nodes + 2 * components)
    const components = this.findComponents().length;
    const cyclomatic = edgeCount - nodeCount + 2 * components;

    // Cognitive complexity (based on nesting and branching)
    let cognitive = 0;
    this.nodes.forEach(node => {
      cognitive += node.inDegree * node.outDegree;
      cognitive += node.level * 2; // Nesting penalty
    });

    // Structural complexity (based on graph structure)
    const structural = Math.log2(nodeCount + 1) * Math.log2(edgeCount + 1);

    // Data flow complexity (based on edge weights and types)
    let dataFlow = 0;
    this.edges.forEach(edge => {
      dataFlow += edge.weight;
      if (edge.type === EdgeType.CONDITIONAL) dataFlow += 2;
      if (edge.type === EdgeType.PARALLEL) dataFlow += 1.5;
    });

    return {
      cyclomatic,
      cognitive,
      structural,
      dataFlow
    };
  }

  /**
   * Calculate node depth
   */
  private calculateDepth(task: BMadTask): number {
    if (!task.parentId) return 0;
    
    const parent = this.nodes.get(task.parentId);
    if (!parent) return 0;
    
    return parent.depth + 1;
  }

  /**
   * Export graph to JSON
   */
  toJSON(): any {
    return {
      id: this.id,
      metadata: this.metadata,
      graph: json.write(this.graph),
      nodes: Array.from(this.nodes.values()),
      edges: Array.from(this.edges.values()),
      statistics: this.getStatistics()
    };
  }

  /**
   * Import graph from JSON
   */
  static fromJSON(data: any): GraphManager {
    const manager = new GraphManager(data.metadata?.name, data.metadata);
    
    // Import graph structure
    manager.graph = json.read(data.graph);
    
    // Import nodes
    data.nodes.forEach((node: GraphNode) => {
      manager.nodes.set(node.id, node);
    });
    
    // Import edges
    data.edges.forEach((edge: GraphEdge) => {
      manager.edges.set(edge.id, edge);
    });
    
    return manager;
  }

  /**
   * Clear the graph
   */
  clear(): void {
    this.graph = new Graph({ directed: true, multigraph: false });
    this.nodes.clear();
    this.edges.clear();
    this.metadata.updatedAt = Date.now();
    this.emit(GraphEvent.GRAPH_CLEARED);
  }

  /**
   * Get graph as TaskGraph
   */
  getGraph(): TaskGraph {
    return {
      id: this.id,
      name: this.metadata.name || 'default',
      nodes: new Map(this.nodes),
      edges: new Map(this.edges),
      metadata: this.metadata,
      statistics: this.getStatistics()
    };
  }
}
