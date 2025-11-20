import type { Todo, TodoInput, FilterType } from '../types/todo';

/**
 * Generates a unique identifier for todos
 */
export const generateId = (): string => {
  return `todo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Creates a new todo item with default properties
 */
export const createTodo = (input: TodoInput): Todo => {
  const now = new Date();
  return {
    id: generateId(),
    text: input.text.trim(),
    completed: false,
    createdAt: now,
    updatedAt: now,
  };
};

/**
 * Toggles the completion status of a todo
 */
export const toggleTodoCompletion = (todo: Todo): Todo => ({
  ...todo,
  completed: !todo.completed,
  updatedAt: new Date(),
});

/**
 * Updates the text content of a todo
 */
export const updateTodoText = (todo: Todo, newText: string): Todo => ({
  ...todo,
  text: newText.trim(),
  updatedAt: new Date(),
});

/**
 * Filters todos based on their completion status
 */
export const filterTodos = (todos: readonly Todo[], filter: FilterType): readonly Todo[] => {
  switch (filter) {
    case 'active':
      return todos.filter(todo => !todo.completed);
    case 'completed':
      return todos.filter(todo => todo.completed);
    case 'all':
    default:
      return todos;
  }
};

/**
 * Gets statistics about todo completion
 */
export const getTodoStats = (todos: readonly Todo[]) => ({
  total: todos.length,
  completed: todos.filter(todo => todo.completed).length,
  active: todos.filter(todo => !todo.completed).length,
});

/**
 * Validates todo input
 */
export const isValidTodoInput = (input: string): boolean => {
  return input.trim().length > 0 && input.trim().length <= 500;
};