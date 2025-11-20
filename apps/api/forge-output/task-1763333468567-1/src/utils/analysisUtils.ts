import { Task, Project, AnalysisResult, ComplexityLevel, PlanningConfig } from '../types';

/**
 * Utility functions for project analysis and planning calculations
 */

/**
 * Calculate the complexity level of a project based on various factors
 */
export const calculateComplexity = (project: Project): ComplexityLevel => {
  const factors = {
    taskCount: project.tasks.length,
    technologyCount: project.technologies.length,
    dependencyCount: project.tasks.reduce((sum, task) => sum + task.dependencies.length, 0),
    highPriorityTasks: project.tasks.filter(task => task.priority === 'high' || task.priority === 'critical').length,
    averageTaskHours: project.tasks.reduce((sum, task) => sum + task.estimatedHours, 0) / project.tasks.length
  };

  const complexityScore = 
    (factors.taskCount * 0.2) +
    (factors.technologyCount * 0.3) +
    (factors.dependencyCount * 0.4) +
    (factors.highPriorityTasks * 0.5) +
    (factors.averageTaskHours * 0.1);

  if (complexityScore <= 10) return 'simple';
  if (complexityScore <= 25) return 'moderate';
  if (complexityScore <= 50) return 'complex';
  return 'highly-complex';
};

/**
 * Find the critical path using topological sorting and longest path algorithm
 */
export const findCriticalPath = (tasks: Task[]): string[] => {
  const taskMap = new Map(tasks.map(task => [task.id, task]));
  const visited = new Set<string>();
  const path: string[] = [];
  const distances = new Map<string, number>();

  // Initialize distances
  tasks.forEach(task => distances.set(task.id, 0));

  // Topological sort with longest path calculation
  const dfs = (taskId: string): number => {
    if (visited.has(taskId)) {
      return distances.get(taskId) || 0;
    }

    visited.add(taskId);
    const task = taskMap.get(taskId);
    if (!task) return 0;

    let maxDistance = 0;
    task.dependencies.forEach(depId => {
      const depDistance = dfs(depId);
      maxDistance = Math.max(maxDistance, depDistance);
    });

    const currentDistance = maxDistance + task.estimatedHours;
    distances.set(taskId, currentDistance);
    
    return currentDistance;
  };

  // Find the task with the longest path
  let maxPath = 0;
  let criticalEndTask = '';
  
  tasks.forEach(task => {
    const pathLength = dfs(task.id);
    if (pathLength > maxPath) {
      maxPath = pathLength;
      criticalEndTask = task.id;
    }
  });

  // Reconstruct critical path
  const buildPath = (taskId: string): void => {
    const task = taskMap.get(taskId);
    if (!task) return;

    path.unshift(taskId);
    
    let criticalDep = '';
    let maxDepDistance = 0;
    
    task.dependencies.forEach(depId => {
      const depDistance = distances.get(depId) || 0;
      if (depDistance > maxDepDistance) {
        maxDepDistance = depDistance;
        criticalDep = depId;
      }
    });

    if (criticalDep) {
      buildPath(criticalDep);
    }
  };

  if (criticalEndTask) {
    buildPath(criticalEndTask);
  }

  return path;
};

/**
 * Identify potential bottlenecks in the project
 */
export const identifyBottlenecks = (project: Project): string[] => {
  const bottlenecks: string[] = [];
  const taskDependencyCount = new Map<string, number>();

  // Count how many tasks depend on each task
  project.tasks.forEach(task => {
    task.dependencies.forEach(depId => {
      taskDependencyCount.set(depId, (taskDependencyCount.get(depId) || 0) + 1);
    });
  });

  // Find tasks that are dependencies for many other tasks
  taskDependencyCount.forEach((count, taskId) => {
    if (count >= 3) { // Threshold for bottleneck
      bottlenecks.push(taskId);
    }
  });

  // Add high-priority tasks with long duration
  project.tasks.forEach(task => {
    if ((task.priority === 'high' || task.priority === 'critical') && 
        task.estimatedHours > 40) {
      bottlenecks.push(task.id);
    }
  });

  return [...new Set(bottlenecks)]; // Remove duplicates
};

/**
 * Calculate estimated project duration in weeks
 */
export const calculateProjectDuration = (
  project: Project, 
  config: PlanningConfig
): number => {
  const totalHours = project.tasks.reduce((sum, task) => sum + task.estimatedHours, 0);
  const availableHours = project.teamMembers.reduce(
    (sum, member) => sum + member.availability, 0
  ) * config.workingDaysPerWeek / 7 * config.workingHoursPerDay;

  const baseDuration = totalHours / Math.max(availableHours, 1);
  const bufferedDuration = baseDuration * (1 + config.bufferPercentage / 100);
  
  return Math.ceil(bufferedDuration);
};

/**
 * Generate recommendations based on analysis
 */
export const generateRecommendations = (project: Project, analysis: AnalysisResult): string[] => {
  const recommendations: string[] = [];

  if (analysis.complexity === 'highly-complex') {
    recommendations.push('Consider breaking down the project into smaller phases');
    recommendations.push('Implement additional risk mitigation strategies');
  }

  if (analysis.bottlenecks.length > 3) {
    recommendations.push('Review task dependencies to reduce bottlenecks');
    recommendations.push('Consider parallel execution where possible');
  }

  if (analysis.confidenceLevel < 0.7) {
    recommendations.push('Gather more detailed requirements to improve estimation accuracy');
    recommendations.push('Consider running a proof of concept for high-risk areas');
  }

  const highRiskCount = project.risks.filter(risk => 
    risk.impact === 'high' || risk.impact === 'critical'
  ).length;

  if (highRiskCount > 2) {
    recommendations.push('Prioritize high-impact risk mitigation activities');
    recommendations.push('Establish regular risk review meetings');
  }

  return recommendations;
};