/**
 * Form component for creating and editing tasks
 */

import React, { useState, useEffect } from 'react';
import { Task, TaskFormData, TaskPriority } from '../types';

interface TaskFormProps {
  task?: Task;
  onSubmit: (formData: TaskFormData) => void;
  onCancel: () => void;
}

export const TaskForm: React.FC<TaskFormProps> = ({
  task,
  onSubmit,
  onCancel,
}) => {
  const [formData, setFormData] = useState<TaskFormData>({
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
    tags: [],
  });
  const [tagInput, setTagInput] = useState('');

  // Populate form when editing existing task
  useEffect(() => {
    if (task) {
      setFormData({
        title: task.title,
        description: task.description,
        priority: task.priority,
        dueDate: task.dueDate ? task.dueDate.toISOString().split('T')[0] : '',
        tags: [...task.tags],
      });
    }
  }, [task]);

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    
    if (!formData.title.trim()) {
      alert('Please enter a task title');
      return;
    }

    onSubmit(formData);
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ): void => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const addTag = (): void => {
    const tag = tagInput.trim();
    if (tag && !formData.tags.includes(tag)) {
      setFormData((prev) => ({ ...prev, tags: [...prev.tags, tag] }));
      setTagInput('');
    }
  };

  const removeTag = (tagToRemove: string): void => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags.filter((tag) => tag !== tagToRemove),
    }));
  };

  const handleTagInputKeyPress = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addTag();
    }
  };

  return (
    <form className="task-form" onSubmit={handleSubmit}>
      <h2 className="task-form__title">
        {task ? 'Edit Task' : 'Create New Task'}
      </h2>

      <div className="task-form__field">
        <label htmlFor="title" className="task-form__label">
          Title *
        </label>
        <input
          id="title"
          name="title"
          type="text"
          className="task-form__input"
          value={formData.title}
          onChange={handleInputChange}
          placeholder="Enter task title..."
          required
        />
      </div>

      <div className="task-form__field">
        <label htmlFor="description" className="task-form__label">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          className="task-form__textarea"
          value={formData.description}
          onChange={handleInputChange}
          placeholder="Enter task description..."
          rows={4}
        />
      </div>

      <div className="task-form__row">
        <div className="task-form__field">
          <label htmlFor="priority" className="task-form__label">
            Priority
          </label>
          <select
            id="priority"
            name="priority"
            className="task-form__select"
            value={formData.priority}
            onChange={handleInputChange}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>

        <div className="task-form__field">
          <label htmlFor="dueDate" className="task-form__label">
            Due Date
          </label>
          <input
            id="dueDate"
            name="dueDate"
            type="date"
            className="task-form__input"
            value={formData.dueDate}
            onChange={handleInputChange}
          />
        </div>
      </div>

      <div className="task-form__field">
        <label htmlFor="tags" className="task-form__label">
          Tags
        </label>
        <div className="task-form__tag-input">
          <input
            id="tags"
            type="text"
            className="task-form__input"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyPress={handleTagInputKeyPress}
            placeholder="Add a tag..."
          />
          <button
            type="button"
            className="task-form__add-tag-btn"
            onClick={addTag}
          >
            Add
          </button>
        </div>
        
        {formData.tags.length > 0 && (
          <div className="task-form__tags">
            {formData.tags.map((tag) => (
              <span key={tag} className="task-form__tag">
                {tag}
                <button
                  type="button"
                  className="task-form__tag-remove"
                  onClick={() => removeTag(tag)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="task-form__actions">
        <button
          type="button"
          className="task-form__btn task-form__btn--cancel"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="task-form__btn task-form__btn--submit"
        >
          {task ? 'Update Task' : 'Create Task'}
        </button>
      </div>
    </form>
  );
};