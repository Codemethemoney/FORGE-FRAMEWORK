import React, { useState, useCallback, useMemo } from 'react';
import { TaskList } from './components/TaskList';
import { TaskForm } from './components/TaskForm';
import { TaskFilter } from './components/TaskFilter';
import { TaskStats } from './components/TaskStats';
import { Task, TaskStatus, FilterType } from './types';
import { 
  createTask, 
  updateTask, 
  deleteTask, 
  filterTasks, 
  getTaskStats 
} from './utils/taskUtils';
import './App.css';

/**
 * Main application component for the Task Management Dashboard
 * Implements functional programming principles with hooks and pure functions
 */
const App: React.FC = () => {
  // State management using functional approach
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  /**
   * Handler for adding a new task
   * Uses functional composition to create and add task
   */
  const handleAddTask = useCallback((title: string, description: string) => {
    const newTask = createTask(title, description);
    setTasks(prevTasks => [...prevTasks, newTask]);
  }, []);

  /**
   * Handler for toggling task completion status
   * Uses immutable update pattern
   */
  const handleToggleTask = useCallback((id: string) => {
    setTasks(prevTasks => 
      prevTasks.map(task => 
        task.id === id 
          ? updateTask(task, { status: task.status === 'completed' ? 'pending' : 'completed' })
          : task
      )
    );
  }, []);

  /**
   * Handler for deleting a task
   * Uses functional filtering approach
   */
  const handleDeleteTask = useCallback((id: string) => {
    setTasks(prevTasks => deleteTask(prevTasks, id));
  }, []);

  /**
   * Handler for updating task details
   * Implements immutable update pattern
   */
  const handleUpdateTask = useCallback((id: string, updates: Partial<Task>) => {
    setTasks(prevTasks => 
      prevTasks.map(task => 
        task.id === id ? updateTask(task, updates) : task
      )
    );
  }, []);

  // Memoized filtered tasks to prevent unnecessary recalculations
  const filteredTasks = useMemo(() => 
    filterTasks(tasks, filter, searchTerm), 
    [tasks, filter, searchTerm]
  );

  // Memoized task statistics
  const taskStats = useMemo(() => 
    getTaskStats(tasks), 
    [tasks]
  );

  return (
    <div className="app">
      <div className="app__container">
        <header className="app__header">
          <h1 className="app__title">Task Management Dashboard</h1>
          <p className="app__subtitle">Organize your tasks efficiently</p>
        </header>

        <div className="app__content">
          <div className="app__sidebar">
            <TaskForm onAddTask={handleAddTask} />
            <TaskStats stats={taskStats} />
          </div>

          <div className="app__main">
            <TaskFilter 
              currentFilter={filter}
              searchTerm={searchTerm}
              onFilterChange={setFilter}
              onSearchChange={setSearchTerm}
            />
            
            <TaskList 
              tasks={filteredTasks}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
              onUpdateTask={handleUpdateTask}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;