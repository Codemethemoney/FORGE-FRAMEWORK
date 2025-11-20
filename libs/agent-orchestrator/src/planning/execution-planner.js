/**
 * @fileoverview Execution planning engine with optimization algorithms
 * @module @forge/agent-orchestrator/planning
 * @version 1.0.0
 * @license MIT
 */
import { PlanningError, InfeasiblePlanError, OptimizationTimeoutError } from '../errors';
/**
 * Execution planner with multiple algorithms
 */
export class ExecutionPlanner {
    config;
    algorithms;
    optimizer;
    analyzer;
    constructor(config = {}) {
        this.config = {
            algorithm: config.algorithm ?? OptimizationAlgorithm.GENETIC,
            maxIterations: config.maxIterations ?? 1000,
            convergenceThreshold: config.convergenceThreshold ?? 0.01,
            timeLimit: config.timeLimit ?? 5000,
            enableHeuristics: config.enableHeuristics ?? true,
            parallelOptimization: config.parallelOptimization ?? false,
            ...config,
        };
        this.algorithms = new Map();
        this.optimizer = new PlanOptimizer(this.config);
        this.analyzer = new ScheduleAnalyzer();
        this.initializeAlgorithms();
    }
    /**
     * Initialize planning algorithms
     */
    initializeAlgorithms() {
        this.algorithms.set(PlanningAlgorithm.CRITICAL_PATH, new CriticalPathAlgorithm());
        this.algorithms.set(PlanningAlgorithm.SHORTEST_JOB_FIRST, new ShortestJobFirstAlgorithm());
        this.algorithms.set(PlanningAlgorithm.ROUND_ROBIN, new RoundRobinAlgorithm());
        this.algorithms.set(PlanningAlgorithm.PRIORITY_BASED, new PriorityBasedAlgorithm());
        this.algorithms.set(PlanningAlgorithm.ADAPTIVE, new AdaptiveAlgorithm());
        this.algorithms.set(PlanningAlgorithm.GENETIC, new GeneticAlgorithm());
    }
    /**
     * Create execution plan for tasks
     */
    async createPlan(tasks, algorithm = PlanningAlgorithm.CRITICAL_PATH, constraints) {
        const startTime = Date.now();
        try {
            // Validate inputs
            this.validateTasks(tasks);
            if (constraints) {
                this.validateConstraints(constraints);
            }
            // Get planning algorithm
            const planner = this.algorithms.get(algorithm);
            if (!planner) {
                throw new PlanningError(`Unknown algorithm: ${algorithm}`);
            }
            // Create initial plan
            const initialPlan = await planner.plan(tasks, constraints);
            // Check feasibility
            const feasibility = this.checkFeasibility(initialPlan, constraints);
            if (!feasibility.feasible) {
                throw new InfeasiblePlanError(feasibility.constraints, feasibility.violations);
            }
            // Optimize plan
            const optimized = await this.optimizer.optimize(initialPlan, constraints);
            // Analyze schedule
            const analysis = this.analyzer.analyze(optimized);
            if (analysis.issues.some(i => i.severity === 'critical')) {
                throw new PlanningError('Critical issues found in execution plan', { issues: analysis.issues });
            }
            // Add metadata
            const plan = {
                ...optimized,
                id: this.generatePlanId(),
                algorithm,
                optimization: {
                    makespan: optimized.estimatedTime,
                    resourceEfficiency: this.calculateResourceEfficiency(optimized),
                    parallelizationRatio: this.calculateParallelizationRatio(optimized),
                    loadBalance: this.calculateLoadBalance(optimized),
                    iterations: this.optimizer.getIterations(),
                },
            };
            return plan;
        }
        catch (error) {
            if (error instanceof PlanningError) {
                throw error;
            }
            throw new PlanningError(`Planning failed: ${error instanceof Error ? error.message : String(error)}`, { algorithm, taskCount: tasks.length });
        }
    }
    /**
     * Optimize existing plan
     */
    async optimizePlan(plan, constraints) {
        const startTime = Date.now();
        try {
            const optimized = await this.optimizer.optimize(plan, constraints);
            const duration = Date.now() - startTime;
            const improvements = {
                makespanImprovement: (plan.estimatedTime - optimized.estimatedTime) / plan.estimatedTime,
                resourceImprovement: this.calculateResourceImprovement(plan, optimized),
                costImprovement: 0,
                riskReduction: 0,
            };
            return {
                originalPlan: this.convertToSpec(plan),
                optimizedPlan: this.convertToSpec(optimized),
                improvements,
                iterations: this.optimizer.getIterations(),
                duration,
            };
        }
        catch (error) {
            throw new PlanningError(`Optimization failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Validate tasks
     */
    validateTasks(tasks) {
        if (!tasks || tasks.length === 0) {
            throw new PlanningError('No tasks provided for planning');
        }
        // Check for duplicate IDs
        const ids = new Set();
        for (const task of tasks) {
            if (ids.has(task.id)) {
                throw new PlanningError(`Duplicate task ID: ${task.id}`);
            }
            ids.add(task.id);
        }
        // Validate dependencies
        for (const task of tasks) {
            if (task.dependencies) {
                for (const dep of task.dependencies) {
                    if (!ids.has(dep.taskId)) {
                        throw new PlanningError(`Task ${task.id} depends on unknown task ${dep.taskId}`);
                    }
                }
            }
        }
    }
    /**
     * Validate constraints
     */
    validateConstraints(constraints) {
        if (constraints.deadline && constraints.deadline < Date.now()) {
            throw new PlanningError('Deadline is in the past');
        }
        if (constraints.budget && constraints.budget < 0) {
            throw new PlanningError('Budget cannot be negative');
        }
        if (constraints.resources) {
            if (constraints.resources.maxCpu && constraints.resources.maxCpu <= 0) {
                throw new PlanningError('Max CPU must be positive');
            }
            if (constraints.resources.maxMemory && constraints.resources.maxMemory <= 0) {
                throw new PlanningError('Max memory must be positive');
            }
        }
    }
    /**
     * Check plan feasibility
     */
    checkFeasibility(plan, constraints) {
        const violations = [];
        const constraintList = [];
        if (constraints) {
            // Check deadline
            if (constraints.deadline) {
                constraintList.push('deadline');
                if (plan.estimatedTime > constraints.deadline - Date.now()) {
                    violations.push(`Plan exceeds deadline by ${plan.estimatedTime - (constraints.deadline - Date.now())}ms`);
                }
            }
            // Check resource limits
            if (constraints.resources) {
                if (constraints.resources.maxCpu) {
                    constraintList.push('cpu-limit');
                    const maxCpuUsage = this.calculateMaxCpuUsage(plan);
                    if (maxCpuUsage > constraints.resources.maxCpu) {
                        violations.push(`CPU usage ${maxCpuUsage} exceeds limit ${constraints.resources.maxCpu}`);
                    }
                }
                if (constraints.resources.maxMemory) {
                    constraintList.push('memory-limit');
                    const maxMemoryUsage = this.calculateMaxMemoryUsage(plan);
                    if (maxMemoryUsage > constraints.resources.maxMemory) {
                        violations.push(`Memory usage ${maxMemoryUsage} exceeds limit ${constraints.resources.maxMemory}`);
                    }
                }
            }
        }
        return {
            feasible: violations.length === 0,
            constraints: constraintList,
            violations,
        };
    }
    /**
     * Calculate resource efficiency
     */
    calculateResourceEfficiency(plan) {
        if (!plan.resourceAllocation)
            return 0;
        const totalAllocated = plan.resourceAllocation.totalAllocated;
        const available = plan.resourceAllocation.available;
        const cpuEfficiency = totalAllocated.cpu / (available.cpu || 1);
        const memoryEfficiency = totalAllocated.memory / (available.memory || 1);
        return (cpuEfficiency + memoryEfficiency) / 2;
    }
    /**
     * Calculate parallelization ratio
     */
    calculateParallelizationRatio(plan) {
        let parallelTime = 0;
        let sequentialTime = 0;
        for (const stage of plan.stages) {
            const stageDuration = stage.estimatedDuration;
            if (stage.tasks.length > 1) {
                parallelTime += stageDuration;
            }
            else {
                sequentialTime += stageDuration;
            }
        }
        const total = parallelTime + sequentialTime;
        return total > 0 ? parallelTime / total : 0;
    }
    /**
     * Calculate load balance
     */
    calculateLoadBalance(plan) {
        const loads = [];
        for (const stage of plan.stages) {
            loads.push(stage.tasks.length);
        }
        if (loads.length === 0)
            return 1;
        const avg = loads.reduce((a, b) => a + b, 0) / loads.length;
        const variance = loads.reduce((sum, load) => sum + Math.pow(load - avg, 2), 0) / loads.length;
        const stdDev = Math.sqrt(variance);
        return avg > 0 ? 1 - (stdDev / avg) : 1;
    }
    /**
     * Calculate resource improvement
     */
    calculateResourceImprovement(original, optimized) {
        const originalEfficiency = this.calculateResourceEfficiency(original);
        const optimizedEfficiency = this.calculateResourceEfficiency(optimized);
        return originalEfficiency > 0
            ? (optimizedEfficiency - originalEfficiency) / originalEfficiency
            : 0;
    }
    /**
     * Calculate max CPU usage
     */
    calculateMaxCpuUsage(plan) {
        let maxCpu = 0;
        for (const stage of plan.stages) {
            const stageCpu = stage.requiredResources
                .filter(r => r.type === ResourceType.CPU)
                .reduce((sum, r) => sum + r.amount, 0);
            maxCpu = Math.max(maxCpu, stageCpu);
        }
        return maxCpu;
    }
    /**
     * Calculate max memory usage
     */
    calculateMaxMemoryUsage(plan) {
        let maxMemory = 0;
        for (const stage of plan.stages) {
            const stageMemory = stage.requiredResources
                .filter(r => r.type === ResourceType.MEMORY)
                .reduce((sum, r) => sum + r.amount, 0);
            maxMemory = Math.max(maxMemory, stageMemory);
        }
        return maxMemory;
    }
    /**
     * Convert plan to specification
     */
    convertToSpec(plan) {
        return {
            id: plan.id,
            stages: plan.stages.map(s => ({
                id: s.stageNumber.toString(),
                number: s.stageNumber,
                tasks: s.tasks.map(t => ({
                    taskId: t,
                    startTime: 0,
                    endTime: s.estimatedDuration,
                    resources: { cpu: 1, memory: 256 },
                    priority: TaskPriority.MEDIUM,
                    predecessors: [],
                    successors: [],
                    slack: 0,
                })),
                duration: s.estimatedDuration,
                dependencies: s.dependencies,
                parallelism: s.tasks.length,
                constraints: {},
            })),
            criticalPath: {
                tasks: plan.criticalPath,
                duration: plan.estimatedTime,
                slack: 0,
                bottlenecks: [],
            },
            resourceSchedule: {
                allocations: [],
                utilization: {
                    overall: 0,
                    perResource: new Map(),
                    timeline: [],
                },
                conflicts: [],
            },
            metrics: {
                makespan: plan.estimatedTime,
                resourceEfficiency: plan.optimization.resourceEfficiency,
                parallelizationRatio: plan.optimization.parallelizationRatio,
                loadBalance: plan.optimization.loadBalance,
                flexibility: 0,
                riskScore: 0,
            },
        };
    }
    /**
     * Generate plan ID
     */
    generatePlanId() {
        return `plan-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    /**
     * Get visualization data
     */
    getVisualization(plan) {
        return this.analyzer.visualize(plan);
    }
    /**
     * Get plan analysis
     */
    analyzePlan(plan) {
        return this.analyzer.analyze(plan);
    }
}
/**
 * Critical path algorithm
 */
class CriticalPathAlgorithm {
    async plan(tasks, constraints) {
        // Build dependency graph
        const graph = this.buildDependencyGraph(tasks);
        // Find critical path
        const criticalPath = this.findCriticalPath(graph, tasks);
        // Create execution stages
        const stages = this.createStages(tasks, graph, criticalPath);
        // Create execution plan
        return {
            id: '',
            algorithm: PlanningAlgorithm.CRITICAL_PATH,
            stages,
            estimatedTime: this.calculateEstimatedTime(stages),
            criticalPath: criticalPath.map(t => t.id),
            resourceAllocation: this.createResourceAllocation(stages),
            optimization: {
                makespan: 0,
                resourceEfficiency: 0,
                parallelizationRatio: 0,
                loadBalance: 0,
                iterations: 0,
            },
            constraints: constraints || { priorities: [] },
        };
    }
    buildDependencyGraph(tasks) {
        const graph = new Map();
        for (const task of tasks) {
            graph.set(task.id, {
                task,
                predecessors: new Set(task.dependencies?.map(d => d.taskId) || []),
                successors: new Set(),
                earliestStart: 0,
                latestStart: Infinity,
                slack: 0,
            });
        }
        // Build successor relationships
        for (const [taskId, node] of graph) {
            for (const predId of node.predecessors) {
                const predNode = graph.get(predId);
                if (predNode) {
                    predNode.successors.add(taskId);
                }
            }
        }
        return graph;
    }
    findCriticalPath(graph, tasks) {
        // Topological sort
        const sorted = this.topologicalSort(graph);
        // Forward pass - calculate earliest start times
        for (const taskId of sorted) {
            const node = graph.get(taskId);
            let earliestStart = 0;
            for (const predId of node.predecessors) {
                const predNode = graph.get(predId);
                earliestStart = Math.max(earliestStart, predNode.earliestStart + this.getTaskDuration(predNode.task));
            }
            node.earliestStart = earliestStart;
        }
        // Find project completion time
        let projectDuration = 0;
        for (const node of graph.values()) {
            projectDuration = Math.max(projectDuration, node.earliestStart + this.getTaskDuration(node.task));
        }
        // Backward pass - calculate latest start times
        for (const taskId of sorted.reverse()) {
            const node = graph.get(taskId);
            if (node.successors.size === 0) {
                node.latestStart = projectDuration - this.getTaskDuration(node.task);
            }
            else {
                let latestStart = Infinity;
                for (const succId of node.successors) {
                    const succNode = graph.get(succId);
                    latestStart = Math.min(latestStart, succNode.latestStart);
                }
                node.latestStart = latestStart - this.getTaskDuration(node.task);
            }
            node.slack = node.latestStart - node.earliestStart;
        }
        // Find critical path (tasks with zero slack)
        const criticalPath = [];
        for (const node of graph.values()) {
            if (node.slack === 0) {
                criticalPath.push(node.task);
            }
        }
        return criticalPath;
    }
    topologicalSort(graph) {
        const sorted = [];
        const visited = new Set();
        const visit = (taskId) => {
            if (visited.has(taskId))
                return;
            visited.add(taskId);
            const node = graph.get(taskId);
            for (const predId of node.predecessors) {
                visit(predId);
            }
            sorted.push(taskId);
        };
        for (const taskId of graph.keys()) {
            visit(taskId);
        }
        return sorted;
    }
    createStages(tasks, graph, criticalPath) {
        const stages = [];
        const scheduled = new Set();
        while (scheduled.size < tasks.length) {
            const stageTasks = [];
            for (const task of tasks) {
                if (!scheduled.has(task.id)) {
                    const node = graph.get(task.id);
                    const dependenciesSatisfied = Array.from(node.predecessors)
                        .every(dep => scheduled.has(dep));
                    if (dependenciesSatisfied) {
                        stageTasks.push(task.id);
                    }
                }
            }
            if (stageTasks.length > 0) {
                stages.push({
                    stageNumber: stages.length,
                    tasks: stageTasks,
                    dependencies: Array.from(scheduled),
                    estimatedDuration: this.calculateStageDuration(stageTasks, tasks),
                    requiredResources: [],
                    metadata: {
                        maxParallelism: stageTasks.length,
                        resourceUtilization: 0,
                        riskScore: 0,
                        bottlenecks: [],
                    },
                });
                stageTasks.forEach(t => scheduled.add(t));
            }
        }
        return stages;
    }
    calculateStageDuration(taskIds, tasks) {
        let maxDuration = 0;
        for (const taskId of taskIds) {
            const task = tasks.find(t => t.id === taskId);
            if (task) {
                maxDuration = Math.max(maxDuration, this.getTaskDuration(task));
            }
        }
        return maxDuration;
    }
    getTaskDuration(task) {
        return task.metadata?.estimatedDuration || 1000;
    }
    calculateEstimatedTime(stages) {
        return stages.reduce((sum, stage) => sum + stage.estimatedDuration, 0);
    }
    createResourceAllocation(stages) {
        return {
            allocations: new Map(),
            totalAllocated: {
                cpu: stages.length,
                memory: stages.length * 256,
                disk: 0,
                network: 0,
                agents: stages.length,
                custom: new Map(),
            },
            available: {
                cpu: 10,
                memory: 10240,
                disk: 100,
                network: 1000,
                agents: 10,
                custom: new Map(),
            },
            timestamp: Date.now(),
        };
    }
}
// Additional algorithm implementations
class ShortestJobFirstAlgorithm {
    async plan(tasks, constraints) {
        throw new Error('SJF algorithm not yet implemented');
    }
}
class RoundRobinAlgorithm {
    async plan(tasks, constraints) {
        throw new Error('Round-robin algorithm not yet implemented');
    }
}
class PriorityBasedAlgorithm {
    async plan(tasks, constraints) {
        throw new Error('Priority-based algorithm not yet implemented');
    }
}
class AdaptiveAlgorithm {
    async plan(tasks, constraints) {
        throw new Error('Adaptive algorithm not yet implemented');
    }
}
class GeneticAlgorithm {
    async plan(tasks, constraints) {
        throw new Error('Genetic algorithm not yet implemented');
    }
}
/**
 * Plan optimizer
 */
class PlanOptimizer {
    config;
    iterations = 0;
    constructor(config) {
        this.config = config;
    }
    async optimize(plan, constraints) {
        const startTime = Date.now();
        this.iterations = 0;
        let currentPlan = plan;
        let bestPlan = plan;
        let bestScore = this.evaluatePlan(plan);
        while (this.iterations < this.config.maxIterations) {
            if (Date.now() - startTime > this.config.timeLimit) {
                throw new OptimizationTimeoutError(this.config.timeLimit, this.iterations);
            }
            // Generate neighbor solution
            const neighbor = this.generateNeighbor(currentPlan);
            const neighborScore = this.evaluatePlan(neighbor);
            // Update best solution
            if (neighborScore > bestScore) {
                bestPlan = neighbor;
                bestScore = neighborScore;
                // Check convergence
                if (bestScore > 1 - this.config.convergenceThreshold) {
                    break;
                }
            }
            currentPlan = neighbor;
            this.iterations++;
        }
        return bestPlan;
    }
    evaluatePlan(plan) {
        const makespanScore = 1 / (plan.estimatedTime || 1);
        const efficiencyScore = plan.optimization.resourceEfficiency;
        const parallelScore = plan.optimization.parallelizationRatio;
        const balanceScore = plan.optimization.loadBalance;
        return (makespanScore + efficiencyScore + parallelScore + balanceScore) / 4;
    }
    generateNeighbor(plan) {
        // Simple neighbor generation - swap tasks between stages
        const newPlan = JSON.parse(JSON.stringify(plan));
        if (newPlan.stages.length >= 2) {
            const stage1 = Math.floor(Math.random() * newPlan.stages.length);
            const stage2 = Math.floor(Math.random() * newPlan.stages.length);
            if (stage1 !== stage2 &&
                newPlan.stages[stage1].tasks.length > 0 &&
                newPlan.stages[stage2].tasks.length > 0) {
                // Swap one task
                const task1Idx = Math.floor(Math.random() * newPlan.stages[stage1].tasks.length);
                const task2Idx = Math.floor(Math.random() * newPlan.stages[stage2].tasks.length);
                const temp = newPlan.stages[stage1].tasks[task1Idx];
                newPlan.stages[stage1].tasks[task1Idx] = newPlan.stages[stage2].tasks[task2Idx];
                newPlan.stages[stage2].tasks[task2Idx] = temp;
            }
        }
        return newPlan;
    }
    getIterations() {
        return this.iterations;
    }
}
/**
 * Schedule analyzer
 */
class ScheduleAnalyzer {
    analyze(plan) {
        const issues = this.identifyIssues(plan);
        const opportunities = this.findOpportunities(plan);
        const risks = this.assessRisks(plan);
        const recommendations = this.generateRecommendations(issues, opportunities, risks);
        return {
            feasible: issues.filter(i => i.severity === 'critical').length === 0,
            issues,
            opportunities,
            risks,
            recommendations,
        };
    }
    visualize(plan) {
        return {
            gantt: this.generateGanttData(plan),
            resourceChart: this.generateResourceChart(plan),
            networkDiagram: this.generateNetworkDiagram(plan),
        };
    }
    identifyIssues(plan) {
        const issues = [];
        // Check for resource overallocation
        if (plan.resourceAllocation) {
            const { totalAllocated, available } = plan.resourceAllocation;
            if (totalAllocated.cpu > available.cpu) {
                issues.push({
                    type: 'resource-overallocation',
                    severity: 'critical',
                    description: 'CPU overallocated',
                    affectedTasks: [],
                });
            }
        }
        // Check for bottlenecks
        for (const stage of plan.stages) {
            if (stage.tasks.length === 1 && stage.estimatedDuration > 10000) {
                issues.push({
                    type: 'bottleneck',
                    severity: 'major',
                    description: `Stage ${stage.stageNumber} is a bottleneck`,
                    affectedTasks: stage.tasks,
                });
            }
        }
        return issues;
    }
    findOpportunities(plan) {
        const opportunities = [];
        // Check for parallelization opportunities
        for (const stage of plan.stages) {
            if (stage.tasks.length === 1) {
                opportunities.push({
                    type: 'parallelization',
                    improvement: 0.2,
                    effort: 'medium',
                    description: `Stage ${stage.stageNumber} could be parallelized`,
                });
            }
        }
        return opportunities;
    }
    assessRisks(plan) {
        const risks = [];
        // Check critical path risks
        if (plan.criticalPath.length > 0) {
            risks.push({
                id: 'critical-path-risk',
                description: 'Critical path has no slack',
                probability: 0.3,
                impact: 0.8,
                score: 0.24,
                mitigation: 'Add buffer time to critical tasks',
            });
        }
        return risks;
    }
    generateRecommendations(issues, opportunities, risks) {
        const recommendations = [];
        if (issues.some(i => i.type === 'resource-overallocation')) {
            recommendations.push('Increase resource allocation or reduce concurrent tasks');
        }
        if (opportunities.some(o => o.type === 'parallelization')) {
            recommendations.push('Consider parallelizing sequential stages');
        }
        if (risks.some(r => r.id === 'critical-path-risk')) {
            recommendations.push('Add time buffers to critical path tasks');
        }
        return recommendations;
    }
    generateGanttData(plan) {
        const tasks = [];
        let currentTime = 0;
        for (const stage of plan.stages) {
            for (const taskId of stage.tasks) {
                tasks.push({
                    id: taskId,
                    name: `Task ${taskId}`,
                    start: currentTime,
                    end: currentTime + stage.estimatedDuration,
                    progress: 0,
                    group: `Stage ${stage.stageNumber}`,
                });
            }
            currentTime += stage.estimatedDuration;
        }
        return {
            tasks,
            milestones: [],
            dependencies: [],
        };
    }
    generateResourceChart(plan) {
        const series = [];
        const timeAxis = [];
        let currentTime = 0;
        const cpuData = [];
        const memoryData = [];
        for (const stage of plan.stages) {
            timeAxis.push(currentTime);
            cpuData.push(stage.tasks.length);
            memoryData.push(stage.tasks.length * 256);
            currentTime += stage.estimatedDuration;
        }
        return {
            series: [
                { name: 'CPU', data: cpuData },
                { name: 'Memory', data: memoryData },
            ],
            timeAxis,
            limits: [
                { resource: 'CPU', limit: 10, type: 'hard' },
                { resource: 'Memory', limit: 10240, type: 'hard' },
            ],
        };
    }
    generateNetworkDiagram(plan) {
        const nodes = [];
        const edges = [];
        for (const stage of plan.stages) {
            for (const taskId of stage.tasks) {
                nodes.push({
                    id: taskId,
                    label: `Task ${taskId}`,
                    type: 'task',
                });
            }
            // Add edges between stages
            if (stage.stageNumber > 0) {
                const prevStage = plan.stages[stage.stageNumber - 1];
                for (const prevTask of prevStage.tasks) {
                    for (const currTask of stage.tasks) {
                        edges.push({
                            source: prevTask,
                            target: currTask,
                        });
                    }
                }
            }
        }
        return {
            nodes,
            edges,
            layout: NetworkLayout.HIERARCHICAL,
        };
    }
}
var ResourceType;
(function (ResourceType) {
    ResourceType["CPU"] = "cpu";
    ResourceType["MEMORY"] = "memory";
    ResourceType["DISK"] = "disk";
    ResourceType["NETWORK"] = "network";
    ResourceType["GPU"] = "gpu";
    ResourceType["AGENT"] = "agent";
    ResourceType["API_QUOTA"] = "api-quota";
})(ResourceType || (ResourceType = {}));
var NetworkLayout;
(function (NetworkLayout) {
    NetworkLayout["HIERARCHICAL"] = "hierarchical";
    NetworkLayout["FORCE_DIRECTED"] = "force-directed";
    NetworkLayout["CIRCULAR"] = "circular";
    NetworkLayout["GRID"] = "grid";
    NetworkLayout["TREE"] = "tree";
})(NetworkLayout || (NetworkLayout = {}));
//# sourceMappingURL=execution-planner.js.map