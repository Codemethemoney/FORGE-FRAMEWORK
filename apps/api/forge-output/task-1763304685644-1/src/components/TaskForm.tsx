import React, { useState, useCallback } from 'react';
import './TaskForm.css';

interface TaskFormProps {
  /** Callback function to handle adding a new task */
  onAddTask: (title: string, description: string) => void;
}

/**
 * Form component for creating new tasks
 * Implements controlled components pattern with functional approach
 */
export const TaskForm: React.FC<TaskFormProps> = ({ onAddTask }) => {
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  /**
   * Handles form submission with validation
   * Resets form state after successful submission
   */
  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim()) return;

    onAddTask(title.trim(), description.trim());
    setTitle('');
    setDescription('');
    setIsExpanded(false);
  }, [title, description, onAddTask]);

  /**
   * Handles form expansion/collapse
   */
  const toggleExpanded = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  return (
    <div className="task-form">
      <div className="task-form__header" onClick={toggleExpanded}>
        <h3 className="task-form__title">Add New Task</h3>
        <span className={`task-form__toggle ${isExpanded ? 'expanded' : ''}`}>
          ▼
        </span>
      </div>

      {isExpanded && (
        <form className="task-form__form" onSubmit={handleSubmit}>
          <div className="task-form__field">
            <label htmlFor="task-title" className="task-form__label">
              Task Title *
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter task title..."
              className="task-form__input"
              required
            />
          </div>

          <div className="task-form__field">
            <label htmlFor="task-description" className="task-form__label">
              Description
            </label>
            <textarea
              id="task-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter task description..."
              className="task-form__textarea"
              rows={3}
            />
          </div>

          <button type="submit" className="task-form__submit" disabled={!title.trim()}>
            Add Task
          </button>
        </form>
      )}
    </div>
  );
};