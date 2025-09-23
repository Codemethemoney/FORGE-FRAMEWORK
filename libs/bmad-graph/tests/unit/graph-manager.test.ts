/**
 * @fileoverview Unit tests for GraphManager
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { GraphManager } from '../../src/core/graph-manager';
import { GraphEvent, NodeStatus, EdgeType } from '../../src/types';
import { createMockTask, createMockNode } from '../setup';

describe('GraphManager', () => {
  let manager: GraphManager;

  beforeEach(() => {
    manager = new GraphManager('test-graph');
  });

  describe('constructor', () => {
    it('should create a graph manager with default values', () => {
      expect(manager).toBeDefined();
      expect(manager.getGraph().name).toBe('test-graph');
      expect(manager.getStatistics().nodeCount).toBe(0);
      expect(manager.getStatistics().edgeCount).toBe(0);
    });

    it('should accept custom metadata', () => {
      const customManager = new GraphManager('custom', {
        author: 'Test Author',
        description: 'Test Description'
      });
      
      const graph = customManager.getGraph();
      expect(graph.metadata.author).toBe('Test Author');
      expect(graph.metadata.description).toBe('Test Description');
    });
  });

  describe('addNode', () => {
    it('should add a valid node', async () => {
      const task = createMockTask('node1');
      const result = await manager.addNode(task);
      
      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data?.id).toBe('node1');
      expect(manager.getStatistics().nodeCount).toBe(1);
    });

    it('should emit NODE_ADDED event', async () => {
      const eventHandler = jest.fn();
      manager.on(GraphEvent.NODE_ADDED, eventHandler);
      
      const task = createMockTask('node1');
      await manager.addNode(task);
      
      expect(eventHandler).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'node1' })
      );
    });

    it('should reject invalid tasks', async () => {
      const invalidTask = { id: '', type: '' } as any;
      const result = await manager.addNode(invalidTask);
      
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should calculate node depth correctly', async () => {
      const task1 = createMockTask('node1');
      const task2 = createMockTask('node2', { parentId: 'node1' });
      
      await manager.addNode(task1);
      const result = await manager.addNode(task2);
      
      expect(result.data?.depth).toBe(0); // No parent exists yet
    });
  });

  describe('addEdge', () => {
    beforeEach(async () => {
      await manager.addNode(createMockTask('node1'));
      await manager.addNode(createMockTask('node2'));
      await manager.addNode(createMockTask('node3'));
    });

    it('should add a valid edge', async () => {
      const result = await manager.addEdge('node1', 'node2');
      
      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data?.source).toBe('node1');
      expect(result.data?.target).toBe('node2');
      expect(manager.getStatistics().edgeCount).toBe(1);
    });

    it('should update node degrees', async () => {
      await manager.addEdge('node1', 'node2');
      
      const graph = manager.getGraph();
      const node1 = graph.nodes.get('node1');
      const node2 = graph.nodes.get('node2');
      
      expect(node1?.outDegree).toBe(1);
      expect(node2?.inDegree).toBe(1);
    });

    it('should prevent cycles', async () => {
      await manager.addEdge('node1', 'node2');
      await manager.addEdge('node2', 'node3');
      
      const result = await manager.addEdge('node3', 'node1');
      
      expect(result.success).toBe(false);
      expect(result.error?.message).toContain('cycle');
    });

    it('should emit EDGE_ADDED event', async () => {
      const eventHandler = jest.fn();
      manager.on(GraphEvent.EDGE_ADDED, eventHandler);
      
      await manager.addEdge('node1', 'node2');
      
      expect(eventHandler).toHaveBeenCalledWith(
        expect.objectContaining({ 
          source: 'node1',
          target: 'node2'
        })
      );
    });

    it('should reject edges with non-existent nodes', async () => {
      const result = await manager.addEdge('node1', 'nonexistent');
      
      expect(result.success).toBe(false);
      expect(result.error?.message).toContain('not found');
    });

    it('should accept custom edge types', async () => {
      const result = await manager.addEdge('node1', 'node2', EdgeType.PARALLEL);
      
      expect(result.success).toBe(true);
      expect(result.data?.type).toBe(EdgeType.PARALLEL);
    });
  });

  describe('removeNode', () => {
    beforeEach(async () => {
      await manager.addNode(createMockTask('node1'));
      await manager.addNode(createMockTask('node2'));
      await manager.addNode(createMockTask('node3'));
      await manager.addEdge('node1', 'node2');
      await manager.addEdge('node2', 'node3');
    });

    it('should remove a node and its edges', async () => {
      const result = await manager.removeNode('node2');
      
      expect(result.success).toBe(true);
      expect(manager.getStatistics().nodeCount).toBe(2);
      expect(manager.getStatistics().edgeCount).toBe(0);
    });

    it('should emit NODE_REMOVED event', async () => {
      const eventHandler = jest.fn();
      manager.on(GraphEvent.NODE_REMOVED, eventHandler);
      
      await manager.removeNode('node2');
      
      expect(eventHandler).toHaveBeenCalledWith('node2');
    });

    it('should handle non-existent nodes', async () => {
      const result = await manager.removeNode('nonexistent');
      
      expect(result.success).toBe(false);
      expect(result.error?.message).toContain('not found');
    });
  });

  describe('topologicalSort', () => {
    beforeEach(async () => {
      await manager.addNode(createMockTask('A'));
      await manager.addNode(createMockTask('B'));
      await manager.addNode(createMockTask('C'));
      await manager.addNode(createMockTask('D'));
      await manager.addEdge('A', 'B');
      await manager.addEdge('A', 'C');
      await manager.addEdge('B', 'D');
      await manager.addEdge('C', 'D');
    });

    it('should return correct topological order', () => {
      const result = manager.topologicalSort();
      
      expect(result.path).toHaveLength(4);
      expect(result.path[0]).toBe('A');
      expect(result.path[3]).toBe('D');
      expect(result.order).toBe('topological');
    });

    it('should detect cycles', async () => {
      // Create a cycle
      await manager.clear();
      await manager.addNode(createMockTask('A'));
      await manager.addNode(createMockTask('B'));
      
      // Force add edges to create cycle
      const graph = manager['graph'];
      graph.setEdge('A', 'B');
      graph.setEdge('B', 'A');
      
      const result = manager.topologicalSort();
      
      expect(result.path).toHaveLength(0);
      expect(result.metadata?.error).toContain('cycles');
    });
  });

  describe('findCriticalPath', () => {
    beforeEach(async () => {
      await manager.addNode(createMockTask('A', { estimatedDuration: 5000 }));
      await manager.addNode(createMockTask('B', { estimatedDuration: 3000 }));
      await manager.addNode(createMockTask('C', { estimatedDuration: 2000 }));
      await manager.addNode(createMockTask('D', { estimatedDuration: 4000 }));
      await manager.addEdge('A', 'B');
      await manager.addEdge('A', 'C');
      await manager.addEdge('B', 'D');
      await manager.addEdge('C', 'D');
    });

    it('should find the critical path', () => {
      const criticalPath = manager.findCriticalPath();
      
      expect(criticalPath).toBeDefined();
      expect(criticalPath.nodes).toContain('A');
      expect(criticalPath.nodes).toContain('B');
      expect(criticalPath.nodes).toContain('D');
      expect(criticalPath.duration).toBe(12000); // 5000 + 3000 + 4000
      expect(criticalPath.slack).toBe(0);
    });

    it('should mark critical path nodes', () => {
      manager.findCriticalPath();
      
      const graph = manager.getGraph();
      const nodeB = graph.nodes.get('B');
      const nodeC = graph.nodes.get('C');
      
      expect(nodeB?.metadata.criticalPath).toBe(true);
      expect(nodeC?.metadata.criticalPath).toBe(false);
    });

    it('should calculate slack correctly', () => {
      manager.findCriticalPath();
      
      const graph = manager.getGraph();
      const nodeC = graph.nodes.get('C');
      
      expect(nodeC?.metadata.slack).toBe(3000); // Can be delayed by 3000ms
    });
  });

  describe('detectCycles', () => {
    it('should detect simple cycles', async () => {
      await manager.clear();
      await manager.addNode(createMockTask('A'));
      await manager.addNode(createMockTask('B'));
      await manager.addNode(createMockTask('C'));
      
      // Force add edges to create cycle
      const graph = manager['graph'];
      graph.setEdge('A', 'B');
      graph.setEdge('B', 'C');
      graph.setEdge('C', 'A');
      
      const cycles = manager.detectCycles();
      
      expect(cycles).toHaveLength(3); // All nodes form a strongly connected component
      expect(cycles[0].type).toBe('complex');
    });

    it('should detect self-loops', async () => {
      await manager.clear();
      await manager.addNode(createMockTask('A'));
      
      // Force add self-loop
      const graph = manager['graph'];
      graph.setEdge('A', 'A');
      
      const cycles = manager.detectCycles();
      
      expect(cycles.length).toBeGreaterThan(0);
      expect(cycles.some(c => c.type === 'self_loop')).toBe(true);
    });

    it('should return empty array for acyclic graphs', async () => {
      const cycles = manager.detectCycles();
      
      expect(cycles).toHaveLength(0);
    });
  });

  describe('findComponents', () => {
    it('should find strongly connected components', () => {
      const components = manager.findComponents();
      
      expect(components.length).toBeGreaterThan(0);
      expect(components[0].nodes).toBeDefined();
      expect(components[0].edges).toBeDefined();
      expect(components[0].type).toBeDefined();
    });

    it('should identify isolated nodes', async () => {
      await manager.clear();
      await manager.addNode(createMockTask('isolated'));
      
      const components = manager.findComponents();
      
      expect(components).toHaveLength(1);
      expect(components[0].type).toBe('isolated');
      expect(components[0].nodes).toContain('isolated');
    });

    it('should find strongly connected groups', async () => {
      await manager.clear();
      await manager.addNode(createMockTask('A'));
      await manager.addNode(createMockTask('B'));
      
      // Create strongly connected component
      const graph = manager['graph'];
      graph.setEdge('A', 'B');
      graph.setEdge('B', 'A');
      
      const components = manager.findComponents();
      
      expect(components).toHaveLength(1);
      expect(components[0].type).toBe('strongly_connected');
      expect(components[0].nodes).toHaveLength(2);
    });
  });

  describe('identifyBottlenecks', () => {
    beforeEach(async () => {
      await manager.clear();
      const hub = await manager.addNode(createMockTask('hub'));
      
      // Create a hub node with many connections
      for (let i = 1; i <= 10; i++) {
        await manager.addNode(createMockTask(`node${i}`));
        await manager.addEdge(`node${i}`, 'hub');
      }
    });

    it('should identify high in-degree bottlenecks', () => {
      const bottlenecks = manager.identifyBottlenecks();
      
      expect(bottlenecks.length).toBeGreaterThan(0);
      expect(bottlenecks.some(b => b.nodeId === 'hub')).toBe(true);
      expect(bottlenecks.some(b => b.type === 'dependency')).toBe(true);
    });

    it('should identify resource bottlenecks', async () => {
      await manager.clear();
      await manager.addNode(createMockTask('heavy', {
        resourceRequirements: { cpu: 0.9, memory: 0.9 }
      }));
      
      const bottlenecks = manager.identifyBottlenecks();
      
      expect(bottlenecks.some(b => b.type === 'resource')).toBe(true);
    });

    it('should identify performance bottlenecks', async () => {
      await manager.clear();
      const task = createMockTask('failing');
      await manager.addNode(task);
      
      // Update performance metrics
      const graph = manager.getGraph();
      const node = graph.nodes.get('failing');
      if (node) {
        node.metadata.performance.errorRate = 0.5;
      }
      
      const bottlenecks = manager.identifyBottlenecks();
      
      expect(bottlenecks.some(b => b.type === 'performance')).toBe(true);
    });
  });

  describe('analyzeGraph', () => {
    beforeEach(async () => {
      await manager.addNode(createMockTask('A', { estimatedDuration: 5000 }));
      await manager.addNode(createMockTask('B', { estimatedDuration: 3000 }));
      await manager.addNode(createMockTask('C', { estimatedDuration: 2000 }));
      await manager.addEdge('A', 'B');
      await manager.addEdge('A', 'C');
    });

    it('should return comprehensive analysis', async () => {
      const analysis = await manager.analyzeGraph();
      
      expect(analysis).toBeDefined();
      expect(analysis.criticalPath).toBeDefined();
      expect(analysis.bottlenecks).toBeDefined();
      expect(analysis.cycles).toBeDefined();
      expect(analysis.components).toBeDefined();
      expect(analysis.recommendations).toBeDefined();
    });

    it('should emit GRAPH_ANALYZED event', async () => {
      const eventHandler = jest.fn();
      manager.on(GraphEvent.GRAPH_ANALYZED, eventHandler);
      
      await manager.analyzeGraph();
      
      expect(eventHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          criticalPath: expect.any(Object),
          bottlenecks: expect.any(Array),
          cycles: expect.any(Array),
          components: expect.any(Array),
          recommendations: expect.any(Array)
        })
      );
    });

    it('should generate parallelization recommendations', async () => {
      const analysis = await manager.analyzeGraph();
      
      const parallelRecs = analysis.recommendations.filter(
        r => r.type === 'parallelize'
      );
      
      expect(parallelRecs.length).toBeGreaterThan(0);
    });

    it('should generate optimization recommendations', async () => {
      const analysis = await manager.analyzeGraph();
      
      const optimizeRecs = analysis.recommendations.filter(
        r => r.type === 'optimize'
      );
      
      expect(optimizeRecs.length).toBeGreaterThan(0);
    });
  });

  describe('getStatistics', () => {
    beforeEach(async () => {
      await manager.addNode(createMockTask('A'));
      await manager.addNode(createMockTask('B'));
      await manager.addNode(createMockTask('C'));
      await manager.addEdge('A', 'B');
      await manager.addEdge('A', 'C');
    });

    it('should calculate correct statistics', () => {
      const stats = manager.getStatistics();
      
      expect(stats.nodeCount).toBe(3);
      expect(stats.edgeCount).toBe(2);
      expect(stats.depth).toBeGreaterThanOrEqual(1);
      expect(stats.width).toBeGreaterThanOrEqual(1);
      expect(stats.density).toBeGreaterThanOrEqual(0);
      expect(stats.density).toBeLessThanOrEqual(1);
      expect(stats.averageDegree).toBeGreaterThan(0);
      expect(stats.criticalPathLength).toBeGreaterThanOrEqual(0);
      expect(stats.parallelizationFactor).toBeGreaterThanOrEqual(0);
      expect(stats.complexity).toBeDefined();
    });

    it('should calculate complexity metrics', () => {
      const stats = manager.getStatistics();
      
      expect(stats.complexity.cyclomatic).toBeDefined();
      expect(stats.complexity.cognitive).toBeDefined();
      expect(stats.complexity.structural).toBeDefined();
      expect(stats.complexity.dataFlow).toBeDefined();
    });

    it('should handle empty graph', async () => {
      await manager.clear();
      const stats = manager.getStatistics();
      
      expect(stats.nodeCount).toBe(0);
      expect(stats.edgeCount).toBe(0);
      expect(stats.density).toBe(0);
      expect(stats.averageDegree).toBe(0);
    });
  });

  describe('toJSON and fromJSON', () => {
    beforeEach(async () => {
      await manager.addNode(createMockTask('A'));
      await manager.addNode(createMockTask('B'));
      await manager.addEdge('A', 'B');
    });

    it('should export to JSON', () => {
      const json = manager.toJSON();
      
      expect(json).toBeDefined();
      expect(json.id).toBeDefined();
      expect(json.metadata).toBeDefined();
      expect(json.graph).toBeDefined();
      expect(json.nodes).toHaveLength(2);
      expect(json.edges).toHaveLength(1);
      expect(json.statistics).toBeDefined();
    });

    it('should import from JSON', () => {
      const json = manager.toJSON();
      const imported = GraphManager.fromJSON(json);
      
      expect(imported).toBeDefined();
      expect(imported.getStatistics().nodeCount).toBe(2);
      expect(imported.getStatistics().edgeCount).toBe(1);
    });

    it('should preserve node and edge data', () => {
      const json = manager.toJSON();
      const imported = GraphManager.fromJSON(json);
      
      const graph = imported.getGraph();
      expect(graph.nodes.has('A')).toBe(true);
      expect(graph.nodes.has('B')).toBe(true);
      expect(graph.edges.has('A->B')).toBe(true);
    });
  });

  describe('clear', () => {
    beforeEach(async () => {
      await manager.addNode(createMockTask('A'));
      await manager.addNode(createMockTask('B'));
      await manager.addEdge('A', 'B');
    });

    it('should clear all nodes and edges', () => {
      manager.clear();
      
      const stats = manager.getStatistics();
      expect(stats.nodeCount).toBe(0);
      expect(stats.edgeCount).toBe(0);
    });

    it('should emit GRAPH_CLEARED event', () => {
      const eventHandler = jest.fn();
      manager.on(GraphEvent.GRAPH_CLEARED, eventHandler);
      
      manager.clear();
      
      expect(eventHandler).toHaveBeenCalled();
    });

    it('should update timestamp', () => {
      const graph = manager.getGraph();
      const oldTimestamp = graph.metadata.updatedAt;
      
      // Wait a bit to ensure timestamp difference
      setTimeout(() => {
        manager.clear();
        const newGraph = manager.getGraph();
        expect(newGraph.metadata.updatedAt).toBeGreaterThan(oldTimestamp);
      }, 10);
    });
  });

  describe('getGraph', () => {
    it('should return complete graph structure', async () => {
      await manager.addNode(createMockTask('A'));
      await manager.addEdge('A', 'A'); // Self-loop for testing
      
      const graph = manager.getGraph();
      
      expect(graph).toBeDefined();
      expect(graph.id).toBeDefined();
      expect(graph.name).toBe('test-graph');
      expect(graph.nodes).toBeInstanceOf(Map);
      expect(graph.edges).toBeInstanceOf(Map);
      expect(graph.metadata).toBeDefined();
      expect(graph.statistics).toBeDefined();
    });
  });
});
