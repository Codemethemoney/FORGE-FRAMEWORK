/**
 * @fileoverview Critical path analysis for B-Mad task graphs
 * @module @forge/bmad-graph/algorithms
 */

import { Graph } from 'graphlib';
import { GraphNode, CriticalPath } from '../types';

/**
 * Critical Path Method (CPM) implementation
 */
export class CriticalPathAnalysis {
  private graph: Graph;
  private nodes: Map<string, GraphNode>;

  constructor(graph: Graph, nodes: Map<string, GraphNode>) {
    this.graph = graph;
    this.nodes = nodes;
  }

  /**
   * Calculate critical path using CPM
   */
  calculate(): CriticalPath {
    const { earliestStart, earliestFinish } = this.forwardPass();
    const { latestStart, latestFinish } = this.backwardPass(earliestFinish);
    const criticalPath = this.identifyCriticalPath(earliestStart, latestStart);
    
    return criticalPath;
  }

  /**
   * Forward pass - calculate earliest start and finish times
   */
  private forwardPass(): {
    earliestStart: Map<string, number>;
    earliestFinish: Map<string, number>;
  } {
    const earliestStart = new Map<string, number>();
    const earliestFinish = new Map<string, number>();
    const visited = new Set<string>();
    
    // Topological sort for processing order
    const sortedNodes = this.topologicalSort();
    
    sortedNodes.forEach(nodeId => {
      const node = this.nodes.get(nodeId);
      if (!node) return;
      
      const predecessors = this.graph.predecessors(nodeId) || [];
      
      if (predecessors.length === 0) {
        // Start nodes
        earliestStart.set(nodeId, 0);
        earliestFinish.set(nodeId, node.metadata.estimatedDuration || 0);
      } else {
        // Calculate earliest start as max of predecessor finish times
        const maxPredFinish = predecessors.reduce((max, predId) => {
          return Math.max(max, earliestFinish.get(predId) || 0);
        }, 0);
        
        earliestStart.set(nodeId, maxPredFinish);
        earliestFinish.set(nodeId, maxPredFinish + (node.metadata.estimatedDuration || 0));
      }
      
      visited.add(nodeId);
    });
    
    return { earliestStart, earliestFinish };
  }

  /**
   * Backward pass - calculate latest start and finish times
   */
  private backwardPass(earliestFinish: Map<string, number>): {
    latestStart: Map<string, number>;
    latestFinish: Map<string, number>;
  } {
    const latestStart = new Map<string, number>();
    const latestFinish = new Map<string, number>();
    const visited = new Set<string>();
    
    // Find project completion time
    const projectDuration = Math.max(...Array.from(earliestFinish.values()));
    
    // Process nodes in reverse topological order
    const sortedNodes = this.topologicalSort().reverse();
    
    sortedNodes.forEach(nodeId => {
      const node = this.nodes.get(nodeId);
      if (!node) return;
      
      const successors = this.graph.successors(nodeId) || [];
      
      if (successors.length === 0) {
        // End nodes
        latestFinish.set(nodeId, projectDuration);
        latestStart.set(nodeId, projectDuration - (node.metadata.estimatedDuration || 0));
      } else {
        // Calculate latest finish as min of successor start times
        const minSuccStart = successors.reduce((min, succId) => {
          return Math.min(min, latestStart.get(succId) || projectDuration);
        }, projectDuration);
        
        latestFinish.set(nodeId, minSuccStart);
        latestStart.set(nodeId, minSuccStart - (node.metadata.estimatedDuration || 0));
      }
      
      visited.add(nodeId);
    });
    
    return { latestStart, latestFinish };
  }

  /**
   * Identify critical path nodes and edges
   */
  private identifyCriticalPath(
    earliestStart: Map<string, number>,
    latestStart: Map<string, number>
  ): CriticalPath {
    const criticalNodes: string[] = [];
    const criticalEdges: string[] = [];
    const tolerance = 0.001; // Floating point comparison tolerance
    
    // Find nodes with zero slack (critical nodes)
    this.nodes.forEach((node, nodeId) => {
      const slack = (latestStart.get(nodeId) || 0) - (earliestStart.get(nodeId) || 0);
      
      if (Math.abs(slack) < tolerance) {
        criticalNodes.push(nodeId);
        node.metadata.criticalPath = true;
        node.metadata.slack = 0;
      } else {
        node.metadata.criticalPath = false;
        node.metadata.slack = slack;
      }
    });
    
    // Sort critical nodes by earliest start time
    criticalNodes.sort((a, b) => {
      return (earliestStart.get(a) || 0) - (earliestStart.get(b) || 0);
    });
    
    // Find critical edges (edges between critical nodes)
    for (let i = 0; i < criticalNodes.length; i++) {
      const currentNode = criticalNodes[i];
      const successors = this.graph.successors(currentNode) || [];
      
      successors.forEach(successor => {
        if (criticalNodes.includes(successor)) {
          // Check if this is a direct critical path edge
          const currentFinish = (earliestStart.get(currentNode) || 0) + 
                              (this.nodes.get(currentNode)?.metadata.estimatedDuration || 0);
          const successorStart = earliestStart.get(successor) || 0;
          
          if (Math.abs(currentFinish - successorStart) < tolerance) {
            criticalEdges.push(`${currentNode}->${successor}`);
          }
        }
      });
    }
    
    // Calculate total duration
    const projectDuration = Math.max(...Array.from(earliestStart.entries()).map(([nodeId, start]) => {
      const node = this.nodes.get(nodeId);
      return start + (node?.metadata.estimatedDuration || 0);
    }));
    
    return {
      nodes: criticalNodes,
      edges: criticalEdges,
      duration: projectDuration,
      slack: 0
    };
  }

  /**
   * Topological sort for processing order
   */
  private topologicalSort(): string[] {
    const inDegree = new Map<string, number>();
    const queue: string[] = [];
    const sorted: string[] = [];
    
    // Initialize in-degrees
    this.graph.nodes().forEach(node => {
      const predecessors = this.graph.predecessors(node) || [];
      inDegree.set(node, predecessors.length);
      
      if (predecessors.length === 0) {
        queue.push(node);
      }
    });
    
    // Process nodes with zero in-degree
    while (queue.length > 0) {
      const node = queue.shift()!;
      sorted.push(node);
      
      const successors = this.graph.successors(node) || [];
      successors.forEach(successor => {
        const degree = (inDegree.get(successor) || 1) - 1;
        inDegree.set(successor, degree);
        
        if (degree === 0) {
          queue.push(successor);
        }
      });
    }
    
    return sorted;
  }

  /**
   * Calculate float/slack for all activities
   */
  calculateFloat(): Map<string, {
    totalFloat: number;
    freeFloat: number;
    independentFloat: number;
  }> {
    const floatMap = new Map<string, {
      totalFloat: number;
      freeFloat: number;
      independentFloat: number;
    }>();
    
    const { earliestStart, earliestFinish } = this.forwardPass();
    const { latestStart, latestFinish } = this.backwardPass(earliestFinish);
    
    this.nodes.forEach((node, nodeId) => {
      const es = earliestStart.get(nodeId) || 0;
      const ef = earliestFinish.get(nodeId) || 0;
      const ls = latestStart.get(nodeId) || 0;
      const lf = latestFinish.get(nodeId) || 0;
      
      // Total float = LS - ES or LF - EF
      const totalFloat = ls - es;
      
      // Free float = min(ES of successors) - EF
      const successors = this.graph.successors(nodeId) || [];
      let freeFloat = 0;
      if (successors.length > 0) {
        const minSuccessorES = successors.reduce((min, succId) => {
          return Math.min(min, earliestStart.get(succId) || Infinity);
        }, Infinity);
        freeFloat = minSuccessorES - ef;
      }
      
      // Independent float = max(0, min(ES of successors) - max(LF of predecessors) - duration)
      const predecessors = this.graph.predecessors(nodeId) || [];
      let independentFloat = 0;
      if (successors.length > 0 && predecessors.length > 0) {
        const minSuccessorES = successors.reduce((min, succId) => {
          return Math.min(min, earliestStart.get(succId) || Infinity);
        }, Infinity);
        const maxPredecessorLF = predecessors.reduce((max, predId) => {
          return Math.max(max, latestFinish.get(predId) || 0);
        }, 0);
        independentFloat = Math.max(0, minSuccessorES - maxPredecessorLF - (node.metadata.estimatedDuration || 0));
      }
      
      floatMap.set(nodeId, {
        totalFloat,
        freeFloat,
        independentFloat
      });
    });
    
    return floatMap;
  }

  /**
   * Identify near-critical paths (paths with small slack)
   */
  findNearCriticalPaths(slackThreshold: number = 100): Array<{
    path: string[];
    slack: number;
    duration: number;
  }> {
    const nearCriticalPaths: Array<{
      path: string[];
      slack: number;
      duration: number;
    }> = [];
    
    const { earliestStart, earliestFinish } = this.forwardPass();
    const { latestStart } = this.backwardPass(earliestFinish);
    
    // Find all paths and their slacks
    const startNodes = this.graph.nodes().filter(node => {
      const predecessors = this.graph.predecessors(node) || [];
      return predecessors.length === 0;
    });
    
    const endNodes = this.graph.nodes().filter(node => {
      const successors = this.graph.successors(node) || [];
      return successors.length === 0;
    });
    
    startNodes.forEach(start => {
      endNodes.forEach(end => {
        const paths = this.findAllPaths(start, end);
        
        paths.forEach(path => {
          const pathSlack = this.calculatePathSlack(path, earliestStart, latestStart);
          const pathDuration = this.calculatePathDuration(path);
          
          if (pathSlack <= slackThreshold) {
            nearCriticalPaths.push({
              path,
              slack: pathSlack,
              duration: pathDuration
            });
          }
        });
      });
    });
    
    // Sort by slack (ascending)
    nearCriticalPaths.sort((a, b) => a.slack - b.slack);
    
    return nearCriticalPaths;
  }

  /**
   * Find all paths between two nodes
   */
  private findAllPaths(start: string, end: string): string[][] {
    const paths: string[][] = [];
    const currentPath: string[] = [];
    const visited = new Set<string>();
    
    const dfs = (node: string) => {
      visited.add(node);
      currentPath.push(node);
      
      if (node === end) {
        paths.push([...currentPath]);
      } else {
        const successors = this.graph.successors(node) || [];
        successors.forEach(successor => {
          if (!visited.has(successor)) {
            dfs(successor);
          }
        });
      }
      
      currentPath.pop();
      visited.delete(node);
    };
    
    dfs(start);
    return paths;
  }

  /**
   * Calculate slack for a path
   */
  private calculatePathSlack(
    path: string[],
    earliestStart: Map<string, number>,
    latestStart: Map<string, number>
  ): number {
    return path.reduce((minSlack, nodeId) => {
      const slack = (latestStart.get(nodeId) || 0) - (earliestStart.get(nodeId) || 0);
      return Math.min(minSlack, slack);
    }, Infinity);
  }

  /**
   * Calculate duration for a path
   */
  private calculatePathDuration(path: string[]): number {
    return path.reduce((total, nodeId) => {
      const node = this.nodes.get(nodeId);
      return total + (node?.metadata.estimatedDuration || 0);
    }, 0);
  }
}
