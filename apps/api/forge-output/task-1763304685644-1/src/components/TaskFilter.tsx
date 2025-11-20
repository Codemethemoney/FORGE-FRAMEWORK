import React from 'react';
import { FilterType } from '../types';
import './TaskFilter.css';

interface TaskFilterProps {
  /** Current active filter */
  currentFilter: FilterType;
  /** Current search term */
  searchTerm: string;
  /** Callback for filter changes */
  onFilterChange: (filter: FilterType) => void;
  /** Callback for search term changes */
  onSearchChange: (term: string) => void;
}

/**
 * Filter and search component for tasks
 * Implements controlled components pattern
 */
export const TaskFilter: React.FC<TaskFilterProps> = ({
  currentFilter,
  searchTerm,
  onFilterChange,
  onSearchChange
}) => {
  const filters: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'All Tasks' },
    { key: 'pending', label: 'Pending' },
    { key: 'completed', label: 'Completed' }
  ];

  return (
    <div className="task-filter">
      <div className="task-filter__search">
        <input
          type="text"
          placeholder="Search tasks..."
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          className="task-filter__search-input"
        />
      </div>

      <div className="task-filter__buttons">
        {filters.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => onFilterChange(key)}
            className={`task-filter__button ${
              currentFilter === key ? 'task-filter__button--active' : ''
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};