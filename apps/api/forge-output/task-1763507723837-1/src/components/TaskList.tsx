/**
 * Task list component with filtering and sorting
 */

import React, { useState, useMemo } from 'react';
import { Task, TaskStatus, TaskPriority } from '../types';
import { TaskItem } from './TaskItem';

interface TaskListProps {
  tasks: Task[];
  onStatusChange: (id: string, status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
}

export const TaskList: React.FC<TaskListProps> = ({
  tasks,
  onStatusChange,
  onEdit,
  onDelete
}) => {
  const [filters, setFilters] = useState({
    status: '',
    priority: '',
    searchTerm: ''
  });

  /**
   * Filtered and sorted tasks based on current filters
   */
  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      // Filter by status
      if (filters.status && task.status !== filters.status) {
        return false;
      }

      // Filter by priority
      if (filters.priority && task.priority !== filters.priority) {
        return false;
      }

      // Filter by search term
      if (filters.searchTerm) {
        const searchLower = filters.searchTerm.toLowerCase();
        return (
          task.title.toLowerCase().includes(searchLower) ||
          task.description.toLowerCase().includes(searchLower)
        );
      }

      return true;
    });
  }, [tasks, filters]);

  /**
   * Handles filter changes
   */
  const handleFilterChange = (field: string, value: string): void => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  /**
   * Clears all filters
   */
  const clearFilters = (): void => {
    setFilters({
      status: '',
      priority: '',
      searchTerm: ''
    });
  };

  return (
    <div className="task-list-container">
      <div className="task-filters">
        <div className="filter-group">
          <input
            type="text"
            placeholder="Search tasks..."
            value={filters.searchTerm}
            onChange={(e) => handleFilterChange('searchTerm', e.target.value)}
            className="filter-input"
          />
        </div>
        
        <div className="filter-group">
          <select
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
            className="filter-select"
          >
            <option value="">All Status</option>
            <option value={TaskStatus.TODO}>To Do</option>
            <option value={TaskStatus.IN_PROGRESS}>In Progress</option>
            <option value={TaskStatus.COMPLETED}>Completed</option>
          </select>
        </div>
        
        <div className="filter-group">
          <select
            value={filters.priority}
            onChange={(e) => handleFilterChange('priority', e.target.value)}
            className="filter-select"
          >
            <option value="">All Priority</option>
            <option value={TaskPriority.HIGH}>High</option>
            <option value={TaskPriority.MEDIUM}>Medium</option>
            <option value={TaskPriority.LOW}>Low</option>
          </select>
        </div>
        
        <button
          onClick={clearFilters}
          className="btn btn-sm btn-outline"
        >
          Clear Filters
        </button>
      </div>

      <div className="task-count">
        Showing {filteredTasks.length} of {tasks.length} tasks
      </div>

      <div className="task-list">
        {filteredTasks.length === 0 ? (
          <div className="empty-state">
            <h3>No tasks found</h3>
            <p>
              {tasks.length === 0
                ? 'Create your first task to get started!'
                : 'Try adjusting your filters to see more tasks.'}
            </p>
          </div>
        ) : (
          filteredTasks.map(task => (
            <TaskItem
              key={task.id}
              task={task}
              onStatusChange={onStatusChange}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))
        )}
      </div>
    </div>
  );
};