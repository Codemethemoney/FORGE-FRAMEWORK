/**
 * Core type definitions for the todo application
 */
export interface Todo {
  readonly id: string;
  readonly text: string;
  readonly completed: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export type TodoInput = Pick<Todo, 'text'>;

export type FilterType = 'all' | 'active' | 'completed';

export interface TodoState {
  readonly todos: readonly Todo[];
  readonly filter: FilterType;
}

export interface TodoActions {
  readonly addTodo: (input: TodoInput) => void;
  readonly toggleTodo: (id: string) => void;
  readonly deleteTodo: (id: string) => void;
  readonly updateTodo: (id: string, text: string) => void;
  readonly setFilter: (filter: FilterType) => void;
  readonly clearCompleted: () => void;
}