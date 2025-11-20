import { useState, useCallback, useMemo } from 'react';
import type { Todo, TodoInput, FilterType, TodoState, TodoActions } from '../types/todo';
import {
  createTodo,
  toggleTodoCompletion,
  updateTodoText,
  filterTodos,
  getTodoStats,
} from '../utils/todo.utils';

/**
 * Custom hook for managing todo state and actions
 */
export const useTodos = (): TodoState & TodoActions & { stats: ReturnType<typeof getTodoStats> } => {
  const [todos, setTodos] = useState<readonly Todo[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');

  // Memoized filtered todos
  const filteredTodos = useMemo(() => filterTodos(todos, filter), [todos, filter]);

  // Memoized statistics
  const stats = useMemo(() => getTodoStats(todos), [todos]);

  // Add a new todo
  const addTodo = useCallback((input: TodoInput) => {
    if (input.text.trim()) {
      const newTodo = createTodo(input);
      setTodos(prevTodos => [...prevTodos, newTodo]);
    }
  }, []);

  // Toggle todo completion status
  const toggleTodo = useCallback((id: string) => {
    setTodos(prevTodos =>
      prevTodos.map(todo =>
        todo.id === id ? toggleTodoCompletion(todo) : todo
      )
    );
  }, []);

  // Delete a todo
  const deleteTodo = useCallback((id: string) => {
    setTodos(prevTodos => prevTodos.filter(todo => todo.id !== id));
  }, []);

  // Update todo text
  const updateTodo = useCallback((id: string, text: string) => {
    setTodos(prevTodos =>
      prevTodos.map(todo =>
        todo.id === id ? updateTodoText(todo, text) : todo
      )
    );
  }, []);

  // Clear all completed todos
  const clearCompleted = useCallback(() => {
    setTodos(prevTodos => prevTodos.filter(todo => !todo.completed));
  }, []);

  return {
    todos: filteredTodos,
    filter,
    stats,
    addTodo,
    toggleTodo,
    deleteTodo,
    updateTodo,
    setFilter,
    clearCompleted,
  };
};