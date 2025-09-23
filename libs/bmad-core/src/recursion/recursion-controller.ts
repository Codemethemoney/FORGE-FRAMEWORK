/**
 * B-Mad Recursion Controller
 * @module bmad-core/recursion
 * @description Controls recursion depth and prevents infinite loops
 */

import { BMadTask, RecursionConfig, CircularDependencyResult, DependencyNode } from '../types/bmad.types';
import { BMadError } from '../errors/bmad-errors';
import { PerformanceMonitor } from '../performance/performance-monitor';

/**
 * Recursion context for tracking depth
 */
export interface RecursionContext {
  currentDepth: number;
  maxDepth: number;
  currentBreadth: number;
  maxBreadth: number;
  startTime: number;
  timeoutMs: number;
  memoryUsage: number;
  memoryLimitMB: number;
  visitedTasks: Set<string>;
  executionPath: string[];
}

/**
 * Recursion controller for B-Mad tasks
 */
export class RecursionController {
  private static instance: RecursionController;
  private defaultConfig: RecursionConfig;
  private activeContexts: Map<string, RecursionContext> = new Map();
  private performanceMonitor: PerformanceMonitor;
  private dependencyGraph: Map<string, DependencyNode> = new Map();

  private constructor() {
    this.defaultConfig = {
      maxDepth: 10,
      maxBreadth: 100,
      timeoutMs: 60000, // 1 minute
      memoryLimitMB: 500,
      allowInfiniteRecursion: false
    };
    this.performanceMonitor = PerformanceMonitor.getInstance();
  }

  /**
   * Get singleton instance
   */
  static getInstance(): RecursionController {
    if (!RecursionController.instance) {
      RecursionController.instance = new RecursionController();
    }
    return RecursionController.instance;
  }

  /**
   * Create recursion context for task
   */
  createContext(taskId: string, config?: Partial<RecursionConfig>): RecursionContext {
    const mergedConfig = { ...this.defaultConfig, ...config };
    
    const context: RecursionContext = {
      currentDepth: 0,
      maxDepth: mergedConfig.maxDepth,
      currentBreadth: 0,
      maxBreadth: mergedConfig.maxBreadth,
      startTime: Date.now(),
      timeoutMs: mergedConfig.timeoutMs,
      memoryUsage: 0,
      memoryLimitMB: mergedConfig.memoryLimitMB,
      visitedTasks: new Set(),
      executionPath: []
    };

    this.activeContexts.set(taskId, context);
    return context;
  }

  /**
   * Enter recursion level
   */
  enterLevel(taskId: string, parentTaskId?: string): void {
    const context = this.activeContexts.get(parentTaskId || taskId);
    
    if (!context) {
      throw new BMadError(
        'No recursion context found',
        'NO_RECURSION_CONTEXT',
        { taskId }
      );
    }

    // Check depth limit
    if (context.currentDepth >= context.maxDepth) {
      throw new BMadError(
        `Maximum recursion depth (${context.maxDepth}) exceeded`,
        'MAX_DEPTH_EXCEEDED',
        { 
          taskId, 
          currentDepth: context.currentDepth, 
          maxDepth: context.maxDepth,
          executionPath: context.executionPath 
        }
      );
    }

    // Check timeout
    const elapsedMs = Date.now() - context.startTime;
    if (elapsedMs > context.timeoutMs) {
      throw new BMadError(
        `Recursion timeout (${context.timeoutMs}ms) exceeded`,
        'RECURSION_TIMEOUT',
        { 
          taskId, 
          elapsedMs, 
          timeoutMs: context.timeoutMs,
          executionPath: context.executionPath 
        }
      );
    }

    // Check memory limit
    const memoryUsageMB = process.memoryUsage().heapUsed / 1024 / 1024;
    if (memoryUsageMB > context.memoryLimitMB) {
      throw new BMadError(
        `Memory limit (${context.memoryLimitMB}MB) exceeded`,
        'MEMORY_LIMIT_EXCEEDED',
        { 
          taskId, 
          memoryUsageMB, 
          memoryLimitMB: context.memoryLimitMB,
          executionPath: context.executionPath 
        }
      );
    }

    // Check for circular reference
    if (context.visitedTasks.has(taskId)) {
      throw new BMadError(
        'Circular dependency detected',
        'CIRCULAR_DEPENDENCY',
        { 
          taskId, 
          visitedTasks: Array.from(context.visitedTasks),
          executionPath: context.executionPath 
        }
      );
    }

    // Update context
    context.currentDepth++;
    context.visitedTasks.add(taskId);
    context.executionPath.push(taskId);
    context.memoryUsage = memoryUsageMB;

    // Record metrics
    this.performanceMonitor.recordMetric('recursion_depth', context.currentDepth);
    this.performanceMonitor.recordMetric('recursion_memory_mb', memoryUsageMB);
  }

  /**
   * Exit recursion level
   */
  exitLevel(taskId: string, parentTaskId?: string): void {
    const context = this.activeContexts.get(parentTaskId || taskId);
    
    if (!context) {
      return; // Already cleaned up
    }

    context.currentDepth--;
    context.executionPath.pop();
    
    // Clean up if back to root
    if (context.currentDepth === 0) {
      this.activeContexts.delete(parentTaskId || taskId);
    }
  }

  /**
   * Check breadth limit
   */
  checkBreadthLimit(taskId: string, childCount: number): void {
    const context = this.activeContexts.get(taskId);
    
    if (!context) {
      return; // No context, no limit
    }

    if (context.currentBreadth + childCount > context.maxBreadth) {
      throw new BMadError(
        `Maximum breadth (${context.maxBreadth}) exceeded`,
        'MAX_BREADTH_EXCEEDED',
        { 
          taskId, 
          currentBreadth: context.currentBreadth, 
          additionalChildren: childCount,
          maxBreadth: context.maxBreadth 
        }
      );
    }

    context.currentBreadth += childCount;
  }

  /**
   * Build dependency graph for circular dependency detection
   */
  buildDependencyGraph(tasks: BMadTask[]): void {
    this.dependencyGraph.clear();

    // Initialize nodes
    tasks.forEach(task => {
      this.dependencyGraph.set(task.id, {
        taskId: task.id,
        dependencies: new Set(task.dependencies),
        dependents: new Set(),
        weight: task.complexity,
        criticalPath: false
      });
    });

    // Build dependents
    tasks.forEach(task => {
      task.dependencies.forEach(depId => {
        const depNode = this.dependencyGraph.get(depId);
        if (depNode) {
          depNode.dependents.add(task.id);
        }
      });
    });
  }

  /**
   * Detect circular dependencies using DFS
   */
  detectCircularDependencies(rootTaskId?: string): CircularDependencyResult {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const cycles: string[][] = [];

    const dfs = (taskId: string, path: string[]): boolean => {
      visited.add(taskId);
      recursionStack.add(taskId);
      path.push(taskId);

      const node = this.dependencyGraph.get(taskId);
      if (!node) {
        recursionStack.delete(taskId);
        path.pop();
        return false;
      }

      for (const depId of node.dependencies) {
        if (!visited.has(depId)) {
          if (dfs(depId, [...path])) {
            return true;
          }
        } else if (recursionStack.has(depId)) {
          // Found a cycle
          const cycleStart = path.indexOf(depId);
          const cycle = path.slice(cycleStart).concat(depId);
          cycles.push(cycle);
        }
      }

      recursionStack.delete(taskId);
      path.pop();
      return false;
    };

    // Check from specific task or all tasks
    if (rootTaskId) {
      dfs(rootTaskId, []);
    } else {
      this.dependencyGraph.forEach((_, taskId) => {
        if (!visited.has(taskId)) {
          dfs(taskId, []);
        }
      });
    }

    const hasCircularDependency = cycles.length > 0;
    const affectedTasks = new Set<string>();
    cycles.forEach(cycle => cycle.forEach(taskId => affectedTasks.add(taskId)));

    return {
      hasCircularDependency,
      cycles,
      affectedTasks,
      suggestion: hasCircularDependency ? 
        'Consider breaking the circular dependencies by introducing intermediate tasks or removing unnecessary dependencies.' :
        undefined
    };
  }

  /**
   * Find critical path in dependency graph
   */
  findCriticalPath(): string[] {
    const startNodes: string[] = [];
    const endNodes: string[] = [];
    const distances = new Map<string, number>();
    const previous = new Map<string, string | null>();

    // Find start nodes (no dependencies) and end nodes (no dependents)
    this.dependencyGraph.forEach((node, taskId) => {
      if (node.dependencies.size === 0) {
        startNodes.push(taskId);
        distances.set(taskId, 0);
      }
      if (node.dependents.size === 0) {
        endNodes.push(taskId);
      }
    });

    // Topological sort with distance calculation
    const visited = new Set<string>();
    const stack: string[] = [];

    const topologicalSort = (taskId: string): void => {
      visited.add(taskId);
      const node = this.dependencyGraph.get(taskId);
      
      if (node) {
        node.dependents.forEach(depId => {
          if (!visited.has(depId)) {
            topologicalSort(depId);
          }
        });
      }
      
      stack.push(taskId);
    };

    // Perform topological sort from all start nodes
    startNodes.forEach(startId => {
      if (!visited.has(startId)) {
        topologicalSort(startId);
      }
    });

    // Calculate longest path (critical path)
    stack.reverse().forEach(taskId => {
      const node = this.dependencyGraph.get(taskId);
      if (!node) return;

      const currentDistance = distances.get(taskId) || 0;
      
      node.dependents.forEach(depId => {
        const depNode = this.dependencyGraph.get(depId);
        if (!depNode) return;

        const newDistance = currentDistance + depNode.weight;
        const existingDistance = distances.get(depId) || -Infinity;
        
        if (newDistance > existingDistance) {
          distances.set(depId, newDistance);
          previous.set(depId, taskId);
        }
      });
    });

    // Find the end node with maximum distance
    let maxDistance = -Infinity;
    let criticalEndNode: string | null = null;
    
    endNodes.forEach(endId => {
      const distance = distances.get(endId) || 0;
      if (distance > maxDistance) {
        maxDistance = distance;
        criticalEndNode = endId;
      }
    });

    // Reconstruct critical path
    const criticalPath: string[] = [];
    let current = criticalEndNode;
    
    while (current) {
      criticalPath.unshift(current);
      const node = this.dependencyGraph.get(current);
      if (node) {
        node.criticalPath = true;
      }
      current = previous.get(current) || null;
    }

    return criticalPath;
  }

  /**
   * Get recursion statistics
   */
  getRecursionStats(): RecursionStatistics {
    const stats: RecursionStatistics = {
      activeContexts: this.activeContexts.size,
      totalDepth: 0,
      maxDepthReached: 0,
      totalBreadth: 0,
      maxBreadthReached: 0,
      averageMemoryUsageMB: 0,
      timeouts: 0,
      circularDependencies: 0
    };

    let totalMemory = 0;
    
    this.activeContexts.forEach(context => {
      stats.totalDepth += context.currentDepth;
      stats.maxDepthReached = Math.max(stats.maxDepthReached, context.currentDepth);
      stats.totalBreadth += context.currentBreadth;
      stats.maxBreadthReached = Math.max(stats.maxBreadthReached, context.currentBreadth);
      totalMemory += context.memoryUsage;
      
      if (Date.now() - context.startTime > context.timeoutMs) {
        stats.timeouts++;
      }
    });

    if (this.activeContexts.size > 0) {
      stats.averageMemoryUsageMB = totalMemory / this.activeContexts.size;
    }

    return stats;
  }

  /**
   * Clear all contexts
   */
  clearContexts(): void {
    this.activeContexts.clear();
  }

  /**
   * Update recursion config
   */
  updateConfig(config: Partial<RecursionConfig>): void {
    this.defaultConfig = { ...this.defaultConfig, ...config };
  }
}

/**
 * Recursion statistics
 */
export interface RecursionStatistics {
  activeContexts: number;
  totalDepth: number;
  maxDepthReached: number;
  totalBreadth: number;
  maxBreadthReached: number;
  averageMemoryUsageMB: number;
  timeouts: number;
  circularDependencies: number;
}