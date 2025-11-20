import React, { useState, useCallback, useEffect, FormEvent, ChangeEvent } from 'react';
import TodoList from './TodoList';
import { Todo, TodoFilter, TodoState } from './types';
import { createTodo, toggleTodo, updateTodoText, removeTodo } from './utils';

/**
 * Main App component for the Todo application
 * Manages global state and coordinates between components
 */
const App: React.FC = () => {
  // Main application state
  const [todoState, setTodoState] = useState<TodoState>({
    todos: [],
    filter: 'all'
  });

  // Form state for new todo input
  const [newTodoText, setNewTodoText] = useState<string>('');

  /**
   * Load todos from localStorage on component mount
   */
  useEffect(() => {
    try {
      const savedTodos = localStorage.getItem('todos');
      if (savedTodos) {
        const parsedTodos: Todo[] = JSON.parse(savedTodos).map((todo: any) => ({
          ...todo,
          createdAt: new Date(todo.createdAt),
          updatedAt: new Date(todo.updatedAt)
        }));
        setTodoState(prev => ({ ...prev, todos: parsedTodos }));
      }
    } catch (error) {
      console.error('Failed to load todos from localStorage:', error);
    }
  }, []);

  /**
   * Save todos to localStorage whenever todos change
   */
  useEffect(() => {
    try {
      localStorage.setItem('todos', JSON.stringify(todoState.todos));
    } catch (error) {
      console.error('Failed to save todos to localStorage:', error);
    }
  }, [todoState.todos]);

  /**
   * Handles adding a new todo
   */
  const handleAddTodo = useCallback((e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    const trimmedText = newTodoText.trim();
    if (trimmedText === '') return;

    const newTodo = createTodo(trimmedText);
    setTodoState(prev => ({
      ...prev,
      todos: [...prev.todos, newTodo]
    }));
    setNewTodoText('');
  }, [newTodoText]);

  /**
   * Handles toggling a todo's completion status
   */
  const handleToggleTodo = useCallback((id: string) => {
    setTodoState(prev => ({
      ...prev,
      todos: toggleTodo(prev.todos, id)
    }));
  }, []);

  /**
   * Handles updating a todo's text
   */
  const handleUpdateTodo = useCallback((id: string, text: string) => {
    setTodoState(prev => ({
      ...prev,
      todos: updateTodoText(prev.todos, id, text)
    }));
  }, []);

  /**
   * Handles deleting a todo
   */
  const handleDeleteTodo = useCallback((id: string) => {
    setTodoState(prev => ({
      ...prev,
      todos: removeTodo(prev.todos, id)
    }));
  }, []);

  /**
   * Handles changing the todo filter
   */
  const handleFilterChange = useCallback((filter: TodoFilter) => {
    setTodoState(prev => ({
      ...prev,
      filter
    }));
  }, []);

  /**
   * Handles clearing all completed todos
   */
  const handleClearCompleted = useCallback(() => {
    setTodoState(prev => ({
      ...prev,
      todos: prev.todos.filter(todo => !todo.completed)
    }));
  }, []);

  /**
   * Handles input change for new todo text
   */
  const handleNewTodoChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setNewTodoText(e.target.value);
  }, []);

  /**
   * Handles toggling all todos (mark all as complete/incomplete)
   */
  const handleToggleAll = useCallback(() => {
    const allCompleted = todoState.todos.every(todo => todo.completed);
    setTodoState(prev => ({
      ...prev,
      todos: prev.todos.map(todo => ({
        ...todo,
        completed: !allCompleted,
        updatedAt: new Date()
      }))
    }));
  }, [todoState.todos]);

  const hasActiveTodos = todoState.todos.some(todo => !todo.completed);
  const hasTodos = todoState.todos.length > 0;

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">Todo App</h1>
        <p className="app-subtitle">Stay organized and get things done</p>
      </header>

      <main className="app-main">
        {/* Add new todo form */}
        <section className="add-todo-section" aria-labelledby="add-todo-heading">
          <h2 id="add-todo-heading" className="visually-hidden">Add New Todo</h2>
          
          <form onSubmit={handleAddTodo} className="add-todo-form" role="form">
            <div className="add-todo-input-group">
              {/* Toggle all button - only show when there are todos */}
              {hasTodos && (
                <button
                  type="button"
                  onClick={handleToggleAll}
                  className={`toggle-all-btn ${!hasActiveTodos ? 'all-completed' : ''}`}
                  aria-label={hasActiveTodos ? 'Mark all as complete' : 'Mark all as incomplete'}
                  title={hasActiveTodos ? 'Mark all as complete' : 'Mark all as incomplete'}
                >
                  ❮
                </button>
              )}
              
              {/* New todo input */}
              <input
                type="text"
                value={newTodoText}
                onChange={handleNewTodoChange}
                placeholder="What needs to be done?"
                className="add-todo-input"
                aria-label="New todo text"
                maxLength={500}
                autoFocus
              />
              
              {/* Add button */}
              <button
                type="submit"
                className="add-todo-btn"
                disabled={newTodoText.trim() === ''}
                aria-label="Add new todo"
              >
                Add
              </button>
            </div>
          </form>
        </section>

        {/* Todo list */}
        <section className="todo-list-section" aria-labelledby="todo-list-heading">
          <h2 id="todo-list-heading" className="visually-hidden">Todo List</h2>
          
          <TodoList
            todos={todoState.todos}
            filter={todoState.filter}
            onToggleTodo={handleToggleTodo}
            onUpdateTodo={handleUpdateTodo}
            onDeleteTodo={handleDeleteTodo}
            onFilterChange={handleFilterChange}
            onClearCompleted={handleClearCompleted}
          />
        </section>
      </main>

      {/* Instructions footer */}
      <footer className="app-footer">
        <p className="instructions">
          <strong>Instructions:</strong> Double-click to edit a todo, 
          use the checkbox to mark as complete, and click the delete button to remove.
        </p>
      </footer>
    </div>
  );
};

export default App;