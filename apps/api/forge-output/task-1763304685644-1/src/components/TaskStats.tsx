import React from 'react';
import { TaskStats as TaskStatsType } from '../types';
import './TaskStats.css';

interface TaskStatsProps {
  /** Task statistics object */
  stats: TaskStatsType;
}

/**
 * Component for displaying task statistics
 * Pure functional component with visual indicators
 */
export const TaskStats: React.FC<TaskStatsProps> = ({ stats }) => {
  const completionPercentage = stats.total > 0 
    ? Math.round((stats.completed / stats.total) * 100) 
    : 0;

  return (
    <div className="task-stats">
      <h3 className="task-stats__title">Task Overview</h3>
      
      <div className="task-stats__metrics">
        <div className="task-stats__metric">
          <span className="task-stats__value">{stats.total}</span>
          <span className="task-stats__label">Total Tasks</span>
        </div>
        
        <div className="task-stats__metric">
          <span className="task-stats__value task-stats__value--pending">
            {stats.pending}
          </span>
          <span className="task-stats__label">Pending</span>
        </div>
        
        <div className="task-stats__metric">
          <span className="task-stats__value task-stats__value--completed">
            {stats.completed}
          </span>
          <span className="task-stats__label">Completed</span>
        </div>
      </div>

      <div className="task-stats__progress">
        <div className="task-stats__progress-label">
          Progress: {completionPercentage}%
        </div>
        <div className="task-stats__progress-bar">
          <div 
            className="task-stats__progress-fill"
            style={{ width: `${completionPercentage}%` }}
          />
        </div>
      </div>
    </div>
  );
};