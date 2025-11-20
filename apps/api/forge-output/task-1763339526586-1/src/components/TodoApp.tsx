import React from 'react';
import { useTodos } from '../hooks/useTodos';
import { TodoInput } from './TodoInput';
import { TodoFilter } from './TodoFilter';
import { TodoList } from './TodoList';

/**
 * Main todo application component
 */
export const TodoApp: React.FC = () => {
  const {
    todos,
    filter,
    stats,
    addTodo,
    toggleTodo,
    deleteTodo,
    updateTodo,
    setFilter,
    clearCompleted,
  } = useTodos();

  return (
    <div className="todo-app">
      <header className="todo-app__header">
        <h1 className="todo-app__title">Todo List</h1>
        <p className="todo-app__subtitle">Stay organized and productive</p>
      </header>

      <main className="todo-app__main">
        <section className="todo-app__input">
          <TodoInput onAddTodo={addTodo} />
        </section>

        <section className="todo-app__filter">
          <TodoFilter
            currentFilter={filter}
            onFilterChange={setFilter}
            todoStats={stats}
          />
        </section>

        <section className="todo-app__list">
          <TodoList
            todos={todos}
            onToggleTodo={toggleTodo}
            onDeleteTodo={deleteTodo}
            onUpdateTodo={updateTodo}
          />
        </section>

        {stats.completed > 0 && (
          <section className="todo-app__actions">
            <button
              className="todo-app__clear-completed"
              onClick={clearCompleted}
            >
              Clear Completed ({stats.completed})
            </button>
          </section>
        )}
      </main>
    </div>
  );
};