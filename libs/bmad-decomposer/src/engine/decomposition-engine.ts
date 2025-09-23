/**
 * B-Mad Decomposition Engine
 * @module bmad-decomposer/engine
 * @description Core engine for multi-strategy recursive task decomposition
 */

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import {
  BMadTask,
  ComplexityLevel,
  TaskType,
  TaskStatus,
  CircularDependencyResult,
  BMadEvent,
  BMadEventType,
  PerformanceMetrics
} from '@forge/bmad-core';
import { Graph } from 'graphlib';
import {
  DecompositionStrategy,
  DecompositionResult,
  DecompositionMetrics,
  DecompositionConfig,
  DecompositionEvent,
  StrategyRegistry,
  CacheEntry,
  ValidationResult,
  ValidationIssue,
  StrategySelectionCriteria
} from '../types/decomposition.types';
import {
  FunctionalDecompositionStrategy,
  TemporalDecompositionStrategy,
  DataDrivenDecompositionStrategy,
  ComplexityBasedDecompositionStrategy,
  RiskBasedDecompositionStrategy,
  DomainSpecificDecompositionStrategy
} from '../strategies';

/**
 * Main decomposition engine
 */
export class DecompositionEngine extends EventEmitter implements StrategyRegistry {
  private strategies: Map<string, DecompositionStrategy> = new Map();
  private config: DecompositionConfig;
  private cache: Map<string, CacheEntry> = new Map();
  private metrics: DecompositionMetrics;
  private taskGraph: Graph;
  private performanceMonitor: PerformanceMonitor;
  private mutex: AsyncMutex;

  constructor(config?: Partial<DecompositionConfig>) {
    super();
    
    this.config = {
      maxRecursionDepth: 10,
      maxParallelTasks: 100,
      complexityThreshold: ComplexityLevel.MODERATE,
      enableCaching: true,
      cacheSize: 1000,
      timeoutMs: 300000, // 5 minutes
      memoryLimitMB: 512,
      strategies: ['functional', 'temporal', 'data-driven', 'complexity-based', 'risk-based', 'domain-specific'],
      enableValidation: true,
      minConfidenceThreshold: 0.6,
      ...config
    };

    this.taskGraph = new Graph({ directed: true });
    this.performanceMonitor = new PerformanceMonitor();
    this.mutex = new AsyncMutex();
    this.metrics = this.initializeMetrics();

    this.registerDefaultStrategies();
  }

  /**
   * Register a decomposition strategy
   */
  register(strategy: DecompositionStrategy): void {
    this.strategies.set(strategy.name, strategy);
    this.emit(DecompositionEvent.STRATEGY_SELECTED, { strategy: strategy.name });
  }

  /**
   * Unregister a strategy
   */
  unregister(name: string): void {
    this.strategies.delete(name);
  }

  /**
   * Get a specific strategy
   */
  get(name: string): DecompositionStrategy | undefined {
    return this.strategies.get(name);
  }

  /**
   * Get all registered strategies
   */
  getAll(): Map<string, DecompositionStrategy> {
    return new Map(this.strategies);
  }

  /**
   * Select best strategy for task
   */
  selectBest(task: BMadTask, criteria?: StrategySelectionCriteria): DecompositionStrategy {
    // Try domain-specific first
    const domainStrategy = this.strategies.get('domain-specific');
    if (domainStrategy && domainStrategy.canDecompose(task)) {
      return domainStrategy;
    }

    // Then risk-based for high-risk tasks
    const riskStrategy = this.strategies.get('risk-based');
    if (riskStrategy && riskStrategy.canDecompose(task)) {
      return riskStrategy;
    }

    // Check criteria-based selection
    if (criteria) {
      if (criteria.hasDataDependencies) {
        const dataStrategy = this.strategies.get('data-driven');
        if (dataStrategy && dataStrategy.canDecompose(task)) {
          return dataStrategy;
        }
      }

      if (criteria.hasDeadline) {
        const temporalStrategy = this.strategies.get('temporal');
        if (temporalStrategy && temporalStrategy.canDecompose(task)) {
          return temporalStrategy;
        }
      }
    }

    // Complexity-based for complex tasks
    if (task.complexity > ComplexityLevel.MODERATE) {
      const complexityStrategy = this.strategies.get('complexity-based');
      if (complexityStrategy && complexityStrategy.canDecompose(task)) {
        return complexityStrategy;
      }
    }

    // Default to functional
    return this.strategies.get('functional') || Array.from(this.strategies.values())[0];
  }

  /**
   * Main decomposition method
   */
  async decompose(
    task: BMadTask,
    strategyName?: string,
    depth: number = 0
  ): Promise<DecompositionResult> {
    const startTime = Date.now();
    
    try {
      // Emit start event
      this.emit(DecompositionEvent.STARTED, { taskId: task.id, depth });

      // Check cache
      if (this.config.enableCaching) {
        const cached = this.checkCache(task);
        if (cached) {
          this.emit(DecompositionEvent.CACHE_HIT, { taskId: task.id });
          return cached;
        }
        this.emit(DecompositionEvent.CACHE_MISS, { taskId: task.id });
      }

      // Check recursion depth
      if (depth >= this.config.maxRecursionDepth) {
        return this.createAtomicResult(task, 'max-depth');
      }

      // Check timeout
      if (Date.now() - startTime > this.config.timeoutMs) {
        throw new Error('Decomposition timeout exceeded');
      }

      // Select strategy
      const strategy = strategyName 
        ? this.strategies.get(strategyName)
        : this.selectBest(task);

      if (!strategy) {
        throw new Error(`No suitable strategy found for task ${task.id}`);
      }

      this.emit(DecompositionEvent.STRATEGY_SELECTED, { 
        taskId: task.id, 
        strategy: strategy.name 
      });

      // Perform decomposition
      const subtasks = await strategy.decompose(task);

      // Build task graph
      this.buildTaskGraph(task, subtasks);

      // Check for circular dependencies
      const circularCheck = this.detectCircularDependencies();
      if (circularCheck.hasCircularDependency) {
        throw new Error(`Circular dependency detected: ${circularCheck.cycles[0].join(' -> ')}`);
      }

      // Recursive decomposition
      const allSubtasks: BMadTask[] = [];
      for (const subtask of subtasks) {
        if (this.shouldDecomposeRecursively(subtask)) {
          const subResult = await this.decompose(subtask, undefined, depth + 1);
          allSubtasks.push(...subResult.subtasks);
        } else {
          allSubtasks.push(subtask);
        }
      }

      // Validate decomposition
      const validationResults = this.config.enableValidation 
        ? await this.validateDecomposition(task, allSubtasks)
        : [];

      // Calculate metrics
      const endTime = Date.now();
      const metrics = this.calculateMetrics(task, allSubtasks, startTime, endTime);

      // Create result
      const result: DecompositionResult = {
        originalTask: task,
        subtasks: allSubtasks,
        strategy: strategy.name,
        depth,
        metrics,
        validationResults,
        confidence: this.calculateConfidence(allSubtasks, validationResults)
      };

      // Cache result
      if (this.config.enableCaching) {
        this.cacheResult(task, result);
      }

      // Update global metrics
      this.updateGlobalMetrics(metrics);

      // Emit completion
      this.emit(DecompositionEvent.COMPLETED, { 
        taskId: task.id, 
        subtaskCount: allSubtasks.length 
      });

      return result;

    } catch (error) {
      this.emit(DecompositionEvent.FAILED, { 
        taskId: task.id, 
        error: error.message 
      });
      throw error;
    }
  }

  /**
   * Validate decomposition completeness and correctness
   */
  async validateDecomposition(
    parent: BMadTask, 
    subtasks: BMadTask[]
  ): Promise<ValidationResult[]> {
    const results: ValidationResult[] = [];

    for (const subtask of subtasks) {
      const issues: ValidationIssue[] = [];

      // Check completeness
      const completeness = this.calculateCompleteness(parent, subtasks);
      if (completeness < 1.0) {
        issues.push({
          type: 'incomplete_coverage',
          severity: 'warning',
          message: `Only ${(completeness * 100).toFixed(1)}% of parent task covered`,
          suggestion: 'Consider adding more subtasks to cover all aspects'
        });
      }

      // Check dependencies
      for (const dep of subtask.dependencies) {
        if (!subtasks.some(st => st.id === dep)) {
          issues.push({
            type: 'missing_dependency',
            severity: 'critical',
            message: `Dependency ${dep} not found in subtasks`,
            suggestion: 'Ensure all dependencies are included in decomposition'
          });
        }
      }

      // Check complexity
      if (subtask.complexity > parent.complexity) {
        issues.push({
          type: 'complexity_exceeded',
          severity: 'warning',
          message: 'Subtask complexity exceeds parent complexity',
          suggestion: 'Further decompose complex subtasks'
        });
      }

      results.push({
        taskId: subtask.id,
        isValid: issues.filter(i => i.severity === 'critical').length === 0,
        completeness,
        coverage: this.calculateCoverage(subtask, parent),
        issues
      });
    }

    // Check for validation failures
    const failures = results.filter(r => !r.isValid);
    if (failures.length > 0) {
      this.emit(DecompositionEvent.VALIDATION_FAILED, { 
        taskId: parent.id, 
        failures 
      });
    }

    return results;
  }

  /**
   * Build task graph for dependency analysis
   */
  private buildTaskGraph(parent: BMadTask, subtasks: BMadTask[]): void {
    // Add parent node
    if (!this.taskGraph.hasNode(parent.id)) {
      this.taskGraph.setNode(parent.id, parent);
    }

    // Add subtask nodes and edges
    for (const subtask of subtasks) {
      this.taskGraph.setNode(subtask.id, subtask);
      this.taskGraph.setEdge(parent.id, subtask.id);

      // Add dependency edges
      for (const dep of subtask.dependencies) {
        if (this.taskGraph.hasNode(dep)) {
          this.taskGraph.setEdge(dep, subtask.id);
        }
      }
    }
  }

  /**
   * Detect circular dependencies in task graph
   */
  private detectCircularDependencies(): CircularDependencyResult {
    try {
      // Try topological sort - will throw if cycles exist
      const sorted = this.taskGraph.nodes().filter(nodeId => {
        const node = this.taskGraph.node(nodeId);
        return node && node.type !== TaskType.ATOMIC;
      });

      // Use strongly connected components to find cycles
      const cycles: string[][] = [];
      const visited = new Set<string>();
      const recursionStack = new Set<string>();

      const dfs = (nodeId: string, path: string[]): boolean => {
        if (recursionStack.has(nodeId)) {
          // Found a cycle
          const cycleStart = path.indexOf(nodeId);
          cycles.push(path.slice(cycleStart).concat(nodeId));
          return true;
        }

        if (visited.has(nodeId)) {
          return false;
        }

        visited.add(nodeId);
        recursionStack.add(nodeId);
        path.push(nodeId);

        const successors = this.taskGraph.successors(nodeId) || [];
        for (const successor of successors) {
          if (dfs(successor, [...path])) {
            return true;
          }
        }

        recursionStack.delete(nodeId);
        return false;
      };

      // Check each unvisited node
      for (const node of sorted) {
        if (!visited.has(node)) {
          dfs(node, []);
        }
      }

      return {
        hasCircularDependency: cycles.length > 0,
        cycles,
        affectedTasks: new Set(cycles.flat()),
        suggestion: cycles.length > 0 
          ? 'Remove or restructure dependencies to eliminate cycles'
          : undefined
      };

    } catch (error) {
      // Graph library detected cycle
      return {
        hasCircularDependency: true,
        cycles: [['unknown']],
        affectedTasks: new Set(),
        suggestion: 'Circular dependency detected - review task dependencies'
      };
    }
  }

  /**
   * Check if task should be decomposed recursively
   */
  private shouldDecomposeRecursively(task: BMadTask): boolean {
    return task.type === TaskType.COMPOSITE &&
           task.complexity > this.config.complexityThreshold &&
           task.level < this.config.maxRecursionDepth;
  }

  /**
   * Calculate decomposition completeness
   */
  private calculateCompleteness(parent: BMadTask, subtasks: BMadTask[]): number {
    if (subtasks.length === 0) return 0;

    // Check time coverage
    const totalSubtaskTime = subtasks.reduce(
      (sum, st) => sum + (st.metadata.estimatedDuration || 0), 0
    );
    const timeCoverage = Math.min(1, totalSubtaskTime / (parent.metadata.estimatedDuration || 1));

    // Check dependency coverage
    const parentDeps = new Set(parent.dependencies);
    const subtaskDeps = new Set(subtasks.flatMap(st => st.dependencies));
    const depCoverage = parentDeps.size === 0 
      ? 1 
      : Array.from(parentDeps).filter(d => subtaskDeps.has(d)).length / parentDeps.size;

    return (timeCoverage + depCoverage) / 2;
  }

  /**
   * Calculate task coverage
   */
  private calculateCoverage(subtask: BMadTask, parent: BMadTask): number {
    const subtaskTime = subtask.metadata.estimatedDuration || 0;
    const parentTime = parent.metadata.estimatedDuration || 1;
    return Math.min(1, subtaskTime / parentTime);
  }

  /**
   * Calculate overall confidence
   */
  private calculateConfidence(
    subtasks: BMadTask[], 
    validationResults: ValidationResult[]
  ): number {
    if (subtasks.length === 0) return 0;

    // Average subtask confidence
    const avgConfidence = subtasks.reduce((sum, st) => sum + st.confidence, 0) / subtasks.length;

    // Validation success rate
    const validationRate = validationResults.length === 0 
      ? 1 
      : validationResults.filter(v => v.isValid).length / validationResults.length;

    // Combined confidence
    return avgConfidence * 0.7 + validationRate * 0.3;
  }

  /**
   * Calculate decomposition metrics
   */
  private calculateMetrics(
    parent: BMadTask,
    subtasks: BMadTask[],
    startTime: number,
    endTime: number
  ): DecompositionMetrics {
    const depths = subtasks.map(st => st.level);
    const complexities = subtasks.map(st => st.complexity);
    
    return {
      startTime,
      endTime,
      totalTasks: subtasks.length,
      maxDepth: Math.max(...depths, parent.level),
      avgComplexity: complexities.reduce((sum, c) => sum + c, 0) / complexities.length,
      strategyUsage: this.getStrategyUsage(subtasks),
      memoryUsed: process.memoryUsage().heapUsed / 1024 / 1024,
      cacheHitRate: this.calculateCacheHitRate()
    };
  }

  /**
   * Get strategy usage statistics
   */
  private getStrategyUsage(subtasks: BMadTask[]): Map<string, number> {
    const usage = new Map<string, number>();
    
    subtasks.forEach(st => {
      const tags = st.metadata.tags || [];
      tags.forEach(tag => {
        if (tag.includes('-decomposition')) {
          const strategy = tag.replace('-decomposition', '');
          usage.set(strategy, (usage.get(strategy) || 0) + 1);
        }
      });
    });

    return usage;
  }

  /**
   * Calculate cache hit rate
   */
  private calculateCacheHitRate(): number {
    if (!this.config.enableCaching) return 0;
    
    let hits = 0;
    let total = 0;
    
    this.cache.forEach(entry => {
      hits += entry.hits;
      total += entry.hits + 1; // +1 for initial miss
    });

    return total === 0 ? 0 : hits / total;
  }

  /**
   * Check cache for decomposition result
   */
  private checkCache(task: BMadTask): DecompositionResult | null {
    if (!this.config.enableCaching) return null;

    const cacheKey = this.generateCacheKey(task);
    const entry = this.cache.get(cacheKey);

    if (entry) {
      entry.hits++;
      entry.timestamp = Date.now();
      return entry.result;
    }

    return null;
  }

  /**
   * Cache decomposition result
   */
  private cacheResult(task: BMadTask, result: DecompositionResult): void {
    if (!this.config.enableCaching) return;

    // Evict old entries if cache is full
    if (this.cache.size >= this.config.cacheSize) {
      this.evictOldestEntry();
    }

    const cacheKey = this.generateCacheKey(task);
    this.cache.set(cacheKey, {
      key: cacheKey,
      result,
      timestamp: Date.now(),
      hits: 0,
      size: JSON.stringify(result).length
    });
  }

  /**
   * Generate cache key for task
   */
  private generateCacheKey(task: BMadTask): string {
    return `${task.id}-${task.complexity}-${task.type}-${task.level}`;
  }

  /**
   * Evict oldest cache entry
   */
  private evictOldestEntry(): void {
    let oldestKey: string | null = null;
    let oldestTime = Date.now();

    this.cache.forEach((entry, key) => {
      if (entry.timestamp < oldestTime) {
        oldestTime = entry.timestamp;
        oldestKey = key;
      }
    });

    if (oldestKey) {
      this.cache.delete(oldestKey);
    }
  }

  /**
   * Create atomic result for tasks that cannot be decomposed
   */
  private createAtomicResult(task: BMadTask, reason: string): DecompositionResult {
    const atomicTask = {
      ...task,
      type: TaskType.ATOMIC,
      children: []
    };

    return {
      originalTask: task,
      subtasks: [atomicTask],
      strategy: 'atomic',
      depth: task.level,
      metrics: this.initializeMetrics(),
      validationResults: [],
      confidence: 0.95
    };
  }

  /**
   * Initialize metrics
   */
  private initializeMetrics(): DecompositionMetrics {
    return {
      startTime: Date.now(),
      endTime: Date.now(),
      totalTasks: 0,
      maxDepth: 0,
      avgComplexity: 0,
      strategyUsage: new Map(),
      memoryUsed: 0,
      cacheHitRate: 0
    };
  }

  /**
   * Update global metrics
   */
  private updateGlobalMetrics(metrics: DecompositionMetrics): void {
    this.metrics = {
      ...this.metrics,
      totalTasks: this.metrics.totalTasks + metrics.totalTasks,
      maxDepth: Math.max(this.metrics.maxDepth, metrics.maxDepth),
      avgComplexity: (this.metrics.avgComplexity + metrics.avgComplexity) / 2,
      memoryUsed: Math.max(this.metrics.memoryUsed, metrics.memoryUsed),
      cacheHitRate: this.calculateCacheHitRate()
    };

    // Merge strategy usage
    metrics.strategyUsage.forEach((count, strategy) => {
      this.metrics.strategyUsage.set(
        strategy,
        (this.metrics.strategyUsage.get(strategy) || 0) + count
      );
    });
  }

  /**
   * Register default strategies
   */
  private registerDefaultStrategies(): void {
    if (this.config.strategies.includes('functional')) {
      this.register(new FunctionalDecompositionStrategy());
    }
    if (this.config.strategies.includes('temporal')) {
      this.register(new TemporalDecompositionStrategy());
    }
    if (this.config.strategies.includes('data-driven')) {
      this.register(new DataDrivenDecompositionStrategy());
    }
    if (this.config.strategies.includes('complexity-based')) {
      this.register(new ComplexityBasedDecompositionStrategy());
    }
    if (this.config.strategies.includes('risk-based')) {
      this.register(new RiskBasedDecompositionStrategy());
    }
    if (this.config.strategies.includes('domain-specific')) {
      this.register(new DomainSpecificDecompositionStrategy());
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): DecompositionMetrics {
    return { ...this.metrics };
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Reset engine
   */
  reset(): void {
    this.cache.clear();
    this.taskGraph = new Graph({ directed: true });
    this.metrics = this.initializeMetrics();
  }
}

/**
 * Performance monitor for tracking decomposition performance
 */
class PerformanceMonitor {
  private marks: Map<string, number> = new Map();

  mark(name: string): void {
    this.marks.set(name, performance.now());
  }

  measure(name: string, startMark: string, endMark?: string): number {
    const start = this.marks.get(startMark) || 0;
    const end = endMark ? (this.marks.get(endMark) || performance.now()) : performance.now();
    return end - start;
  }

  clear(): void {
    this.marks.clear();
  }
}

/**
 * Simple async mutex for thread safety
 */
class AsyncMutex {
  private mutex = Promise.resolve();

  async acquire(): Promise<() => void> {
    let release: () => void;
    const oldMutex = this.mutex;

    this.mutex = new Promise(resolve => {
      release = resolve;
    });

    await oldMutex;
    return release!;
  }
}
