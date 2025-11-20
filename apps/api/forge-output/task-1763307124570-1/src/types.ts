/**
 * Type definitions for the Todo application
 */

export type TodoPriority = 'low' | 'medium' | 'high';
export type FilterType = 'all' | 'active' | 'completed';

export interface Todo {
  id: string;
  title: string;
  completed: boolean;
  priority: TodoPriority;
  createdAt: Date;
}

export interface TodoState {
  todos: Todo[];
  filter: FilterType;
}

export interface TodoStats {
  total: number;
  completed: number;
  active: number;
  completionRate: number;
}

export type TodoAction =
  | { type: 'ADD_TODO'; payload: { title: string; priority: TodoPriority } }
  | { type: 'TOGGLE_TODO'; payload: { id: string } }
  | { type: 'DELETE_TODO'; payload: { id: string } }
  | { type: 'SET_FILTER'; payload: { filter: FilterType } };

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}