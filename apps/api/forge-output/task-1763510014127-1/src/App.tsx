/**
 * Main application component
 */

import React, { useState } from 'react';
import { useTasks } from './hooks/useTasks';
import { getTaskStats } from './utils/taskUtils';
import { TaskCard } from './components/TaskCard';
import { TaskForm } from './components/TaskForm';
import { TaskFiltersComponent } from './components/TaskFilters';
import { TaskStats } from './components/TaskStats';
import { Modal } from './components/Modal';
import { Task, TaskFormData } from './types';
import './App.css';

const App: React.FC = () => {
  const {
    tasks,
    filteredTasks,
    filters,
    createTask,
    updateTask,
    deleteTask,
    updateTaskStatus,
    updateFilters,
    clearFilters,
  } = useTasks();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | undefined>();

  const stats = getTaskStats(tasks);

  const handleCreateTask = (): void => {
    setEditingTask(undefined);
    setIsModalOpen(true);
  };

  const handleEditTask = (task: Task): void => {
    setEditingTask(task);
    setIsModalOpen(true);
  };

  const handleFormSubmit = (formData: TaskFormData): void => {
    if (editingTask) {
      // Update existing task
      updateTask(editingTask.id, {
        title: formData.title,
        description: formData.description,
        priority: formData.priority,
        tags: formData.tags,
        dueDate: formData.dueDate ? new Date(formData.dueDate) : undefined,
      });
    } else {
      // Create new task
      createTask(formData);
    }

    setIsModalOpen(false);
    setEditingTask(undefined);
  };

  const handleModalClose = (): void => {
    setIsModalOpen(false);
    setEditingTask(undefined);
  };

  const handleDeleteTask = (taskId: string): void => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      deleteTask(taskId);
    }
  };

  return (
    <div className="app">
      <header className="app__header">
        <h1 className="app__title">Task Management Dashboard</h1>
        <button
          className="app__create-btn"
          onClick={handleCreateTask}
        >
          + Create Task
        </button>
      </header>

      <main className="app__main">
        <section className="app__stats">
          <TaskStats {...stats} />
        </section>

        <section className="app__filters">
          <TaskFiltersComponent
            filters={filters}
            onFiltersChange={updateFilters}
            onClearFilters={clearFilters}
          />
        </section>

        <section className="app__tasks">
          {filteredTasks.length === 0 ? (
            <div className="app__empty-state">
              {tasks.length === 0 ? (
                <p>No tasks yet. Create your first task to get started!</p>
              ) : (
                <p>No tasks match your current filters.</p>
              )}
            </div>
          ) : (
            <div className="app__task-grid">
              {filteredTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onStatusChange={updateTaskStatus}
                  onEdit={handleEditTask}
                  onDelete={handleDeleteTask}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <Modal isOpen={isModalOpen} onClose={handleModalClose}>
        <TaskForm
          task={editingTask}
          onSubmit={handleFormSubmit}
          onCancel={handleModalClose}
        />
      </Modal>
    </div>
  );
};

export default App;