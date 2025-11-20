/**
 * @fileoverview Task Graph Implementation
 * @module @forge/agent-tasks/graph
 * @version 1.0.0
 *
 * Directed acyclic graph for managing task dependencies and execution order.
 */
import { Task, TaskId, TaskGraph, TraversalOptions } from '../types';
interface GraphNode {
    task: Task;
    dependencies: Set<TaskId>;
    dependents: Set<TaskId>;
    level: number;
    visited: boolean;
}
/**
 * Directed acyclic graph for task dependency management
 */
export declare class TaskGraphImpl implements TaskGraph {
    private nodes;
    private topologicalOrder;
    private levels;
    constructor();
    /**
     * Add a task to the graph
     */
    addTask(task: Task): void;
    /**
     * Remove a task from the graph
     */
    removeTask(taskId: TaskId): boolean;
    /**
     * Add a dependency between tasks
     */
    addDependency(fromId: TaskId, toId: TaskId): void;
    /**
     * Remove a dependency between tasks
     */
    removeDependency(fromId: TaskId, toId: TaskId): boolean;
    /**
     * Get a task by ID
     */
    getTask(taskId: TaskId): Task | undefined;
    /**
     * Get all tasks
     */
    getTasks(): Task[];
    /**
     * Get direct dependencies of a task
     */
    getDependencies(taskId: TaskId): TaskId[];
    /**
     * Get direct dependents of a task
     */
    getDependents(taskId: TaskId): TaskId[];
    /**
     * Get all ancestors (transitive dependencies)
     */
    getAncestors(taskId: TaskId): TaskId[];
    /**
     * Get all descendants (transitive dependents)
     */
    getDescendants(taskId: TaskId): TaskId[];
    /**
     * Get topological execution order
     */
    getExecutionOrder(): TaskId[];
    /**
     * Check if graph has cycles
     */
    hasCycle(): boolean;
    /**
     * Check if graph is acyclic
     */
    isAcyclic(): boolean;
    /**
     * Get subgraph rooted at a specific task
     */
    getSubgraph(rootId: TaskId): TaskGraph;
    /**
     * Merge another graph into this one
     */
    merge(other: TaskGraph): void;
    /**
     * Clone the graph
     */
    clone(): TaskGraph;
    /**
     * Get graph statistics
     */
    getStatistics(): {
        nodeCount: number;
        edgeCount: number;
        maxDegree: number;
        avgDegree: number;
        depth: number;
        width: number;
        components: number;
    };
    /**
     * Get tasks by level
     */
    getLevels(): Map<number, TaskId[]>;
    /**
     * Get critical path (longest path through the graph)
     */
    getCriticalPath(): TaskId[];
    /**
     * Check if adding an edge would create a cycle
     */
    private hasCycleAfterEdge;
    /**
     * Calculate task levels
     */
    private calculateLevels;
    /**
     * Count connected components
     */
    private countComponents;
    /**
     * Traverse graph with options
     */
    traverse(startId: TaskId, options: TraversalOptions, callback: (taskId: TaskId, depth: number) => void): void;
}
export { GraphNode };
//# sourceMappingURL=task-graph.d.ts.map