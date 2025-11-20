import React, { useState, useCallback, KeyboardEvent } from 'react';
import { Todo } from './types';

interface TodoItemProps {
  todo: Todo;
  onToggle: (id: string) => void;
  onUpdate: (id: string, text: string) => void;
  onDelete: (id: string) => void;
}

/**
 * TodoItem component for displaying and editing individual todo items
 */
const TodoItem: React.FC<TodoItemProps> = ({ 
  todo, 
  onToggle, 
  onUpdate, 
  onDelete 
}) => {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editText, setEditText] = useState<string>(todo.text);

  /**
   * Handles saving the edited todo text
   */
  const handleSave = useCallback(() => {
    const trimmedText = editText.trim();
    
    if (trimmedText === '') {
      // If empty, delete the todo
      onDelete(todo.id);
    } else if (trimmedText !== todo.text) {
      // Only update if text has changed
      onUpdate(todo.id, trimmedText);
    }
    
    setIsEditing(false);
  }, [editText, todo.id, todo.text, onUpdate, onDelete]);

  /**
   * Handles canceling the edit operation
   */
  const handleCancel = useCallback(() => {
    setEditText(todo.text);
    setIsEditing(false);
  }, [todo.text]);

  /**
   * Handles keyboard events during editing
   */
  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'Enter':
        handleSave();
        break;
      case 'Escape':
        handleCancel();
        break;
    }
  }, [handleSave, handleCancel]);

  /**
   * Handles starting edit mode
   */
  const handleEdit = useCallback(() => {
    setIsEditing(true);
    setEditText(todo.text);
  }, [todo.text]);

  /**
   * Handles toggling todo completion
   */
  const handleToggle = useCallback(() => {
    onToggle(todo.id);
  }, [todo.id, onToggle]);

  /**
   * Handles deleting the todo
   */
  const handleDelete = useCallback(() => {
    onDelete(todo.id);
  }, [todo.id, onDelete]);

  return (
    <li className={`todo-item ${todo.completed ? 'completed' : ''}`}>
      <div className="todo-item-content">
        {/* Completion checkbox */}
        <input
          type="checkbox"
          checked={todo.completed}
          onChange={handleToggle}
          className="todo-checkbox"
          aria-label={`Mark "${todo.text}" as ${todo.completed ? 'incomplete' : 'complete'}`}
        />

        {/* Todo text - either display or edit mode */}
        {isEditing ? (
          <input
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            onBlur={handleSave}
            onKeyDown={handleKeyDown}
            className="todo-edit-input"
            autoFocus
            aria-label="Edit todo text"
          />
        ) : (
          <span
            className={`todo-text ${todo.completed ? 'completed-text' : ''}`}
            onDoubleClick={handleEdit}
            title="Double-click to edit"
          >
            {todo.text}
          </span>
        )}
      </div>

      {/* Action buttons */}
      {!isEditing && (
        <div className="todo-actions">
          <button
            onClick={handleEdit}
            className="todo-action-btn edit-btn"
            aria-label={`Edit "${todo.text}"`}
            title="Edit todo"
          >
            ✏️
          </button>
          <button
            onClick={handleDelete}
            className="todo-action-btn delete-btn"
            aria-label={`Delete "${todo.text}"`}
            title="Delete todo"
          >
            🗑️
          </button>
        </div>
      )}
    </li>
  );
};

export default TodoItem;