/**
 * @fileoverview Task decomposition engine with B-Mad methodology
 * @module @forge/agent-orchestrator/decomposition
 * @version 1.0.0
 * @license MIT
 */

import type { Task, TaskType, TaskPriority, TaskContext } from '@forge/agent-tasks';
import type { AgentType } from '@forge/agent-core';
import type {
  DecomposedTask,
  SubTask,
  DecompositionStrategy,
  DecompositionMetadata,
  BMadDecomposition,
  BMadConfig,
  BreakResult,
  MakeResult,
  AssembleResult,
  DeliverResult,
  ComponentTask,
  ComponentType,
  ExecutableTask,
  AssemblyPlan,
  DeliveryPlan,
  DependencyGraph,
  ComplexityAnalysis,
  ExecutionOrder,
  ResourceEstimate,
} from '../types';
import { DecompositionError, CircularDependencyError, TaskComplexityError } from '../errors';

/**
 * Task decomposer with multiple strategies
 */
export class TaskDecomposer {
  private readonly config: BMadConfig;
  private readonly strategies: Map<DecompositionStrategy, IDecompositionStrategy>;
  private readonly metricsCollector: MetricsCollector;

  constructor(config: Partial<BMadConfig> = {}) {
    this.config = {
      enableBreak: true,
      enableMake: true,
      enableAssemble: true,
      enableDeliver: true,
      maxDepth: config.maxDepth ?? 5,
      minTaskSize: config.minTaskSize ?? 1,
      parallelThreshold: config.parallelThreshold ?? 3,
      optimizationPasses: config.optimizationPasses ?? 3,
      ...config,
    };

    this.strategies = new Map();
    this.metricsCollector = new MetricsCollector();

    // Initialize strategies
    this.initializeStrategies();
  }

  /**
   * Initialize decomposition strategies
   */
  private initializeStrategies(): void {
    this.strategies.set(DecompositionStrategy.BMAD, new BMadStrategy(this.config));
    this.strategies.set(DecompositionStrategy.HIERARCHICAL, new HierarchicalStrategy());
    this.strategies.set(DecompositionStrategy.FUNCTIONAL, new FunctionalStrategy());
    this.strategies.set(DecompositionStrategy.TEMPORAL, new TemporalStrategy());
    this.strategies.set(DecompositionStrategy.DATA_FLOW, new DataFlowStrategy());
    this.strategies.set(DecompositionStrategy.HYBRID, new HybridStrategy());
  }

  /**
   * Decompose a task using specified strategy
   */
  public async decompose(
    task: Task,
    strategy: DecompositionStrategy = DecompositionStrategy.BMAD
  ): Promise<DecomposedTask> {
    const startTime = Date.now();

    try {
      // Validate task
      this.validateTask(task);

      // Get strategy
      const decomposer = this.strategies.get(strategy);
      if (!decomposer) {
        throw new DecompositionError(`Unknown strategy: ${strategy}`);
      }

      // Perform decomposition
      const result = await decomposer.decompose(task);

      // Validate result
      this.validateDecomposition(result);

      // Optimize decomposition
      const optimized = await this.optimizeDecomposition(result);

      // Collect metrics
      const duration = Date.now() - startTime;
      this.metricsCollector.recordDecomposition(optimized, duration);

      return optimized;
    } catch (error) {
      throw new DecompositionError(
        `Decomposition failed: ${error instanceof Error ? error.message : String(error)}`,
        { taskId: task.id, strategy }
      );
    }
  }

  /**
   * Apply B-Mad decomposition
   */
  public async applyBMad(task: Task): Promise<BMadDecomposition> {
    const startTime = Date.now();
    const bmadStrategy = this.strategies.get(DecompositionStrategy.BMAD) as BMadStrategy;
    
    if (!bmadStrategy) {
      throw new DecompositionError('B-Mad strategy not initialized');
    }

    return bmadStrategy.executeBMad(task);
  }

  /**
   * Validate task before decomposition
   */
  private validateTask(task: Task): void {
    if (!task.id) {
      throw new DecompositionError('Task must have an ID');
    }

    if (!task.name) {
      throw new DecompositionError('Task must have a name');
    }

    if (!task.type) {
      throw new DecompositionError('Task must have a type');
    }

    // Check task complexity
    const complexity = this.calculateComplexity(task);
    if (complexity > 1000) {
      throw new TaskComplexityError(complexity, 1000, task.id);
    }
  }

  /**
   * Calculate task complexity
   */
  private calculateComplexity(task: Task): number {
    let complexity = 1;

    // Factor in task metadata
    if (task.metadata) {
      complexity += Object.keys(task.metadata).length * 0.5;
    }

    // Factor in context
    if (task.context) {
      complexity += Object.keys(task.context).length * 0.3;
    }

    // Factor in dependencies
    if (task.dependencies) {
      complexity += task.dependencies.length * 2;
    }

    // Factor in priority
    if (task.priority === TaskPriority.CRITICAL) {
      complexity *= 2;
    } else if (task.priority === TaskPriority.HIGH) {
      complexity *= 1.5;
    }

    return Math.round(complexity);
  }

  /**
   * Validate decomposition result
   */
  private validateDecomposition(decomposition: DecomposedTask): void {
    if (!decomposition.subtasks || decomposition.subtasks.length === 0) {
      throw new DecompositionError('Decomposition produced no subtasks');
    }

    // Check for circular dependencies
    const cycles = this.detectCycles(decomposition.dependencies);
    if (cycles.length > 0) {
      throw new CircularDependencyError(cycles[0]);
    }

    // Validate subtask IDs are unique
    const ids = new Set<string>();
    for (const subtask of decomposition.subtasks) {
      if (ids.has(subtask.id)) {
        throw new DecompositionError(`Duplicate subtask ID: ${subtask.id}`);
      }
      ids.add(subtask.id);
    }
  }

  /**
   * Detect cycles in dependency graph
   */
  private detectCycles(dependencies: DependencyGraph): string[][] {
    const cycles: string[][] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const detectCycleDFS = (node: string, path: string[]): void => {
      visited.add(node);
      recursionStack.add(node);
      path.push(node);

      // Get edges from this node
      const edges = dependencies.edges.filter(e => e.source === node);
      
      for (const edge of edges) {
        if (!visited.has(edge.target)) {
          detectCycleDFS(edge.target, [...path]);
        } else if (recursionStack.has(edge.target)) {
          // Found a cycle
          const cycleStart = path.indexOf(edge.target);
          cycles.push([...path.slice(cycleStart), edge.target]);
        }
      }

      recursionStack.delete(node);
    };

    // Check all nodes
    for (const [nodeId] of dependencies.nodes) {
      if (!visited.has(nodeId)) {
        detectCycleDFS(nodeId, []);
      }
    }

    return cycles;
  }

  /**
   * Optimize decomposition
   */
  private async optimizeDecomposition(
    decomposition: DecomposedTask
  ): Promise<DecomposedTask> {
    let optimized = decomposition;

    for (let pass = 0; pass < this.config.optimizationPasses; pass++) {
      optimized = await this.optimizationPass(optimized);
    }

    return optimized;
  }

  /**
   * Single optimization pass
   */
  private async optimizationPass(
    decomposition: DecomposedTask
  ): Promise<DecomposedTask> {
    const optimized = { ...decomposition };

    // Merge small tasks
    optimized.subtasks = this.mergeSmallTasks(optimized.subtasks);

    // Identify parallelizable tasks
    this.identifyParallelizableTasks(optimized.subtasks, optimized.dependencies);

    // Balance workload
    optimized.subtasks = this.balanceWorkload(optimized.subtasks);

    // Update metadata
    optimized.metadata = {
      ...optimized.metadata,
      optimizations: [
        ...(optimized.metadata.optimizations || []),
        `Pass ${this.config.optimizationPasses}`,
      ],
    };

    return optimized;
  }

  /**
   * Merge small tasks together
   */
  private mergeSmallTasks(subtasks: SubTask[]): SubTask[] {
    const merged: SubTask[] = [];
    let buffer: SubTask[] = [];

    for (const task of subtasks) {
      if (task.complexity < this.config.minTaskSize) {
        buffer.push(task);
        
        // Merge buffer if it reaches threshold
        if (buffer.length >= this.config.parallelThreshold) {
          merged.push(this.mergeTasks(buffer));
          buffer = [];
        }
      } else {
        // Flush buffer
        if (buffer.length > 0) {
          merged.push(this.mergeTasks(buffer));
          buffer = [];
        }
        merged.push(task);
      }
    }

    // Flush remaining buffer
    if (buffer.length > 0) {
      merged.push(this.mergeTasks(buffer));
    }

    return merged;
  }

  /**
   * Merge multiple tasks into one
   */
  private mergeTasks(tasks: SubTask[]): SubTask {
    const mergedId = tasks.map(t => t.id).join('-');
    const mergedName = tasks.map(t => t.name).join(' + ');
    const totalComplexity = tasks.reduce((sum, t) => sum + t.complexity, 0);
    
    return {
      ...tasks[0],
      id: mergedId,
      name: mergedName,
      complexity: totalComplexity,
      parallelizable: tasks.every(t => t.parallelizable),
    };
  }

  /**
   * Identify tasks that can run in parallel
   */
  private identifyParallelizableTasks(
    subtasks: SubTask[],
    dependencies: DependencyGraph
  ): void {
    for (const task of subtasks) {
      // Check if task has dependencies
      const hasDependencies = dependencies.edges.some(
        edge => edge.target === task.id
      );
      
      // Task is parallelizable if no dependencies
      task.parallelizable = !hasDependencies;
    }
  }

  /**
   * Balance workload across subtasks
   */
  private balanceWorkload(subtasks: SubTask[]): SubTask[] {
    const avgComplexity = subtasks.reduce((sum, t) => sum + t.complexity, 0) / subtasks.length;
    const threshold = avgComplexity * 2;

    return subtasks.map(task => {
      if (task.complexity > threshold) {
        // Mark for further decomposition
        task.metadata = {
          ...task.metadata,
          needsFurtherDecomposition: true,
        };
      }
      return task;
    });
  }

  /**
   * Get decomposition metrics
   */
  public getMetrics(): DecompositionMetrics {
    return this.metricsCollector.getMetrics();
  }
}

/**
 * Decomposition strategy interface
 */
interface IDecompositionStrategy {
  decompose(task: Task): Promise<DecomposedTask>;
}

/**
 * B-Mad decomposition strategy
 */
class BMadStrategy implements IDecompositionStrategy {
  constructor(private readonly config: BMadConfig) {}

  public async decompose(task: Task): Promise<DecomposedTask> {
    const bmad = await this.executeBMad(task);
    return this.convertToDecomposed(bmad);
  }

  public async executeBMad(task: Task): Promise<BMadDecomposition> {
    const startTime = Date.now();

    // Phase 1: Break
    const breakResult = this.config.enableBreak
      ? await this.breakPhase(task)
      : this.createDefaultBreakResult(task);

    // Phase 2: Make
    const makeResult = this.config.enableMake
      ? await this.makePhase(breakResult)
      : this.createDefaultMakeResult(breakResult);

    // Phase 3: Assemble
    const assembleResult = this.config.enableAssemble
      ? await this.assemblePhase(makeResult)
      : this.createDefaultAssembleResult(makeResult);

    // Phase 4: Deliver
    const deliverResult = this.config.enableDeliver
      ? await this.deliverPhase(assembleResult)
      : this.createDefaultDeliverResult(assembleResult);

    const duration = Date.now() - startTime;

    return {
      originalTask: task,
      breakResult,
      makeResult,
      assembleResult,
      deliverResult,
      totalSubtasks: makeResult.tasks.length,
      estimatedTime: this.estimateTime(makeResult),
      score: this.calculateScore(breakResult, makeResult, assembleResult, deliverResult),
    };
  }

  private async breakPhase(task: Task): Promise<BreakResult> {
    const startTime = Date.now();
    const components = this.identifyComponents(task);
    const dependencies = this.buildDependencyGraph(components);
    const complexity = this.analyzeComplexity(components);

    return {
      components,
      dependencies,
      complexity,
      strategy: 'functional-decomposition',
      duration: Date.now() - startTime,
    };
  }

  private async makePhase(breakResult: BreakResult): Promise<MakeResult> {
    const startTime = Date.now();
    const tasks = this.createExecutableTasks(breakResult.components);
    const executionOrder = this.determineExecutionOrder(tasks, breakResult.dependencies);
    const resourceRequirements = this.estimateResources(tasks);

    return {
      tasks,
      executionOrder,
      resourceRequirements,
      strategy: 'task-generation',
      duration: Date.now() - startTime,
    };
  }

  private async assemblePhase(makeResult: MakeResult): Promise<AssembleResult> {
    const startTime = Date.now();
    const assemblyPlan = this.createAssemblyPlan(makeResult);
    const integrationPoints = this.identifyIntegrationPoints(makeResult);
    const validationSteps = this.defineValidationSteps(assemblyPlan);

    return {
      assemblyPlan,
      integrationPoints,
      validationSteps,
      strategy: 'sequential-assembly',
      duration: Date.now() - startTime,
    };
  }

  private async deliverPhase(assembleResult: AssembleResult): Promise<DeliverResult> {
    const startTime = Date.now();
    const deliveryPlan = this.createDeliveryPlan(assembleResult);
    const outputs = this.specifyOutputs(assembleResult);
    const qualityChecks = this.defineQualityChecks(outputs);

    return {
      deliveryPlan,
      outputs,
      qualityChecks,
      strategy: 'direct-delivery',
      duration: Date.now() - startTime,
    };
  }

  private identifyComponents(task: Task): ComponentTask[] {
    // Simplified component identification
    return [{
      id: `${task.id}-comp-1`,
      name: `${task.name} Component`,
      type: ComponentType.COMPUTATION,
      inputs: [],
      outputs: [],
      complexity: 1,
      parallelizable: true,
      dependencies: [],
      requiredAgent: AgentType.DEVELOPER,
    }];
  }

  private buildDependencyGraph(components: ComponentTask[]): DependencyGraph {
    const nodes = new Map();
    const edges: any[] = [];

    for (const comp of components) {
      nodes.set(comp.id, {
        id: comp.id,
        type: 'component',
        weight: comp.complexity,
        metadata: {},
      });
    }

    return {
      nodes,
      edges,
      isAcyclic: true,
      criticalPath: [],
      topologicalOrder: Array.from(nodes.keys()),
    };
  }

  private analyzeComplexity(components: ComponentTask[]): ComplexityAnalysis {
    return {
      timeComplexity: 'O(n)',
      spaceComplexity: 'O(n)',
      cyclomaticComplexity: 1,
      cognitiveComplexity: 1,
      score: 1,
      factors: [],
    };
  }

  private createExecutableTasks(components: ComponentTask[]): ExecutableTask[] {
    return components.map(comp => ({
      id: `exec-${comp.id}`,
      componentId: comp.id,
      instructions: {
        agentType: comp.requiredAgent,
        command: 'execute',
        parameters: {},
      },
      resources: {
        cpu: 1,
        memory: 256,
      },
      timeout: 30000,
      retryPolicy: {
        maxAttempts: 3,
        backoffStrategy: BackoffStrategy.EXPONENTIAL,
        initialDelay: 1000,
        maxDelay: 10000,
      },
      successCriteria: {},
    }));
  }

  private determineExecutionOrder(
    tasks: ExecutableTask[],
    dependencies: DependencyGraph
  ): ExecutionOrder {
    return {
      sequential: [tasks.map(t => t.id)],
      parallel: [],
    };
  }

  private estimateResources(tasks: ExecutableTask[]): ResourceEstimate[] {
    return [{
      type: 'cpu',
      amount: tasks.length,
      peak: tasks.length,
      average: 1,
      duration: 30000,
    }];
  }

  private createAssemblyPlan(makeResult: MakeResult): AssemblyPlan {
    return {
      stages: [{
        id: 'stage-1',
        name: 'Assembly Stage 1',
        tasks: makeResult.tasks.map(t => t.id),
        integration: false,
        validation: true,
        dependencies: [],
      }],
      dataFlow: [],
      syncPoints: [],
      timeout: 60000,
    };
  }

  private identifyIntegrationPoints(makeResult: MakeResult): any[] {
    return [];
  }

  private defineValidationSteps(assemblyPlan: AssemblyPlan): any[] {
    return [];
  }

  private createDeliveryPlan(assembleResult: AssembleResult): DeliveryPlan {
    return {
      method: DeliveryMethod.DIRECT,
      destination: 'output',
      schedule: {},
    };
  }

  private specifyOutputs(assembleResult: AssembleResult): any[] {
    return [];
  }

  private defineQualityChecks(outputs: any[]): any[] {
    return [];
  }

  private estimateTime(makeResult: MakeResult): number {
    return makeResult.tasks.length * 1000;
  }

  private calculateScore(
    breakResult: BreakResult,
    makeResult: MakeResult,
    assembleResult: AssembleResult,
    deliverResult: DeliverResult
  ): number {
    return 0.9; // Simplified score
  }

  private convertToDecomposed(bmad: BMadDecomposition): DecomposedTask {
    return {
      originalTaskId: bmad.originalTask.id,
      strategy: DecompositionStrategy.BMAD,
      subtasks: bmad.makeResult.tasks.map((task, i) => ({
        id: task.id,
        name: `Subtask ${i + 1}`,
        type: TaskType.COMPUTE,
        status: 'pending' as any,
        priority: TaskPriority.MEDIUM,
        context: {},
        metadata: {},
        parentId: bmad.originalTask.id,
        sequence: i,
        parallelizable: true,
        complexity: 1,
        requiredAgent: task.instructions.agentType,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      })),
      dependencies: bmad.breakResult.dependencies,
      estimatedTime: bmad.estimatedTime,
      requiredResources: bmad.makeResult.resourceRequirements,
      metadata: {
        timestamp: Date.now(),
        duration: 0,
        levels: 1,
        totalSubtasks: bmad.totalSubtasks,
        optimizations: [],
        score: bmad.score,
      },
    };
  }

  private createDefaultBreakResult(task: Task): BreakResult {
    return {
      components: [],
      dependencies: {
        nodes: new Map(),
        edges: [],
        isAcyclic: true,
        criticalPath: [],
        topologicalOrder: [],
      },
      complexity: {
        timeComplexity: 'O(1)',
        spaceComplexity: 'O(1)',
        cyclomaticComplexity: 1,
        cognitiveComplexity: 1,
        score: 1,
        factors: [],
      },
      strategy: 'none',
      duration: 0,
    };
  }

  private createDefaultMakeResult(breakResult: BreakResult): MakeResult {
    return {
      tasks: [],
      executionOrder: { sequential: [], parallel: [] },
      resourceRequirements: [],
      strategy: 'none',
      duration: 0,
    };
  }

  private createDefaultAssembleResult(makeResult: MakeResult): AssembleResult {
    return {
      assemblyPlan: {
        stages: [],
        dataFlow: [],
        syncPoints: [],
        timeout: 0,
      },
      integrationPoints: [],
      validationSteps: [],
      strategy: 'none',
      duration: 0,
    };
  }

  private createDefaultDeliverResult(assembleResult: AssembleResult): DeliverResult {
    return {
      deliveryPlan: {
        method: DeliveryMethod.DIRECT,
        destination: 'none',
        schedule: {},
      },
      outputs: [],
      qualityChecks: [],
      strategy: 'none',
      duration: 0,
    };
  }
}

// Additional strategy implementations
class HierarchicalStrategy implements IDecompositionStrategy {
  async decompose(task: Task): Promise<DecomposedTask> {
    // Implement hierarchical decomposition
    throw new Error('Hierarchical strategy not yet implemented');
  }
}

class FunctionalStrategy implements IDecompositionStrategy {
  async decompose(task: Task): Promise<DecomposedTask> {
    // Implement functional decomposition
    throw new Error('Functional strategy not yet implemented');
  }
}

class TemporalStrategy implements IDecompositionStrategy {
  async decompose(task: Task): Promise<DecomposedTask> {
    // Implement temporal decomposition
    throw new Error('Temporal strategy not yet implemented');
  }
}

class DataFlowStrategy implements IDecompositionStrategy {
  async decompose(task: Task): Promise<DecomposedTask> {
    // Implement data flow decomposition
    throw new Error('Data flow strategy not yet implemented');
  }
}

class HybridStrategy implements IDecompositionStrategy {
  async decompose(task: Task): Promise<DecomposedTask> {
    // Implement hybrid decomposition
    throw new Error('Hybrid strategy not yet implemented');
  }
}

/**
 * Metrics collector
 */
class MetricsCollector {
  private metrics: DecompositionMetrics = {
    totalDecompositions: 0,
    averageSubtasks: 0,
    averageDuration: 0,
    strategyUsage: new Map(),
  };

  recordDecomposition(decomposition: DecomposedTask, duration: number): void {
    this.metrics.totalDecompositions++;
    this.metrics.averageDuration = 
      (this.metrics.averageDuration * (this.metrics.totalDecompositions - 1) + duration) / 
      this.metrics.totalDecompositions;
    this.metrics.averageSubtasks = 
      (this.metrics.averageSubtasks * (this.metrics.totalDecompositions - 1) + decomposition.subtasks.length) / 
      this.metrics.totalDecompositions;
    
    const count = this.metrics.strategyUsage.get(decomposition.strategy) || 0;
    this.metrics.strategyUsage.set(decomposition.strategy, count + 1);
  }

  getMetrics(): DecompositionMetrics {
    return { ...this.metrics };
  }
}

interface DecompositionMetrics {
  totalDecompositions: number;
  averageSubtasks: number;
  averageDuration: number;
  strategyUsage: Map<DecompositionStrategy, number>;
}

// Enums used in the implementation
enum BackoffStrategy {
  EXPONENTIAL = 'exponential',
  LINEAR = 'linear',
  CONSTANT = 'constant',
}

enum DeliveryMethod {
  DIRECT = 'direct',
  STAGED = 'staged',
  INCREMENTAL = 'incremental',
}
