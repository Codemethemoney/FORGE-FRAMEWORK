/**
 * Dependency Mapper for B-MAD
 * @module bmad-mapper/engine/dependency-mapper
 */
import { BMadTask } from '@forge/bmad-core';
import { AtomicTask } from '@forge/bmad-decomposer';
import { EventEmitter } from 'events';
/**
 * Dependency graph node
 */
export interface DependencyNode {
    id: string;
    taskId: string;
    name: string;
    type: 'task' | 'milestone' | 'gate';
    dependencies: string[];
    dependents: string[];
    level: number;
    criticalPath: boolean;
    estimatedDuration: number;
    earliestStart: number;
    latestStart: number;
    slack: number;
    metadata?: any;
}
/**
 * Dependency edge
 */
export interface DependencyEdge {
    from: string;
    to: string;
    type: 'hard' | 'soft' | 'optional';
    weight: number;
    metadata?: any;
}
/**
 * Dependency graph
 */
export interface DependencyGraph {
    nodes: Map<string, DependencyNode>;
    edges: Map<string, DependencyEdge>;
    adjacencyList: Map<string, Set<string>>;
    reverseAdjacencyList: Map<string, Set<string>>;
    levels: Map<number, Set<string>>;
    criticalPath: string[];
    totalDuration: number;
    metadata?: any;
}
/**
 * Graph visualization options
 */
export interface VisualizationOptions {
    format: 'dot' | 'mermaid' | 'd3' | 'json';
    showCriticalPath?: boolean;
    showSlack?: boolean;
    showDurations?: boolean;
    groupByLevel?: boolean;
    theme?: 'light' | 'dark';
}
/**
 * Dependency analysis result
 */
export interface DependencyAnalysis {
    graph: DependencyGraph;
    criticalPath: string[];
    parallelizableGroups: string[][];
    bottlenecks: string[];
    orphanedTasks: string[];
    circularDependencies: string[][];
    executionOrder: string[];
    statistics: {
        totalTasks: number;
        totalDependencies: number;
        maxDepth: number;
        criticalPathLength: number;
        parallelismFactor: number;
        averageFanOut: number;
        averageFanIn: number;
    };
}
/**
 * Dependency mapper implementation
 */
export declare class DependencyMapper extends EventEmitter {
    private config?;
    private cache;
    private performanceMetrics;
    constructor(config?: {
        maxCacheSize?: number;
        enableCaching?: boolean;
        resolutionTimeout?: number;
    } | undefined);
    /**
     * Map dependencies for tasks
     */
    mapDependencies(tasks: (BMadTask | AtomicTask)[]): Promise<DependencyAnalysis>;
    /**
     * Build dependency graph from tasks
     */
    private buildGraph;
    /**
     * Calculate task levels using topological sorting
     */
    private calculateLevels;
    /**
     * Calculate critical path using CPM algorithm
     */
    private calculateCriticalPath;
    /**
     * Topological sort using DFS
     */
    private topologicalSort;
    /**
     * Analyze dependency graph
     */
    private analyzeGraph;
    /**
     * Find groups of tasks that can be parallelized
     */
    private findParallelizableGroups;
    /**
     * Find bottleneck tasks
     */
    private findBottlenecks;
    /**
     * Find orphaned tasks (no dependencies and no dependents)
     */
    private findOrphanedTasks;
    /**
     * Find circular dependencies using DFS
     */
    private findCircularDependencies;
    /**
     * Calculate optimal execution order
     */
    private calculateExecutionOrder;
    /**
     * Calculate graph statistics
     */
    private calculateStatistics;
    /**
     * Visualize dependency graph
     */
    visualize(analysis: DependencyAnalysis, options: VisualizationOptions): Promise<string>;
    /**
     * Generate DOT format visualization
     */
    private generateDotVisualization;
    /**
     * Generate Mermaid format visualization
     */
    private generateMermaidVisualization;
    /**
     * Generate D3.js format visualization
     */
    private generateD3Visualization;
    /**
     * Generate JSON format visualization
     */
    private generateJSONVisualization;
    /**
     * Get estimated duration for a task
     */
    private getTaskDuration;
    /**
     * Calculate total duration along critical path
     */
    private calculateTotalDuration;
    /**
     * Generate cache key for tasks
     */
    private getCacheKey;
    /**
     * Cache analysis result
     */
    private cacheAnalysis;
    /**
     * Record performance metric
     */
    private recordPerformance;
    /**
     * Get performance metrics
     */
    getPerformanceMetrics(): Map<string, number>;
    /**
     * Clear cache
     */
    clearCache(): void;
}
//# sourceMappingURL=dependency-mapper.d.ts.map