import React, { useMemo } from 'react';
import { useTodoContext } from '../context/TodoContext';
import { TodoForm } from './TodoForm';
import { TodoList } from './TodoList';
import { TodoFilters } from './TodoFilters';
import { TodoStats } from './TodoStats';
import { filterTodos } from '../utils/todoUtils';
import type { FilterType } from '../types';
import './TodoApp.css';

/**
 * Main Todo application component that orchestrates all todo functionality
 */
export const TodoApp: React.FC = () => {
  const { state } = useTodoContext();

  // Memoize filtered todos to avoid unnecessary recalculations
  const filteredTodos = useMemo(
    () => filterTodos(state.todos, state.filter),
    [state.todos, state.filter]
  );

  return (
    <div className="todo-app">
      <header className="todo-header">
        <h1 className="todo-title">Todo Manager</h1>
        <p className="todo-subtitle">Stay organized and productive</p>
      </header>

      <main className="todo-main">
        <div className="todo-container">
          {/* Todo creation form */}
          <section className="todo-form-section">
            <TodoForm />
          </section>

          {/* Todo statistics */}
          <section className="todo-stats-section">
            <TodoStats />
          </section>

          {/* Todo filters */}
          <section className="todo-filters-section">
            <TodoFilters />
          </section>

          {/* Todo list */}
          <section className="todo-list-section">
            <TodoList todos={filteredTodos} />
          </section>
        </div>
      </main>
    </div>
  );
};