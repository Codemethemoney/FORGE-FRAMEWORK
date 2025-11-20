"use strict";
/**
 * @fileoverview Task Graph Implementation
 * @module @forge/agent-tasks/graph
 * @version 1.0.0
 *
 * Directed acyclic graph for managing task dependencies and execution order.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaskGraphImpl = void 0;
// ============================================================================
// Task Graph Implementation
// ============================================================================
/**
 * Directed acyclic graph for task dependency management
 */
class TaskGraphImpl {
    nodes;
    topologicalOrder;
    levels;
    constructor() {
        this.nodes = new Map();
        this.topologicalOrder = null;
        this.levels = new Map();
    }
    /**
     * Add a task to the graph
     */
    addTask(task) {
        if (this.nodes.has(task.metadata.id)) {
            throw new Error(`Task ${task.metadata.id} already exists in graph`);
        }
        const node = {
            task,
            dependencies: new Set(),
            dependents: new Set(),
            level: 0,
            visited: false
        };
        this.nodes.set(task.metadata.id, node);
        // Add dependencies from task definition
        if (task.dependencies.requires) {
            for (const depId of task.dependencies.requires) {
                this.addDependency(depId, task.metadata.id);
            }
        }
        if (task.dependencies.blocks) {
            for (const blockedId of task.dependencies.blocks) {
                this.addDependency(task.metadata.id, blockedId);
            }
        }
        // Invalidate cached order
        this.topologicalOrder = null;
    }
    /**
     * Remove a task from the graph
     */
    removeTask(taskId) {
        const node = this.nodes.get(taskId);
        if (!node) {
            return false;
        }
        // Remove from dependencies
        for (const depId of node.dependencies) {
            const depNode = this.nodes.get(depId);
            if (depNode) {
                depNode.dependents.delete(taskId);
            }
        }
        // Remove from dependents
        for (const depId of node.dependents) {
            const depNode = this.nodes.get(depId);
            if (depNode) {
                depNode.dependencies.delete(taskId);
            }
        }
        // Remove node
        this.nodes.delete(taskId);
        // Invalidate cached order
        this.topologicalOrder = null;
        return true;
    }
    /**
     * Add a dependency between tasks
     */
    addDependency(fromId, toId) {
        if (fromId === toId) {
            throw new Error('Cannot add self-dependency');
        }
        // Ensure both tasks exist
        let fromNode = this.nodes.get(fromId);
        let toNode = this.nodes.get(toId);
        if (!fromNode) {
            throw new Error(`Task ${fromId} not found in graph`);
        }
        if (!toNode) {
            throw new Error(`Task ${toId} not found in graph`);
        }
        // Add dependency
        toNode.dependencies.add(fromId);
        fromNode.dependents.add(toId);
        // Check for cycles
        if (this.hasCycleAfterEdge(fromId, toId)) {
            // Revert the change
            toNode.dependencies.delete(fromId);
            fromNode.dependents.delete(toId);
            throw new Error('Adding dependency would create a cycle');
        }
        // Invalidate cached order
        this.topologicalOrder = null;
    }
    /**
     * Remove a dependency between tasks
     */
    removeDependency(fromId, toId) {
        const fromNode = this.nodes.get(fromId);
        const toNode = this.nodes.get(toId);
        if (!fromNode || !toNode) {
            return false;
        }
        const removed = toNode.dependencies.delete(fromId);
        fromNode.dependents.delete(toId);
        if (removed) {
            // Invalidate cached order
            this.topologicalOrder = null;
        }
        return removed;
    }
    /**
     * Get a task by ID
     */
    getTask(taskId) {
        return this.nodes.get(taskId)?.task;
    }
    /**
     * Get all tasks
     */
    getTasks() {
        return Array.from(this.nodes.values()).map(node => node.task);
    }
    /**
     * Get direct dependencies of a task
     */
    getDependencies(taskId) {
        const node = this.nodes.get(taskId);
        return node ? Array.from(node.dependencies) : [];
    }
    /**
     * Get direct dependents of a task
     */
    getDependents(taskId) {
        const node = this.nodes.get(taskId);
        return node ? Array.from(node.dependents) : [];
    }
    /**
     * Get all ancestors (transitive dependencies)
     */
    getAncestors(taskId) {
        const ancestors = new Set();
        const visited = new Set();
        const dfs = (id) => {
            if (visited.has(id)) {
                return;
            }
            visited.add(id);
            const node = this.nodes.get(id);
            if (node) {
                for (const depId of node.dependencies) {
                    ancestors.add(depId);
                    dfs(depId);
                }
            }
        };
        dfs(taskId);
        return Array.from(ancestors);
    }
    /**
     * Get all descendants (transitive dependents)
     */
    getDescendants(taskId) {
        const descendants = new Set();
        const visited = new Set();
        const dfs = (id) => {
            if (visited.has(id)) {
                return;
            }
            visited.add(id);
            const node = this.nodes.get(id);
            if (node) {
                for (const depId of node.dependents) {
                    descendants.add(depId);
                    dfs(depId);
                }
            }
        };
        dfs(taskId);
        return Array.from(descendants);
    }
    /**
     * Get topological execution order
     */
    getExecutionOrder() {
        if (this.topologicalOrder) {
            return [...this.topologicalOrder];
        }
        // Check for cycles first
        if (this.hasCycle()) {
            throw new Error('Cannot determine execution order: graph contains cycles');
        }
        const order = [];
        const inDegree = new Map();
        const queue = [];
        // Calculate in-degree for each node
        for (const [taskId, node] of this.nodes) {
            inDegree.set(taskId, node.dependencies.size);
            if (node.dependencies.size === 0) {
                queue.push(taskId);
            }
        }
        // Kahn's algorithm for topological sort
        while (queue.length > 0) {
            const taskId = queue.shift();
            order.push(taskId);
            const node = this.nodes.get(taskId);
            if (node) {
                for (const dependent of node.dependents) {
                    const degree = inDegree.get(dependent) - 1;
                    inDegree.set(dependent, degree);
                    if (degree === 0) {
                        queue.push(dependent);
                    }
                }
            }
        }
        // Cache the result
        this.topologicalOrder = order;
        // Calculate levels
        this.calculateLevels(order);
        return [...order];
    }
    /**
     * Check if graph has cycles
     */
    hasCycle() {
        const white = new Set(this.nodes.keys()); // Not visited
        const gray = new Set(); // Currently visiting
        const black = new Set(); // Visited
        const dfs = (taskId) => {
            white.delete(taskId);
            gray.add(taskId);
            const node = this.nodes.get(taskId);
            if (node) {
                for (const dependent of node.dependents) {
                    if (gray.has(dependent)) {
                        return true; // Found cycle
                    }
                    if (white.has(dependent)) {
                        if (dfs(dependent)) {
                            return true;
                        }
                    }
                }
            }
            gray.delete(taskId);
            black.add(taskId);
            return false;
        };
        for (const taskId of white) {
            if (dfs(taskId)) {
                return true;
            }
        }
        return false;
    }
    /**
     * Check if graph is acyclic
     */
    isAcyclic() {
        return !this.hasCycle();
    }
    /**
     * Get subgraph rooted at a specific task
     */
    getSubgraph(rootId) {
        const subgraph = new TaskGraphImpl();
        const visited = new Set();
        const dfs = (taskId) => {
            if (visited.has(taskId)) {
                return;
            }
            visited.add(taskId);
            const node = this.nodes.get(taskId);
            if (node) {
                subgraph.addTask(node.task);
                for (const dependent of node.dependents) {
                    dfs(dependent);
                }
            }
        };
        dfs(rootId);
        // Rebuild dependencies
        for (const taskId of visited) {
            const node = this.nodes.get(taskId);
            if (node) {
                for (const depId of node.dependencies) {
                    if (visited.has(depId)) {
                        subgraph.addDependency(depId, taskId);
                    }
                }
            }
        }
        return subgraph;
    }
    /**
     * Merge another graph into this one
     */
    merge(other) {
        // Add all tasks from other graph
        for (const task of other.getTasks()) {
            if (!this.nodes.has(task.metadata.id)) {
                this.addTask(task);
            }
        }
        // Add all dependencies
        for (const task of other.getTasks()) {
            const deps = other.getDependencies(task.metadata.id);
            for (const depId of deps) {
                try {
                    this.addDependency(depId, task.metadata.id);
                }
                catch (error) {
                    // Ignore if dependency already exists or would create cycle
                }
            }
        }
    }
    /**
     * Clone the graph
     */
    clone() {
        const cloned = new TaskGraphImpl();
        // Add all tasks
        for (const node of this.nodes.values()) {
            cloned.addTask(node.task);
        }
        // Add all dependencies
        for (const [taskId, node] of this.nodes) {
            for (const depId of node.dependencies) {
                cloned.addDependency(depId, taskId);
            }
        }
        return cloned;
    }
    /**
     * Get graph statistics
     */
    getStatistics() {
        let edgeCount = 0;
        let maxDegree = 0;
        let totalDegree = 0;
        for (const node of this.nodes.values()) {
            const degree = node.dependencies.size + node.dependents.size;
            edgeCount += node.dependents.size;
            maxDegree = Math.max(maxDegree, degree);
            totalDegree += degree;
        }
        const nodeCount = this.nodes.size;
        const avgDegree = nodeCount > 0 ? totalDegree / nodeCount : 0;
        // Calculate depth and width
        const levels = this.getLevels();
        const depth = levels.size;
        const width = Math.max(0, ...Array.from(levels.values()).map(l => l.length));
        // Count connected components
        const components = this.countComponents();
        return {
            nodeCount,
            edgeCount,
            maxDegree,
            avgDegree,
            depth,
            width,
            components
        };
    }
    /**
     * Get tasks by level
     */
    getLevels() {
        if (this.levels.size === 0) {
            this.getExecutionOrder(); // This will calculate levels
        }
        return new Map(this.levels);
    }
    /**
     * Get critical path (longest path through the graph)
     */
    getCriticalPath() {
        if (this.hasCycle()) {
            throw new Error('Cannot find critical path in cyclic graph');
        }
        const distances = new Map();
        const predecessors = new Map();
        const order = this.getExecutionOrder();
        // Initialize distances
        for (const taskId of this.nodes.keys()) {
            distances.set(taskId, 0);
            predecessors.set(taskId, null);
        }
        // Calculate longest paths
        for (const taskId of order) {
            const node = this.nodes.get(taskId);
            if (node) {
                for (const dependent of node.dependents) {
                    const newDistance = distances.get(taskId) + 1;
                    if (newDistance > distances.get(dependent)) {
                        distances.set(dependent, newDistance);
                        predecessors.set(dependent, taskId);
                    }
                }
            }
        }
        // Find the end of the critical path
        let maxDistance = 0;
        let endTask = null;
        for (const [taskId, distance] of distances) {
            if (distance > maxDistance) {
                maxDistance = distance;
                endTask = taskId;
            }
        }
        // Reconstruct path
        const path = [];
        let current = endTask;
        while (current !== null) {
            path.unshift(current);
            current = predecessors.get(current) || null;
        }
        return path;
    }
    /**
     * Check if adding an edge would create a cycle
     */
    hasCycleAfterEdge(fromId, toId) {
        // DFS from toId to see if we can reach fromId
        const visited = new Set();
        const dfs = (taskId) => {
            if (taskId === fromId) {
                return true;
            }
            if (visited.has(taskId)) {
                return false;
            }
            visited.add(taskId);
            const node = this.nodes.get(taskId);
            if (node) {
                for (const dependent of node.dependents) {
                    if (dfs(dependent)) {
                        return true;
                    }
                }
            }
            return false;
        };
        return dfs(toId);
    }
    /**
     * Calculate task levels
     */
    calculateLevels(order) {
        this.levels.clear();
        const taskLevels = new Map();
        for (const taskId of order) {
            const node = this.nodes.get(taskId);
            if (node) {
                // Calculate level based on dependencies
                let level = 0;
                for (const depId of node.dependencies) {
                    level = Math.max(level, (taskLevels.get(depId) || 0) + 1);
                }
                node.level = level;
                taskLevels.set(taskId, level);
                // Add to level map
                if (!this.levels.has(level)) {
                    this.levels.set(level, []);
                }
                this.levels.get(level).push(taskId);
            }
        }
    }
    /**
     * Count connected components
     */
    countComponents() {
        const visited = new Set();
        let components = 0;
        const dfs = (taskId) => {
            if (visited.has(taskId)) {
                return;
            }
            visited.add(taskId);
            const node = this.nodes.get(taskId);
            if (node) {
                for (const dep of node.dependencies) {
                    dfs(dep);
                }
                for (const dep of node.dependents) {
                    dfs(dep);
                }
            }
        };
        for (const taskId of this.nodes.keys()) {
            if (!visited.has(taskId)) {
                components++;
                dfs(taskId);
            }
        }
        return components;
    }
    /**
     * Traverse graph with options
     */
    traverse(startId, options, callback) {
        const visited = new Set();
        const maxDepth = options.depth || Infinity;
        const dfs = (taskId, depth) => {
            if (depth > maxDepth || visited.has(taskId)) {
                return;
            }
            visited.add(taskId);
            const node = this.nodes.get(taskId);
            if (!node) {
                return;
            }
            // Apply filter
            if (options.filter && !options.filter(node.task)) {
                return;
            }
            // Call callback
            callback(taskId, depth);
            // Traverse in specified direction
            const nextNodes = options.direction === 'forward'
                ? node.dependents
                : node.dependencies;
            for (const nextId of nextNodes) {
                dfs(nextId, depth + 1);
            }
        };
        dfs(startId, 0);
    }
}
exports.TaskGraphImpl = TaskGraphImpl;
//# sourceMappingURL=task-graph.js.map