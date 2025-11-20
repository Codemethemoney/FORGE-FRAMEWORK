/**
 * Utility functions for the Task Management System
 */

import { Task, TaskStatus, TaskPriority } from '../types';

/**
 * Generates a unique ID for new tasks
 */
export const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

/**
 * Formats a date to a readable string
 */
export const formatDate = (date: Date): string => {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
};

/**
 * Gets the CSS class name for task priority
 */
export const getPriorityClassName = (priority: TaskPriority): string => {
  switch (priority) {
    case TaskPriority.HIGH:
      return 'priority-high';
    case TaskPriority.MEDIUM:
      return 'priority-medium';
    case TaskPriority.LOW:
      return 'priority-low';
    default:
      return 'priority-medium';
  }
};

/**
 * Gets the CSS class name for task status
 */
export const getStatusClassName = (status: TaskStatus): string => {
  switch (status) {
    case TaskStatus.TODO:
      return 'status-todo';
    case TaskStatus.IN_PROGRESS:
      return 'status-in-progress';
    case TaskStatus.COMPLETED:
      return 'status-completed';
    default:
      return 'status-todo';
  }
};

/**
 * Filters tasks based on provided criteria
 */
export const filterTasks = (tasks: Task[], filters: any): Task[] => {
  return tasks.filter(task => {
    // Filter by status
    if (filters.status && task.status !== filters.status) {
      return false;
    }

    // Filter by priority
    if (filters.priority && task.priority !== filters.priority) {
      return false;
    }

    // Filter by search term
    if (filters.searchTerm) {
      const searchLower = filters.searchTerm.toLowerCase();
      return (
        task.title.toLowerCase().includes(searchLower) ||
        task.description.toLowerCase().includes(searchLower)
      );
    }

    return true;
  });
};

/**
 * Sorts tasks by priority and creation date
 */
export const sortTasks = (tasks: Task[]): Task[] => {
  const priorityOrder = { [TaskPriority.HIGH]: 3, [TaskPriority.MEDIUM]: 2, [TaskPriority.LOW]: 1 };
  
  return [...tasks].sort((a, b) => {
    // First sort by status (completed items last)
    if (a.status === TaskStatus.COMPLETED && b.status !== TaskStatus.COMPLETED) {
      return 1;
    }
    if (b.status === TaskStatus.COMPLETED && a.status !== TaskStatus.COMPLETED) {
      return -1;
    }
    
    // Then by priority
    const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
    if (priorityDiff !== 0) return priorityDiff;
    
    // Finally by creation date (newest first)
    return b.createdAt.getTime() - a.createdAt.getTime();
  });
};