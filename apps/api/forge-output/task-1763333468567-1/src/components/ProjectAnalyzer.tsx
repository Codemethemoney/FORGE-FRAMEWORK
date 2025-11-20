import React, { useState, useMemo } from 'react';
import { Project, AnalysisResult, PlanningConfig } from '../types';
import { PlanningService } from '../services/planningService';
import './ProjectAnalyzer.css';

interface ProjectAnalyzerProps {
  project: Project;
  onConfigChange?: (config: PlanningConfig) => void;
}

export const ProjectAnalyzer: React.FC<ProjectAnalyzerProps> = ({ 
  project, 
  onConfigChange 
}) => {
  const [config, setConfig] = useState<PlanningConfig>({
    workingHoursPerDay: 8,
    workingDaysPerWeek: 5,
    bufferPercentage: 20,
    riskTolerance: 'medium',
    prioritizeBy: 'priority'
  });

  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'risks' | 'config'>('overview');

  const planningService = useMemo(() => new PlanningService(config), [config]);
  
  const analysis = useMemo(() => {
    return planningService.analyzeProject(project);
  }, [project, planningService]);

  const timeline = useMemo(() => {
    return planningService.generateTimeline(project);
  }, [project, planningService]);

  const optimizedTasks = useMemo(() => {
    return planningService.optimizeTaskSchedule(project.tasks, project.teamMembers);
  }, [project.tasks, project.teamMembers, planningService]);

  const handleConfigChange = (field: keyof PlanningConfig, value: any) => {
    const newConfig = { ...config, [field]: value };
    setConfig(newConfig);
    onConfigChange?.(newConfig);
  };

  const getComplexityColor = (complexity: string) => {
    switch (complexity) {
      case 'simple': return 'var(--success-color)';
      case 'moderate': return 'var(--warning-color)';
      case 'complex': return 'var(--danger-color)';
      case 'highly-complex': return 'var(--critical-color)';
      default: return 'var(--text-secondary)';
    }
  };

  const getPriorityBadgeClass = (priority: string) => {
    return `priority-badge priority-${priority}`;
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  return (
    <div className="project-analyzer">
      <header className="analyzer-header">
        <h1>Project Analysis: {project.name}</h1>
        <p className="project-description">{project.description}</p>
      </header>

      <nav className="analyzer-tabs">
        {(['overview', 'timeline', 'risks', 'config'] as const).map((tab) => (
          <button
            key={tab}
            className={`tab-button ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </nav>

      <main className="analyzer-content">
        {activeTab === 'overview' && (
          <div className="overview-tab">
            <div className="metrics-grid">
              <div className="metric-card">
                <h3>Complexity</h3>
                <div 
                  className="complexity-indicator"
                  style={{ color: getComplexityColor(analysis.complexity) }}
                >
                  {analysis.complexity}
                </div>
              </div>

              <div className="metric-card">
                <h3>Estimated Duration</h3>
                <div className="metric-value">
                  {analysis.estimatedDuration} weeks
                </div>
              </div>

              <div className="metric-card">
                <h3>Recommended Team Size</h3>
                <div className="metric-value">
                  {analysis.recommendedTeamSize} members
                </div>
              </div>

              <div className="metric-card">
                <h3>Confidence Level</h3>
                <div className="confidence-bar">
                  <div 
                    className="confidence-fill"
                    style={{ width: `${analysis.confidenceLevel * 100}%` }}
                  />
                  <span className="confidence-text">
                    {Math.round(analysis.confidenceLevel * 100)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="analysis-sections">
              <section className="critical-path-section">
                <h3>Critical Path</h3>
                <div className="critical-path">
                  {analysis.criticalPath.map((taskId, index) => {
                    const task = project.tasks.find(t => t.id === taskId);
                    return task ? (
                      <div key={taskId} className="critical-task">
                        <span className="task-title">{task.title}</span>
                        <span className="task-duration">{task.estimatedHours}h</span>
                        {index < analysis.criticalPath.length - 1 && (
                          <span className="task-arrow">→</span>
                        )}
                      </div>
                    ) : null;
                  })}
                </div>
              </section>

              <section className="bottlenecks-section">
                <h3>Potential Bottlenecks</h3>
                <div className="bottlenecks-list">
                  {analysis.bottlenecks.map(taskId => {
                    const task = project.tasks.find(t => t.id === taskId);
                    return task ? (
                      <div key={taskId} className="bottleneck-item">
                        <span className="task-title">{task.title}</span>
                        <span className={getPriorityBadgeClass(task.priority)}>
                          {task.priority}
                        </span>
                      </div>
                    ) : null;
                  })}
                </div>
              </section>

              <section className="recommendations-section">
                <h3>Recommendations</h3>
                <ul className="recommendations-list">
                  {analysis.recommendations.map((recommendation, index) => (
                    <li key={index} className="recommendation-item">
                      {recommendation}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'timeline' && (
          <div className="timeline-tab">
            <div className="timeline-header">
              <h3>Project Timeline</h3>
              <div className="timeline-dates">
                <span>Start: {formatDate(timeline.startDate)}</span>
                <span>End: {formatDate(timeline.endDate)}</span>
              </div>
            </div>

            <div className="phases-container">
              {timeline.phases.map((phase, index) => (
                <div key={phase.id} className="phase-card">
                  <div className="phase-header">
                    <h4>{phase.name}</h4>
                    <div className="phase-dates">
                      {formatDate(phase.startDate)} - {formatDate(phase.endDate)}
                    </div>
                  </div>
                  
                  <div className="phase-stats">
                    <span>Tasks: {phase.tasks.length}</span>
                    <span>Hours: {phase.estimatedHours}</span>
                  </div>

                  <div className="phase-tasks">
                    {phase.tasks.map((task: any) => (
                      <div key={task.id} className="phase-task">
                        <span className="task-title">{task.title}</span>
                        <span className={getPriorityBadgeClass(task.priority)}>
                          {task.priority}
                        </span>
                        <span className="task-hours">{task.estimatedHours}h</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'risks' && (
          <div className="risks-tab">
            <h3>Risk Analysis</h3>
            <div className="risks-grid">
              {project.risks.map(risk => (
                <div key={risk.id} className="risk-card">
                  <div className="risk-header">
                    <h4>{risk.description}</h4>
                    <div className="risk-badges">
                      <span className={`risk-badge impact-${risk.impact}`}>
                        Impact: {risk.impact}
                      </span>
                      <span className={`risk-badge probability-${risk.probability}`}>
                        Probability: {risk.probability}
                      </span>
                    </div>
                  </div>
                  <div className="risk-mitigation">
                    <strong>Mitigation:</strong> {risk.mitigation}
                  </div>
                  <div className={`risk-status status-${risk.status}`}>
                    Status: {risk.status}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'config' && (
          <div className="config-tab">
            <h3>Planning Configuration</h3>
            <form className="config-form">
              <div className="form-group">
                <label htmlFor="workingHours">Working Hours per Day</label>
                <input
                  id="workingHours"
                  type="number"
                  min="1"
                  max="24"
                  value={config.workingHoursPerDay}
                  onChange={(e) => handleConfigChange('workingHoursPerDay', parseInt(e.target.value))}
                />
              </div>

              <div className="form-group">
                <label htmlFor="workingDays">Working Days per Week</label>
                <input
                  id="workingDays"
                  type="number"
                  min="1"
                  max="7"
                  value={config.workingDaysPerWeek}
                  onChange={(e) => handleConfigChange('workingDaysPerWeek', parseInt(e.target.value))}
                />
              </div>

              <div className="form-group">
                <label htmlFor="buffer">Buffer Percentage</label>
                <input
                  id="buffer"
                  type="number"
                  min="0"
                  max="100"
                  value={config.bufferPercentage}
                  onChange={(e) => handleConfigChange('bufferPercentage', parseInt(e.target.value))}
                />
              </div>

              <div className="form-group">
                <label htmlFor="riskTolerance">Risk Tolerance</label>
                <select
                  id="riskTolerance"
                  value={config.riskTolerance}
                  onChange={(e) => handleConfigChange('riskTolerance', e.target.value)}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="prioritizeBy">Prioritize By</label>
                <select
                  id="prioritizeBy"
                  value={config.prioritizeBy}
                  onChange={(e) => handleConfigChange('prioritizeBy', e.target.value)}
                >
                  <option value="deadline">Deadline</option>
                  <option value="priority">Priority</option>
                  <option value="dependencies">Dependencies</option>
                  <option value="value">Value</option>
                </select>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
};