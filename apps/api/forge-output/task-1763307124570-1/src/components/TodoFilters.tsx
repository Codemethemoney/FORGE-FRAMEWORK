import React, { useCallback } from 'react';
import { useTodoContext } from '../context/TodoContext';
import type { FilterType } from '../types';
import './TodoFilters.css';

/**
 * Component for filtering todos by completion status
 */
export const TodoFilters: React.FC = () => {
  const { state, dispatch } = useTodoContext();

  const handleFilterChange = useCallback((filter: FilterType) => {
    dispatch({
      type: 'SET_FILTER',
      payload: { filter }
    });
  }, [dispatch]);

  const filters: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Active' },
    { key: 'completed', label: 'Completed' },
  ];

  return (
    <div className="todo-filters">
      <h3 className="filters-title">Filter Todos</h3>
      <div className="filters-buttons">
        {filters.map(({ key, label }) => (
          <button
            key={key}
            className={`filter-button ${
              state.filter === key ? 'filter-button--active' : ''
            }`}
            onClick={() => handleFilterChange(key)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};