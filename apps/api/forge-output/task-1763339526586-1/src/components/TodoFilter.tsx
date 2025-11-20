import React from 'react';
import type { FilterType } from '../types/todo';

interface TodoFilterProps {
  readonly currentFilter: FilterType;
  readonly onFilterChange: (filter: FilterType) => void;
  readonly todoStats: {
    readonly total: number;
    readonly active: number;
    readonly completed: number;
  };
}

const FILTER_OPTIONS: Array<{ value: FilterType; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
];

/**
 * Filter component for switching between different todo views
 */
export const TodoFilter: React.FC<TodoFilterProps> = ({ 
  currentFilter, 
  onFilterChange, 
  todoStats 
}) => {
  return (
    <div className="todo-filter">
      <div className="todo-filter__buttons">
        {FILTER_OPTIONS.map(({ value, label }) => (
          <button
            key={value}
            className={`todo-filter__button ${
              currentFilter === value ? 'todo-filter__button--active' : ''
            }`}
            onClick={() => onFilterChange(value)}
            aria-pressed={currentFilter === value}
          >
            {label}
            {value === 'active' && todoStats.active > 0 && (
              <span className="todo-filter__count">{todoStats.active}</span>
            )}
            {value === 'completed' && todoStats.completed > 0 && (
              <span className="todo-filter__count">{todoStats.completed}</span>
            )}
          </button>
        ))}
      </div>
      
      <div className="todo-filter__stats">
        <span className="todo-filter__stat">
          Total: <strong>{todoStats.total}</strong>
        </span>
      </div>
    </div>
  );
};