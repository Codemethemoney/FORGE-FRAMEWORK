/**
 * Custom hook for managing tasks state and operations
 */

import { useState, useEffect, useCallback } from 'react';
import { Task, TaskStatus, TaskPriority, TaskFormData } from '../types';
import { generateId, filterTasks, sortTasks } from '../utils/helpers';

export const useTasks = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  // Load tasks from localStorage on component mount
  useEffect(() => {
    const savedTasks = localStorage.getItem('tasks');
    if (savedTasks) {
      try {
        const parsedTasks = JSON.parse(savedTasks).map((task: any) => ({
          ...task,
          createdAt: new Date(task.createdAt),
          updatedAt: new Date(task.updatedAt),
          dueDate: task.dueDate ? new Date(task.dueDate) : undefined
        }));
        setTasks(parsedTasks);
      } catch (error) {
        console.error('Error loading tasks from localStorage:', error);
      }
    }
  }, []);

  // Save tasks to localStorage whenever tasks change
  useEffect(() => {
    localStorage.setItem('tasks', JSON.stringify(tasks));
  }, [tasks]);

  /**
   * Creates a new task
   */
  const createTask = useCallback((formData: TaskFormData): void => {
    setLoading(true);
    
    const newTask: Task = {
      id: generateId(),
      title: formData.title,
      description: formData.description,
      status: TaskStatus.TODO,
      priority: formData.priority,
      createdAt: new Date(),
      updatedAt: new Date(),
      dueDate: formData.dueDate ? new Date(formData.dueDate) : undefined
    };

    setTasks(prevTasks => [...prevTasks, newTask]);
    setLoading(false);
  }, []);

  /**
   * Updates an existing task
   */
  const updateTask = useCallback((id: string, updates: Partial<Task>): void => {
    setTasks(prevTasks =>
      prevTasks.map(task =>
        task.id === id
          ? { ...task, ...updates, updatedAt: new Date() }
          : task
      )
    );
  }, []);

  /**
   * Deletes a task
   */
  const deleteTask = useCallback((id: string): void => {
    setTasks(prevTasks => prevTasks.filter(task => task.id !== id));
  }, []);

  /**
   * Changes task status
   */
  const changeTaskStatus = useCallback((id: string, status: TaskStatus): void => {
    updateTask(id, { status });
  }, [updateTask]);

  /**
   * Gets filtered and sorted tasks
   */
  const getFilteredTasks = useCallback((filters: any): Task[] => {
    const filtered = filterTasks(tasks, filters);
    return sortTasks(filtered);
  }, [tasks]);

  return {
    tasks,
    loading,
    createTask,
    updateTask,
    deleteTask,
    changeTaskStatus,
    getFilteredTasks
  };
};