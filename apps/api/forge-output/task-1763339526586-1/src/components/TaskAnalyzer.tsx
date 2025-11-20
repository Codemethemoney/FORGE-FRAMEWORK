import React, { useState, useMemo } from 'react';
import { Task, AnalysisResult, PlanningContext } from '../types';
import { analyzeTask } from '../utils/analysisEngine';
import { formatDuration } from '../utils/taskUtils';
import './TaskAnalyzer.css';

interface TaskAnalyzerProps {
  task: Task;
  context: PlanningContext;
  relatedTasks?: ReadonlyArray<Task>;
  onAnalysisComplete?: (result: AnalysisResult) => void;
}

/**
 * TaskAnalyzer component for analyzing and planning task implementation
 */
export const TaskAnalyzer: React.FC<TaskAnalyzerProps> = ({
  task,
  context,
  relatedTasks = [],
  onAnalysisComplete,
}) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  // Memoized analysis result to avoid recalculation
  const analysisResult = useMemo(() => {
    return analyzeTask(task, context, relatedTasks);
  }, [task, context, relatedTasks]);

  // Handle analysis completion callback
  React.useEffect(() => {
    if (onAnalysisComplete && analysisResult) {
      onAnalysisComplete(analysisResult);
    }
  }, [analysisResult, onAnalysisComplete]);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    // Simulate async analysis
    await new Promise(resolve => setTimeout(resolve, 1000));
    setIsAnalyzing(false);
    setShowDetails(true);
  };

  const getComplexityColor = (complexity: string): string => {
    const colors: Record<string, string> = {
      trivial: '#4CAF50',
      simple: '#8BC34A',
      moderate: '#FFC107',
      complex: '#FF9800',
      'very-complex': '#F44336',
    };
    return colors[complexity] || '#757575';
  };

  const getRiskColor = (impact: string): string => {
    const colors: Record<string, string> = {
      low: '#4CAF50',
      medium: '#FF9800',
      high: '#F44336',
    };
    return colors[impact] || '#757575';
  };

  return (
    <div className="task-analyzer">
      <div className="task-analyzer__header">
        <h2 className="task-analyzer__title">Task Analysis</h2>
        <button
          className="task-analyzer__analyze-btn"
          onClick={handleAnalyze}
          disabled={isAnalyzing}
        >
          {isAnalyzing ? 'Analyzing...' : 'Analyze Task'}
        </button>
      </div>

      <div className="task-analyzer__task-info">
        <h3>{task.title}</h3>
        <p className="task-description">{task.description}</p>
        <div className="task-meta">
          <span className={`priority priority--${task.priority}`}>
            {task.priority.toUpperCase()}
          </span>
          <span className={`status status--${task.status}`}>
            {task.status.replace('-', ' ').toUpperCase()}
          </span>
          {task.estimatedHours > 0 && (
            <span className="estimated-hours">
              Est: {formatDuration(task.estimatedHours)}
            </span>
          )}
        </div>
      </div>

      {(showDetails || !isAnalyzing) && analysisResult && (
        <div className="analysis-results">
          {/* Complexity Analysis */}
          <div className="analysis-section">
            <h4>Complexity Analysis</h4>
            <div className="complexity-indicator">
              <span
                className="complexity-badge"
                style={{ backgroundColor: getComplexityColor(analysisResult.complexity) }}
              >
                {analysisResult.complexity.replace('-', ' ').toUpperCase()}
              </span>
            </div>
          </div>

          {/* Effort Estimation */}
          <div className="analysis-section">
            <h4>Effort Estimation</h4>
            <div className="effort-breakdown">
              <div className="effort-item">
                <span>Planning:</span>
                <span>{formatDuration(analysisResult.estimatedEffort.planning)}</span>
              </div>
              <div className="effort-item">
                <span>Implementation:</span>
                <span>{formatDuration(analysisResult.estimatedEffort.implementation)}</span>
              </div>
              <div className="effort-item">
                <span>Testing:</span>
                <span>{formatDuration(analysisResult.estimatedEffort.testing)}</span>
              </div>
              <div className="effort-item">
                <span>Documentation:</span>
                <span>{formatDuration(analysisResult.estimatedEffort.documentation)}</span>
              </div>
              <div className="effort-item effort-total">
                <span>Total:</span>
                <span>{formatDuration(analysisResult.estimatedEffort.total)}</span>
              </div>
            </div>
          </div>

          {/* Risk Factors */}
          {analysisResult.riskFactors.length > 0 && (
            <div className="analysis-section">
              <h4>Risk Factors</h4>
              <div className="risk-factors">
                {analysisResult.riskFactors.map((risk, index) => (
                  <div key={index} className="risk-factor">
                    <div className="risk-header">
                      <span className="risk-type">{risk.type.toUpperCase()}</span>
                      <span
                        className="risk-impact"
                        style={{ color: getRiskColor(risk.impact) }}
                      >
                        {risk.impact.toUpperCase()} IMPACT
                      </span>
                    </div>
                    <p className="risk-description">{risk.description}</p>
                    <p className="risk-mitigation">
                      <strong>Mitigation:</strong> {risk.mitigation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recommendations */}
          {analysisResult.recommendations.length > 0 && (
            <div className="analysis-section">
              <h4>Recommendations</h4>
              <ul className="recommendations">
                {analysisResult.recommendations.map((recommendation, index) => (
                  <li key={index} className="recommendation-item">
                    {recommendation}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Suggested Approach */}
          <div className="analysis-section">
            <h4>Suggested Approach</h4>
            <p className="suggested-approach">{analysisResult.suggestedApproach}</p>
          </div>

          {/* Dependencies */}
          {analysisResult.dependencies.length > 0 && (
            <div className="analysis-section">
              <h4>Dependencies</h4>
              <div className="dependencies">
                {analysisResult.dependencies.map((dep) => (
                  <div key={dep.id} className="dependency-item">
                    <span className="dependency-title">{dep.title}</span>
                    <span className={`dependency-status status--${dep.status}`}>
                      {dep.status.replace('-', ' ').toUpperCase()}
                    </span>
                    {dep.blocking && <span className="blocking-indicator">BLOCKING</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {isAnalyzing && (
        <div className="analysis-loading">
          <div className="loading-spinner"></div>
          <p>Analyzing task complexity, risks, and generating recommendations...</p>
        </div>
      )}
    </div>
  );
};

export default TaskAnalyzer;