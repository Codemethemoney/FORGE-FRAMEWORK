import React, { useState } from 'react';
import { Project, Task } from '../types';
import { useProjectData } from '../hooks/useProjectData';
import { ProjectOverview } from './ProjectOverview';
import { TaskManager } from './TaskManager';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import './ProjectAnalyzer.css';

// Sample data for demonstration
const sampleProject: Project = {
  id: 'proj-1',
  name: 'E-commerce Platform Development',
  description: 'Building a modern e-commerce platform with React and Node.js',
  status: 'active',
  startDate: new Date('2024-01-01'),
  tasks: [
    {
      id: 'task-1',
      title: 'Set up project structure',
      description: 'Initialize React app with TypeScript and essential dependencies',
      priority: 'high',
      status: 'completed',
      estimatedHours: 8,
      actualHours: 6,
      dependencies: [],
      tags: ['setup', 'frontend'],
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-02'),
      assignee: 'John Doe',
    },
    {
      id: 'task-2',
      title: 'Design user authentication system',
      description: 'Create login, registration, and password reset functionality',
      priority: 'critical',
      status: 'in-progress',
      estimatedHours: 16,
      actualHours: 10,
      dependencies: ['task-1'],
      tags: ['auth', 'security', 'backend'],
      createdAt: new Date('2024-01-02'),
      updatedAt: new Date('2024-01-05'),
      assignee: 'Jane Smith',
    },
    {
      id: 'task-3',
      title: 'Implement product catalog',
      description: 'Build product listing, filtering, and search functionality',
      priority: 'high',
      status: 'pending',
      estimatedHours: 24,
      actualHours: 0,
      dependencies: ['task-1'],
      tags: ['catalog', 'frontend', 'search'],
      createdAt: new Date('2024-01-03'),
      updatedAt: new Date('2024-01-03'),
      assignee: 'John Doe',
    },
    {
      id: 'task-4',
      title: 'Payment integration',
      description: 'Integrate Stripe payment processing',
      priority: 'critical',
      status: 'blocked',
      estimatedHours: 12,
      actualHours: 2,
      dependencies: ['task-2'],
      tags: ['payment', 'integration', 'backend'],
      createdAt: new Date('2024-01-04'),
      updatedAt: new Date('2024-01-06'),
      assignee: 'Jane Smith',
    },
  ],
  budget: 50000,
  estimatedBudget: 45000,
};

interface ProjectAnalyzerProps {
  initialProject?: Project;
}

export const ProjectAnalyzer: React.FC<ProjectAnalyzerProps> = ({ 
  initialProject = sampleProject 
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'tasks' | 'analytics'>('overview');
  const {
    project,
    analysis,
    loading,
    error,
    addTask,
    updateTask,
    removeTask,
  } = useProjectData(initialProject);

  if (!project) {
    return (
      <div className="project-analyzer">
        <div className="empty-state">
          <h2>No Project Selected</h2>
          <p>Please select or create a project to begin analysis.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="project-analyzer">
      <header className="project-header">
        <div className="project-title">
          <h1>{project.name}</h1>
          <span className={`status-badge status-${project.status}`}>
            {project.status}
          </span>
        </div>
        <p className="project-description">{project.description}</p>
      </header>

      <nav className="project-nav">
        <button
          className={`nav-tab ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button
          className={`nav-tab ${activeTab === 'tasks' ? 'active' : ''}`}
          onClick={() => setActiveTab('tasks')}
        >
          Tasks ({project.tasks.length})
        </button>
        <button
          className={`nav-tab ${activeTab === 'analytics' ? 'active' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          Analytics
        </button>
      </nav>

      <main className="project-content">
        {loading && (
          <div className="loading-overlay">
            <div className="loading-spinner">Analyzing project...</div>
          </div>
        )}

        {error && (
          <div className="error-message">
            <strong>Error:</strong> {error}
          </div>
        )}

        {activeTab === 'overview' && analysis && (
          <ProjectOverview project={project} analysis={analysis} />
        )}

        {activeTab === 'tasks' && (
          <TaskManager
            tasks={project.tasks}
            onAddTask={addTask}
            onUpdateTask={updateTask}
            onRemoveTask={removeTask}
          />
        )}

        {activeTab === 'analytics' && analysis && (
          <AnalyticsDashboard project={project} analysis={analysis} />
        )}
      </main>
    </div>
  );
};