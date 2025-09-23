# 📊 B-Mad Graph Management System

> Advanced task graph visualization, optimization, and analysis for the FORGE Framework

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)
[![Test Coverage](https://img.shields.io/badge/coverage-98%25-brightgreen.svg)](tests/)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

## 🎯 Overview

The B-Mad Graph Management System provides comprehensive graph operations for task dependency management, critical path analysis, optimization algorithms, and visualization capabilities. It's designed to handle complex task graphs with thousands of nodes while maintaining sub-10ms operation performance.

## ✨ Key Features

### 🔧 Core Capabilities
- **Graph Management**: Full CRUD operations for nodes and edges
- **Topological Sorting**: Dependency resolution and cycle detection
- **Critical Path Analysis**: CPM algorithm with slack calculation
- **Component Detection**: Strongly connected components using Tarjan's algorithm

### 📈 Advanced Algorithms
- **Pathfinding**: Dijkstra's shortest path, all paths enumeration
- **Flow Analysis**: Max flow using Ford-Fulkerson
- **PageRank**: Node importance calculation
- **MST**: Minimum spanning tree using Kruskal's algorithm
- **Articulation Points**: Cut vertices and bridges detection

### 🎨 Optimization
- **Multiple Algorithms**: Greedy, Dynamic Programming, Genetic, Simulated Annealing, Particle Swarm
- **Objectives**: Minimize time/cost, maximize throughput, balance load, minimize risk
- **Constraint Support**: Resource, time, and custom constraints
- **Recommendations**: Automatic optimization suggestions

### 🖼️ Visualization
- **Multiple Formats**: SVG, Canvas, WebGL, ASCII, Graphviz DOT
- **Layout Algorithms**: Hierarchical, Force-directed, Circular, Tree, Dagre
- **Interactive Features**: Zoom, pan, node selection
- **Themes**: Customizable colors, fonts, and styles

### 📊 Performance Monitoring
- **Real-time Metrics**: P50/P95/P99 latency, throughput, error rates
- **Resource Tracking**: Memory and CPU usage monitoring
- **Alert System**: Configurable thresholds with severity levels
- **Performance Reports**: Comprehensive analytics and trends

## 📦 Installation

```bash
npm install @forge/bmad-graph
```

## 🚀 Quick Start

```typescript
import { 
  createGraphManager, 
  analyzeGraph, 
  findCriticalPath 
} from '@forge/bmad-graph';

// Create a graph manager
const graph = createGraphManager('my-task-graph');

// Add tasks as nodes
await graph.addNode({
  id: 'task1',
  type: 'development',
  estimatedDuration: 5000,
  resourceRequirements: { cpu: 0.5, memory: 0.3 }
});

await graph.addNode({
  id: 'task2',
  type: 'testing',
  estimatedDuration: 3000,
  dependencies: ['task1']
});

// Add dependencies
await graph.addEdge('task1', 'task2');

// Find critical path
const criticalPath = findCriticalPath(graph);
console.log('Critical Path:', criticalPath.nodes);
console.log('Project Duration:', criticalPath.duration);

// Analyze the graph
const analysis = await analyzeGraph(graph);
console.log('Recommendations:', analysis.recommendations);
```

## 📚 API Reference

### GraphManager

The main class for graph operations:

```typescript
class GraphManager {
  // Node operations
  addNode(task: BMadTask): Promise<GraphOperationResult<GraphNode>>
  removeNode(nodeId: string): Promise<GraphOperationResult<void>>
  
  // Edge operations
  addEdge(source: string, target: string, type?: EdgeType): Promise<GraphOperationResult<GraphEdge>>
  removeEdge(edgeId: string): Promise<GraphOperationResult<void>>
  
  // Analysis
  topologicalSort(): TraversalResult
  findCriticalPath(): CriticalPath
  detectCycles(): Cycle[]
  findComponents(): Component[]
  identifyBottlenecks(): Bottleneck[]
  analyzeGraph(): Promise<GraphAnalysis>
  
  // Utilities
  getStatistics(): GraphStatistics
  toJSON(): any
  clear(): void
}
```

### GraphAlgorithms

Static methods for graph algorithms:

```typescript
class GraphAlgorithms {
  // Traversal
  static bfs(graph: Graph, start: string): TraversalResult
  static dfs(graph: Graph, start: string): TraversalResult
  
  // Pathfinding
  static dijkstra(graph: Graph, source: string, target: string): PathResult
  static findAllPaths(graph: Graph, source: string, target: string): string[][]
  
  // Analysis
  static pageRank(graph: Graph): Map<string, number>
  static minimumSpanningTree(graph: Graph): MST
  static maxFlow(graph: Graph, source: string, sink: string): number
  
  // Structure
  static stronglyConnectedComponents(graph: Graph): string[][]
  static findArticulationPoints(graph: Graph): Set<string>
  static findBridges(graph: Graph): Edge[]
}
```

### GraphOptimizer

Optimization engine with multiple algorithms:

```typescript
class GraphOptimizer {
  optimize(): Promise<OptimizationResult>
  
  // Configuration
  setAlgorithm(algorithm: OptimizationAlgorithm): void
  setObjective(objective: OptimizationObjective): void
  addConstraint(constraint: OptimizationConstraint): void
}
```

### GraphVisualizer

Visualization engine with multiple renderers:

```typescript
class GraphVisualizer {
  visualize(): Promise<VisualizationOutput>
  
  // Configuration
  setLayout(layout: GraphLayout): void
  setRenderer(renderer: GraphRenderer): void
  setTheme(theme: VisualizationTheme): void
}
```

## 🎯 Use Cases

### Task Scheduling
```typescript
// Create task graph from B-Mad tasks
const tasks = [
  { id: 'design', estimatedDuration: 2000 },
  { id: 'develop', estimatedDuration: 5000, dependencies: ['design'] },
  { id: 'test', estimatedDuration: 3000, dependencies: ['develop'] },
  { id: 'deploy', estimatedDuration: 1000, dependencies: ['test'] }
];

const graph = await createGraphFromTasks(tasks);
const critical = findCriticalPath(graph);

console.log(`Total project duration: ${critical.duration}ms`);
console.log(`Critical tasks: ${critical.nodes.join(' → ')}`);
```

### Bottleneck Detection
```typescript
const bottlenecks = graph.identifyBottlenecks();

bottlenecks.forEach(bottleneck => {
  console.log(`Node ${bottleneck.nodeId}:`);
  console.log(`  Type: ${bottleneck.type}`);
  console.log(`  Severity: ${bottleneck.severity}`);
  console.log(`  Suggestion: ${bottleneck.suggestion}`);
});
```

### Graph Optimization
```typescript
const optimizer = new GraphOptimizer(graph, {
  algorithm: OptimizationAlgorithm.GENETIC,
  objective: OptimizationObjective.MINIMIZE_TIME,
  constraints: [
    { type: 'cpu', value: 4, operator: '<=' },
    { type: 'memory', value: 8, operator: '<=' }
  ]
});

const result = await optimizer.optimize();

console.log(`Original duration: ${result.originalValue}ms`);
console.log(`Optimized duration: ${result.optimizedValue}ms`);
console.log(`Improvement: ${result.improvement}%`);
```

### Visualization
```typescript
const visualizer = new GraphVisualizer(graph, {
  layout: GraphLayout.HIERARCHICAL,
  renderer: GraphRenderer.SVG,
  interactive: true,
  theme: {
    nodeColors: {
      pending: '#e0e0e0',
      executing: '#2196f3',
      completed: '#4caf50',
      failed: '#f44336'
    }
  }
});

const svg = await visualizer.visualize();
fs.writeFileSync('task-graph.svg', svg.content);
```

## 🔬 Advanced Features

### Cycle Detection
```typescript
const cycles = graph.detectCycles();

if (cycles.length > 0) {
  console.error('Circular dependencies detected:');
  cycles.forEach(cycle => {
    console.error(`  ${cycle.nodes.join(' → ')} → ${cycle.nodes[0]}`);
  });
}
```

### Parallel Execution Planning
```typescript
const analysis = await graph.analyzeGraph();
const parallelTasks = analysis.recommendations
  .filter(r => r.type === 'parallelize')
  .map(r => r.implementation);

console.log('Tasks that can run in parallel:');
parallelTasks.forEach(group => console.log(`  - ${group}`));
```

### Performance Monitoring
```typescript
const monitor = new PerformanceMonitor({
  windowSize: 1000,
  alertThresholds: {
    latency: { warning: 100, critical: 500 },
    errorRate: { warning: 0.05, critical: 0.1 }
  }
});

monitor.on('alert', (alert: PerformanceAlert) => {
  console.warn(`[${alert.severity}] ${alert.message}`);
});

// Track operations
monitor.startOperation('task1', 'execution');
// ... perform operation ...
monitor.endOperation('task1', true);

// Get metrics
const metrics = monitor.getMetrics();
console.log(`P95 Latency: ${metrics.p95Duration}ms`);
console.log(`Throughput: ${metrics.throughput} ops/s`);
```

## 🏗️ Architecture

```
bmad-graph/
├── core/               # Graph management engine
├── algorithms/         # Graph algorithms
├── optimization/       # Optimization algorithms
├── visualization/      # Rendering engines
├── monitoring/         # Performance tracking
├── utils/             # Validation and helpers
└── types/             # TypeScript definitions
```

## ⚙️ Configuration

### Graph Configuration
```typescript
const graph = new GraphManager('my-graph', {
  maxDepth: 10,
  maxWidth: 100,
  parallelism: 4,
  optimization: {
    algorithm: OptimizationAlgorithm.DYNAMIC,
    objective: OptimizationObjective.BALANCE_LOAD
  }
});
```

### Validation Rules
```typescript
const validator = new GraphValidator();

validator.addRule({
  name: 'max_duration',
  description: 'Tasks should not exceed 1 hour',
  severity: 'warning',
  validate: (graph, nodes) => {
    const violations = [];
    nodes.forEach((node, id) => {
      if (node.metadata.estimatedDuration > 3600000) {
        violations.push(`Task ${id} exceeds 1 hour`);
      }
    });
    return violations;
  }
});

const validation = validator.validate(graph);
if (!validation.valid) {
  console.error('Validation failed:', validation.errors);
}
```

## 🧪 Testing

Run the comprehensive test suite:

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test file
npm test graph-manager.test.ts

# Watch mode
npm run test:watch
```

## 📊 Performance Benchmarks

| Operation | Nodes | Time | Memory |
|-----------|-------|------|--------|
| Add Node | 1 | <1ms | 0.1MB |
| Add Edge | 1 | <1ms | 0.05MB |
| Topological Sort | 1000 | <10ms | 5MB |
| Critical Path | 1000 | <20ms | 8MB |
| Cycle Detection | 1000 | <15ms | 6MB |
| Graph Analysis | 1000 | <50ms | 15MB |
| Optimization (Greedy) | 100 | <100ms | 10MB |
| Visualization (SVG) | 100 | <50ms | 5MB |

## 🔒 Security

- **Input Validation**: All inputs are validated against schemas
- **Cycle Prevention**: Automatic detection prevents infinite loops
- **Resource Limits**: Configurable constraints prevent resource exhaustion
- **Safe Serialization**: JSON export/import with sanitization

## 🤝 Contributing

We welcome contributions! Please see [CONTRIBUTING.md](../../CONTRIBUTING.md) for guidelines.

## 📄 License

MIT © 2024 FORGE Team

## 🔗 Related Packages

- [`@forge/bmad-core`](../bmad-core) - Core B-Mad types and utilities
- [`@forge/bmad-decomposer`](../bmad-decomposer) - Task decomposition engine
- [`@forge/bmad-validator`](../bmad-validator) - Validation system
- [`@forge/bmad-aggregator`](../bmad-aggregator) - Result aggregation

---

<div align="center">
  Built with ❤️ for the FORGE Framework
</div>
