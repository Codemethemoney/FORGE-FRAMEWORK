/**
 * @fileoverview B-Mad Graph Management System
 * @module @forge/bmad-graph
 * @description Task graph visualization, optimization, and analysis for B-Mad Framework
 */

// Core
export { GraphManager } from './core/graph-manager';

// Types
export * from './types';

// Algorithms
export { GraphAlgorithms } from './algorithms/graph-algorithms';
export { CriticalPathAnalysis } from './algorithms/critical-path';

// Optimization
export { GraphOptimizer } from './optimization/graph-optimizer';
export type {
  OptimizationResult,
  GraphModification
} from './optimization/graph-optimizer';

// Visualization
export { GraphVisualizer } from './visualization/graph-visualizer';
export type {
  VisualizationOutput,
  LayoutResult
} from './visualization/graph-visualizer';

// Monitoring
export { PerformanceMonitor } from './monitoring/performance-monitor';
export type {
  PerformanceMetrics,
  OperationRecord,
  PerformanceAlert,
  PerformanceConfig
} from './monitoring/performance-monitor';

// Utils
export { GraphValidator } from './utils/graph-validator';
export type {
  ValidationResult,
  ValidationRule
} from './utils/graph-validator';

// Re-export graphlib for convenience
export { Graph, alg as graphAlgorithms, json as graphJson } from 'graphlib';

/**
 * Create a new graph manager instance
 */
export function createGraphManager(name?: string): GraphManager {
  return new GraphManager(name);
}

/**
 * Create a graph from B-Mad tasks
 */
export async function createGraphFromTasks(
  tasks: Array<import('@forge/bmad-core').BMadTask>
): Promise<GraphManager> {
  const manager = new GraphManager('task-graph');
  
  // Add all tasks as nodes
  for (const task of tasks) {
    await manager.addNode(task);
  }
  
  // Add edges based on dependencies
  for (const task of tasks) {
    if (task.dependencies) {
      for (const dep of task.dependencies) {
        await manager.addEdge(dep, task.id);
      }
    }
  }
  
  return manager;
}

/**
 * Analyze a graph and generate recommendations
 */
export async function analyzeGraph(manager: GraphManager): Promise<{
  analysis: import('./types').GraphAnalysis;
  optimization: OptimizationResult;
  visualization: VisualizationOutput;
}> {
  const graph = manager.getGraph();
  
  // Perform analysis
  const analysis = await manager.analyzeGraph();
  
  // Run optimization
  const optimizer = new GraphOptimizer(
    manager['graph'],
    manager['nodes'],
    manager['edges']
  );
  const optimization = await optimizer.optimize();
  
  // Generate visualization
  const visualizer = new GraphVisualizer(
    manager['graph'],
    manager['nodes'],
    manager['edges']
  );
  const visualization = await visualizer.visualize();
  
  return {
    analysis,
    optimization,
    visualization
  };
}

/**
 * Validate a graph
 */
export function validateGraph(manager: GraphManager): ValidationResult {
  const validator = new GraphValidator();
  return validator.validate(
    manager['graph'],
    manager['nodes'],
    manager['edges']
  );
}

/**
 * Find critical path in a graph
 */
export function findCriticalPath(manager: GraphManager): import('./types').CriticalPath {
  return manager.findCriticalPath();
}

/**
 * Export graph to different formats
 */
export async function exportGraph(
  manager: GraphManager,
  format: 'json' | 'dot' | 'svg' | 'html'
): Promise<string> {
  switch (format) {
    case 'json':
      return JSON.stringify(manager.toJSON(), null, 2);
    
    case 'dot':
    case 'svg':
    case 'html':
      const visualizer = new GraphVisualizer(
        manager['graph'],
        manager['nodes'],
        manager['edges'],
        { renderer: format === 'dot' ? 'graphviz' : format as any }
      );
      const result = await visualizer.visualize();
      return result.content;
    
    default:
      throw new Error(`Unsupported format: ${format}`);
  }
}

/**
 * Import graph from JSON
 */
export function importGraph(json: string | object): GraphManager {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  return GraphManager.fromJSON(data);
}

/**
 * Calculate graph metrics
 */
export function calculateMetrics(manager: GraphManager): import('./types').GraphStatistics {
  return manager.getStatistics();
}

// Version
export const VERSION = '1.0.0';
