/**
 * Component for filtering and searching tasks
 */

import React from 'react';
import { TaskFilters, TaskStatus, TaskPriority } from '../types';

interface TaskFiltersProps {
  filters: TaskFilters;
  onFiltersChange: (filters: Partial<TaskFilters>) => void;
  onClearFilters: () => void;
}

export const TaskFiltersComponent: React.FC<TaskFiltersProps> = ({
  filters,
  onFiltersChange,
  onClearFilters,
}) => {
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    onFiltersChange({ searchQuery: e.target.value });
  };

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>): void => {
    const value = e.target.value as TaskStatus | '';
    onFiltersChange({ status: value || undefined });
  };

  const handlePriorityChange = (e: React.ChangeEvent<HTMLSelectElement>): void => {
    const value = e.target.value as TaskPriority | '';
    onFiltersChange({ priority: value || undefined });
  };

  const hasActiveFilters = Boolean(
    filters.searchQuery ||
    filters.status ||
    filters.priority ||
    (filters.tags && filters.tags.length > 0)
  );

  return (
    <div className="task-filters">
      <div className="task-filters__row">
        <div className="task-filters__field">
          <input
            type="text"
            className="task-filters__search"
            placeholder="Search tasks..."
            value={filters.searchQuery || ''}
            onChange={handleSearchChange}
          />
        </div>

        <div className="task-filters__field">
          <select
            className="task-filters__select"
            value={filters.status || ''}
            onChange={handleStatusChange}
          >
            <option value="">All Statuses</option>
            <option value="todo">To Do</option>
            <option value="in-progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        <div className="task-filters__field">
          <select
            className="task-filters__select"
            value={filters.priority || ''}
            onChange={handlePriorityChange}
          >
            <option value="">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        {hasActiveFilters && (
          <button
            className="task-filters__clear-btn"
            onClick={onClearFilters}
          >
            Clear Filters
          </button>
        )}
      </div>
    </div>
  );
};