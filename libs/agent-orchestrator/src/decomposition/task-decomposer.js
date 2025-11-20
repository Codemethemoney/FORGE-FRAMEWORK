/**
 * @fileoverview Task decomposition engine with B-Mad methodology
 * @module @forge/agent-orchestrator/decomposition
 * @version 1.0.0
 * @license MIT
 */
import { DecompositionError, CircularDependencyError, TaskComplexityError } from '../errors';
/**
 * Task decomposer with multiple strategies
 */
export class TaskDecomposer {
    config;
    strategies;
    metricsCollector;
    constructor(config = {}) {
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
    initializeStrategies() {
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
    async decompose(task, strategy = DecompositionStrategy.BMAD) {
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
        }
        catch (error) {
            throw new DecompositionError(`Decomposition failed: ${error instanceof Error ? error.message : String(error)}`, { taskId: task.id, strategy });
        }
    }
    /**
     * Apply B-Mad decomposition
     */
    async applyBMad(task) {
        const startTime = Date.now();
        const bmadStrategy = this.strategies.get(DecompositionStrategy.BMAD);
        if (!bmadStrategy) {
            throw new DecompositionError('B-Mad strategy not initialized');
        }
        return bmadStrategy.executeBMad(task);
    }
    /**
     * Validate task before decomposition
     */
    validateTask(task) {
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
    calculateComplexity(task) {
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
        }
        else if (task.priority === TaskPriority.HIGH) {
            complexity *= 1.5;
        }
        return Math.round(complexity);
    }
    /**
     * Validate decomposition result
     */
    validateDecomposition(decomposition) {
        if (!decomposition.subtasks || decomposition.subtasks.length === 0) {
            throw new DecompositionError('Decomposition produced no subtasks');
        }
        // Check for circular dependencies
        const cycles = this.detectCycles(decomposition.dependencies);
        if (cycles.length > 0) {
            throw new CircularDependencyError(cycles[0]);
        }
        // Validate subtask IDs are unique
        const ids = new Set();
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
    detectCycles(dependencies) {
        const cycles = [];
        const visited = new Set();
        const recursionStack = new Set();
        const detectCycleDFS = (node, path) => {
            visited.add(node);
            recursionStack.add(node);
            path.push(node);
            // Get edges from this node
            const edges = dependencies.edges.filter(e => e.source === node);
            for (const edge of edges) {
                if (!visited.has(edge.target)) {
                    detectCycleDFS(edge.target, [...path]);
                }
                else if (recursionStack.has(edge.target)) {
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
    async optimizeDecomposition(decomposition) {
        let optimized = decomposition;
        for (let pass = 0; pass < this.config.optimizationPasses; pass++) {
            optimized = await this.optimizationPass(optimized);
        }
        return optimized;
    }
    /**
     * Single optimization pass
     */
    async optimizationPass(decomposition) {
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
    mergeSmallTasks(subtasks) {
        const merged = [];
        let buffer = [];
        for (const task of subtasks) {
            if (task.complexity < this.config.minTaskSize) {
                buffer.push(task);
                // Merge buffer if it reaches threshold
                if (buffer.length >= this.config.parallelThreshold) {
                    merged.push(this.mergeTasks(buffer));
                    buffer = [];
                }
            }
            else {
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
    mergeTasks(tasks) {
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
    identifyParallelizableTasks(subtasks, dependencies) {
        for (const task of subtasks) {
            // Check if task has dependencies
            const hasDependencies = dependencies.edges.some(edge => edge.target === task.id);
            // Task is parallelizable if no dependencies
            task.parallelizable = !hasDependencies;
        }
    }
    /**
     * Balance workload across subtasks
     */
    balanceWorkload(subtasks) {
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
    getMetrics() {
        return this.metricsCollector.getMetrics();
    }
}
/**
 * B-Mad decomposition strategy
 */
class BMadStrategy {
    config;
    constructor(config) {
        this.config = config;
    }
    async decompose(task) {
        const bmad = await this.executeBMad(task);
        return this.convertToDecomposed(bmad);
    }
    async executeBMad(task) {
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
    async breakPhase(task) {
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
    async makePhase(breakResult) {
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
    async assemblePhase(makeResult) {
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
    async deliverPhase(assembleResult) {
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
    identifyComponents(task) {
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
    buildDependencyGraph(components) {
        const nodes = new Map();
        const edges = [];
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
    analyzeComplexity(components) {
        return {
            timeComplexity: 'O(n)',
            spaceComplexity: 'O(n)',
            cyclomaticComplexity: 1,
            cognitiveComplexity: 1,
            score: 1,
            factors: [],
        };
    }
    createExecutableTasks(components) {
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
    determineExecutionOrder(tasks, dependencies) {
        return {
            sequential: [tasks.map(t => t.id)],
            parallel: [],
        };
    }
    estimateResources(tasks) {
        return [{
                type: 'cpu',
                amount: tasks.length,
                peak: tasks.length,
                average: 1,
                duration: 30000,
            }];
    }
    createAssemblyPlan(makeResult) {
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
    identifyIntegrationPoints(makeResult) {
        return [];
    }
    defineValidationSteps(assemblyPlan) {
        return [];
    }
    createDeliveryPlan(assembleResult) {
        return {
            method: DeliveryMethod.DIRECT,
            destination: 'output',
            schedule: {},
        };
    }
    specifyOutputs(assembleResult) {
        return [];
    }
    defineQualityChecks(outputs) {
        return [];
    }
    estimateTime(makeResult) {
        return makeResult.tasks.length * 1000;
    }
    calculateScore(breakResult, makeResult, assembleResult, deliverResult) {
        return 0.9; // Simplified score
    }
    convertToDecomposed(bmad) {
        return {
            originalTaskId: bmad.originalTask.id,
            strategy: DecompositionStrategy.BMAD,
            subtasks: bmad.makeResult.tasks.map((task, i) => ({
                id: task.id,
                name: `Subtask ${i + 1}`,
                type: TaskType.COMPUTE,
                status: 'pending',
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
    createDefaultBreakResult(task) {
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
    createDefaultMakeResult(breakResult) {
        return {
            tasks: [],
            executionOrder: { sequential: [], parallel: [] },
            resourceRequirements: [],
            strategy: 'none',
            duration: 0,
        };
    }
    createDefaultAssembleResult(makeResult) {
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
    createDefaultDeliverResult(assembleResult) {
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
class HierarchicalStrategy {
    async decompose(task) {
        // Implement hierarchical decomposition
        throw new Error('Hierarchical strategy not yet implemented');
    }
}
class FunctionalStrategy {
    async decompose(task) {
        // Implement functional decomposition
        throw new Error('Functional strategy not yet implemented');
    }
}
class TemporalStrategy {
    async decompose(task) {
        // Implement temporal decomposition
        throw new Error('Temporal strategy not yet implemented');
    }
}
class DataFlowStrategy {
    async decompose(task) {
        // Implement data flow decomposition
        throw new Error('Data flow strategy not yet implemented');
    }
}
class HybridStrategy {
    async decompose(task) {
        // Implement hybrid decomposition
        throw new Error('Hybrid strategy not yet implemented');
    }
}
/**
 * Metrics collector
 */
class MetricsCollector {
    metrics = {
        totalDecompositions: 0,
        averageSubtasks: 0,
        averageDuration: 0,
        strategyUsage: new Map(),
    };
    recordDecomposition(decomposition, duration) {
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
    getMetrics() {
        return { ...this.metrics };
    }
}
// Enums used in the implementation
var BackoffStrategy;
(function (BackoffStrategy) {
    BackoffStrategy["EXPONENTIAL"] = "exponential";
    BackoffStrategy["LINEAR"] = "linear";
    BackoffStrategy["CONSTANT"] = "constant";
})(BackoffStrategy || (BackoffStrategy = {}));
var DeliveryMethod;
(function (DeliveryMethod) {
    DeliveryMethod["DIRECT"] = "direct";
    DeliveryMethod["STAGED"] = "staged";
    DeliveryMethod["INCREMENTAL"] = "incremental";
})(DeliveryMethod || (DeliveryMethod = {}));
//# sourceMappingURL=task-decomposer.js.map