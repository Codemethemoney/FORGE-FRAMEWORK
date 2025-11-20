import { Task, TaskStatus, Priority, AnalysisResult, ComplexityLevel } from './types';

/**
 * Utility functions for task operations following functional programming principles
 */

// Task creation and updates
export const createTask = (
  title: string,
  description: string,
  priority: Priority = 'medium'
): Task => ({
  id: generateId(),
  title,
  description,
  priority,
  status: 'planning',
  estimatedHours: 0,
  actualHours: 0,
  tags: [],
  dependencies: [],
  createdAt: new Date(),
  updatedAt: new Date(),
});

export const updateTask = (task: Task, updates: Partial<Task>): Task => ({
  ...task,
  ...updates,
  updatedAt: new Date(),
});

export const updateTaskStatus = (task: Task, status: TaskStatus): Task =>
  updateTask(task, { status });

export const addTaskTag = (task: Task, tag: string): Task => ({
  ...task,
  tags: [...task.tags, tag],
  updatedAt: new Date(),
});

export const removeTaskTag = (task: Task, tag: string): Task => ({
  ...task,
  tags: task.tags.filter(t => t !== tag),
  updatedAt: new Date(),
});

// Task filtering and sorting
export const filterTasksByStatus = (tasks: ReadonlyArray<Task>, status: TaskStatus): ReadonlyArray<Task> =>
  tasks.filter(task => task.status === status);

export const filterTasksByPriority = (tasks: ReadonlyArray<Task>, priority: Priority): ReadonlyArray<Task> =>
  tasks.filter(task => task.priority === priority);

export const filterTasksByTag = (tasks: ReadonlyArray<Task>, tag: string): ReadonlyArray<Task> =>
  tasks.filter(task => task.tags.includes(tag));

export const sortTasksByPriority = (tasks: ReadonlyArray<Task>): ReadonlyArray<Task> => {
  const priorityOrder: Record<Priority, number> = {
    critical: 4,
    high: 3,
    medium: 2,
    low: 1,
  };
  
  return [...tasks].sort((a, b) => priorityOrder[b.priority] - priorityOrder[a.priority]);
};

export const sortTasksByDueDate = (tasks: ReadonlyArray<Task>): ReadonlyArray<Task> =>
  [...tasks].sort((a, b) => {
    if (!a.dueDate && !b.dueDate) return 0;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.getTime() - b.dueDate.getTime();
  });

// Task analysis functions
export const calculateTaskProgress = (task: Task): number => {
  if (task.estimatedHours === 0) return 0;
  return Math.min((task.actualHours / task.estimatedHours) * 100, 100);
};

export const isTaskOverdue = (task: Task): boolean => {
  if (!task.dueDate) return false;
  return new Date() > task.dueDate && task.status !== 'completed';
};

export const getTasksWithDependencies = (
  tasks: ReadonlyArray<Task>,
  taskId: string
): ReadonlyArray<Task> => {
  const task = tasks.find(t => t.id === taskId);
  if (!task) return [];
  
  return tasks.filter(t => task.dependencies.includes(t.id));
};

export const canStartTask = (task: Task, allTasks: ReadonlyArray<Task>): boolean => {
  const dependencies = getTasksWithDependencies(allTasks, task.id);
  return dependencies.every(dep => dep.status === 'completed');
};

// Utility functions
export const generateId = (): string =>
  Math.random().toString(36).substring(2) + Date.now().toString(36);

export const formatDuration = (hours: number): string => {
  if (hours < 1) return `${Math.round(hours * 60)}m`;
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 8); // Assuming 8-hour work days
  const remainingHours = hours % 8;
  return remainingHours > 0 ? `${days}d ${remainingHours}h` : `${days}d`;
};