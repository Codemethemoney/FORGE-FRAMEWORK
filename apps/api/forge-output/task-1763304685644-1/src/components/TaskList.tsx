import React from 'react';
import { TaskItem } from './TaskItem';
import { Task } from '../types';
import './TaskList.css';

interface TaskListProps {
  /** Array of tasks to display */
  tasks: Task[];
  /** Callback for toggling task completion */
  onToggleTask: (id: string) => void;
  /** Callback for deleting a task */
  onDeleteTask: (id: string) => void;
  /** Callback for updating task details */
  onUpdateTask: (id: string, updates: Partial<Task>) => void;
}

/**
 * List component for displaying tasks
 * Implements pure functional component pattern
 */
export const TaskList: React.FC<TaskListProps> = ({
  tasks,
  onToggleTask,
  onDeleteTask,
  onUpdateTask
}) => {
  if (tasks.length === 0) {
    return (
      <div className="task-list task-list--empty">
        <div className="task-list__empty-state">
          <h3>No tasks found</h3>
          <p>Add a new task or adjust your filters</p>
        </div>
      </div>
    );
  }

  return (
    <div className="task-list">
      <h2 className="task-list__title">
        Tasks ({tasks.length})
      </h2>
      
      <div className="task-list__items">
        {tasks.map(task => (
          <TaskItem
            key={task.id}
            task={task}
            onToggle={() => onToggleTask(task.id)}
            onDelete={() => onDeleteTask(task.id)}
            onUpdate={(updates) => onUpdateTask(task.id, updates)}
          />
        ))}
      </div>
    </div>
  );
};