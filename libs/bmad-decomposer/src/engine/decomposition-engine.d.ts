/**
 * B-MAD Decomposition Engine
 * @module bmad-decomposer/engine
 * @description Core engine for breaking down complex tasks into atomic units
 */
import { EventEmitter } from 'events';
import { BMadTask, RecursionConfig } from '@forge/bmad-core';
import { DecompositionStrategy, DecompositionResult, DecompositionOptions } from '../types/decomposition.types';
/**
 * Configuration for the decomposition engine
 */
export interface DecompositionEngineConfig {
    maxDepth: number;
    maxBreadth: number;
    atomicTaskSize: number;
    parallelizationThreshold: number;
    confidenceThreshold: number;
    enableCaching: boolean;
    enableValidation: boolean;
    recursionConfig: RecursionConfig;
}
/**
 * Decomposition statistics
 */
interface DecompositionStats {
    totalTasks: number;
    atomicTasks: number;
    compositeTasks: number;
    averageDepth: number;
    maxDepth: number;
    decompositionTime: number;
    strategyUsage: Map<string, number>;
}
/**
 * Main decomposition engine for B-MAD
 */
export declare class DecompositionEngine extends EventEmitter {
    private strategies;
    private cache;
    private stats;
    private config;
    private currentDepth;
    private taskCounter;
    constructor(config?: Partial<DecompositionEngineConfig>);
    /**
     * Initialize default decomposition strategies
     */
    private initializeStrategies;
    /**
     * Register a decomposition strategy
     */
    registerStrategy(name: string, strategy: DecompositionStrategy): void;
    /**
     * Main decomposition method - breaks down a complex task into atomic units
     */
    decompose(task: BMadTask | any, options?: DecompositionOptions): Promise<DecompositionResult>;
    /**
     * Recursive decomposition of tasks
     */
    private recursiveDecompose;
    /**
     * Check if a task is atomic (cannot be decomposed further)
     */
    private isAtomic;
    /**
     * Create an atomic task from a BMadTask
     */
    private createAtomicTask;
    /**
     * Select the best strategy for decomposing a task
     */
    private selectStrategy;
    /**
     * Score a strategy for a given task
     */
    private scoreStrategy;
    /**
     * Check if strategy matches task type
     */
    private strategyMatchesTaskType;
    /**
     * Build a hierarchical task tree from atomic tasks
     */
    private buildTaskTree;
    /**
     * Populate tree node with children
     */
    private populateTreeNode;
    /**
     * Calculate dependencies between atomic tasks
     */
    private calculateDependencies;
    /**
     * Check if task A depends on task B based on data flow
     */
    private hasDataDependency;
    /**
     * Remove circular dependencies using DFS
     */
    private removeCircularDependencies;
    /**
     * Determine execution order using topological sort
     */
    private determineExecutionOrder;
    /**
     * Validate the decomposition result
     */
    private validateDecomposition;
    /**
     * Helper methods
     */
    private estimateTaskSize;
    private canParallelize;
    private generateCacheKey;
    private getStrategyName;
    private ensureBMadTask;
    private findReachableTasks;
    private calculateOverallConfidence;
    private calculateComplexityScore;
    private calculatePerformanceScore;
    private calculateMaintainabilityScore;
    private updateStatistics;
    /**
     * Get current statistics
     */
    getStatistics(): DecompositionStats;
    /**
     * Clear cache
     */
    clearCache(): void;
    /**
     * Reset engine
     */
    reset(): void;
}
export {};
//# sourceMappingURL=decomposition-engine.d.ts.map