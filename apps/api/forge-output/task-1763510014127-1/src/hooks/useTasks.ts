/**
 * Custom hook for task management state and operations
 */

import { useState, useCallback, useMemo } from 'react';
import { Task, TaskFilters, TaskFormData, TaskStatus } from '../types';
import { generateTaskId, filterTasks, sortTasks } from '../utils/taskUtils';

export const useTasks = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filters, setFilters] = useState<TaskFilters>({});

  /**
   * Creates a new task
   */
  const createTask = useCallback((formData: TaskFormData): void => {
    const newTask: Task = {
      id: generateTaskId(),
      title: formData.title,
      description: formData.description,
      priority: formData.priority,
      status: 'todo',
      tags: formData.tags,
      createdAt: new Date(),
      updatedAt: new Date(),
      dueDate: formData.dueDate ? new Date(formData.dueDate) : undefined,
    };

    setTasks((prevTasks) => [...prevTasks, newTask]);
  }, []);

  /**
   * Updates an existing task
   */
  const updateTask = useCallback((taskId: string, updates: Partial<Task>): void => {
    setTasks((prevTasks) =>
      prevTasks.map((task) =>
        task.id === taskId
          ? { ...task, ...updates, updatedAt: new Date() }
          : task
      )
    );
  }, []);

  /**
   * Deletes a task
   */
  const deleteTask = useCallback((taskId: string): void => {
    setTasks((prevTasks) => prevTasks.filter((task) => task.id !== taskId));
  }, []);

  /**
   * Updates task status
   */
  const updateTaskStatus = useCallback((taskId: string, status: TaskStatus): void => {
    updateTask(taskId, { status });
  }, [updateTask]);

  /**
   * Updates filters
   */
  const updateFilters = useCallback((newFilters: Partial<TaskFilters>): void => {
    setFilters((prevFilters) => ({ ...prevFilters, ...newFilters }));
  }, []);

  /**
   * Clears all filters
   */
  const clearFilters = useCallback((): void => {
    setFilters({});
  }, []);

  /**
   * Memoized filtered and sorted tasks
   */
  const filteredTasks = useMemo(() => {
    const filtered = filterTasks(tasks, filters);
    return sortTasks(filtered);
  }, [tasks, filters]);

  return {
    tasks,
    filteredTasks,
    filters,
    createTask,
    updateTask,
    deleteTask,
    updateTaskStatus,
    updateFilters,
    clearFilters,
  };
};