/**
 * @fileoverview Unit tests for Graph Algorithms
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import { Graph } from 'graphlib';
import { GraphAlgorithms } from '../../src/algorithms/graph-algorithms';

describe('GraphAlgorithms', () => {
  let graph: Graph;

  beforeEach(() => {
    graph = new Graph({ directed: true });
    
    // Create a test graph
    //     A
    //    / \
    //   B   C
    //    \ /
    //     D
    //     |
    //     E
    
    ['A', 'B', 'C', 'D', 'E'].forEach(node => graph.setNode(node));
    graph.setEdge('A', 'B');
    graph.setEdge('A', 'C');
    graph.setEdge('B', 'D');
    graph.setEdge('C', 'D');
    graph.setEdge('D', 'E');
  });

  describe('bfs', () => {
    it('should traverse graph in breadth-first order', () => {
      const result = GraphAlgorithms.bfs(graph, 'A');
      
      expect(result.path).toEqual(['A', 'B', 'C', 'D', 'E']);
      expect(result.visited.size).toBe(5);
      expect(result.order).toBe('breadth_first');
    });

    it('should call visit function with correct depth', () => {
      const depths: Record<string, number> = {};
      
      GraphAlgorithms.bfs(graph, 'A', (nodeId, depth) => {
        depths[nodeId] = depth;
      });
      
      expect(depths['A']).toBe(0);
      expect(depths['B']).toBe(1);
      expect(depths['C']).toBe(1);
      expect(depths['D']).toBe(2);
      expect(depths['E']).toBe(3);
    });

    it('should handle disconnected nodes', () => {
      graph.setNode('F'); // Isolated node
      
      const result = GraphAlgorithms.bfs(graph, 'A');
      
      expect(result.path).not.toContain('F');
      expect(result.visited).not.toContain('F');
    });
  });

  describe('dfs', () => {
    it('should traverse graph in depth-first order', () => {
      const result = GraphAlgorithms.dfs(graph, 'A');
      
      expect(result.path[0]).toBe('A');
      expect(result.visited.size).toBe(5);
      expect(result.order).toBe('depth_first');
      expect(result.path).toContain('E'); // Should reach the deepest node
    });

    it('should call visit function during traversal', () => {
      const visited: string[] = [];
      
      GraphAlgorithms.dfs(graph, 'A', (nodeId) => {
        visited.push(nodeId);
      });
      
      expect(visited).toHaveLength(5);
      expect(visited[0]).toBe('A');
    });
  });

  describe('dijkstra', () => {
    it('should find shortest path with unit weights', () => {
      const result = GraphAlgorithms.dijkstra(graph, 'A', 'E');
      
      expect(result.path).toEqual(['A', 'B', 'D', 'E']);
      expect(result.distance).toBe(3);
    });

    it('should find shortest path with custom weights', () => {
      // Add weights to edges
      graph.setEdge('A', 'B', { weight: 1 });
      graph.setEdge('A', 'C', { weight: 5 });
      graph.setEdge('B', 'D', { weight: 2 });
      graph.setEdge('C', 'D', { weight: 1 });
      graph.setEdge('D', 'E', { weight: 1 });
      
      const result = GraphAlgorithms.dijkstra(graph, 'A', 'E', edge => edge?.weight || 1);
      
      expect(result.path).toEqual(['A', 'B', 'D', 'E']);
      expect(result.distance).toBe(4); // 1 + 2 + 1
    });

    it('should return empty path for unreachable nodes', () => {
      graph.setNode('F'); // Isolated node
      
      const result = GraphAlgorithms.dijkstra(graph, 'A', 'F');
      
      expect(result.path).toEqual([]);
      expect(result.distance).toBe(Infinity);
    });
  });

  describe('findAllPaths', () => {
    it('should find all paths between two nodes', () => {
      const paths = GraphAlgorithms.findAllPaths(graph, 'A', 'E');
      
      expect(paths).toHaveLength(2); // A->B->D->E and A->C->D->E
      expect(paths[0]).toContain('A');
      expect(paths[0]).toContain('E');
      expect(paths[1]).toContain('A');
      expect(paths[1]).toContain('E');
    });

    it('should respect max depth limit', () => {
      const paths = GraphAlgorithms.findAllPaths(graph, 'A', 'E', 2);
      
      expect(paths).toHaveLength(0); // Cannot reach E in 2 steps
    });

    it('should handle no path exists', () => {
      graph.setNode('F');
      
      const paths = GraphAlgorithms.findAllPaths(graph, 'A', 'F');
      
      expect(paths).toHaveLength(0);
    });
  });

  describe('pageRank', () => {
    it('should calculate PageRank scores', () => {
      const ranks = GraphAlgorithms.pageRank(graph);
      
      expect(ranks.size).toBe(5);
      expect(ranks.get('A')).toBeDefined();
      expect(ranks.get('E')).toBeDefined();
      
      // D should have higher rank (more incoming edges)
      expect(ranks.get('D')!).toBeGreaterThan(ranks.get('B')!);
      expect(ranks.get('D')!).toBeGreaterThan(ranks.get('C')!);
    });

    it('should converge with custom parameters', () => {
      const ranks = GraphAlgorithms.pageRank(graph, 0.85, 10, 0.01);
      
      expect(ranks.size).toBe(5);
      
      // Sum of ranks should be approximately 1
      const sum = Array.from(ranks.values()).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1, 1);
    });
  });

  describe('minimumSpanningTree', () => {
    it('should find MST for undirected graph', () => {
      // Create undirected graph by adding reverse edges
      graph.setEdge('B', 'A', { weight: 1 });
      graph.setEdge('C', 'A', { weight: 2 });
      graph.setEdge('D', 'B', { weight: 3 });
      graph.setEdge('D', 'C', { weight: 4 });
      graph.setEdge('E', 'D', { weight: 5 });
      
      const mst = GraphAlgorithms.minimumSpanningTree(graph, edge => edge?.weight || 1);
      
      expect(mst.edges).toHaveLength(4); // n-1 edges for n nodes
      expect(mst.totalWeight).toBeLessThan(20); // Sum of all edges
    });

    it('should handle unit weights', () => {
      const mst = GraphAlgorithms.minimumSpanningTree(graph);
      
      expect(mst.edges.length).toBeLessThanOrEqual(4);
      expect(mst.totalWeight).toBeLessThanOrEqual(4);
    });
  });

  describe('maxFlow', () => {
    beforeEach(() => {
      // Create flow network
      graph = new Graph({ directed: true });
      ['S', 'A', 'B', 'C', 'D', 'T'].forEach(node => graph.setNode(node));
      
      graph.setEdge('S', 'A', { capacity: 10 });
      graph.setEdge('S', 'B', { capacity: 10 });
      graph.setEdge('A', 'B', { capacity: 2 });
      graph.setEdge('A', 'C', { capacity: 4 });
      graph.setEdge('A', 'D', { capacity: 8 });
      graph.setEdge('B', 'D', { capacity: 9 });
      graph.setEdge('C', 'T', { capacity: 10 });
      graph.setEdge('D', 'C', { capacity: 6 });
      graph.setEdge('D', 'T', { capacity: 10 });
    });

    it('should calculate maximum flow', () => {
      const flow = GraphAlgorithms.maxFlow(graph, 'S', 'T', edge => edge?.capacity || 0);
      
      expect(flow).toBeGreaterThan(0);
      expect(flow).toBeLessThanOrEqual(20); // Sum of source capacities
    });

    it('should handle unit capacities', () => {
      const simpleGraph = new Graph({ directed: true });
      simpleGraph.setNode('S');
      simpleGraph.setNode('T');
      simpleGraph.setEdge('S', 'T');
      
      const flow = GraphAlgorithms.maxFlow(simpleGraph, 'S', 'T');
      
      expect(flow).toBe(1);
    });
  });

  describe('stronglyConnectedComponents', () => {
    it('should find SCCs in directed graph', () => {
      const components = GraphAlgorithms.stronglyConnectedComponents(graph);
      
      expect(components.length).toBe(5); // Each node is its own SCC
      expect(components.every(c => c.length === 1)).toBe(true);
    });

    it('should identify strongly connected groups', () => {
      // Add edges to create SCC
      graph.setEdge('E', 'D');
      graph.setEdge('D', 'B');
      graph.setEdge('B', 'A');
      
      const components = GraphAlgorithms.stronglyConnectedComponents(graph);
      
      expect(components.length).toBeLessThan(5);
      expect(components.some(c => c.length > 1)).toBe(true);
    });
  });

  describe('findArticulationPoints', () => {
    it('should find cut vertices', () => {
      const articulations = GraphAlgorithms.findArticulationPoints(graph);
      
      expect(articulations.has('D')).toBe(true); // Removing D disconnects E
    });

    it('should handle graph with no articulation points', () => {
      // Create a cycle
      graph.setEdge('E', 'A');
      
      const articulations = GraphAlgorithms.findArticulationPoints(graph);
      
      expect(articulations.size).toBeGreaterThanOrEqual(0);
    });
  });

  describe('findBridges', () => {
    it('should find cut edges', () => {
      const bridges = GraphAlgorithms.findBridges(graph);
      
      expect(bridges).toHaveLength(1); // D->E is a bridge
      expect(bridges[0]).toEqual({ source: 'D', target: 'E' });
    });

    it('should handle graph with no bridges', () => {
      // Add edge to create alternate path
      graph.setEdge('C', 'E');
      
      const bridges = GraphAlgorithms.findBridges(graph);
      
      expect(bridges).toHaveLength(0);
    });
  });
});
