import { Project, Task, AnalysisResult } from '../types';

/**
 * Analyzes project data and provides comprehensive insights
 */
export class ProjectAnalyzer {
  
  /**
   * Performs comprehensive project analysis
   */
  static analyzeProject(project: Project): AnalysisResult {
    const tasks = project.tasks;
    
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.status === 'completed').length;
    const inProgressTasks = tasks.filter(task => task.status === 'in-progress').length;
    const blockedTasks = tasks.filter(task => task.status === 'blocked').length;
    
    const totalEstimatedHours = tasks.reduce((sum, task) => sum + task.estimatedHours, 0);
    const totalActualHours = tasks.reduce((sum, task) => sum + task.actualHours, 0);
    
    // Calculate progress based on completed vs total tasks
    const overallProgress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    
    // Find critical path (tasks with dependencies and high priority)
    const criticalPath = this.calculateCriticalPath(tasks);
    
    // Get upcoming deadlines (tasks due within next 7 days)
    const upcomingDeadlines = this.getUpcomingDeadlines(tasks);
    
    // Calculate resource allocation by assignee
    const resourceAllocation = this.calculateResourceAllocation(tasks);
    
    return {
      totalTasks,
      completedTasks,
      inProgressTasks,
      blockedTasks,
      totalEstimatedHours,
      totalActualHours,
      overallProgress,
      criticalPath,
      upcomingDeadlines,
      resourceAllocation,
    };
  }
  
  /**
   * Calculates critical path based on dependencies and priority
   */
  private static calculateCriticalPath(tasks: Task[]): Task[] {
    return tasks
      .filter(task => 
        task.priority === 'critical' || 
        task.priority === 'high' ||
        task.dependencies.length > 0
      )
      .sort((a, b) => {
        // Sort by priority first, then by dependency count
        const priorityWeight = { critical: 4, high: 3, medium: 2, low: 1 };
        const aPriority = priorityWeight[a.priority];
        const bPriority = priorityWeight[b.priority];
        
        if (aPriority !== bPriority) {
          return bPriority - aPriority;
        }
        
        return b.dependencies.length - a.dependencies.length;
      })
      .slice(0, 5); // Return top 5 critical tasks
  }
  
  /**
   * Gets tasks with upcoming deadlines (within 7 days)
   */
  private static getUpcomingDeadlines(tasks: Task[]): Task[] {
    const now = new Date();
    const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    
    return tasks
      .filter(task => {
        // For this example, we'll use updatedAt as proxy for deadline
        return task.updatedAt >= now && task.updatedAt <= weekFromNow && task.status !== 'completed';
      })
      .sort((a, b) => a.updatedAt.getTime() - b.updatedAt.getTime());
  }
  
  /**
   * Calculates resource allocation by assignee
   */
  private static calculateResourceAllocation(tasks: Task[]): { [key: string]: number } {
    const allocation: { [key: string]: number } = {};
    
    tasks.forEach(task => {
      if (task.assignee && task.status !== 'completed') {
        allocation[task.assignee] = (allocation[task.assignee] || 0) + task.estimatedHours;
      }
    });
    
    return allocation;
  }
  
  /**
   * Filters tasks based on provided criteria
   */
  static filterTasks(tasks: Task[], filters: Partial<{
    status: Task['status'][];
    priority: Task['priority'][];
    tags: string[];
    assignee: string;
  }>): Task[] {
    return tasks.filter(task => {
      // Filter by status
      if (filters.status && !filters.status.includes(task.status)) {
        return false;
      }
      
      // Filter by priority
      if (filters.priority && !filters.priority.includes(task.priority)) {
        return false;
      }
      
      // Filter by tags
      if (filters.tags && !filters.tags.some(tag => task.tags.includes(tag))) {
        return false;
      }
      
      // Filter by assignee
      if (filters.assignee && task.assignee !== filters.assignee) {
        return false;
      }
      
      return true;
    });
  }
}