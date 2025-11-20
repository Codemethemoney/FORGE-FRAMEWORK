import { Todo, TodoFilter } from './types';

/**
 * Generates a unique identifier for todos
 * @returns A unique string identifier
 */
export const generateId = (): string => {
  return `todo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Creates a new todo item with default values
 * @param text - The todo text content
 * @returns A new Todo object
 */
export const createTodo = (text: string): Todo => {
  const now = new Date();
  return {
    id: generateId(),
    text: text.trim(),
    completed: false,
    createdAt: now,
    updatedAt: now,
  };
};

/**
 * Filters todos based on the specified filter type
 * @param todos - Array of todos to filter
 * @param filter - Filter type to apply
 * @returns Filtered array of todos
 */
export const filterTodos = (todos: Todo[], filter: TodoFilter): Todo[] => {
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
 * Updates a todo's completion status
 * @param todos - Array of todos
 * @param id - ID of the todo to update
 * @param completed - New completion status
 * @returns Updated array of todos
 */
export const toggleTodo = (todos: Todo[], id: string, completed?: boolean): Todo[] => {
  return todos.map(todo => 
    todo.id === id 
      ? { 
          ...todo, 
          completed: completed !== undefined ? completed : !todo.completed,
          updatedAt: new Date()
        }
      : todo
  );
};

/**
 * Updates a todo's text content
 * @param todos - Array of todos
 * @param id - ID of the todo to update
 * @param text - New text content
 * @returns Updated array of todos
 */
export const updateTodoText = (todos: Todo[], id: string, text: string): Todo[] => {
  return todos.map(todo =>
    todo.id === id 
      ? { 
          ...todo, 
          text: text.trim(),
          updatedAt: new Date()
        }
      : todo
  );
};

/**
 * Removes a todo from the array
 * @param todos - Array of todos
 * @param id - ID of the todo to remove
 * @returns Updated array of todos without the specified todo
 */
export const removeTodo = (todos: Todo[], id: string): Todo[] => {
  return todos.filter(todo => todo.id !== id);
};

/**
 * Gets statistics about todos
 * @param todos - Array of todos to analyze
 * @returns Object containing todo statistics
 */
export const getTodoStats = (todos: Todo[]) => {
  const total = todos.length;
  const completed = todos.filter(todo => todo.completed).length;
  const active = total - completed;
  
  return {
    total,
    completed,
    active,
    completionRate: total > 0 ? Math.round((completed / total) * 100) : 0
  };
};