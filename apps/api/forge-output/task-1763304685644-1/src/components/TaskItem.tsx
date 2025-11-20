import React, { useState, useCallback } from 'react';
import { Task } from '../types';
import { formatDate } from '../utils/dateUtils';
import './TaskItem.css';

interface TaskItemProps {
  /** Task object to display */
  task: Task;
  /** Callback for toggling completion */
  onToggle: () => void;
  /** Callback for deleting task */
  onDelete: () => void;
  /** Callback for updating task */
  onUpdate: (updates: Partial<Task>) => void;
}

/**
 * Individual task item component
 * Supports inline editing and task actions
 */
export const TaskItem: React.FC<TaskItemProps> = ({
  task,
  onToggle,
  onDelete,
  onUpdate
}) => {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editTitle, setEditTitle] = useState<string>(task.title);
  const [editDescription, setEditDescription] = useState<string>(task.description);

  /**
   * Handles saving edited task
   */
  const handleSave = useCallback(() => {
    if (editTitle.trim()) {
      onUpdate({
        title: editTitle.trim(),
        description: editDescription.trim(),
        updatedAt: new Date()
      });
      setIsEditing(false);
    }
  }, [editTitle, editDescription, onUpdate]);

  /**
   * Handles canceling edit mode
   */
  const handleCancel = useCallback(() => {
    setEditTitle(task.title);
    setEditDescription(task.description);
    setIsEditing(false);
  }, [task.title, task.description]);

  /**
   * Handles key press events in edit mode
   */
  const handleKeyPress = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      handleSave();
    } else if (e.key === 'Escape') {
      handleCancel();
    }
  }, [handleSave, handleCancel]);

  if (isEditing) {
    return (
      <div className="task-item task-item--editing">
        <div className="task-item__edit-form">
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={handleKeyPress}
            className="task-item__edit-input"
            placeholder="Task title..."
            autoFocus
          />
          <textarea
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            onKeyDown={handleKeyPress}
            className="task-item__edit-textarea"
            placeholder="Task description..."
            rows={2}
          />
          <div className="task-item__edit-actions">
            <button onClick={handleSave} className="task-item__save-btn">
              Save
            </button>
            <button onClick={handleCancel} className="task-item__cancel-btn">
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`task-item ${task.status === 'completed' ? 'task-item--completed' : ''}`}>
      <div className="task-item__checkbox-container">
        <input
          type="checkbox"
          checked={task.status === 'completed'}
          onChange={onToggle}
          className="task-item__checkbox"
        />
      </div>

      <div className="task-item__content">
        <h4 className="task-item__title">{task.title}</h4>
        {task.description && (
          <p className="task-item__description">{task.description}</p>
        )}
        <div className="task-item__meta">
          <span className="task-item__date">
            Created: {formatDate(task.createdAt)}
          </span>
          {task.updatedAt && task.updatedAt !== task.createdAt && (
            <span className="task-item__date">
              Updated: {formatDate(task.updatedAt)}
            </span>
          )}
        </div>
      </div>

      <div className="task-item__actions">
        <button 
          onClick={() => setIsEditing(true)} 
          className="task-item__edit-btn"
          title="Edit task"
        >
          ✏️
        </button>
        <button 
          onClick={onDelete} 
          className="task-item__delete-btn"
          title="Delete task"
        >
          🗑️
        </button>
      </div>
    </div>
  );
};