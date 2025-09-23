/**
 * @fileoverview Integration tests for B-Mad Graph
 * @module @forge/bmad-graph/tests/integration
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { GraphCore } from '../../src/core/graph-core';
import { GraphNode } from '../../src/core/graph-node';
import { GraphEdge } from '../../src/core/graph-edge';
import { GraphTraversal } from '../../src/algorithms/graph-traversal';
import { GraphAnalysis } from '../../src/algorithms/graph-analysis';
import { GraphOptimizer } from '../../src/algorithms/graph-optimizer';
import { GraphVisualizer } from '../../src/visualization/graph-visualizer';
import { GraphSerializer } from '../../src/serialization/graph-serializer';

describe('B-Mad Graph Integration Tests', () => {
  let graph: GraphCore;
  let traversal: GraphTraversal;
  let analysis: GraphAnalysis;
  let optimizer: GraphOptimizer;
  let visualizer: GraphVisualizer;
  let serializer: GraphSerializer;

  beforeAll(() => {
    // Initialize components
    traversal = new GraphTraversal();
    analysis = new GraphAnalysis();
    optimizer = new GraphOptimizer();
    visualizer = new GraphVisualizer();
    serializer = new GraphSerializer();
  });

  beforeEach(() => {
    // Create fresh graph for each test
    graph = new GraphCore({
      directed: true,
      allowCycles: false,
      maxNodes: 10000,
      maxEdges: 50000
    });
  });

  describe('Graph Construction and Manipulation', () => {
    it('should build a complex workflow graph', async () => {
      // Create workflow nodes
      const start = graph.addNode({
        id: 'start',
        type: 'start',
        data: { name: 'Workflow Start' }
      });

      const validation = graph.addNode({
        id: 'validation',
        type: 'process',
        data: { name: 'Data Validation' }
      });

      const processing = graph.addNode({
        id: 'processing',
        type: 'process',
        data: { name: 'Data Processing' }
      });

      const decision = graph.addNode({
        id: 'decision',
        type: 'decision',
        data: { name: 'Quality Check' }
      });

      const success = graph.addNode({
        id: 'success',
        type: 'end',
        data: { name: 'Success' }
      });

      const failure = graph.addNode({
        id: 'failure',
        type: 'end',
        data: { name: 'Failure' }
      });

      // Create edges
      graph.addEdge(start, validation, { label: 'begin' });
      graph.addEdge(validation, processing, { label: 'valid' });
      graph.addEdge(processing, decision, { label: 'processed' });
      graph.addEdge(decision, success, { label: 'pass', condition: 'quality > 0.8' });
      graph.addEdge(decision, failure, { label: 'fail', condition: 'quality <= 0.8' });

      // Verify structure
      expect(graph.getNodeCount()).toBe(6);
      expect(graph.getEdgeCount()).toBe(5);
      expect(graph.isAcyclic()).toBe(true);

      // Test traversal
      const path = traversal.findPath(graph, start, success);
      expect(path).toHaveLength(4);
      expect(path[0]).toBe(start);
      expect(path[path.length - 1]).toBe(success);
    });

    it('should handle dependency graphs', async () => {
      // Create dependency nodes
      const moduleA = graph.addNode({ id: 'A', type: 'module' });
      const moduleB = graph.addNode({ id: 'B', type: 'module' });
      const moduleC = graph.addNode({ id: 'C', type: 'module' });
      const moduleD = graph.addNode({ id: 'D', type: 'module' });
      const moduleE = graph.addNode({ id: 'E', type: 'module' });

      // Create dependencies (edges)
      graph.addEdge(moduleB, moduleA); // B depends on A
      graph.addEdge(moduleC, moduleA); // C depends on A
      graph.addEdge(moduleD, moduleB); // D depends on B
      graph.addEdge(moduleD, moduleC); // D depends on C
      graph.addEdge(moduleE, moduleD); // E depends on D

      // Get topological order
      const order = traversal.topologicalSort(graph);
      expect(order).toHaveLength(5);

      // Verify dependency order
      const indexA = order.indexOf(moduleA);
      const indexB = order.indexOf(moduleB);
      const indexC = order.indexOf(moduleC);
      const indexD = order.indexOf(moduleD);
      const indexE = order.indexOf(moduleE);

      expect(indexA).toBeLessThan(indexB);
      expect(indexA).toBeLessThan(indexC);
      expect(indexB).toBeLessThan(indexD);
      expect(indexC).toBeLessThan(indexD);
      expect(indexD).toBeLessThan(indexE);
    });

    it('should detect and handle cycles', async () => {
      const allowCyclesGraph = new GraphCore({
        directed: true,
        allowCycles: true
      });

      const nodeA = allowCyclesGraph.addNode({ id: 'A' });
      const nodeB = allowCyclesGraph.addNode({ id: 'B' });
      const nodeC = allowCyclesGraph.addNode({ id: 'C' });

      allowCyclesGraph.addEdge(nodeA, nodeB);
      allowCyclesGraph.addEdge(nodeB, nodeC);
      allowCyclesGraph.addEdge(nodeC, nodeA); // Creates cycle

      expect(allowCyclesGraph.isAcyclic()).toBe(false);

      const cycles = analysis.detectCycles(allowCyclesGraph);
      expect(cycles).toHaveLength(1);
      expect(cycles[0]).toHaveLength(3);
    });
  });

  describe('Graph Traversal Algorithms', () => {
    beforeEach(() => {
      // Build a test graph
      const nodes = [];
      for (let i = 0; i < 10; i++) {
        nodes.push(graph.addNode({ id: `node-${i}`, data: { value: i } }));
      }

      // Create edges with weights
      graph.addEdge(nodes[0], nodes[1], { weight: 2 });
      graph.addEdge(nodes[0], nodes[2], { weight: 4 });
      graph.addEdge(nodes[1], nodes[3], { weight: 3 });
      graph.addEdge(nodes[1], nodes[4], { weight: 1 });
      graph.addEdge(nodes[2], nodes[5], { weight: 5 });
      graph.addEdge(nodes[3], nodes[6], { weight: 2 });
      graph.addEdge(nodes[4], nodes[6], { weight: 3 });
      graph.addEdge(nodes[5], nodes[7], { weight: 1 });
      graph.addEdge(nodes[6], nodes[8], { weight: 4 });
      graph.addEdge(nodes[7], nodes[9], { weight: 2 });
      graph.addEdge(nodes[8], nodes[9], { weight: 1 });
    });

    it('should perform BFS traversal', async () => {
      const startNode = graph.getNode('node-0');
      const visited: string[] = [];

      traversal.bfs(graph, startNode!, (node) => {
        visited.push(node.id);
      });

      expect(visited[0]).toBe('node-0');
      expect(visited).toContain('node-1');
      expect(visited).toContain('node-2');
    });

    it('should perform DFS traversal', async () => {
      const startNode = graph.getNode('node-0');
      const visited: string[] = [];

      traversal.dfs(graph, startNode!, (node) => {
        visited.push(node.id);
      });

      expect(visited[0]).toBe('node-0');
      expect(visited.length).toBeGreaterThan(0);
    });

    it('should find shortest path using Dijkstra', async () => {
      const start = graph.getNode('node-0');
      const end = graph.getNode('node-9');

      const path = traversal.dijkstra(graph, start!, end!);
      
      expect(path).toBeDefined();
      expect(path.length).toBeGreaterThan(0);
      expect(path[0]).toBe(start);
      expect(path[path.length - 1]).toBe(end);

      // Calculate path cost
      let totalCost = 0;
      for (let i = 0; i < path.length - 1; i++) {
        const edge = graph.getEdge(path[i], path[i + 1]);
        totalCost += edge?.data?.weight || 0;
      }

      expect(totalCost).toBeGreaterThan(0);
    });

    it('should find all paths between nodes', async () => {
      const start = graph.getNode('node-0');
      const end = graph.getNode('node-6');

      const allPaths = traversal.findAllPaths(graph, start!, end!);

      expect(allPaths.length).toBeGreaterThan(1);
      allPaths.forEach(path => {
        expect(path[0]).toBe(start);
        expect(path[path.length - 1]).toBe(end);
      });
    });
  });

  describe('Graph Analysis', () => {
    it('should calculate graph metrics', async () => {
      // Create a more complex graph
      const nodes = [];
      for (let i = 0; i < 20; i++) {
        nodes.push(graph.addNode({ id: `node-${i}` }));
      }

      // Add random edges
      for (let i = 0; i < 30; i++) {
        const from = nodes[Math.floor(Math.random() * nodes.length)];
        const to = nodes[Math.floor(Math.random() * nodes.length)];
        if (from !== to) {
          try {
            graph.addEdge(from, to);
          } catch {
            // Ignore duplicate edges
          }
        }
      }

      const metrics = analysis.calculateMetrics(graph);

      expect(metrics.nodeCount).toBe(20);
      expect(metrics.edgeCount).toBeLessThanOrEqual(30);
      expect(metrics.density).toBeGreaterThanOrEqual(0);
      expect(metrics.density).toBeLessThanOrEqual(1);
      expect(metrics.averageDegree).toBeGreaterThan(0);
    });

    it('should identify critical nodes', async () => {
      // Create a graph with a bottleneck
      const source = graph.addNode({ id: 'source' });
      const bottleneck = graph.addNode({ id: 'bottleneck' });
      const sink1 = graph.addNode({ id: 'sink1' });
      const sink2 = graph.addNode({ id: 'sink2' });
      const sink3 = graph.addNode({ id: 'sink3' });

      graph.addEdge(source, bottleneck);
      graph.addEdge(bottleneck, sink1);
      graph.addEdge(bottleneck, sink2);
      graph.addEdge(bottleneck, sink3);

      const criticalNodes = analysis.findCriticalNodes(graph);
      
      expect(criticalNodes).toContain(bottleneck);
      expect(criticalNodes).toHaveLength(1);
    });

    it('should detect strongly connected components', async () => {
      const componentGraph = new GraphCore({
        directed: true,
        allowCycles: true
      });

      // Create first component
      const a1 = componentGraph.addNode({ id: 'a1' });
      const a2 = componentGraph.addNode({ id: 'a2' });
      const a3 = componentGraph.addNode({ id: 'a3' });

      componentGraph.addEdge(a1, a2);
      componentGraph.addEdge(a2, a3);
      componentGraph.addEdge(a3, a1);

      // Create second component
      const b1 = componentGraph.addNode({ id: 'b1' });
      const b2 = componentGraph.addNode({ id: 'b2' });

      componentGraph.addEdge(b1, b2);
      componentGraph.addEdge(b2, b1);

      // Connect components
      componentGraph.addEdge(a3, b1);

      const components = analysis.findStronglyConnectedComponents(componentGraph);

      expect(components).toHaveLength(2);
      expect(components[0]).toHaveLength(3);
      expect(components[1]).toHaveLength(2);
    });
  });

  describe('Graph Optimization', () => {
    it('should optimize graph layout', async () => {
      // Create a graph with suboptimal layout
      const nodes = [];
      for (let i = 0; i < 15; i++) {
        nodes.push(graph.addNode({
          id: `node-${i}`,
          position: { x: Math.random() * 1000, y: Math.random() * 1000 }
        }));
      }

      // Add edges
      for (let i = 0; i < nodes.length - 1; i++) {
        graph.addEdge(nodes[i], nodes[i + 1]);
      }

      const optimized = await optimizer.optimizeLayout(graph);

      // Check that nodes have new positions
      optimized.getAllNodes().forEach(node => {
        expect(node.position).toBeDefined();
        expect(node.position!.x).toBeDefined();
        expect(node.position!.y).toBeDefined();
      });
    });

    it('should reduce graph complexity', async () => {
      // Create a complex graph
      const nodes = [];
      for (let i = 0; i < 50; i++) {
        nodes.push(graph.addNode({ id: `node-${i}` }));
      }

      // Add many edges
      for (let i = 0; i < 200; i++) {
        const from = nodes[Math.floor(Math.random() * nodes.length)];
        const to = nodes[Math.floor(Math.random() * nodes.length)];
        if (from !== to) {
          try {
            graph.addEdge(from, to, { weight: Math.random() });
          } catch {
            // Ignore duplicate edges
          }
        }
      }

      const simplified = await optimizer.simplify(graph, {
        preserveCriticalPaths: true,
        minWeight: 0.5
      });

      expect(simplified.getEdgeCount()).toBeLessThan(graph.getEdgeCount());
      expect(simplified.getNodeCount()).toBeLessThanOrEqual(graph.getNodeCount());
    });

    it('should merge similar nodes', async () => {
      // Create nodes with similar properties
      const nodeA = graph.addNode({ id: 'A', type: 'process', category: 'data' });
      const nodeB = graph.addNode({ id: 'B', type: 'process', category: 'data' });
      const nodeC = graph.addNode({ id: 'C', type: 'output' });

      graph.addEdge(nodeA, nodeC);
      graph.addEdge(nodeB, nodeC);

      const merged = await optimizer.mergeSimilarNodes(graph, {
        similarityThreshold: 0.8
      });

      expect(merged.getNodeCount()).toBeLessThan(graph.getNodeCount());
    });
  });

  describe('Graph Serialization', () => {
    beforeEach(() => {
      // Build a sample graph
      const n1 = graph.addNode({ id: 'n1', type: 'start', data: { value: 1 } });
      const n2 = graph.addNode({ id: 'n2', type: 'process', data: { value: 2 } });
      const n3 = graph.addNode({ id: 'n3', type: 'end', data: { value: 3 } });

      graph.addEdge(n1, n2, { weight: 1.5, label: 'flow' });
      graph.addEdge(n2, n3, { weight: 2.0, label: 'complete' });
    });

    it('should serialize to JSON', async () => {
      const json = await serializer.toJSON(graph);
      const parsed = JSON.parse(json);

      expect(parsed.nodes).toHaveLength(3);
      expect(parsed.edges).toHaveLength(2);
      expect(parsed.metadata).toBeDefined();
    });

    it('should deserialize from JSON', async () => {
      const json = await serializer.toJSON(graph);
      const deserialized = await serializer.fromJSON(json);

      expect(deserialized.getNodeCount()).toBe(graph.getNodeCount());
      expect(deserialized.getEdgeCount()).toBe(graph.getEdgeCount());

      const node = deserialized.getNode('n1');
      expect(node).toBeDefined();
      expect(node?.data.value).toBe(1);
    });
  });

  describe('Complex Integration Scenarios', () => {
    it('should handle a complete contract workflow', async () => {
      // Create contract workflow nodes
      const draft = graph.addNode({ id: 'draft', type: 'state', data: { status: 'draft' } });
      const review = graph.addNode({ id: 'review', type: 'state', data: { status: 'review' } });
      const legal = graph.addNode({ id: 'legal', type: 'state', data: { status: 'legal_review' } });
      const approved = graph.addNode({ id: 'approved', type: 'state', data: { status: 'approved' } });
      const signed = graph.addNode({ id: 'signed', type: 'state', data: { status: 'signed' } });
      const rejected = graph.addNode({ id: 'rejected', type: 'state', data: { status: 'rejected' } });

      // Create transitions
      graph.addEdge(draft, review, { action: 'submit' });
      graph.addEdge(review, legal, { action: 'approve' });
      graph.addEdge(review, draft, { action: 'request_changes' });
      graph.addEdge(legal, approved, { action: 'legal_approve' });
      graph.addEdge(legal, review, { action: 'legal_reject' });
      graph.addEdge(approved, signed, { action: 'sign' });
      graph.addEdge(review, rejected, { action: 'reject' });
      graph.addEdge(legal, rejected, { action: 'legal_reject_final' });

      // Test workflow navigation
      const pathToSigned = traversal.findPath(graph, draft, signed);
      expect(pathToSigned).toBeDefined();
      expect(pathToSigned.length).toBeGreaterThanOrEqual(4);

      // Test all possible paths
      const allPaths = traversal.findAllPaths(graph, draft, signed);
      expect(allPaths.length).toBeGreaterThan(0);

      // Analyze workflow
      const metrics = analysis.calculateMetrics(graph);
      expect(metrics.nodeCount).toBe(6);

      // Find critical states
      const criticalStates = analysis.findCriticalNodes(graph);
      expect(criticalStates).toContain(review);
      expect(criticalStates).toContain(legal);
    });

    it('should handle real-time graph updates', async () => {
      const updateGraph = new GraphCore({
        directed: true,
        enableHistory: true
      });

      const events: any[] = [];
      
      updateGraph.on('nodeAdded', (node) => {
        events.push({ type: 'nodeAdded', node });
      });

      updateGraph.on('edgeAdded', (edge) => {
        events.push({ type: 'edgeAdded', edge });
      });

      updateGraph.on('nodeRemoved', (node) => {
        events.push({ type: 'nodeRemoved', node });
      });

      // Perform updates
      const n1 = updateGraph.addNode({ id: 'n1' });
      const n2 = updateGraph.addNode({ id: 'n2' });
      const n3 = updateGraph.addNode({ id: 'n3' });
      
      updateGraph.addEdge(n1, n2);
      updateGraph.addEdge(n2, n3);
      
      updateGraph.removeNode(n2); // Should also remove connected edges

      expect(events).toHaveLength(6); // 3 nodes added, 2 edges added, 1 node removed
      expect(updateGraph.getNodeCount()).toBe(2);
      expect(updateGraph.getEdgeCount()).toBe(0);
    });
  });

  describe('Performance Tests', () => {
    it('should handle large graphs efficiently', async () => {
      const largeGraph = new GraphCore({
        directed: true,
        maxNodes: 10000
      });

      const startTime = performance.now();

      // Create 1000 nodes
      const nodes: GraphNode[] = [];
      for (let i = 0; i < 1000; i++) {
        nodes.push(largeGraph.addNode({ id: `node-${i}` }));
      }

      // Create 5000 edges
      for (let i = 0; i < 5000; i++) {
        const from = nodes[Math.floor(Math.random() * nodes.length)];
        const to = nodes[Math.floor(Math.random() * nodes.length)];
        
        if (from !== to) {
          try {
            largeGraph.addEdge(from, to);
          } catch {
            // Ignore duplicate edges
          }
        }
      }

      const constructionTime = performance.now() - startTime;
      expect(constructionTime).toBeLessThan(1000); // Should complete within 1 second

      // Test traversal performance
      const traversalStart = performance.now();
      const visited = new Set();
      
      traversal.bfs(largeGraph, nodes[0], (node) => {
        visited.add(node.id);
      });

      const traversalTime = performance.now() - traversalStart;
      expect(traversalTime).toBeLessThan(500); // Should complete within 500ms

      // Test analysis performance
      const analysisStart = performance.now();
      const metrics = analysis.calculateMetrics(largeGraph);
      const analysisTime = performance.now() - analysisStart;
      
      expect(analysisTime).toBeLessThan(500);
      expect(metrics.nodeCount).toBe(1000);
    });
  });
}); 2 } });
      const n3 = graph.addNode({ id: 'n3', type: 'end', data: { value: 3 } });

      graph.addEdge(n1, n2, { weight: 1.5, label: 'flow' });
      graph.addEdge(n2, n3, { weight: 2.0, label: 'complete' });
    });

    it('should serialize to JSON', async () => {
      const json = await serializer.toJSON(graph);
      const parsed = JSON.parse(json);

      expect(parsed.nodes).toHaveLength(3);
      expect(parsed.edges).toHaveLength(2);
      expect(parsed.metadata).toBeDefined();
    });

    it('should deserialize from JSON', async () => {
      const json = await serializer.toJSON(graph);
      const deserialized = await serializer.fromJSON(json);

      expect(deserialized.getNodeCount()).toBe(graph.getNodeCount());
      expect(deserialized.getEdgeCount()).toBe(graph.getEdgeCount());

      const node = deserialized.getNode('n1');
      expect(node).toBeDefined();
      expect(node?.data.value).toBe(1);
    });

    it('should export to DOT format', async () => {
      const dot = await serializer.toDOT(graph);

      expect(dot).toContain('digraph');
      expect(dot).toContain('n1');
      expect(dot).toContain('n2');
      expect(dot).toContain('n3');
      expect(dot).toContain('->');
    });

    it('should export to GraphML', async () => {
      const graphml = await serializer.toGraphML(graph);

      expect(graphml).toContain('<?xml');
      expect(graphml).toContain('<graphml');
      expect(graphml).toContain('<node');
      expect(graphml).toContain('<edge');
    });
  });

  describe('Graph Visualization', () => {
    it('should generate visualization data', async () => {
      // Create a graph with layout information
      const n1 = graph.addNode({ 
        id: 'n1', 
        position: { x: 0, y: 0 },
        style: { color: 'red', shape: 'circle' }
      });
      const n2 = graph.addNode({ 
        id: 'n2', 
        position: { x: 100, y: 50 },
        style: { color: 'blue', shape: 'square' }
      });

      graph.addEdge(n1, n2, {
        style: { color: 'green', width: 2 }
      });

      const vizData = await visualizer.generateVisualization(graph);

      expect(vizData.nodes).toHaveLength(2);
      expect(vizData.edges).toHaveLength(1);
      expect(vizData.nodes[0].style).toBeDefined();
      expect(vizData.edges[0].style).toBeDefined();
    });

    it('should apply layout algorithms', async () => {
      // Create nodes without positions
      for (let i = 0; i < 10; i++) {
        graph.addNode({ id: `node-${i}` });
      }

      // Apply force-directed layout
      const layoutGraph = await visualizer.applyLayout(graph, 'force-directed');

      layoutGraph.getAllNodes().forEach(node => {
        expect(node.position).toBeDefined();
        expect(node.position!.x).toBeTypeOf('number');
        expect(node.position!.y).toBeTypeOf('number');
      });
    });

    it('should generate SVG output', async () => {
      const n1 = graph.addNode({ id: 'n1', position: { x: 50, y: 50 } });
      const n2 = graph.addNode({ id: 'n2', position: { x: 150, y: 100 } });
      graph.addEdge(n1, n2);

      const svg = await visualizer.toSVG(graph, {
        width: 200,
        height: 200,
        nodeRadius: 10
      });

      expect(svg).toContain('<svg');
      expect(svg).toContain('<circle');
      expect(svg).toContain('<line');
      expect(svg).toContain('</svg>');
    });
  });

  describe('Complex Integration Scenarios', () => {
    it('should handle a complete contract workflow', async () => {
      // Create contract workflow nodes
      const draft = graph.addNode({ id: 'draft', type: 'state', data: { status: 'draft' } });
      const review = graph.addNode({ id: 'review', type: 'state', data: { status: 'review' } });
      const legal = graph.addNode({ id: 'legal', type: 'state', data: { status: 'legal_review' } });
      const approved = graph.addNode({ id: 'approved', type: 'state', data: { status: 'approved' } });
      const signed = graph.addNode({ id: 'signed', type: 'state', data: { status: 'signed' } });
      const rejected = graph.addNode({ id: 'rejected', type: 'state', data: { status: 'rejected' } });

      // Create transitions
      graph.addEdge(draft, review, { action: 'submit' });
      graph.addEdge(review, legal, { action: 'approve' });
      graph.addEdge(review, draft, { action: 'request_changes' });
      graph.addEdge(legal, approved, { action: 'legal_approve' });
      graph.addEdge(legal, review, { action: 'legal_reject' });
      graph.addEdge(approved, signed, { action: 'sign' });
      graph.addEdge(review, rejected, { action: 'reject' });
      graph.addEdge(legal, rejected, { action: 'legal_reject_final' });

      // Test workflow navigation
      const pathToSigned = traversal.findPath(graph, draft, signed);
      expect(pathToSigned).toBeDefined();
      expect(pathToSigned.length).toBeGreaterThanOrEqual(4);

      // Test all possible paths
      const allPaths = traversal.findAllPaths(graph, draft, signed);
      expect(allPaths.length).toBeGreaterThan(0);

      // Analyze workflow
      const metrics = analysis.calculateMetrics(graph);
      expect(metrics.nodeCount).toBe(6);

      // Find critical states
      const criticalStates = analysis.findCriticalNodes(graph);
      expect(criticalStates).toContain(review);
      expect(criticalStates).toContain(legal);
    });

    it('should optimize a large dependency graph', async () => {
      // Create a large dependency graph
      const modules: GraphNode[] = [];
      
      for (let i = 0; i < 100; i++) {
        modules.push(graph.addNode({ 
          id: `module-${i}`,
          type: 'module',
          data: { 
            size: Math.random() * 1000,
            complexity: Math.random() * 10
          }
        }));
      }

      // Create dependencies
      for (let i = 0; i < 200; i++) {
        const from = Math.floor(Math.random() * 100);
        const to = Math.floor(Math.random() * 100);
        
        if (from < to) { // Ensure no cycles
          try {
            graph.addEdge(modules[from], modules[to], {
              type: 'depends_on',
              strength: Math.random()
            });
          } catch {
            // Ignore duplicate edges
          }
        }
      }

      // Analyze before optimization
      const beforeMetrics = analysis.calculateMetrics(graph);

      // Optimize
      const optimized = await optimizer.optimize(graph, {
        removeWeakDependencies: true,
        mergeSmallModules: true,
        threshold: 0.3
      });

      // Analyze after optimization
      const afterMetrics = analysis.calculateMetrics(optimized);

      expect(afterMetrics.edgeCount).toBeLessThan(beforeMetrics.edgeCount);
      expect(optimized.isAcyclic()).toBe(true);

      // Ensure critical paths are preserved
      const criticalPath = traversal.findLongestPath(optimized);
      expect(criticalPath).toBeDefined();
    });

    it('should handle real-time graph updates', async () => {
      const updateGraph = new GraphCore({
        directed: true,
        enableHistory: true
      });

      const events: any[] = [];
      
      updateGraph.on('nodeAdded', (node) => {
        events.push({ type: 'nodeAdded', node });
      });

      updateGraph.on('edgeAdded', (edge) => {
        events.push({ type: 'edgeAdded', edge });
      });

      updateGraph.on('nodeRemoved', (node) => {
        events.push({ type: 'nodeRemoved', node });
      });

      // Perform updates
      const n1 = updateGraph.addNode({ id: 'n1' });
      const n2 = updateGraph.addNode({ id: 'n2' });
      const n3 = updateGraph.addNode({ id: 'n3' });
      
      updateGraph.addEdge(n1, n2);
      updateGraph.addEdge(n2, n3);
      
      updateGraph.removeNode(n2); // Should also remove connected edges

      expect(events).toHaveLength(6); // 3 nodes added, 2 edges added, 1 node removed
      expect(updateGraph.getNodeCount()).toBe(2);
      expect(updateGraph.getEdgeCount()).toBe(0);

      // Test undo functionality if available
      if (updateGraph.canUndo) {
        updateGraph.undo();
        expect(updateGraph.getNodeCount()).toBe(3);
      }
    });
  });

  describe('Performance Tests', () => {
    it('should handle large graphs efficiently', async () => {
      const largeGraph = new GraphCore({
        directed: true,
        maxNodes: 10000
      });

      const startTime = performance.now();

      // Create 1000 nodes
      const nodes: GraphNode[] = [];
      for (let i = 0; i < 1000; i++) {
        nodes.push(largeGraph.addNode({ id: `node-${i}` }));
      }

      // Create 5000 edges
      for (let i = 0; i < 5000; i++) {
        const from = nodes[Math.floor(Math.random() * nodes.length)];
        const to = nodes[Math.floor(Math.random() * nodes.length)];
        
        if (from !== to) {
          try {
            largeGraph.addEdge(from, to);
          } catch {
            // Ignore duplicate edges
          }
        }
      }

      const constructionTime = performance.now() - startTime;
      expect(constructionTime).toBeLessThan(1000); // Should complete within 1 second

      // Test traversal performance
      const traversalStart = performance.now();
      const visited = new Set();
      
      traversal.bfs(largeGraph, nodes[0], (node) => {
        visited.add(node.id);
      });

      const traversalTime = performance.now() - traversalStart;
      expect(traversalTime).toBeLessThan(500); // Should complete within 500ms

      // Test analysis performance
      const analysisStart = performance.now();
      const metrics = analysis.calculateMetrics(largeGraph);
      const analysisTime = performance.now() - analysisStart;
      
      expect(analysisTime).toBeLessThan(500);
      expect(metrics.nodeCount).toBe(1000);
    });
  });
});
