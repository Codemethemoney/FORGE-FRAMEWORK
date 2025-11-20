import { Task, TaskStatus, FilterType, TaskStats } from '../types';

/**
 * Utility functions for task management operations
 * Implements functional programming principles with pure functions
 */

/**
 * Generates a unique ID for tasks
 * Uses timestamp and random number for uniqueness
 */
const generateId = (): string => {
  return `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Creates a new task with default values
 * Pure function that returns a new task object
 */
export const createTask = (title: string, description: string = ''): Task => ({
  id: generateId(),
  title,
  description,
  status: 'pending' as TaskStatus,
  createdAt: new Date(),
  updatedAt: new Date()
});

/**
 * Updates an existing task with new values
 * Returns a new task object without mutating the original
 */
export const updateTask = (task: Task, updates: Partial<Task>): Task => ({
  ...task,
  ...updates,
  updatedAt: new Date()
});

/**
 * Deletes a task from the task list
 * Returns a new array without the specified task
 */
export const deleteTask = (tasks: Task[], taskId: string): Task[] => 
  tasks.filter(task => task.id !== taskId);

/**
 * Filters tasks based on status and search term
 * Pure function that returns filtered task array
 */
export const filterTasks = (
  tasks: Task[], 
  filter: FilterType, 
  searchTerm: string = ''
): Task[] => {
  return tasks
    .filter(task => {
      // Apply status filter
      if (filter === 'pending') return task.status === 'pending';
      if (filter === 'completed') return task.status === 'completed';
      return true; // 'all' filter
    })
    .filter(task => {
      // Apply search filter
      if (!searchTerm.trim()) return true;
      
      const searchLower = searchTerm.toLowerCase();
      return (
        task.title.toLowerCase().includes(searchLower) ||
        task.description.toLowerCase().includes(searchLower)
      );
    });
};

/**
 * Calculates task statistics
 * Pure function that returns statistics object
 */
export const getTaskStats = (tasks: Task[]): TaskStats => {
  const total = tasks.length;
  const completed = tasks.filter(task => task.status === 'completed').length;
  const pending = total - completed;

  return {
    total,
    pending,
    completed
  };
};

/**
 * Sorts tasks by creation date (newest first)
 * Pure function that returns sorted task array
 */
export const sortTasksByDate = (tasks: Task[], ascending: boolean = false): Task[] => {
  return [...tasks].sort((a, b) => {
    const dateA = a.createdAt.getTime();
    const dateB = b.createdAt.getTime();
    return ascending ? dateA - dateB : dateB - dateA;
  });
};

/**
 * Groups tasks by status
 * Pure function that returns grouped tasks object
 */
export const groupTasksByStatus = (tasks: Task[]): Record<TaskStatus, Task[]> => {
  return tasks.reduce((groups, task) => {
    const status = task.status;
    if (!groups[status]) {
      groups[status] = [];
    }
    groups[status].push(task);
    return groups;
  }, {} as Record<TaskStatus, Task[]>);
};