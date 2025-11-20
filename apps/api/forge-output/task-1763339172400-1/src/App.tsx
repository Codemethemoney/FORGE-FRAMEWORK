import React, { useState, useCallback, useMemo } from 'react';
import { TodoList } from './components/TodoList';
import { TodoForm } from './components/TodoForm';
import { TodoFilter } from './components/TodoFilter';
import { Todo, TodoFilter as FilterType } from './types';
import { todoUtils } from './utils/todoUtils';
import './App.css';

/**
 * Main application component for the Todo List app
 * Manages global state and coordinates between child components
 */
const App: React.FC = () => {
  // State management using hooks
  const [todos, setTodos] = useState<Todo[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');

  /**
   * Add a new todo item
   * Uses useCallback to prevent unnecessary re-renders
   */
  const addTodo = useCallback((text: string): void => {
    const newTodo = todoUtils.createTodo(text);
    setTodos(prevTodos => todoUtils.addTodo(prevTodos, newTodo));
  }, []);

  /**
   * Toggle todo completion status
   */
  const toggleTodo = useCallback((id: string): void => {
    setTodos(prevTodos => todoUtils.toggleTodo(prevTodos, id));
  }, []);

  /**
   * Delete a todo item
   */
  const deleteTodo = useCallback((id: string): void => {
    setTodos(prevTodos => todoUtils.deleteTodo(prevTodos, id));
  }, []);

  /**
   * Clear all completed todos
   */
  const clearCompleted = useCallback((): void => {
    setTodos(prevTodos => todoUtils.clearCompleted(prevTodos));
  }, []);

  /**
   * Get filtered todos based on current filter
   * Uses useMemo for performance optimization
   */
  const filteredTodos = useMemo(() => 
    todoUtils.filterTodos(todos, filter), 
    [todos, filter]
  );

  /**
   * Get todo statistics
   */
  const stats = useMemo(() => 
    todoUtils.getStats(todos), 
    [todos]
  );

  return (
    <div className="app">
      <div className="app-container">
        <header className="app-header">
          <h1 className="app-title">Todo List</h1>
          <p className="app-subtitle">Organize your tasks efficiently</p>
        </header>

        <main className="app-main">
          <TodoForm onAddTodo={addTodo} />
          
          <div className="todo-section">
            <div className="todo-controls">
              <TodoFilter
                currentFilter={filter}
                onFilterChange={setFilter}
                stats={stats}
              />
              
              {stats.completed > 0 && (
                <button 
                  className="btn btn-secondary clear-completed"
                  onClick={clearCompleted}
                  aria-label={`Clear ${stats.completed} completed tasks`}
                >
                  Clear Completed ({stats.completed})
                </button>
              )}
            </div>

            <TodoList
              todos={filteredTodos}
              onToggleTodo={toggleTodo}
              onDeleteTodo={deleteTodo}
            />

            {todos.length > 0 && (
              <div className="todo-stats">
                <span className="stats-text">
                  {stats.active} of {stats.total} tasks remaining
                </span>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;