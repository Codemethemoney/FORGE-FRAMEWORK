// types.ts
export interface Todo {
  id: string;
  text: string;
  completed: boolean;
  createdAt: Date;
}

export interface TodoFormData {
  text: string;
}

// utils.ts
import { Todo } from './types';

/**
 * Generates a unique identifier using timestamp and random number
 * @returns A unique string identifier
 */
export const generateId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Creates a new todo item with default properties
 * @param text - The todo text content
 * @returns A new Todo object
 */
export const createTodo = (text: string): Todo => {
  return {
    id: generateId(),
    text: text.trim(),
    completed: false,
    createdAt: new Date(),
  };
};

/**
 * Toggles the completed status of a todo item
 * @param todos - Array of todo items
 * @param id - ID of the todo to toggle
 * @returns Updated array of todos
 */
export const toggleTodo = (todos: Todo[], id: string): Todo[] => {
  return todos.map((todo) =>
    todo.id === id ? { ...todo, completed: !todo.completed } : todo
  );
};

/**
 * Removes a todo item from the array
 * @param todos - Array of todo items
 * @param id - ID of the todo to remove
 * @returns Updated array of todos without the specified item
 */
export const deleteTodo = (todos: Todo[], id: string): Todo[] => {
  return todos.filter((todo) => todo.id !== id);
};

/**
 * Updates the text of a specific todo item
 * @param todos - Array of todo items
 * @param id - ID of the todo to update
 * @param newText - New text content
 * @returns Updated array of todos
 */
export const updateTodoText = (todos: Todo[], id: string, newText: string): Todo[] => {
  return todos.map((todo) =>
    todo.id === id ? { ...todo, text: newText.trim() } : todo
  );
};

/**
 * Filters todos based on completion status
 * @param todos - Array of todo items
 * @param showCompleted - Whether to include completed todos
 * @returns Filtered array of todos
 */
export const filterTodos = (todos: Todo[], showCompleted: boolean = true): Todo[] => {
  return showCompleted ? todos : todos.filter((todo) => !todo.completed);
};

// TodoItem.tsx
import React, { useState, useCallback, KeyboardEvent } from 'react';
import { Todo } from './types';

interface TodoItemProps {
  todo: Todo;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, text: string) => void;
}

const TodoItem: React.FC<TodoItemProps> = ({ todo, onToggle, onDelete, onUpdate }) => {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editText, setEditText] = useState<string>(todo.text);

  /**
   * Handles the completion toggle for the todo item
   */
  const handleToggle = useCallback(() => {
    onToggle(todo.id);
  }, [todo.id, onToggle]);

  /**
   * Handles the deletion of the todo item
   */
  const handleDelete = useCallback(() => {
    onDelete(todo.id);
  }, [todo.id, onDelete]);

  /**
   * Enters edit mode for the todo item
   */
  const handleEdit = useCallback(() => {
    setIsEditing(true);
    setEditText(todo.text);
  }, [todo.text]);

  /**
   * Saves the edited todo text and exits edit mode
   */
  const handleSave = useCallback(() => {
    const trimmedText = editText.trim();
    if (trimmedText && trimmedText !== todo.text) {
      onUpdate(todo.id, trimmedText);
    }
    setIsEditing(false);
    setEditText(todo.text);
  }, [editText, todo.id, todo.text, onUpdate]);

  /**
   * Cancels editing and reverts to original text
   */
  const handleCancel = useCallback(() => {
    setIsEditing(false);
    setEditText(todo.text);
  }, [todo.text]);

  /**
   * Handles keyboard events during editing
   */
  const handleKeyPress = useCallback((event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      handleSave();
    } else if (event.key === 'Escape') {
      handleCancel();
    }
  }, [handleSave, handleCancel]);

  return (
    <div className={`todo-item ${todo.completed ? 'completed' : ''}`}>
      <input
        type="checkbox"
        checked={todo.completed}
        onChange={handleToggle}
        className="todo-checkbox"
      />
      
      {isEditing ? (
        <div className="todo-edit-container">
          <input
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            onKeyDown={handleKeyPress}
            onBlur={handleSave}
            className="todo-edit-input"
            autoFocus
          />
        </div>
      ) : (
        <span
          className="todo-text"
          onDoubleClick={handleEdit}
          title="Double-click to edit"
        >
          {todo.text}
        </span>
      )}
      
      <div className="todo-actions">
        {!isEditing && (
          <>
            <button
              onClick={handleEdit}
              className="btn btn-edit"
              aria-label="Edit todo"
            >
              Edit
            </button>
            <button
              onClick={handleDelete}
              className="btn btn-delete"
              aria-label="Delete todo"
            >
              Delete
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default TodoItem;

// App.tsx
import React, { useState, useCallback, FormEvent, ChangeEvent } from 'react';
import TodoItem from './TodoItem';
import { Todo, TodoFormData } from './types';
import { createTodo, toggleTodo, deleteTodo, updateTodoText, filterTodos } from './utils';

const App: React.FC = () => {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [formData, setFormData] = useState<TodoFormData>({ text: '' });
  const [showCompleted, setShowCompleted] = useState<boolean>(true);

  /**
   * Handles form input changes
   */
  const handleInputChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    setFormData({ text: value });
  }, []);

  /**
   * Handles form submission to add a new todo
   */
  const handleSubmit = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    
    const trimmedText = formData.text.trim();
    if (!trimmedText) return;

    const newTodo = createTodo(trimmedText);
    setTodos((prevTodos) => [newTodo, ...prevTodos]);
    setFormData({ text: '' });
  }, [formData.text]);

  /**
   * Toggles the completion status of a todo
   */
  const handleToggleTodo = useCallback((id: string) => {
    setTodos((prevTodos) => toggleTodo(prevTodos, id));
  }, []);

  /**
   * Deletes a todo item
   */
  const handleDeleteTodo = useCallback((id: string) => {
    setTodos((prevTodos) => deleteTodo(prevTodos, id));
  }, []);

  /**
   * Updates the text of a todo item
   */
  const handleUpdateTodo = useCallback((id: string, newText: string) => {
    setTodos((prevTodos) => updateTodoText(prevTodos, id, newText));
  }, []);

  /**
   * Toggles the visibility of completed todos
   */
  const handleToggleShowCompleted = useCallback(() => {
    setShowCompleted((prev) => !prev);
  }, []);

  /**
   * Clears all completed todos
   */
  const handleClearCompleted = useCallback(() => {
    setTodos((prevTodos) => prevTodos.filter((todo) => !todo.completed));
  }, []);

  // Filter todos based on show completed preference
  const filteredTodos = filterTodos(todos, showCompleted);
  const completedCount = todos.filter((todo) => todo.completed).length;
  const activeCount = todos.length - completedCount;

  return (
    <div className="app">
      <header className="app-header">
        <h1>Todo List</h1>
      </header>
      
      <main className="app-main">
        <form onSubmit={handleSubmit} className="todo-form">
          <input
            type="text"
            value={formData.text}
            onChange={handleInputChange}
            placeholder="Add a new todo..."
            className="todo-input"
            maxLength={200}
          />
          <button type="submit" className="btn btn-primary">
            Add Todo
          </button>
        </form>

        {todos.length > 0 && (
          <div className="todo-controls">
            <div className="todo-stats">
              <span>Active: {activeCount}</span>
              <span>Completed: {completedCount}</span>
              <span>Total: {todos.length}</span>
            </div>
            
            <div className="todo-filters">
              <label className="filter-label">
                <input
                  type="checkbox"
                  checked={showCompleted}
                  onChange={handleToggleShowCompleted}
                />
                Show completed
              </label>
              
              {completedCount > 0 && (
                <button
                  onClick={handleClearCompleted}
                  className="btn btn-secondary"
                >
                  Clear completed
                </button>
              )}
            </div>
          </div>
        )}

        <div className="todo-list">
          {filteredTodos.length === 0 ? (
            <div className="empty-state">
              {todos.length === 0 ? (
                <p>No todos yet. Add one above!</p>
              ) : (
                <p>No {showCompleted ? '' : 'active '}todos to display.</p>
              )}
            </div>
          ) : (
            filteredTodos.map((todo) => (
              <TodoItem
                key={todo.id}
                todo={todo}
                onToggle={handleToggleTodo}
                onDelete={handleDeleteTodo}
                onUpdate={handleUpdateTodo}
              />
            ))
          )}
        </div>
      </main>
    </div>
  );
};

export default App;