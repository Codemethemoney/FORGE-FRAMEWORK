export interface Task {
  id: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'pending' | 'in-progress' | 'completed' | 'blocked';
  estimatedHours: number;
  actualHours: number;
  dependencies: string[];
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  assignee?: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  status: 'planning' | 'active' | 'completed' | 'paused';
  startDate: Date;
  endDate?: Date;
  tasks: Task[];
  budget?: number;
  estimatedBudget?: number;
}

export interface AnalysisResult {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  blockedTasks: number;
  totalEstimatedHours: number;
  totalActualHours: number;
  overallProgress: number;
  criticalPath: Task[];
  upcomingDeadlines: Task[];
  resourceAllocation: { [key: string]: number };
}

export interface FilterOptions {
  status?: Task['status'][];
  priority?: Task['priority'][];
  tags?: string[];
  assignee?: string;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

/**
 * Type definitions for the Task Management application
 */

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  createdAt: Date;
  updatedAt: Date;
  dueDate?: Date;
  tags: string[];
}

export type TaskStatus = 'todo' | 'in-progress' | 'completed';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface TaskFilters {
  status?: TaskStatus;
  priority?: TaskPriority;
  searchQuery?: string;
  tags?: string[];
}

export interface TaskFormData {
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate?: string;
  tags: string[];
}

export interface AppState {
  tasks: Task[];
  filters: TaskFilters;
  isModalOpen: boolean;
  editingTask?: Task;
}