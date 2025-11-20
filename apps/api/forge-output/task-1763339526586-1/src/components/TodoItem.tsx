import React, { useState, useCallback } from 'react';
import type { Todo } from '../types/todo';

interface TodoItemProps {
  readonly todo: Todo;
  readonly onToggle: (id: string) => void;
  readonly onDelete: (id: string) => void;
  readonly onUpdate: (id: string, text: string) => void;
}

/**
 * Individual todo item component with inline editing capability
 */
export const TodoItem: React.FC<TodoItemProps> = ({ todo, onToggle, onDelete, onUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(todo.text);

  const handleToggle = useCallback(() => {
    onToggle(todo.id);
  }, [todo.id, onToggle]);

  const handleDelete = useCallback(() => {
    onDelete(todo.id);
  }, [todo.id, onDelete]);

  const handleEdit = useCallback(() => {
    setIsEditing(true);
    setEditValue(todo.text);
  }, [todo.text]);

  const handleSave = useCallback(() => {
    if (editValue.trim() && editValue.trim() !== todo.text) {
      onUpdate(todo.id, editValue.trim());
    }
    setIsEditing(false);
  }, [todo.id, todo.text, editValue, onUpdate]);

  const handleCancel = useCallback(() => {
    setEditValue(todo.text);
    setIsEditing(false);
  }, [todo.text]);

  const handleKeyDown = useCallback((event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      handleSave();
    } else if (event.key === 'Escape') {
      handleCancel();
    }
  }, [handleSave, handleCancel]);

  return (
    <li className={`todo-item ${todo.completed ? 'todo-item--completed' : ''}`}>
      <div className="todo-item__content">
        <button
          className="todo-item__toggle"
          onClick={handleToggle}
          aria-label={todo.completed ? 'Mark as incomplete' : 'Mark as complete'}
        >
          <span className="todo-item__checkbox">
            {todo.completed && <span className="todo-item__checkmark">✓</span>}
          </span>
        </button>

        {isEditing ? (
          <div className="todo-item__edit">
            <input
              type="text"
              className="todo-item__edit-input"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={handleSave}
              autoFocus
              maxLength={500}
            />
          </div>
        ) : (
          <span 
            className="todo-item__text"
            onDoubleClick={handleEdit}
            title="Double-click to edit"
          >
            {todo.text}
          </span>
        )}
      </div>

      <div className="todo-item__actions">
        {!isEditing && (
          <>
            <button
              className="todo-item__action todo-item__edit-btn"
              onClick={handleEdit}
              aria-label="Edit todo"
            >
              ✏️
            </button>
            <button
              className="todo-item__action todo-item__delete-btn"
              onClick={handleDelete}
              aria-label="Delete todo"
            >
              🗑️
            </button>
          </>
        )}
      </div>
    </li>
  );
};