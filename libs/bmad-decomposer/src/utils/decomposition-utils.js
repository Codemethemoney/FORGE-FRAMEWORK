"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findCriticalPath = findCriticalPath;
exports.topologicalSort = topologicalSort;
exports.identifyParallelGroups = identifyParallelGroups;
exports.estimateTotalTime = estimateTotalTime;
exports.countTotalTasks = countTotalTasks;
exports.getMaxDepth = getMaxDepth;
exports.calculateAverageComplexity = calculateAverageComplexity;
exports.flattenTaskTree = flattenTaskTree;
exports.findTaskById = findTaskById;
exports.validateDependencies = validateDependencies;
exports.calculatePriorityScore = calculatePriorityScore;
exports.groupTasksByType = groupTasksByType;
exports.calculateResourceUtilization = calculateResourceUtilization;
exports.complexityToString = complexityToString;
exports.taskTypeToString = taskTypeToString;
const bmad_core_1 = require("@forge/bmad-core");
const graphlib_1 = require("graphlib");
function findCriticalPath(graph) {
    const nodes = graph.nodes();
    const distances = new Map();
    const predecessors = new Map();
    nodes.forEach(node => {
        distances.set(node, 0);
        predecessors.set(node, null);
    });
    const sorted = topologicalSort(graph);
    for (const node of sorted) {
        const task = graph.node(node);
        const duration = task?.metadata?.estimatedDuration || 0;
        const preds = graph.predecessors(node) || [];
        for (const pred of preds) {
            const newDistance = (distances.get(pred) || 0) + duration;
            if (newDistance > (distances.get(node) || 0)) {
                distances.set(node, newDistance);
                predecessors.set(node, pred);
            }
        }
    }
    let maxDistance = 0;
    let endNode = null;
    distances.forEach((distance, node) => {
        if (distance > maxDistance) {
            maxDistance = distance;
            endNode = node;
        }
    });
    const criticalPath = [];
    let currentNode = endNode;
    while (currentNode) {
        criticalPath.unshift(currentNode);
        currentNode = predecessors.get(currentNode) || null;
    }
    return criticalPath;
}
function topologicalSort(graph) {
    const visited = new Set();
    const stack = [];
    function dfs(node) {
        visited.add(node);
        const successors = graph.successors(node) || [];
        for (const successor of successors) {
            if (!visited.has(successor)) {
                dfs(successor);
            }
        }
        stack.push(node);
    }
    const nodes = graph.nodes();
    for (const node of nodes) {
        if (!visited.has(node)) {
            dfs(node);
        }
    }
    return stack.reverse();
}
function identifyParallelGroups(tasks) {
    const groups = [];
    const graph = new graphlib_1.Graph({ directed: true });
    tasks.forEach(task => {
        graph.setNode(task.id, task);
        task.dependencies.forEach(dep => {
            if (tasks.some(t => t.id === dep)) {
                graph.setEdge(dep, task.id);
            }
        });
    });
    const levels = new Map();
    const visited = new Set();
    function assignLevel(taskId, level) {
        if (visited.has(taskId))
            return;
        visited.add(taskId);
        const task = tasks.find(t => t.id === taskId);
        if (!task)
            return;
        if (!levels.has(level)) {
            levels.set(level, []);
        }
        levels.get(level).push(task);
        const successors = graph.successors(taskId) || [];
        successors.forEach(succ => assignLevel(succ, level + 1));
    }
    tasks
        .filter(task => task.dependencies.length === 0)
        .forEach(task => assignLevel(task.id, 0));
    Array.from(levels.values()).forEach(levelTasks => {
        groups.push(levelTasks);
    });
    return groups;
}
function estimateTotalTime(task, includeParallel = true) {
    if (task.type === bmad_core_1.TaskType.ATOMIC || task.children.length === 0) {
        return task.metadata.estimatedDuration || 0;
    }
    if (task.type === bmad_core_1.TaskType.PARALLEL && includeParallel) {
        return Math.max(...task.children.map(child => estimateTotalTime(child, includeParallel)));
    }
    else {
        return task.children.reduce((sum, child) => sum + estimateTotalTime(child, includeParallel), 0);
    }
}
function countTotalTasks(task) {
    if (task.type === bmad_core_1.TaskType.ATOMIC || task.children.length === 0) {
        return 1;
    }
    return 1 + task.children.reduce((sum, child) => sum + countTotalTasks(child), 0);
}
function getMaxDepth(task) {
    if (task.type === bmad_core_1.TaskType.ATOMIC || task.children.length === 0) {
        return task.level;
    }
    return Math.max(task.level, ...task.children.map(child => getMaxDepth(child)));
}
function calculateAverageComplexity(tasks) {
    if (tasks.length === 0)
        return 0;
    const sum = tasks.reduce((total, task) => total + task.complexity, 0);
    return sum / tasks.length;
}
function flattenTaskTree(task) {
    const flattened = [task];
    if (task.children && task.children.length > 0) {
        task.children.forEach(child => {
            flattened.push(...flattenTaskTree(child));
        });
    }
    return flattened;
}
function findTaskById(root, id) {
    if (root.id === id)
        return root;
    for (const child of root.children) {
        const found = findTaskById(child, id);
        if (found)
            return found;
    }
    return null;
}
function validateDependencies(tasks) {
    const taskIds = new Set(tasks.map(t => t.id));
    const errors = [];
    tasks.forEach(task => {
        task.dependencies.forEach(dep => {
            if (!taskIds.has(dep)) {
                errors.push(`Task ${task.id} has invalid dependency: ${dep}`);
            }
        });
    });
    return {
        valid: errors.length === 0,
        errors
    };
}
function calculatePriorityScore(task) {
    let score = 0;
    score += task.complexity * 2;
    score += (1 - task.confidence) * 3;
    score += task.dependencies.length * 0.5;
    if (task.metadata.tags?.includes('critical-path')) {
        score += 5;
    }
    score += task.metadata.priority || 0;
    return score;
}
function groupTasksByType(tasks) {
    const groups = new Map();
    tasks.forEach(task => {
        if (!groups.has(task.type)) {
            groups.set(task.type, []);
        }
        groups.get(task.type).push(task);
    });
    return groups;
}
function calculateResourceUtilization(tasks, maxParallel = 10) {
    const events = [];
    tasks.forEach(task => {
        const start = 0;
        const duration = task.metadata.estimatedDuration || 0;
        events.push({ time: start, delta: 1 });
        events.push({ time: start + duration, delta: -1 });
    });
    events.sort((a, b) => a.time - b.time);
    const timeline = [];
    let currentUtilization = 0;
    let peakUtilization = 0;
    let totalArea = 0;
    let lastTime = 0;
    events.forEach(event => {
        if (event.time > lastTime) {
            totalArea += currentUtilization * (event.time - lastTime);
            timeline.push({ time: event.time, utilization: currentUtilization });
        }
        currentUtilization += event.delta;
        peakUtilization = Math.max(peakUtilization, currentUtilization);
        lastTime = event.time;
    });
    const totalTime = lastTime > 0 ? lastTime : 1;
    const averageUtilization = totalArea / totalTime / maxParallel;
    return {
        peakUtilization: peakUtilization / maxParallel,
        averageUtilization,
        timeline
    };
}
function complexityToString(level) {
    const labels = {
        [bmad_core_1.ComplexityLevel.TRIVIAL]: 'Trivial',
        [bmad_core_1.ComplexityLevel.SIMPLE]: 'Simple',
        [bmad_core_1.ComplexityLevel.MODERATE]: 'Moderate',
        [bmad_core_1.ComplexityLevel.COMPLEX]: 'Complex',
        [bmad_core_1.ComplexityLevel.VERY_COMPLEX]: 'Very Complex'
    };
    return labels[level] || 'Unknown';
}
function taskTypeToString(type) {
    const labels = {
        [bmad_core_1.TaskType.ATOMIC]: 'Atomic',
        [bmad_core_1.TaskType.COMPOSITE]: 'Composite',
        [bmad_core_1.TaskType.PARALLEL]: 'Parallel',
        [bmad_core_1.TaskType.SEQUENTIAL]: 'Sequential',
        [bmad_core_1.TaskType.CONDITIONAL]: 'Conditional',
        [bmad_core_1.TaskType.ITERATIVE]: 'Iterative'
    };
    return labels[type] || 'Unknown';
}
