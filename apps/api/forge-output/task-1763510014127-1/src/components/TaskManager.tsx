import React, { useState } from 'react';
import { Task } from '../types';
import './TaskManager.css';

interface TaskManagerProps {
  tasks: Task[];
  onAddTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateTask: (taskId: string, updates: Partial<Task>) => void;
  onRemoveTask: (taskId: string) => void;
}

export const TaskManager: React.FC<TaskManagerProps> = ({
  tasks,
  onAddTask,
  onUpdateTask,
  onRemoveTask,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [filter, setFilter] = useState<{
    status: string;
    priority: string;
    assignee: string;
  }>({
    status: 'all',
    priority: 'all',
    assignee: 'all',
  });

  // Get unique assignees for filter
  const assignees = Array.from(new Set(tasks.map(task => task.assignee).filter(Boolean)));

  // Filter tasks based on current filters
  const filteredTasks = tasks.filter(task => {
    if (filter.status !== 'all' && task.status !== filter.status) return false;
    if (filter.priority !== 'all' && task.priority !== filter.priority) return false;
    if (filter.assignee !== 'all' && task.assignee !== filter.assignee) return false;
    return true;
  });

  const handleAddTask = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    
    const newTask: Omit<Task, 'id' | 'createdAt' | 'updatedAt'> = {
      title: formData.get('title') as string,
      description: formData.get('description') as string,
      priority: formData.get('priority') as Task['priority'],
      status: 'pending',
      estimatedHours: parseInt(formData.get('estimatedHours') as string) || 0,
      actualHours: 0,
      dependencies: [],
      tags: (formData.get('tags') as string).split(',').map(tag => tag.trim()).filter(Boolean),
      assignee: formData.get('assignee') as string || undefined,
    };

    onAddTask(newTask);
    setShowAddForm(false);
    event.currentTarget.reset();
  };

  return (
    <div className="task-manager">
      <div className="task-manager-header">
        <div className="task-filters">
          <select
            value={filter.status}
            onChange={(e) => setFilter(prev => ({ ...prev, status: e.target.value }))}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="in-progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="blocked">Blocked</option>
          </select>

          <select
            value={filter.priority}
            onChange={(e) => setFilter(prev => ({ ...prev, priority: e.target.value }))}
          >
            <option value="all">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>

          <select
            value={filter.assignee}
            onChange={(e) => setFilter(prev => ({ ...prev, assignee: e.target.value }))}
          >
            <option value="all">All Assignees</option>
            {assignees.map(assignee => (
              <option key={assignee} value={assignee}>{assignee}</option>
            ))}
          </select>
        </div>

        <button
          className="add-task-btn"
          onClick={() => setShowAddForm(!showAddForm)}
        >
          {showAddForm ? 'Cancel' : 'Add Task'}
        </button>
      </div>

      {showAddForm && (
        <div className="add-task-form-container">
          <form className="add-task-form" onSubmit={handleAddTask}>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="title">Title</label>
                <input type="text" id="title" name="title" required />
              </div>
              <div className="form-group">
                <label htmlFor="priority">Priority</label>
                <select id="priority" name="priority" required>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="description">Description</label>
              <textarea id="description" name="description" rows={3} />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="estimatedHours">Estimated Hours</label>
                <input type="number" id="estimatedHours" name="estimatedHours" min="0" />
              </div>
              <div className="form-group">
                <label htmlFor="assignee">Assignee</label>
                <input type="text" id="assignee" name="assignee" />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="tags">Tags (comma-separated)</label>
              <input type="text" id="tags" name="tags" placeholder="frontend, api, testing" />
            </div>

            <div className="form-actions">
              <button type="submit" className="submit-btn">Add Task</button>
              <button type="button" onClick={() => setShowAddForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="tasks-list">
        {filteredTasks.length === 0 ? (
          <div className="empty-tasks">
            <p>No tasks match the current filters.</p>
          </div>
        ) : (
          filteredTasks.map(task => (
            <TaskCard
              key={task.id}
              task={task}
              onUpdate={onUpdateTask}
              onRemove={onRemoveTask}
            />
          ))
        )}
      </div>
    </div>
  );
};

interface TaskCardProps {
  task: Task;
  onUpdate: (taskId: string, updates: Partial<Task>) => void;
  onRemove: (taskId: string) => void;
}

const TaskCard: React.FC<TaskCardProps> = ({ task, onUpdate, onRemove }) => {
  const [isEditing, setIsEditing] = useState(false);

  const handleStatusChange = (newStatus: Task['status']) => {
    onUpdate(task.id, { status: newStatus });
  };

  const handleActualHoursUpdate = (hours: number) => {
    onUpdate(task.id, { actualHours: hours });
  };

  return (
    <div className={`task-card task-${task.status}`}>
      <div className="task-header">
        <div className="task-title-section">
          <h3>{task.title}</h3>
          <div className="task-badges">
            <span className={`priority-badge priority-${task.priority}`}>
              {task.priority}
            </span>
            <span className={`status-badge status-${task.status}`}>
              {task.status}
            </span>
          </div>
        </div>
        <div className="task-actions">
          <button onClick={() => setIsEditing(!isEditing)}>
            {isEditing ? 'Done' : 'Edit'}
          </button>
          <button onClick={() => onRemove(task.id)} className="delete-btn">
            Delete
          </button>
        </div>
      </div>

      <div className="task-body">
        <p className="task-description">{task.description}</p>
        
        {task.tags.length > 0 && (
          <div className="task-tags">
            {task.tags.map(tag => (
              <span key={tag} className="tag">{tag}</span>
            ))}
          </div>
        )}

        <div className="task-meta">
          <div className="meta-item">
            <span className="meta-label">Assignee:</span>
            <span>{task.assignee || 'Unassigned'}</span>
          </div>
          <div className="meta-item">
            <span className="meta-label">Hours:</span>
            <span>{task.actualHours}/{task.estimatedHours}</span>
          </div>
        </div>

        {isEditing && (
          <div className="task-edit-controls">
            <div className="edit-group">
              <label>Status:</label>
              <select
                value={task.status}
                onChange={(e) => handleStatusChange(e.target.value as Task['status'])}
              >
                <option value="pending">Pending</option>
                <option value="in-progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>
            <div className="edit-group">
              <label>Actual Hours:</label>
              <input
                type="number"
                value={task.actualHours}
                onChange={(e) => handleActualHours