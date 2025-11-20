import React, { useCallback } from 'react';
import { Todo } from '../types';
import { formatDate } from '../utils/dateUtils';
import './TodoItem.css';

interface TodoItemProps {
  /** Todo item data */
  todo: Todo;
  /** Callback for toggling completion status */
  onToggle: (id: string) => void;
  /** Callback for deleting the todo */
  onDelete: (id: string) => void;
}

/**
 * Individual todo item component
 * Displays todo text, completion status, and action buttons
 */
export const TodoItem: React.FC<TodoItemProps> = ({ 
  todo, 
  onToggle, 
  onDelete 
}) => {
  const handleToggle = useCallback((): void => {
    onToggle(todo.id);
  }, [todo.id, onToggle]);

  const handleDelete = useCallback((): void => {
    onDelete(todo.id);
  }, [todo.id, onDelete]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent): void => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleToggle();
    }
  }, [handleToggle]);

  return (
    <li 
      className={`todo-item ${todo.completed ? 'completed' : ''}`}
      role="listitem"
    >
      <div className="todo-content">
        <button
          className="toggle-btn"
          onClick={handleToggle}
          onKeyDown={handleKeyDown}
          aria-label={`Mark as ${todo.completed ? 'incomplete' : 'complete'}`}
          aria-pressed={todo.completed}
        >
          <span className={`checkbox ${todo.completed ? 'checked' : ''}`}>
            {todo.completed && <span className="checkmark">✓</span>}
          </span>
        </button>

        <div className="todo-text-container">
          <span className="todo-text">{todo.text}</span>
          <span className="todo-date" aria-label={`Created ${formatDate(todo.createdAt)}`}>
            {formatDate(todo.createdAt)}
          </span>
        </div>

        <button
          className="delete-btn"
          onClick={handleDelete}
          aria-label={`Delete task: ${todo.text}`}
        >
          <span className="delete-icon">×</span>
        </button>
      </div>
    </li>
  );
};