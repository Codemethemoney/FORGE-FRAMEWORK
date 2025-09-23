/**
 * Decomposition Utilities
 * @module bmad-decomposer/utils
 * @description Utility functions for task decomposition
 */

import { 
  BMadTask, 
  ComplexityLevel, 
  TaskType 
} from '@forge/bmad-core';
import { Graph } from 'graphlib';

/**
 * Calculate the critical path through a task graph
 */
export function findCriticalPath(graph: Graph): string[] {
  const nodes = graph.nodes();
  const distances: Map<string, number> = new Map();
  const predecessors: Map<string, string | null> = new Map();

  // Initialize distances
  nodes.forEach(node => {
    distances.set(node, 0);
    predecessors.set(node, null);
  });

  // Topological sort
  const sorted = topologicalSort(graph);

  // Calculate longest path
  for (const node of sorted) {
    const task = graph.node(node) as BMadTask;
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

  // Find the end node with maximum distance
  let maxDistance = 0;
  let endNode: string | null = null;
  
  distances.forEach((distance, node) => {
    if (distance > maxDistance) {
      maxDistance = distance;
      endNode = node;
    }
  });

  // Trace back the critical path
  const criticalPath: string[] = [];
  let currentNode = endNode;
  
  while (currentNode) {
    criticalPath.unshift(currentNode);
    currentNode = predecessors.get(currentNode) || null;
  }

  return criticalPath;
}

/**
 * Topological sort of graph nodes
 */
export function topologicalSort(graph: Graph): string[] {
  const visited = new Set<string>();
  const stack: string[] = [];

  function dfs(node: string): void {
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

/**
 * Identify parallel task groups
 */
export function identifyParallelGroups(
  tasks: BMadTask[]
): BMadTask[][] {
  const groups: BMadTask[][] = [];
  const graph = new Graph({ directed: true });

  // Build dependency graph
  tasks.forEach(task => {
    graph.setNode(task.id, task);
    task.dependencies.forEach(dep => {
      if (tasks.some(t => t.id === dep)) {
        graph.setEdge(dep, task.id);
      }
    });
  });

  // Find tasks at each level
  const levels = new Map<number, BMadTask[]>();
  const visited = new Set<string>();

  function assignLevel(taskId: string, level: number): void {
    if (visited.has(taskId)) return;
    visited.add(taskId);

    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    if (!levels.has(level)) {
      levels.set(level, []);
    }
    levels.get(level)!.push(task);

    const successors = graph.successors(taskId) || [];
    successors.forEach(succ => assignLevel(succ, level + 1));
  }

  // Start with tasks that have no dependencies
  tasks
    .filter(task => task.dependencies.length === 0)
    .forEach(task => assignLevel(task.id, 0));

  // Convert levels to groups
  Array.from(levels.values()).forEach(levelTasks => {
    groups.push(levelTasks);
  });

  return groups;
}

/**
 * Estimate total execution time for task tree
 */
export function estimateTotalTime(
  task: BMadTask,
  includeParallel: boolean = true
): number {
  if (task.type === TaskType.ATOMIC || task.children.length === 0) {
    return task.metadata.estimatedDuration || 0;
  }

  if (task.type === TaskType.PARALLEL && includeParallel) {
    // Parallel tasks: take the maximum time
    return Math.max(
      ...task.children.map(child => estimateTotalTime(child, includeParallel))
    );
  } else {
    // Sequential tasks: sum all times
    return task.children.reduce(
      (sum, child) => sum + estimateTotalTime(child, includeParallel),
      0
    );
  }
}

/**
 * Count total tasks in tree
 */
export function countTotalTasks(task: BMadTask): number {
  if (task.type === TaskType.ATOMIC || task.children.length === 0) {
    return 1;
  }

  return 1 + task.children.reduce(
    (sum, child) => sum + countTotalTasks(child),
    0
  );
}

/**
 * Get maximum depth of task tree
 */
export function getMaxDepth(task: BMadTask): number {
  if (task.type === TaskType.ATOMIC || task.children.length === 0) {
    return task.level;
  }

  return Math.max(
    task.level,
    ...task.children.map(child => getMaxDepth(child))
  );
}

/**
 * Calculate average complexity
 */
export function calculateAverageComplexity(tasks: BMadTask[]): number {
  if (tasks.length === 0) return 0;
  
  const sum = tasks.reduce((total, task) => total + task.complexity, 0);
  return sum / tasks.length;
}

/**
 * Flatten task tree into list
 */
export function flattenTaskTree(task: BMadTask): BMadTask[] {
  const flattened: BMadTask[] = [task];
  
  if (task.children && task.children.length > 0) {
    task.children.forEach(child => {
      flattened.push(...flattenTaskTree(child));
    });
  }

  return flattened;
}

/**
 * Find task by ID in tree
 */
export function findTaskById(
  root: BMadTask,
  id: string
): BMadTask | null {
  if (root.id === id) return root;

  for (const child of root.children) {
    const found = findTaskById(child, id);
    if (found) return found;
  }

  return null;
}

/**
 * Validate task dependencies
 */
export function validateDependencies(tasks: BMadTask[]): {
  valid: boolean;
  errors: string[];
} {
  const taskIds = new Set(tasks.map(t => t.id));
  const errors: string[] = [];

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

/**
 * Calculate task priority score
 */
export function calculatePriorityScore(task: BMadTask): number {
  let score = 0;

  // Complexity factor
  score += task.complexity * 2;

  // Confidence factor (lower confidence = higher priority)
  score += (1 - task.confidence) * 3;

  // Dependency count factor
  score += task.dependencies.length * 0.5;

  // Critical path factor (if marked)
  if (task.metadata.tags?.includes('critical-path')) {
    score += 5;
  }

  // Priority metadata
  score += task.metadata.priority || 0;

  return score;
}

/**
 * Group tasks by type
 */
export function groupTasksByType(
  tasks: BMadTask[]
): Map<TaskType, BMadTask[]> {
  const groups = new Map<TaskType, BMadTask[]>();

  tasks.forEach(task => {
    if (!groups.has(task.type)) {
      groups.set(task.type, []);
    }
    groups.get(task.type)!.push(task);
  });

  return groups;
}

/**
 * Calculate resource utilization
 */
export function calculateResourceUtilization(
  tasks: BMadTask[],
  maxParallel: number = 10
): {
  peakUtilization: number;
  averageUtilization: number;
  timeline: Array<{ time: number; utilization: number }>;
} {
  const events: Array<{ time: number; delta: number }> = [];

  // Create start and end events for each task
  tasks.forEach(task => {
    const start = 0; // Would need actual scheduling
    const duration = task.metadata.estimatedDuration || 0;
    
    events.push({ time: start, delta: 1 });
    events.push({ time: start + duration, delta: -1 });
  });

  // Sort events by time
  events.sort((a, b) => a.time - b.time);

  // Calculate utilization over time
  const timeline: Array<{ time: number; utilization: number }> = [];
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

/**
 * Complexity level to string
 */
export function complexityToString(level: ComplexityLevel): string {
  const labels: Record<ComplexityLevel, string> = {
    [ComplexityLevel.TRIVIAL]: 'Trivial',
    [ComplexityLevel.SIMPLE]: 'Simple',
    [ComplexityLevel.MODERATE]: 'Moderate',
    [ComplexityLevel.COMPLEX]: 'Complex',
    [ComplexityLevel.VERY_COMPLEX]: 'Very Complex'
  };

  return labels[level] || 'Unknown';
}

/**
 * Task type to string
 */
export function taskTypeToString(type: TaskType): string {
  const labels: Record<TaskType, string> = {
    [TaskType.ATOMIC]: 'Atomic',
    [TaskType.COMPOSITE]: 'Composite',
    [TaskType.PARALLEL]: 'Parallel',
    [TaskType.SEQUENTIAL]: 'Sequential',
    [TaskType.CONDITIONAL]: 'Conditional',
    [TaskType.ITERATIVE]: 'Iterative'
  };

  return labels[type] || 'Unknown';
}
