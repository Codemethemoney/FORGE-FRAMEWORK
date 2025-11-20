/**
 * Component displaying task statistics
 */

import React from 'react';

interface TaskStatsProps {
  total: number;
  completed: number;
  inProgress: number;
  todo: number;
  completionRate: number;
}

export const TaskStats: React.FC<TaskStatsProps> = ({
  total,
  completed,
  inProgress,
  todo,
  completionRate,
}) => {
  return (
    <div className="task-stats">
      <div className="task-stats__card">
        <h3 className="task-stats__value">{total}</h3>
        <p className="task-stats__label">Total Tasks</p>
      </div>
      
      <div className="task-stats__card task-stats__card--todo">
        <h3 className="task-stats__value">{todo}</h3>
        <p className="task-stats__label">To Do</p>
      </div>
      
      <div className="task-stats__card task-stats__card--in-progress">
        <h3 className="task-stats__value">{inProgress}</h3>
        <p className="task-stats__label">In Progress</p>
      </div>
      
      <div className="task-stats__card task-stats__card--completed">
        <h3 className="task-stats__value">{completed}</h3>
        <p className="task-stats__label">Completed</p>
      </div>
      
      <div className="task-stats__card task-stats__card--rate">
        <h3 className="task-stats__value">{completionRate}%</h3>
        <p className="task-stats__label">Completion Rate</p>
      </div>
    </div>
  );
};