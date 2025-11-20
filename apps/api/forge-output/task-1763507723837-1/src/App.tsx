/**
 * Main application component
 */

import React, { useState } from 'react';
import { Task, TaskFormData } from './types';
import { useTasks } from './hooks/useTasks';
import { TaskForm } from './components/TaskForm';
import { TaskList } from './components/TaskList';
import './App.css';

const App: React.FC = () => {
  const {
    tasks,
    loading,
    createTask,
    updateTask,
    deleteTask,
    changeTaskStatus,
    getFilteredTasks
  } = useTasks();

  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  /**
   * Handles task creation
   */
  const handleCreateTask = (formData: TaskFormData): void => {
    createTask(formData);
    setShowForm(false);
  };

  /**
   * Handles task editing
   */
  const handleEditTask = (task: Task): void => {
    setEditingTask(task);
    setShowForm(true);
  };

  /**
   * Handles task update
   */
  const handleUpdateTask = (formData: TaskFormData): void => {
    if (editingTask) {
      updateTask(editingTask.id, {
        title: formData.title,
        description: formData.description,
        priority: formData.priority,
        dueDate: formData.dueDate ? new Date(formData.dueDate) : undefined
      });
      setShowForm(false);
      setEditingTask(null);
    }
  };

  /**
   * Handles form cancellation
   */
  const handleFormCancel = (): void => {
    setShowForm(false);
    setEditingTask(null);
  };

  /**
   * Gets initial form data for editing
   */
  const getInitialFormData = (): Partial<TaskFormData> | undefined => {
    if (!editingTask) return undefined;
    
    return {
      title: editingTask.title,
      description: editingTask.description,
      priority: editingTask.priority,
      dueDate: editingTask.dueDate?.toISOString().slice(0, 16) || ''
    };
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">Task Manager</h1>
        <button
          onClick={() => setShowForm(true)}
          className="btn btn-primary"
          disabled={loading}
        >
          + Create Task
        </button>
      </header>

      <main className="app-main">
        <TaskList
          tasks={tasks}
          onStatusChange={changeTaskStatus}
          onEdit={handleEditTask}
          onDelete={deleteTask}
        />
      </main>

      {showForm && (
        <TaskForm
          onSubmit={editingTask ? handleUpdateTask : handleCreateTask}
          onCancel={handleFormCancel}
          initialData={getInitialFormData()}
          isEditing={!!editingTask}
        />
      )}

      {loading && (
        <div className="loading-overlay">
          <div className="loading-spinner"></div>
        </div>
      )}
    </div>
  );
};

export default App;