import React, { useMemo } from 'react';
import { useTodoContext } from '../context/TodoContext';
import { getTodoStats } from '../utils/todoUtils';
import './TodoStats.css';

/**
 * Component displaying todo statistics
 */
export const TodoStats: React.FC = () => {
  const { state } = useTodoContext();
  
  const stats = useMemo(() => getTodoStats(state.todos), [state.todos]);

  return (
    <div className="todo-stats">
      <div className="stat-card">
        <div className="stat-value">{stats.total}</div>
        <div className="stat-label">Total</div>
      </div>
      <div className="stat-card">
        <div className="stat-value">{stats.completed}</div>
        <div className="stat-label">Completed</div>
      </div>
      <div className="stat-card">
        <div className="stat-value">{stats.active}</div>
        <div className="stat-label">Active</div>
      </div>
      <div className="stat-card">
        <div className="stat-value">{stats.completionRate}%</div>
        <div className="stat-label">Complete Rate</div>
      </div>
    </div>
  );
};