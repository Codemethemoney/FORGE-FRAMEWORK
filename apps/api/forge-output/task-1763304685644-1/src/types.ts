/**
 * Type definitions for the Task Management application
 */

/** Possible task status values */
export type TaskStatus = 'pending' | 'completed';

/** Filter types for task list */
export type FilterType = 'all' | 'pending' | 'completed';

/** Task entity interface */
export interface Task {
  /** Unique identifier for the task */
  id: string;
  /** Task title/name */
  title: string;
  /** Optional task description */
  description: string;
  /** Current task status */
  status: TaskStatus;
  /** Date when task was created */
  createdAt: Date;
  /** Date when task was last updated */
  updatedAt: Date;
}

/** Task statistics interface */
export interface TaskStats {
  /** Total number of tasks */
  total: number;
  /** Number of pending tasks */
  pending: number;
  /** Number of completed tasks */
  completed: number;
}