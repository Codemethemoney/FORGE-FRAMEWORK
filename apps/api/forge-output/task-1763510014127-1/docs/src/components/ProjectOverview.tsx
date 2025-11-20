import React from 'react';
import { Project, AnalysisResult } from '../types';
import './ProjectOverview.css';

interface ProjectOverviewProps {
  project: Project;
  analysis: AnalysisResult;
}

export const ProjectOverview: React.FC<ProjectOverviewProps> = ({ 
  project, 
  analysis 
}) => {
  const progressPercentage = Math.round(analysis.overallProgress);
  const budgetUsed = analysis.totalActualHours * 75; // Assuming $75/hour rate
  const budgetPercentage = project.budget ? (budgetUsed / project.budget) * 100 : 0;

  return (
    <div className="project-overview">
      <div className="overview-grid">
        {/* Progress Section */}
        <div className="overview-card progress-card">
          <h3>Project Progress</h3>
          <div className="progress-circle">
            <svg viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="8"
              />
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="#10b981"
                strokeWidth="8"
                strokeDasharray={`${progressPercentage * 2.83} 283`}
                strokeLinecap="round"
                transform="rotate(-90 50 50)"
              />
            </svg>
            <span className="progress-text">{progressPercentage}%</span>
          </div>
          <div className="progress-stats">
            <div className="stat">
              <span className="stat-value">{analysis.completedTasks}</span>
              <span className="stat-label">Completed</span>
            </div>
            <div className="stat">
              <span className="stat-value">{analysis.inProgressTasks}</span>
              <span className="stat-label">In Progress</span>
            </div>
            <div className="stat">
              <span className="stat-value">{analysis.blockedTasks}</span>
              <span className="stat-label">Blocked</span>
            </div>
          </div>
        </div>

        {/* Budget Section */}
        <div className="overview-card budget-card">
          <h3>Budget Overview</h3>
          <div className="budget-info">
            <div className="budget-item">
              <span className="budget-label">Estimated</span>
              <span className="budget-value">${project.estimatedBudget?.toLocaleString()}</span>
            </div>
            <div className="budget-item">
              <span className="budget-label">Used</span>
              <span className="budget-value">${budgetUsed.toLocaleString()}</span>
            </div>
            <div className="budget-item">
              <span className="budget-label">Remaining</span>
              <span className="budget-value">
                ${((project.budget || 0) - budgetUsed).toLocaleString()}
              </span>
            </div>
          </div>
          <div className="budget-progress">
            <div 
              className="budget-progress-bar"
              style={{ width: `${Math.min(budgetPercentage, 100)}%` }}
            />
          </div>
        </div>

        {/* Time Tracking */}
        <div className="overview-card time-card">
          <h3>Time Tracking</h3>
          <div className="time-stats">
            <div className="time-item">
              <span className="time-value">{analysis.totalEstimatedHours}h</span>
              <span className="time-label">Estimated</span>
            </div>
            <div className="time-item">
              <span className="time-value">{analysis.totalActualHours}h</span>
              <span className="time-label">Actual</span>
            </div>
            <div className="time-item">
              <span className="time-value">
                {analysis.totalEstimatedHours - analysis.totalActualHours}h
              </span>
              <span className="time-label">Remaining</span>
            </div>
          </div>
        </div>

        {/* Team Allocation */}
        <div className="overview-card team-card">
          <h3>Team Allocation</h3>
          <div className="team-list">
            {Object.entries(analysis.resourceAllocation).map(([assignee, hours]) => (
              <div key={assignee} className="team-member">
                <div className="member-info">
                  <span className="member-name">{assignee}</span>
                  <span className="member-hours">{hours}h</span>
                </div>
                <div className="member-workload">
                  <div 
                    className="workload-bar"
                    style={{ 
                      width: `${(hours / Math.max(...Object.values(analysis.resourceAllocation))) * 100}%` 
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Critical Path */}
      {analysis.criticalPath.length > 0 && (
        <div className="overview-card critical-path-card">
          <h3>Critical Path</h3>
          <div className="critical-tasks">
            {analysis.criticalPath.map(task => (
              <div key={task.id} className="critical-task">
                <div className="task-info">
                  <h4>{task.title}</h4>
                  <p>{task.description}</p>
                </div>
                <div className="task-meta">
                  <span className={`priority-badge priority-${task.priority}`}>
                    {task.priority}
                  </span>
                  <span className={`status-badge status-${task.status}`}>
                    {task.status}
                  </span>
                  <span className="hours-badge">{task.estimatedHours}h</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};