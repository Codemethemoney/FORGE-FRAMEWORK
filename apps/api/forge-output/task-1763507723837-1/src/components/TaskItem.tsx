/**
 * Individual task item component
 */

import React from 'react';
import { Task, TaskStatus, TaskPriority } from '../types';
import { formatDate, getPriorityClassName, getStatusClassName } from '../utils/helpers';

interface TaskItemProps {
  task: Task;
  onStatusChange: (id: string, status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
}

export const TaskItem: React.FC<TaskItemProps> = ({
  task,
  onStatusChange,
  onEdit,
  onDelete
}) => {
  /**
   * Handles status change
   */
  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>): void => {
    onStatusChange(task.id, e.target.value as TaskStatus);
  };

  /**
   * Handles delete with confirmation
   */
  const handleDelete = (): void => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      onDelete(task.id);
    }
  };

  return (
    <div className={`task-item ${getStatusClassName(task.status)}`}>
      <div className="task-item-content">
        <div className="task-item-header">
          <h3 className="task-title">{task.title}</h3>
          <div className={`task-priority ${getPriorityClassName(task.priority)}`}>
            {task.priority.toUpperCase()}
          </div>
        </div>
        
        <p className="task-description">{task.description}</p>
        
        <div className="task-meta">
          <div className="task-dates">
            <small>Created: {formatDate(task.createdAt)}</small>
            {task.dueDate && (
              <small>Due: {formatDate(task.dueDate)}</small>
            )}
          </div>
        </div>
      </div>
      
      <div className="task-item-actions">
        <select
          value={task.status}
          onChange={handleStatusChange}
          className="status-select"
        >
          <option value={TaskStatus.TODO}>To Do</option>
          <option value={TaskStatus.IN_PROGRESS}>In Progress</option>
          <option value={TaskStatus.COMPLETED}>Completed</option>
        </select>
        
        <button
          onClick={() => onEdit(task)}
          className="btn btn-sm btn-outline"
          disabled={task.status === TaskStatus.COMPLETED}
        >
          Edit
        </button>
        
        <button
          onClick={handleDelete}
          className="btn btn-sm btn-danger"
        >
          Delete
        </button>
      </div>
    </div>
  );
};