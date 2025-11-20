import React, { useCallback } from 'react';
import { TodoFilter as FilterType, TodoStats } from '../types';
import './TodoFilter.css';

interface TodoFilterProps {
  /** Current active filter */
  currentFilter: FilterType;
  /** Callback for filter changes */
  onFilterChange: (filter: FilterType) => void;
  /** Todo statistics for displaying counts */
  stats: TodoStats;
}

const FILTER_OPTIONS: { key: FilterType; label: string; getCount: (stats: TodoStats) => number }[] = [
  { key: 'all', label: 'All', getCount: (stats) => stats.total },
  { key: 'active', label: 'Active', getCount: (stats) => stats.active },
  { key: 'completed', label: 'Completed', getCount: (stats) => stats.completed },
];

/**
 * Filter component for switching between different todo views
 * Shows counts for each filter option
 */
export const TodoFilter: React.FC<TodoFilterProps> = ({ 
  currentFilter, 
  onFilterChange, 
  stats 
}) => {
  const handleFilterClick = useCallback((filter: FilterType) => {
    onFilterChange(filter);
  }, [onFilterChange]);

  return (
    <div className="todo-filter" role="tablist" aria-label="Filter todos">
      {FILTER_OPTIONS.map(({ key, label, getCount }) => {
        const count = getCount(stats);
        const isActive = currentFilter === key;
        
        return (
          <button
            key={key}
            className={`filter-btn ${isActive ? 'active' : ''}`}
            onClick={() => handleFilterClick(key)}
            role="tab"
            aria-selected={isActive}
            aria-controls="todo-list"
            aria-label={`Show ${label.toLowerCase()} tasks (${count})`}
          >
            <span className="filter-label">{label}</span>
            <span className="filter-count">{count}</span>
          </button>
        );
      })}
    </div>
  );
};