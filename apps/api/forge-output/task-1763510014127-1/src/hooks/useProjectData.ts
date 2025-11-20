import { useState, useEffect, useCallback } from 'react';
import { Project, Task, AnalysisResult } from '../types';
import { ProjectAnalyzer } from '../utils/projectAnalyzer';

/**
 * Custom hook for managing project data and analysis
 */
export const useProjectData = (initialProject?: Project) => {
  const [project, setProject] = useState<Project | null>(initialProject || null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Updates project data and triggers analysis
   */
  const updateProject = useCallback((updatedProject: Project) => {
    setProject(updatedProject);
  }, []);

  /**
   * Adds a new task to the project
   */
  const addTask = useCallback((task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!project) return;

    const newTask: Task = {
      ...task,
      id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const updatedProject: Project = {
      ...project,
      tasks: [...project.tasks, newTask],
    };

    setProject(updatedProject);
  }, [project]);

  /**
   * Updates an existing task
   */
  const updateTask = useCallback((taskId: string, updates: Partial<Task>) => {
    if (!project) return;

    const updatedTasks = project.tasks.map(task =>
      task.id === taskId
        ? { ...task, ...updates, updatedAt: new Date() }
        : task
    );

    const updatedProject: Project = {
      ...project,
      tasks: updatedTasks,
    };

    setProject(updatedProject);
  }, [project]);

  /**
   * Removes a task from the project
   */
  const removeTask = useCallback((taskId: string) => {
    if (!project) return;

    const updatedTasks = project.tasks.filter(task => task.id !== taskId);
    const updatedProject: Project = {
      ...project,
      tasks: updatedTasks,
    };

    setProject(updatedProject);
  }, [project]);

  /**
   * Analyzes current project data
   */
  const analyzeProject = useCallback(async () => {
    if (!project) return;

    setLoading(true);
    setError(null);

    try {
      // Simulate async analysis (could be API call)
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const analysisResult = ProjectAnalyzer.analyzeProject(project);
      setAnalysis(analysisResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setLoading(false);
    }
  }, [project]);

  // Auto-analyze when project changes
  useEffect(() => {
    if (project) {
      analyzeProject();
    }
  }, [project, analyzeProject]);

  return {
    project,
    analysis,
    loading,
    error,
    updateProject,
    addTask,
    updateTask,
    removeTask,
    analyzeProject,
  };
};