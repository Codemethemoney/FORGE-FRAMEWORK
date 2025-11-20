"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DecompositionEngine = void 0;
const events_1 = require("events");
const uuid_1 = require("uuid");
const bmad_core_1 = require("@forge/bmad-core");
const strategies_1 = require("../strategies");
class DecompositionEngine extends events_1.EventEmitter {
    strategies = new Map();
    cache = new Map();
    stats;
    config;
    currentDepth = 0;
    taskCounter = 0;
    constructor(config) {
        super();
        this.config = {
            maxDepth: config?.maxDepth || 10,
            maxBreadth: config?.maxBreadth || 100,
            atomicTaskSize: config?.atomicTaskSize || 100,
            parallelizationThreshold: config?.parallelizationThreshold || 0.3,
            confidenceThreshold: config?.confidenceThreshold || 0.8,
            enableCaching: config?.enableCaching !== false,
            enableValidation: config?.enableValidation !== false,
            recursionConfig: config?.recursionConfig || {
                maxDepth: 10,
                maxBreadth: 100,
                timeoutMs: 30000,
                memoryLimitMB: 512,
                allowInfiniteRecursion: false
            }
        };
        this.stats = {
            totalTasks: 0,
            atomicTasks: 0,
            compositeTasks: 0,
            averageDepth: 0,
            maxDepth: 0,
            decompositionTime: 0,
            strategyUsage: new Map()
        };
        this.initializeStrategies();
    }
    initializeStrategies() {
        this.registerStrategy('functional', new strategies_1.FunctionalDecompositionStrategy());
        this.registerStrategy('temporal', new strategies_1.TemporalDecompositionStrategy());
        this.registerStrategy('data-driven', new strategies_1.DataDrivenDecompositionStrategy());
        this.registerStrategy('complexity', new strategies_1.ComplexityBasedDecompositionStrategy());
        this.registerStrategy('risk-based', new strategies_1.RiskBasedDecompositionStrategy());
        this.registerStrategy('domain-specific', new strategies_1.DomainSpecificDecompositionStrategy());
    }
    registerStrategy(name, strategy) {
        this.strategies.set(name, strategy);
        this.emit(bmad_core_1.BMadEventType.TASK_CREATED, {
            type: 'strategy-registered',
            name,
            timestamp: Date.now()
        });
    }
    async decompose(task, options) {
        const startTime = Date.now();
        const decompositionId = (0, uuid_1.v4)();
        try {
            if (this.config.enableCaching) {
                const cacheKey = this.generateCacheKey(task);
                const cached = this.cache.get(cacheKey);
                if (cached) {
                    this.emit(bmad_core_1.BMadEventType.TASK_CREATED, {
                        type: 'cache-hit',
                        taskId: task.id,
                        decompositionId
                    });
                    return cached;
                }
            }
            this.currentDepth = 0;
            this.taskCounter = 0;
            const context = {
                rootTask: task,
                currentDepth: 0,
                maxDepth: options?.maxDepth || this.config.maxDepth,
                confidence: 1.0,
                strategies: Array.from(this.strategies.keys()),
                parentContext: null,
                metadata: {
                    startTime,
                    decompositionId,
                    options
                }
            };
            const bmadTask = this.ensureBMadTask(task);
            const atomicTasks = await this.recursiveDecompose(bmadTask, context);
            const taskTree = this.buildTaskTree(atomicTasks, bmadTask);
            const dependencies = this.calculateDependencies(atomicTasks);
            const executionOrder = this.determineExecutionOrder(atomicTasks, dependencies);
            const result = {
                id: decompositionId,
                rootTask: bmadTask,
                atomicTasks,
                taskTree,
                dependencies,
                executionOrder,
                statistics: {
                    totalTasks: this.taskCounter,
                    atomicTasks: atomicTasks.length,
                    maxDepth: this.currentDepth,
                    decompositionTime: Date.now() - startTime,
                    confidence: this.calculateOverallConfidence(atomicTasks)
                },
                validation: options?.validate ? await this.validateDecomposition(atomicTasks) : undefined
            };
            this.updateStatistics(result);
            if (this.config.enableCaching) {
                const cacheKey = this.generateCacheKey(task);
                this.cache.set(cacheKey, result);
            }
            this.emit(bmad_core_1.BMadEventType.TASK_DECOMPOSED, {
                decompositionId,
                taskId: bmadTask.id,
                statistics: result.statistics,
                timestamp: Date.now()
            });
            return result;
        }
        catch (error) {
            this.emit(bmad_core_1.BMadEventType.ERROR_OCCURRED, {
                decompositionId,
                error: error instanceof Error ? error.message : String(error),
                timestamp: Date.now()
            });
            throw error;
        }
    }
    async recursiveDecompose(task, context) {
        if (context.currentDepth > this.currentDepth) {
            this.currentDepth = context.currentDepth;
        }
        if (context.currentDepth >= context.maxDepth) {
            return [this.createAtomicTask(task, context)];
        }
        if (this.isAtomic(task)) {
            return [this.createAtomicTask(task, context)];
        }
        const strategy = this.selectStrategy(task, context);
        if (!strategy) {
            return [this.createAtomicTask(task, context)];
        }
        const strategyName = this.getStrategyName(strategy);
        this.stats.strategyUsage.set(strategyName, (this.stats.strategyUsage.get(strategyName) || 0) + 1);
        const subtasks = await strategy.decompose(task, context);
        if (!subtasks || subtasks.length === 0) {
            return [this.createAtomicTask(task, context)];
        }
        const atomicTasks = [];
        const newContext = {
            ...context,
            currentDepth: context.currentDepth + 1,
            parentContext: context
        };
        for (const subtask of subtasks) {
            const subAtomicTasks = await this.recursiveDecompose(subtask, newContext);
            atomicTasks.push(...subAtomicTasks);
        }
        return atomicTasks;
    }
    isAtomic(task) {
        if (task.type === bmad_core_1.TaskType.ATOMIC) {
            return true;
        }
        const estimatedSize = this.estimateTaskSize(task);
        if (estimatedSize <= this.config.atomicTaskSize) {
            return true;
        }
        if ((!task.children || task.children.length === 0) &&
            task.complexity <= bmad_core_1.ComplexityLevel.SIMPLE) {
            return true;
        }
        return false;
    }
    createAtomicTask(task, context) {
        this.taskCounter++;
        const atomicTask = {
            id: `atomic-${(0, uuid_1.v4)()}`,
            originalTaskId: task.id,
            name: task.name,
            description: task.description,
            type: bmad_core_1.TaskType.ATOMIC,
            estimatedSize: this.estimateTaskSize(task),
            dependencies: task.dependencies || [],
            inputs: task.input,
            outputs: task.expectedOutput,
            executionTime: task.metadata?.estimatedDuration || 1000,
            confidence: context.confidence,
            depth: context.currentDepth,
            canParallelize: this.canParallelize(task),
            requiresValidation: true,
            metadata: {
                ...task.metadata,
                atomicTaskId: `atomic-${this.taskCounter}`,
                decompositionDepth: context.currentDepth,
                strategy: context.metadata?.strategy || 'direct'
            }
        };
        return atomicTask;
    }
    selectStrategy(task, context) {
        let bestStrategy = null;
        let bestScore = 0;
        for (const [name, strategy] of this.strategies) {
            if (strategy.canDecompose(task, context)) {
                const score = this.scoreStrategy(strategy, task, context);
                if (score > bestScore) {
                    bestScore = score;
                    bestStrategy = strategy;
                }
            }
        }
        return bestStrategy;
    }
    scoreStrategy(strategy, task, context) {
        let score = 0;
        score += strategy.getConfidence(task, context) * 100;
        if (this.strategyMatchesTaskType(strategy, task)) {
            score += 20;
        }
        score -= context.currentDepth * 2;
        const strategyName = this.getStrategyName(strategy);
        const previousUses = this.stats.strategyUsage.get(strategyName) || 0;
        score += Math.min(previousUses * 2, 10);
        return score;
    }
    strategyMatchesTaskType(strategy, task) {
        const strategyName = this.getStrategyName(strategy);
        const matches = {
            'functional': [bmad_core_1.TaskType.COMPOSITE, bmad_core_1.TaskType.SEQUENTIAL],
            'temporal': [bmad_core_1.TaskType.SEQUENTIAL, bmad_core_1.TaskType.ITERATIVE],
            'data-driven': [bmad_core_1.TaskType.PARALLEL, bmad_core_1.TaskType.ITERATIVE],
            'complexity': [bmad_core_1.TaskType.COMPOSITE],
            'risk-based': [bmad_core_1.TaskType.CONDITIONAL],
            'domain-specific': [bmad_core_1.TaskType.COMPOSITE, bmad_core_1.TaskType.CONDITIONAL]
        };
        return matches[strategyName]?.includes(task.type) || false;
    }
    buildTaskTree(atomicTasks, rootTask) {
        const tree = {
            ...rootTask,
            children: [],
            status: bmad_core_1.TaskStatus.DECOMPOSED
        };
        const taskGroups = new Map();
        for (const atomic of atomicTasks) {
            const parentId = atomic.originalTaskId;
            if (!taskGroups.has(parentId)) {
                taskGroups.set(parentId, []);
            }
            taskGroups.get(parentId).push(atomic);
        }
        this.populateTreeNode(tree, taskGroups);
        return tree;
    }
    populateTreeNode(node, taskGroups) {
        const atomicChildren = taskGroups.get(node.id) || [];
        for (const atomic of atomicChildren) {
            const childNode = {
                id: atomic.id,
                name: atomic.name,
                description: atomic.description,
                type: bmad_core_1.TaskType.ATOMIC,
                complexity: bmad_core_1.ComplexityLevel.TRIVIAL,
                level: atomic.depth,
                dependencies: atomic.dependencies,
                children: [],
                status: bmad_core_1.TaskStatus.PENDING,
                confidence: atomic.confidence,
                metadata: {
                    ...atomic.metadata,
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                    createdBy: 'decomposition-engine',
                    version: '1.0.0',
                    tags: ['atomic', 'decomposed'],
                    priority: 1,
                    estimatedDuration: atomic.executionTime,
                    resourceRequirements: {
                        cpu: 1,
                        memory: 128,
                        disk: 10,
                        network: 1
                    }
                }
            };
            node.children.push(childNode);
        }
    }
    calculateDependencies(atomicTasks) {
        const dependencies = new Map();
        for (const task of atomicTasks) {
            dependencies.set(task.id, new Set(task.dependencies));
            for (const otherTask of atomicTasks) {
                if (task.id !== otherTask.id) {
                    if (this.hasDataDependency(task, otherTask)) {
                        dependencies.get(task.id).add(otherTask.id);
                    }
                }
            }
        }
        this.removeCircularDependencies(dependencies);
        return dependencies;
    }
    hasDataDependency(taskA, taskB) {
        if (!taskA.inputs || !taskB.outputs) {
            return false;
        }
        const inputKeys = Object.keys(taskA.inputs);
        const outputKeys = Object.keys(taskB.outputs);
        return inputKeys.some(input => outputKeys.includes(input));
    }
    removeCircularDependencies(dependencies) {
        const visited = new Set();
        const recursionStack = new Set();
        const hasCycle = (node) => {
            visited.add(node);
            recursionStack.add(node);
            const neighbors = dependencies.get(node) || new Set();
            for (const neighbor of neighbors) {
                if (!visited.has(neighbor)) {
                    if (hasCycle(neighbor)) {
                        dependencies.get(node)?.delete(neighbor);
                        this.emit(bmad_core_1.BMadEventType.CYCLE_DETECTED, {
                            from: node,
                            to: neighbor,
                            timestamp: Date.now()
                        });
                    }
                }
                else if (recursionStack.has(neighbor)) {
                    dependencies.get(node)?.delete(neighbor);
                    this.emit(bmad_core_1.BMadEventType.CYCLE_DETECTED, {
                        from: node,
                        to: neighbor,
                        timestamp: Date.now()
                    });
                    return true;
                }
            }
            recursionStack.delete(node);
            return false;
        };
        for (const node of dependencies.keys()) {
            if (!visited.has(node)) {
                hasCycle(node);
            }
        }
    }
    determineExecutionOrder(atomicTasks, dependencies) {
        const order = [];
        const inDegree = new Map();
        const queue = [];
        for (const task of atomicTasks) {
            inDegree.set(task.id, 0);
        }
        for (const [_, deps] of dependencies) {
            for (const dep of deps) {
                inDegree.set(dep, (inDegree.get(dep) || 0) + 1);
            }
        }
        for (const [taskId, degree] of inDegree) {
            if (degree === 0) {
                queue.push(taskId);
            }
        }
        while (queue.length > 0) {
            const current = queue.shift();
            order.push(current);
            for (const [taskId, deps] of dependencies) {
                if (deps.has(current)) {
                    deps.delete(current);
                    const newDegree = (inDegree.get(taskId) || 0) - 1;
                    inDegree.set(taskId, newDegree);
                    if (newDegree === 0) {
                        queue.push(taskId);
                    }
                }
            }
        }
        return order;
    }
    async validateDecomposition(atomicTasks) {
        const errors = [];
        const warnings = [];
        if (atomicTasks.length === 0) {
            errors.push({
                code: 'EMPTY_DECOMPOSITION',
                message: 'Decomposition resulted in no atomic tasks',
                severity: 'critical'
            });
        }
        for (const task of atomicTasks) {
            if (task.estimatedSize > this.config.atomicTaskSize) {
                warnings.push({
                    code: 'OVERSIZED_ATOMIC',
                    message: `Atomic task ${task.id} exceeds size limit`,
                    path: task.id,
                    impact: 'May require further decomposition'
                });
            }
        }
        const reachable = this.findReachableTasks(atomicTasks);
        const unreachable = atomicTasks.filter(t => !reachable.has(t.id));
        if (unreachable.length > 0) {
            errors.push({
                code: 'UNREACHABLE_TASKS',
                message: `${unreachable.length} tasks are unreachable`,
                severity: 'high',
                path: unreachable.map(t => t.id).join(', ')
            });
        }
        const validation = {
            id: (0, uuid_1.v4)(),
            timestamp: Date.now(),
            validator: 'decomposition-engine',
            passed: errors.length === 0,
            confidence: this.calculateOverallConfidence(atomicTasks),
            errors,
            warnings,
            metrics: {
                coveragePercent: (reachable.size / atomicTasks.length) * 100,
                complexityScore: this.calculateComplexityScore(atomicTasks),
                performanceScore: this.calculatePerformanceScore(atomicTasks),
                securityScore: 100,
                maintainabilityScore: this.calculateMaintainabilityScore(atomicTasks)
            }
        };
        return validation;
    }
    estimateTaskSize(task) {
        const baseSize = task.complexity * 50;
        const descriptionFactor = task.description.length / 10;
        return Math.min(baseSize + descriptionFactor, 1000);
    }
    canParallelize(task) {
        return task.type === bmad_core_1.TaskType.PARALLEL ||
            task.dependencies.length === 0;
    }
    generateCacheKey(task) {
        return `${task.id || 'unknown'}-${JSON.stringify(task).length}`;
    }
    getStrategyName(strategy) {
        for (const [name, s] of this.strategies) {
            if (s === strategy) {
                return name;
            }
        }
        return 'unknown';
    }
    ensureBMadTask(task) {
        if (task.id && task.type && task.status) {
            return task;
        }
        return {
            id: task.id || (0, uuid_1.v4)(),
            name: task.name || 'Unnamed Task',
            description: task.description || '',
            type: task.type || bmad_core_1.TaskType.COMPOSITE,
            complexity: task.complexity || bmad_core_1.ComplexityLevel.MODERATE,
            level: 0,
            dependencies: task.dependencies || [],
            children: task.children || [],
            status: bmad_core_1.TaskStatus.PENDING,
            confidence: 1.0,
            metadata: {
                createdAt: Date.now(),
                updatedAt: Date.now(),
                createdBy: 'decomposition-engine',
                version: '1.0.0',
                tags: [],
                priority: 1,
                estimatedDuration: 1000,
                resourceRequirements: {
                    cpu: 1,
                    memory: 256,
                    disk: 100,
                    network: 10
                }
            }
        };
    }
    findReachableTasks(atomicTasks) {
        const reachable = new Set();
        const visited = new Set();
        const roots = atomicTasks.filter(t => t.dependencies.length === 0);
        const visit = (taskId) => {
            if (visited.has(taskId))
                return;
            visited.add(taskId);
            reachable.add(taskId);
            for (const task of atomicTasks) {
                if (task.dependencies.includes(taskId)) {
                    visit(task.id);
                }
            }
        };
        for (const root of roots) {
            visit(root.id);
        }
        return reachable;
    }
    calculateOverallConfidence(atomicTasks) {
        if (atomicTasks.length === 0)
            return 0;
        const sum = atomicTasks.reduce((acc, task) => acc + task.confidence, 0);
        return sum / atomicTasks.length;
    }
    calculateComplexityScore(atomicTasks) {
        const avgSize = atomicTasks.reduce((acc, t) => acc + t.estimatedSize, 0) / atomicTasks.length;
        const avgDepth = atomicTasks.reduce((acc, t) => acc + t.depth, 0) / atomicTasks.length;
        return Math.min((avgSize / this.config.atomicTaskSize) * 50 + avgDepth * 5, 100);
    }
    calculatePerformanceScore(atomicTasks) {
        const parallelizable = atomicTasks.filter(t => t.canParallelize).length;
        const parallelRatio = parallelizable / atomicTasks.length;
        return parallelRatio * 100;
    }
    calculateMaintainabilityScore(atomicTasks) {
        const avgSize = atomicTasks.reduce((acc, t) => acc + t.estimatedSize, 0) / atomicTasks.length;
        const sizeScore = 100 - (avgSize / this.config.atomicTaskSize) * 50;
        const depthScore = 100 - (this.currentDepth / this.config.maxDepth) * 50;
        return (sizeScore + depthScore) / 2;
    }
    updateStatistics(result) {
        this.stats.totalTasks += result.statistics.totalTasks;
        this.stats.atomicTasks += result.statistics.atomicTasks;
        this.stats.compositeTasks += result.statistics.totalTasks - result.statistics.atomicTasks;
        this.stats.maxDepth = Math.max(this.stats.maxDepth, result.statistics.maxDepth);
        this.stats.decompositionTime += result.statistics.decompositionTime;
    }
    getStatistics() {
        return { ...this.stats };
    }
    clearCache() {
        this.cache.clear();
    }
    reset() {
        this.cache.clear();
        this.stats = {
            totalTasks: 0,
            atomicTasks: 0,
            compositeTasks: 0,
            averageDepth: 0,
            maxDepth: 0,
            decompositionTime: 0,
            strategyUsage: new Map()
        };
        this.currentDepth = 0;
        this.taskCounter = 0;
    }
}
exports.DecompositionEngine = DecompositionEngine;
