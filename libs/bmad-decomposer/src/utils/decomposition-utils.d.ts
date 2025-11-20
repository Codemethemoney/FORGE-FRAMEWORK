/**
 * Decomposition Utilities
 * @module bmad-decomposer/utils
 * @description Utility functions for task decomposition
 */
import { BMadTask, ComplexityLevel, TaskType } from '@forge/bmad-core';
import { Graph } from 'graphlib';
/**
 * Calculate the critical path through a task graph
 */
export declare function findCriticalPath(graph: Graph): string[];
/**
 * Topological sort of graph nodes
 */
export declare function topologicalSort(graph: Graph): string[];
/**
 * Identify parallel task groups
 */
export declare function identifyParallelGroups(tasks: BMadTask[]): BMadTask[][];
/**
 * Estimate total execution time for task tree
 */
export declare function estimateTotalTime(task: BMadTask, includeParallel?: boolean): number;
/**
 * Count total tasks in tree
 */
export declare function countTotalTasks(task: BMadTask): number;
/**
 * Get maximum depth of task tree
 */
export declare function getMaxDepth(task: BMadTask): number;
/**
 * Calculate average complexity
 */
export declare function calculateAverageComplexity(tasks: BMadTask[]): number;
/**
 * Flatten task tree into list
 */
export declare function flattenTaskTree(task: BMadTask): BMadTask[];
/**
 * Find task by ID in tree
 */
export declare function findTaskById(root: BMadTask, id: string): BMadTask | null;
/**
 * Validate task dependencies
 */
export declare function validateDependencies(tasks: BMadTask[]): {
    valid: boolean;
    errors: string[];
};
/**
 * Calculate task priority score
 */
export declare function calculatePriorityScore(task: BMadTask): number;
/**
 * Group tasks by type
 */
export declare function groupTasksByType(tasks: BMadTask[]): Map<TaskType, BMadTask[]>;
/**
 * Calculate resource utilization
 */
export declare function calculateResourceUtilization(tasks: BMadTask[], maxParallel?: number): {
    peakUtilization: number;
    averageUtilization: number;
    timeline: Array<{
        time: number;
        utilization: number;
    }>;
};
/**
 * Complexity level to string
 */
export declare function complexityToString(level: ComplexityLevel): string;
/**
 * Task type to string
 */
export declare function taskTypeToString(type: TaskType): string;
//# sourceMappingURL=decomposition-utils.d.ts.map