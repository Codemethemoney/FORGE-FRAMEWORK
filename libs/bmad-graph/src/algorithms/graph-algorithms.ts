/**
 * @fileoverview Advanced graph algorithms for B-Mad task graphs
 * @module @forge/bmad-graph/algorithms
 */

import { Graph, alg } from 'graphlib';
import {
  GraphNode,
  GraphEdge,
  TaskGraph,
  TraversalResult,
  TraversalOrder
} from '../types';

/**
 * Collection of graph algorithms
 */
export class GraphAlgorithms {
  /**
   * Perform breadth-first search
   */
  static bfs(
    graph: Graph,
    startNode: string,
    visitFn?: (nodeId: string, depth: number) => void
  ): TraversalResult {
    const visited = new Set<string>();
    const path: string[] = [];
    const queue: [string, number][] = [[startNode, 0]];

    while (queue.length > 0) {
      const [nodeId, depth] = queue.shift()!;
      
      if (visited.has(nodeId)) continue;
      
      visited.add(nodeId);
      path.push(nodeId);
      
      if (visitFn) {
        visitFn(nodeId, depth);
      }

      const neighbors = graph.successors(nodeId) || [];
      neighbors.forEach(neighbor => {
        if (!visited.has(neighbor)) {
          queue.push([neighbor, depth + 1]);
        }
      });
    }

    return {
      path,
      visited,
      order: TraversalOrder.BREADTH_FIRST
    };
  }

  /**
   * Perform depth-first search
   */
  static dfs(
    graph: Graph,
    startNode: string,
    visitFn?: (nodeId: string, depth: number) => void
  ): TraversalResult {
    const visited = new Set<string>();
    const path: string[] = [];
    const stack: [string, number][] = [[startNode, 0]];

    while (stack.length > 0) {
      const [nodeId, depth] = stack.pop()!;
      
      if (visited.has(nodeId)) continue;
      
      visited.add(nodeId);
      path.push(nodeId);
      
      if (visitFn) {
        visitFn(nodeId, depth);
      }

      const neighbors = graph.successors(nodeId) || [];
      neighbors.reverse().forEach(neighbor => {
        if (!visited.has(neighbor)) {
          stack.push([neighbor, depth + 1]);
        }
      });
    }

    return {
      path,
      visited,
      order: TraversalOrder.DEPTH_FIRST
    };
  }

  /**
   * Find shortest path using Dijkstra's algorithm
   */
  static dijkstra(
    graph: Graph,
    source: string,
    target: string,
    weightFn?: (edge: any) => number
  ): { path: string[]; distance: number } {
    const distances = new Map<string, number>();
    const previous = new Map<string, string | null>();
    const unvisited = new Set<string>(graph.nodes());

    // Initialize distances
    graph.nodes().forEach(node => {
      distances.set(node, node === source ? 0 : Infinity);
      previous.set(node, null);
    });

    while (unvisited.size > 0) {
      // Find unvisited node with minimum distance
      let current: string | null = null;
      let minDistance = Infinity;
      
      unvisited.forEach(node => {
        const dist = distances.get(node)!;
        if (dist < minDistance) {
          minDistance = dist;
          current = node;
        }
      });

      if (!current || minDistance === Infinity) break;
      if (current === target) break;

      unvisited.delete(current);

      // Update distances to neighbors
      const neighbors = graph.successors(current) || [];
      neighbors.forEach(neighbor => {
        if (!unvisited.has(neighbor)) return;

        const edge = graph.edge(current, neighbor);
        const weight = weightFn ? weightFn(edge) : 1;
        const altDistance = distances.get(current)! + weight;

        if (altDistance < distances.get(neighbor)!) {
          distances.set(neighbor, altDistance);
          previous.set(neighbor, current);
        }
      });
    }

    // Reconstruct path
    const path: string[] = [];
    let current: string | null = target;
    
    while (current !== null) {
      path.unshift(current);
      current = previous.get(current) || null;
    }

    return {
      path: path[0] === source ? path : [],
      distance: distances.get(target) || Infinity
    };
  }

  /**
   * Find all paths between two nodes
   */
  static findAllPaths(
    graph: Graph,
    source: string,
    target: string,
    maxDepth: number = 10
  ): string[][] {
    const allPaths: string[][] = [];
    const currentPath: string[] = [];
    const visited = new Set<string>();

    function dfsPath(node: string, depth: number): void {
      if (depth > maxDepth) return;
      
      visited.add(node);
      currentPath.push(node);

      if (node === target) {
        allPaths.push([...currentPath]);
      } else {
        const neighbors = graph.successors(node) || [];
        neighbors.forEach(neighbor => {
          if (!visited.has(neighbor)) {
            dfsPath(neighbor, depth + 1);
          }
        });
      }

      currentPath.pop();
      visited.delete(node);
    }

    dfsPath(source, 0);
    return allPaths;
  }

  /**
   * Calculate PageRank for nodes
   */
  static pageRank(
    graph: Graph,
    damping: number = 0.85,
    iterations: number = 100,
    tolerance: number = 0.0001
  ): Map<string, number> {
    const nodes = graph.nodes();
    const n = nodes.length;
    const ranks = new Map<string, number>();
    
    // Initialize ranks
    nodes.forEach(node => {
      ranks.set(node, 1 / n);
    });

    for (let iter = 0; iter < iterations; iter++) {
      const newRanks = new Map<string, number>();
      let maxDiff = 0;

      nodes.forEach(node => {
        const predecessors = graph.predecessors(node) || [];
        let rank = (1 - damping) / n;

        predecessors.forEach(pred => {
          const predSuccessors = graph.successors(pred) || [];
          const predOutDegree = predSuccessors.length;
          if (predOutDegree > 0) {
            rank += damping * (ranks.get(pred)! / predOutDegree);
          }
        });

        newRanks.set(node, rank);
        maxDiff = Math.max(maxDiff, Math.abs(rank - ranks.get(node)!));
      });

      // Check convergence
      if (maxDiff < tolerance) {
        return newRanks;
      }

      // Update ranks
      newRanks.forEach((rank, node) => {
        ranks.set(node, rank);
      });
    }

    return ranks;
  }

  /**
   * Find minimum spanning tree using Kruskal's algorithm
   */
  static minimumSpanningTree(
    graph: Graph,
    weightFn?: (edge: any) => number
  ): { edges: Array<{ source: string; target: string; weight: number }>; totalWeight: number } {
    // Get all edges with weights
    const edges: Array<{ source: string; target: string; weight: number }> = [];
    
    graph.edges().forEach(e => {
      const edge = graph.edge(e);
      edges.push({
        source: e.v,
        target: e.w,
        weight: weightFn ? weightFn(edge) : 1
      });
    });

    // Sort edges by weight
    edges.sort((a, b) => a.weight - b.weight);

    // Union-Find data structure
    const parent = new Map<string, string>();
    const rank = new Map<string, number>();

    function find(node: string): string {
      if (!parent.has(node)) {
        parent.set(node, node);
        rank.set(node, 0);
      }
      
      if (parent.get(node) !== node) {
        parent.set(node, find(parent.get(node)!));
      }
      
      return parent.get(node)!;
    }

    function union(node1: string, node2: string): boolean {
      const root1 = find(node1);
      const root2 = find(node2);
      
      if (root1 === root2) return false;

      const rank1 = rank.get(root1)!;
      const rank2 = rank.get(root2)!;

      if (rank1 < rank2) {
        parent.set(root1, root2);
      } else if (rank1 > rank2) {
        parent.set(root2, root1);
      } else {
        parent.set(root2, root1);
        rank.set(root1, rank1 + 1);
      }

      return true;
    }

    // Build MST
    const mst: Array<{ source: string; target: string; weight: number }> = [];
    let totalWeight = 0;

    edges.forEach(edge => {
      if (union(edge.source, edge.target)) {
        mst.push(edge);
        totalWeight += edge.weight;
      }
    });

    return { edges: mst, totalWeight };
  }

  /**
   * Find maximum flow using Ford-Fulkerson algorithm
   */
  static maxFlow(
    graph: Graph,
    source: string,
    sink: string,
    capacityFn?: (edge: any) => number
  ): number {
    // Create residual graph
    const residual = new Graph({ directed: true });
    
    // Copy nodes
    graph.nodes().forEach(node => {
      residual.setNode(node);
    });

    // Copy edges with capacities
    graph.edges().forEach(e => {
      const edge = graph.edge(e);
      const capacity = capacityFn ? capacityFn(edge) : 1;
      residual.setEdge(e.v, e.w, { capacity, flow: 0 });
      residual.setEdge(e.w, e.v, { capacity: 0, flow: 0 }); // Reverse edge
    });

    let maxFlow = 0;

    // Find augmenting paths using BFS
    function findAugmentingPath(): { path: string[]; minCapacity: number } | null {
      const parent = new Map<string, string>();
      const visited = new Set<string>();
      const queue: string[] = [source];
      visited.add(source);

      while (queue.length > 0) {
        const current = queue.shift()!;

        if (current === sink) {
          // Reconstruct path
          const path: string[] = [];
          let node = sink;
          let minCapacity = Infinity;

          while (node !== source) {
            const prev = parent.get(node)!;
            path.unshift(node);
            
            const edge = residual.edge(prev, node);
            minCapacity = Math.min(minCapacity, edge.capacity - edge.flow);
            
            node = prev;
          }
          path.unshift(source);

          return { path, minCapacity };
        }

        const neighbors = residual.successors(current) || [];
        neighbors.forEach(neighbor => {
          if (!visited.has(neighbor)) {
            const edge = residual.edge(current, neighbor);
            if (edge.capacity - edge.flow > 0) {
              visited.add(neighbor);
              parent.set(neighbor, current);
              queue.push(neighbor);
            }
          }
        });
      }

      return null;
    }

    // Find augmenting paths and update flow
    let augmentingPath = findAugmentingPath();
    
    while (augmentingPath) {
      const { path, minCapacity } = augmentingPath;
      maxFlow += minCapacity;

      // Update residual graph
      for (let i = 0; i < path.length - 1; i++) {
        const u = path[i];
        const v = path[i + 1];
        
        const forwardEdge = residual.edge(u, v);
        forwardEdge.flow += minCapacity;
        
        const backwardEdge = residual.edge(v, u);
        backwardEdge.flow -= minCapacity;
        backwardEdge.capacity += minCapacity;
      }

      augmentingPath = findAugmentingPath();
    }

    return maxFlow;
  }

  /**
   * Detect strongly connected components using Kosaraju's algorithm
   */
  static stronglyConnectedComponents(graph: Graph): string[][] {
    const nodes = graph.nodes();
    const visited = new Set<string>();
    const stack: string[] = [];

    // First DFS to fill stack
    function dfs1(node: string): void {
      visited.add(node);
      const neighbors = graph.successors(node) || [];
      neighbors.forEach(neighbor => {
        if (!visited.has(neighbor)) {
          dfs1(neighbor);
        }
      });
      stack.push(node);
    }

    // Perform first DFS on all nodes
    nodes.forEach(node => {
      if (!visited.has(node)) {
        dfs1(node);
      }
    });

    // Create transposed graph
    const transposed = new Graph({ directed: true });
    nodes.forEach(node => transposed.setNode(node));
    graph.edges().forEach(e => {
      transposed.setEdge(e.w, e.v, graph.edge(e));
    });

    // Second DFS on transposed graph
    visited.clear();
    const components: string[][] = [];

    function dfs2(node: string, component: string[]): void {
      visited.add(node);
      component.push(node);
      const neighbors = transposed.successors(node) || [];
      neighbors.forEach(neighbor => {
        if (!visited.has(neighbor)) {
          dfs2(neighbor, component);
        }
      });
    }

    // Process nodes in reverse finish order
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (!visited.has(node)) {
        const component: string[] = [];
        dfs2(node, component);
        components.push(component);
      }
    }

    return components;
  }

  /**
   * Find articulation points (cut vertices)
   */
  static findArticulationPoints(graph: Graph): Set<string> {
    const articulationPoints = new Set<string>();
    const visited = new Set<string>();
    const discovery = new Map<string, number>();
    const low = new Map<string, number>();
    const parent = new Map<string, string | null>();
    let time = 0;

    function dfs(node: string): void {
      let children = 0;
      visited.add(node);
      discovery.set(node, time);
      low.set(node, time);
      time++;

      const neighbors = graph.successors(node) || [];
      neighbors.forEach(neighbor => {
        if (!visited.has(neighbor)) {
          children++;
          parent.set(neighbor, node);
          dfs(neighbor);

          low.set(node, Math.min(low.get(node)!, low.get(neighbor)!));

          // Check articulation point conditions
          const parentNode = parent.get(node);
          if (parentNode === null && children > 1) {
            articulationPoints.add(node);
          }
          if (parentNode !== null && low.get(neighbor)! >= discovery.get(node)!) {
            articulationPoints.add(node);
          }
        } else if (neighbor !== parent.get(node)) {
          low.set(node, Math.min(low.get(node)!, discovery.get(neighbor)!));
        }
      });
    }

    // Run DFS from all unvisited nodes
    graph.nodes().forEach(node => {
      if (!visited.has(node)) {
        parent.set(node, null);
        dfs(node);
      }
    });

    return articulationPoints;
  }

  /**
   * Find bridges (cut edges)
   */
  static findBridges(graph: Graph): Array<{ source: string; target: string }> {
    const bridges: Array<{ source: string; target: string }> = [];
    const visited = new Set<string>();
    const discovery = new Map<string, number>();
    const low = new Map<string, number>();
    const parent = new Map<string, string | null>();
    let time = 0;

    function dfs(node: string): void {
      visited.add(node);
      discovery.set(node, time);
      low.set(node, time);
      time++;

      const neighbors = graph.successors(node) || [];
      neighbors.forEach(neighbor => {
        if (!visited.has(neighbor)) {
          parent.set(neighbor, node);
          dfs(neighbor);

          low.set(node, Math.min(low.get(node)!, low.get(neighbor)!));

          // Check bridge condition
          if (low.get(neighbor)! > discovery.get(node)!) {
            bridges.push({ source: node, target: neighbor });
          }
        } else if (neighbor !== parent.get(node)) {
          low.set(node, Math.min(low.get(node)!, discovery.get(neighbor)!));
        }
      });
    }

    // Run DFS from all unvisited nodes
    graph.nodes().forEach(node => {
      if (!visited.has(node)) {
        parent.set(node, null);
        dfs(node);
      }
    });

    return bridges;
  }
}
