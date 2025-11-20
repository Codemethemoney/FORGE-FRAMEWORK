/**
 * Individual task card component
 */

import React from 'react';
import { Task, TaskStatus, TaskPriority } from '../types';

interface TaskCardProps {
  task: Task;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onDelete: (taskId: string) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onStatusChange,
  onEdit,
  onDelete,
}) => {
  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>): void => {
    onStatusChange(task.id, e.target.value as TaskStatus);
  };

  const getPriorityClass = (priority: TaskPriority): string => {
    const classes = {
      high: 'task-card--priority-high',
      medium: 'task-card--priority-medium',
      low: 'task-card--priority-low',
    };
    return classes[priority];
  };

  const formatDate = (date: Date): string => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  };

  return (
    <div className={`task-card ${getPriorityClass(task.priority)}`}>
      <div className="task-card__header">
        <h3 className="task-card__title">{task.title}</h3>
        <div className="task-card__actions">
          <button
            className="task-card__action-btn task-card__action-btn--edit"
            onClick={() => onEdit(task)}
            aria-label="Edit task"
          >
            ✏️
          </button>
          <button
            className="task-card__action-btn task-card__action-btn--delete"
            onClick={() => onDelete(task.id)}
            aria-label="Delete task"
          >
            🗑️
          </button>
        </div>
      </div>

      <p className="task-card__description">{task.description}</p>

      <div className="task-card__metadata">
        <div className="task-card__priority">
          <span className={`priority-badge priority-badge--${task.priority}`}>
            {task.priority.toUpperCase()}
          </span>
        </div>
        
        <select
          className="task-card__status-select"
          value={task.status}
          onChange={handleStatusChange}
        >
          <option value="todo">To Do</option>
          <option value="in-progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      {task.tags.length > 0 && (
        <div className="task-card__tags">
          {task.tags.map((tag) => (
            <span key={tag} className="task-card__tag">
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="task-card__footer">
        <span className="task-card__date">
          Created: {formatDate(task.createdAt)}
        </span>
        {task.dueDate && (
          <span className="task-card__due-date">
            Due: {formatDate(task.dueDate)}
          </span>
        )}
      </div>
    </div>
  );
};