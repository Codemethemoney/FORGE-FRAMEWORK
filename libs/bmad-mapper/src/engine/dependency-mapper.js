"use strict";
/**
 * Dependency Mapper for B-MAD
 * @module bmad-mapper/engine/dependency-mapper
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DependencyMapper = void 0;
const events_1 = require("events");
/**
 * Dependency mapper implementation
 */
class DependencyMapper extends events_1.EventEmitter {
    constructor(config) {
        super();
        this.config = config;
        this.cache = new Map();
        this.performanceMetrics = new Map();
        this.config = {
            maxCacheSize: 100,
            enableCaching: true,
            resolutionTimeout: 20, // 20ms as per requirement
            ...config
        };
    }
    /**
     * Map dependencies for tasks
     */
    async mapDependencies(tasks) {
        const startTime = Date.now();
        try {
            // Check cache
            const cacheKey = this.getCacheKey(tasks);
            if (this.config?.enableCaching && this.cache.has(cacheKey)) {
                this.emit('cache-hit', cacheKey);
                return this.cache.get(cacheKey);
            }
            // Build dependency graph
            const graph = await this.buildGraph(tasks);
            // Analyze graph
            const analysis = await this.analyzeGraph(graph);
            // Cache result
            if (this.config?.enableCaching) {
                this.cacheAnalysis(cacheKey, analysis);
            }
            // Record performance
            const duration = Date.now() - startTime;
            this.recordPerformance('mapDependencies', duration);
            // Check against timeout
            if (duration > this.config.resolutionTimeout) {
                this.emit('performance-warning', {
                    operation: 'mapDependencies',
                    duration,
                    threshold: this.config.resolutionTimeout
                });
            }
            this.emit('dependencies-mapped', analysis);
            return analysis;
        }
        catch (error) {
            this.emit('error', error);
            throw error;
        }
    }
    /**
     * Build dependency graph from tasks
     */
    async buildGraph(tasks) {
        const nodes = new Map();
        const edges = new Map();
        const adjacencyList = new Map();
        const reverseAdjacencyList = new Map();
        // Create nodes
        for (const task of tasks) {
            const node = {
                id: task.id,
                taskId: task.id,
                name: task.name || `Task ${task.id}`,
                type: 'task',
                dependencies: task.dependencies || [],
                dependents: [],
                level: 0,
                criticalPath: false,
                estimatedDuration: this.getTaskDuration(task),
                earliestStart: 0,
                latestStart: 0,
                slack: 0,
                metadata: task.metadata
            };
            nodes.set(task.id, node);
            adjacencyList.set(task.id, new Set());
            reverseAdjacencyList.set(task.id, new Set());
        }
        // Create edges and build adjacency lists
        for (const task of tasks) {
            if (task.dependencies && task.dependencies.length > 0) {
                for (const depId of task.dependencies) {
                    // Create edge
                    const edgeId = `${depId}->${task.id}`;
                    edges.set(edgeId, {
                        from: depId,
                        to: task.id,
                        type: 'hard',
                        weight: 1
                    });
                    // Update adjacency lists
                    if (adjacencyList.has(depId)) {
                        adjacencyList.get(depId).add(task.id);
                    }
                    if (reverseAdjacencyList.has(task.id)) {
                        reverseAdjacencyList.get(task.id).add(depId);
                    }
                    // Update dependents
                    if (nodes.has(depId)) {
                        nodes.get(depId).dependents.push(task.id);
                    }
                }
            }
        }
        // Calculate levels (topological layers)
        const levels = await this.calculateLevels(nodes, adjacencyList);
        // Calculate critical path
        const criticalPath = await this.calculateCriticalPath(nodes, adjacencyList);
        // Calculate total duration
        const totalDuration = this.calculateTotalDuration(nodes, criticalPath);
        return {
            nodes,
            edges,
            adjacencyList,
            reverseAdjacencyList,
            levels,
            criticalPath,
            totalDuration
        };
    }
    /**
     * Calculate task levels using topological sorting
     */
    async calculateLevels(nodes, adjacencyList) {
        const levels = new Map();
        const visited = new Set();
        const inDegree = new Map();
        // Calculate in-degrees
        for (const [nodeId, node] of nodes) {
            inDegree.set(nodeId, node.dependencies.length);
        }
        // BFS to assign levels
        let currentLevel = 0;
        while (visited.size < nodes.size) {
            const currentLevelNodes = new Set();
            for (const [nodeId, degree] of inDegree) {
                if (degree === 0 && !visited.has(nodeId)) {
                    currentLevelNodes.add(nodeId);
                    visited.add(nodeId);
                    nodes.get(nodeId).level = currentLevel;
                }
            }
            if (currentLevelNodes.size === 0 && visited.size < nodes.size) {
                // Circular dependency detected
                break;
            }
            levels.set(currentLevel, currentLevelNodes);
            // Update in-degrees
            for (const nodeId of currentLevelNodes) {
                const dependents = adjacencyList.get(nodeId) || new Set();
                for (const dependent of dependents) {
                    inDegree.set(dependent, (inDegree.get(dependent) || 0) - 1);
                }
            }
            currentLevel++;
        }
        return levels;
    }
    /**
     * Calculate critical path using CPM algorithm
     */
    async calculateCriticalPath(nodes, adjacencyList) {
        // Forward pass - calculate earliest start times
        const topologicalOrder = await this.topologicalSort(nodes, adjacencyList);
        for (const nodeId of topologicalOrder) {
            const node = nodes.get(nodeId);
            let earliestStart = 0;
            for (const depId of node.dependencies) {
                const dep = nodes.get(depId);
                if (dep) {
                    earliestStart = Math.max(earliestStart, dep.earliestStart + dep.estimatedDuration);
                }
            }
            node.earliestStart = earliestStart;
        }
        // Calculate project duration
        let projectDuration = 0;
        for (const node of nodes.values()) {
            projectDuration = Math.max(projectDuration, node.earliestStart + node.estimatedDuration);
        }
        // Backward pass - calculate latest start times
        const reverseOrder = [...topologicalOrder].reverse();
        for (const nodeId of reverseOrder) {
            const node = nodes.get(nodeId);
            if (node.dependents.length === 0) {
                node.latestStart = projectDuration - node.estimatedDuration;
            }
            else {
                let latestStart = projectDuration;
                for (const depId of node.dependents) {
                    const dep = nodes.get(depId);
                    if (dep) {
                        latestStart = Math.min(latestStart, dep.latestStart - node.estimatedDuration);
                    }
                }
                node.latestStart = latestStart;
            }
            // Calculate slack
            node.slack = node.latestStart - node.earliestStart;
            // Mark critical path nodes
            if (node.slack === 0) {
                node.criticalPath = true;
            }
        }
        // Extract critical path
        const criticalPath = [];
        for (const [nodeId, node] of nodes) {
            if (node.criticalPath) {
                criticalPath.push(nodeId);
            }
        }
        return criticalPath;
    }
    /**
     * Topological sort using DFS
     */
    async topologicalSort(nodes, adjacencyList) {
        const visited = new Set();
        const stack = [];
        const dfs = (nodeId) => {
            visited.add(nodeId);
            const neighbors = adjacencyList.get(nodeId) || new Set();
            for (const neighbor of neighbors) {
                if (!visited.has(neighbor)) {
                    dfs(neighbor);
                }
            }
            stack.push(nodeId);
        };
        for (const nodeId of nodes.keys()) {
            if (!visited.has(nodeId)) {
                dfs(nodeId);
            }
        }
        return stack.reverse();
    }
    /**
     * Analyze dependency graph
     */
    async analyzeGraph(graph) {
        const analysis = {
            graph,
            criticalPath: graph.criticalPath,
            parallelizableGroups: await this.findParallelizableGroups(graph),
            bottlenecks: await this.findBottlenecks(graph),
            orphanedTasks: await this.findOrphanedTasks(graph),
            circularDependencies: await this.findCircularDependencies(graph),
            executionOrder: await this.calculateExecutionOrder(graph),
            statistics: await this.calculateStatistics(graph)
        };
        return analysis;
    }
    /**
     * Find groups of tasks that can be parallelized
     */
    async findParallelizableGroups(graph) {
        const groups = [];
        for (const [level, nodeIds] of graph.levels) {
            if (nodeIds.size > 1) {
                groups.push(Array.from(nodeIds));
            }
        }
        return groups;
    }
    /**
     * Find bottleneck tasks
     */
    async findBottlenecks(graph) {
        const bottlenecks = [];
        for (const [nodeId, node] of graph.nodes) {
            // A bottleneck has high fan-in and fan-out
            const fanIn = graph.reverseAdjacencyList.get(nodeId)?.size || 0;
            const fanOut = graph.adjacencyList.get(nodeId)?.size || 0;
            if (fanIn > 2 && fanOut > 2) {
                bottlenecks.push(nodeId);
            }
            // Also consider critical path nodes with many dependents
            if (node.criticalPath && fanOut > 3) {
                if (!bottlenecks.includes(nodeId)) {
                    bottlenecks.push(nodeId);
                }
            }
        }
        return bottlenecks;
    }
    /**
     * Find orphaned tasks (no dependencies and no dependents)
     */
    async findOrphanedTasks(graph) {
        const orphaned = [];
        for (const [nodeId, node] of graph.nodes) {
            if (node.dependencies.length === 0 && node.dependents.length === 0) {
                orphaned.push(nodeId);
            }
        }
        return orphaned;
    }
    /**
     * Find circular dependencies using DFS
     */
    async findCircularDependencies(graph) {
        const circles = [];
        const visited = new Set();
        const recursionStack = new Set();
        const path = [];
        const dfs = (nodeId) => {
            visited.add(nodeId);
            recursionStack.add(nodeId);
            path.push(nodeId);
            const neighbors = graph.adjacencyList.get(nodeId) || new Set();
            for (const neighbor of neighbors) {
                if (!visited.has(neighbor)) {
                    if (dfs(neighbor)) {
                        return true;
                    }
                }
                else if (recursionStack.has(neighbor)) {
                    // Found a cycle
                    const cycleStart = path.indexOf(neighbor);
                    const cycle = path.slice(cycleStart);
                    circles.push([...cycle, neighbor]);
                    return true;
                }
            }
            recursionStack.delete(nodeId);
            path.pop();
            return false;
        };
        for (const nodeId of graph.nodes.keys()) {
            if (!visited.has(nodeId)) {
                dfs(nodeId);
            }
        }
        return circles;
    }
    /**
     * Calculate optimal execution order
     */
    async calculateExecutionOrder(graph) {
        return await this.topologicalSort(graph.nodes, graph.adjacencyList);
    }
    /**
     * Calculate graph statistics
     */
    async calculateStatistics(graph) {
        const totalTasks = graph.nodes.size;
        const totalDependencies = graph.edges.size;
        const maxDepth = Math.max(...Array.from(graph.levels.keys()));
        const criticalPathLength = graph.criticalPath.length;
        // Calculate parallelism factor
        let maxParallelTasks = 0;
        for (const level of graph.levels.values()) {
            maxParallelTasks = Math.max(maxParallelTasks, level.size);
        }
        const parallelismFactor = maxParallelTasks / totalTasks;
        // Calculate average fan-in and fan-out
        let totalFanIn = 0;
        let totalFanOut = 0;
        for (const nodeId of graph.nodes.keys()) {
            totalFanIn += graph.reverseAdjacencyList.get(nodeId)?.size || 0;
            totalFanOut += graph.adjacencyList.get(nodeId)?.size || 0;
        }
        return {
            totalTasks,
            totalDependencies,
            maxDepth,
            criticalPathLength,
            parallelismFactor,
            averageFanOut: totalFanOut / totalTasks,
            averageFanIn: totalFanIn / totalTasks
        };
    }
    /**
     * Visualize dependency graph
     */
    async visualize(analysis, options) {
        switch (options.format) {
            case 'dot':
                return this.generateDotVisualization(analysis, options);
            case 'mermaid':
                return this.generateMermaidVisualization(analysis, options);
            case 'd3':
                return this.generateD3Visualization(analysis, options);
            case 'json':
                return this.generateJSONVisualization(analysis, options);
            default:
                throw new Error(`Unsupported visualization format: ${options.format}`);
        }
    }
    /**
     * Generate DOT format visualization
     */
    generateDotVisualization(analysis, options) {
        const { graph } = analysis;
        let dot = 'digraph Dependencies {\n';
        dot += '  rankdir=TB;\n';
        dot += '  node [shape=box];\n';
        // Group by levels if requested
        if (options.groupByLevel) {
            for (const [level, nodeIds] of graph.levels) {
                dot += `  subgraph cluster_${level} {\n`;
                dot += `    label="Level ${level}";\n`;
                for (const nodeId of nodeIds) {
                    const node = graph.nodes.get(nodeId);
                    const color = node.criticalPath ? 'red' : 'black';
                    const style = node.criticalPath ? 'bold' : 'solid';
                    dot += `    "${nodeId}" [label="${node.name}", color=${color}, style=${style}];\n`;
                }
                dot += '  }\n';
            }
        }
        else {
            // Add nodes
            for (const [nodeId, node] of graph.nodes) {
                const color = node.criticalPath && options.showCriticalPath ? 'red' : 'black';
                const label = options.showDurations ? `${node.name}\\n(${node.estimatedDuration}ms)` : node.name;
                dot += `  "${nodeId}" [label="${label}", color=${color}];\n`;
            }
        }
        // Add edges
        for (const edge of graph.edges.values()) {
            const color = graph.nodes.get(edge.from)?.criticalPath && graph.nodes.get(edge.to)?.criticalPath && options.showCriticalPath ? 'red' : 'black';
            dot += `  "${edge.from}" -> "${edge.to}" [color=${color}];\n`;
        }
        dot += '}\n';
        return dot;
    }
    /**
     * Generate Mermaid format visualization
     */
    generateMermaidVisualization(analysis, options) {
        const { graph } = analysis;
        let mermaid = 'graph TB\n';
        // Add nodes
        for (const [nodeId, node] of graph.nodes) {
            const shape = node.criticalPath && options.showCriticalPath ? '((' : '(';
            const endShape = node.criticalPath && options.showCriticalPath ? '))' : ')';
            const label = options.showDurations ? `${node.name}<br/>${node.estimatedDuration}ms` : node.name;
            mermaid += `  ${nodeId}${shape}"${label}"${endShape}\n`;
        }
        // Add edges
        for (const edge of graph.edges.values()) {
            const style = graph.nodes.get(edge.from)?.criticalPath && graph.nodes.get(edge.to)?.criticalPath && options.showCriticalPath ? '==>' : '-->';
            mermaid += `  ${edge.from} ${style} ${edge.to}\n`;
        }
        // Add styling
        if (options.showCriticalPath) {
            mermaid += '\n  classDef critical fill:#f96,stroke:#333,stroke-width:4px;\n';
            for (const nodeId of graph.criticalPath) {
                mermaid += `  class ${nodeId} critical;\n`;
            }
        }
        return mermaid;
    }
    /**
     * Generate D3.js format visualization
     */
    generateD3Visualization(analysis, options) {
        const { graph } = analysis;
        const d3Data = {
            nodes: Array.from(graph.nodes.values()).map(node => ({
                id: node.id,
                name: node.name,
                level: node.level,
                critical: node.criticalPath,
                duration: node.estimatedDuration,
                slack: node.slack
            })),
            links: Array.from(graph.edges.values()).map(edge => ({
                source: edge.from,
                target: edge.to,
                type: edge.type,
                weight: edge.weight
            }))
        };
        return JSON.stringify(d3Data, null, 2);
    }
    /**
     * Generate JSON format visualization
     */
    generateJSONVisualization(analysis, options) {
        return JSON.stringify(analysis, null, 2);
    }
    /**
     * Get estimated duration for a task
     */
    getTaskDuration(task) {
        // Use estimated size as proxy for duration
        if ('estimatedSize' in task && task.estimatedSize) {
            return task.estimatedSize; // Lines of code as milliseconds approximation
        }
        if ('executionTime' in task && task.executionTime) {
            return task.executionTime;
        }
        return 10; // Default 10ms
    }
    /**
     * Calculate total duration along critical path
     */
    calculateTotalDuration(nodes, criticalPath) {
        let totalDuration = 0;
        for (const nodeId of criticalPath) {
            const node = nodes.get(nodeId);
            if (node) {
                totalDuration += node.estimatedDuration;
            }
        }
        return totalDuration;
    }
    /**
     * Generate cache key for tasks
     */
    getCacheKey(tasks) {
        const ids = tasks.map(t => t.id).sort().join('-');
        return `dep-${ids}`;
    }
    /**
     * Cache analysis result
     */
    cacheAnalysis(key, analysis) {
        if (this.cache.size >= this.config.maxCacheSize) {
            // Remove oldest entry
            const firstKey = this.cache.keys().next().value;
            this.cache.delete(firstKey);
        }
        this.cache.set(key, analysis);
    }
    /**
     * Record performance metric
     */
    recordPerformance(operation, duration) {
        this.performanceMetrics.set(operation, duration);
        this.emit('performance-metric', { operation, duration });
    }
    /**
     * Get performance metrics
     */
    getPerformanceMetrics() {
        return new Map(this.performanceMetrics);
    }
    /**
     * Clear cache
     */
    clearCache() {
        this.cache.clear();
        this.emit('cache-cleared');
    }
}
exports.DependencyMapper = DependencyMapper;
//# sourceMappingURL=dependency-mapper.js.map