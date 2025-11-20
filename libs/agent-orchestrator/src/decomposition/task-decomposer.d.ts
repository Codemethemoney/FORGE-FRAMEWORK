/**
 * @fileoverview Task decomposition engine with B-Mad methodology
 * @module @forge/agent-orchestrator/decomposition
 * @version 1.0.0
 * @license MIT
 */
import type { Task } from '@forge/agent-tasks';
import type { DecomposedTask, DecompositionStrategy, BMadDecomposition, BMadConfig } from '../types';
/**
 * Task decomposer with multiple strategies
 */
export declare class TaskDecomposer {
    private readonly config;
    private readonly strategies;
    private readonly metricsCollector;
    constructor(config?: Partial<BMadConfig>);
    /**
     * Initialize decomposition strategies
     */
    private initializeStrategies;
    /**
     * Decompose a task using specified strategy
     */
    decompose(task: Task, strategy?: DecompositionStrategy): Promise<DecomposedTask>;
    /**
     * Apply B-Mad decomposition
     */
    applyBMad(task: Task): Promise<BMadDecomposition>;
    /**
     * Validate task before decomposition
     */
    private validateTask;
    /**
     * Calculate task complexity
     */
    private calculateComplexity;
    /**
     * Validate decomposition result
     */
    private validateDecomposition;
    /**
     * Detect cycles in dependency graph
     */
    private detectCycles;
    /**
     * Optimize decomposition
     */
    private optimizeDecomposition;
    /**
     * Single optimization pass
     */
    private optimizationPass;
    /**
     * Merge small tasks together
     */
    private mergeSmallTasks;
    /**
     * Merge multiple tasks into one
     */
    private mergeTasks;
    /**
     * Identify tasks that can run in parallel
     */
    private identifyParallelizableTasks;
    /**
     * Balance workload across subtasks
     */
    private balanceWorkload;
    /**
     * Get decomposition metrics
     */
    getMetrics(): DecompositionMetrics;
}
interface DecompositionMetrics {
    totalDecompositions: number;
    averageSubtasks: number;
    averageDuration: number;
    strategyUsage: Map<DecompositionStrategy, number>;
}
export {};
//# sourceMappingURL=task-decomposer.d.ts.map