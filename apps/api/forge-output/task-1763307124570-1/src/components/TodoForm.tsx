import React, { useState, useCallback } from 'react';
import { useTodoContext } from '../context/TodoContext';
import { validateTodoInput } from '../utils/validation';
import type { TodoPriority } from '../types';
import './TodoForm.css';

/**
 * Form component for creating new todos
 */
export const TodoForm: React.FC = () => {
  const { dispatch } = useTodoContext();
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TodoPriority>('medium');
  const [error, setError] = useState<string>('');

  // Handle form submission
  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    
    const validation = validateTodoInput(title);
    if (!validation.isValid) {
      setError(validation.error || 'Invalid input');
      return;
    }

    dispatch({
      type: 'ADD_TODO',
      payload: { title: title.trim(), priority }
    });

    // Reset form
    setTitle('');
    setPriority('medium');
    setError('');
  }, [title, priority, dispatch]);

  // Handle input changes with validation
  const handleTitleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setTitle(value);
    
    // Clear error when user starts typing
    if (error && value.trim()) {
      setError('');
    }
  }, [error]);

  return (
    <form className="todo-form" onSubmit={handleSubmit}>
      <div className="form-group">
        <input
          type="text"
          className={`form-input ${error ? 'form-input--error' : ''}`}
          placeholder="What needs to be done?"
          value={title}
          onChange={handleTitleChange}
          maxLength={200}
        />
        {error && <span className="form-error">{error}</span>}
      </div>

      <div className="form-group">
        <select
          className="form-select"
          value={priority}
          onChange={(e) => setPriority(e.target.value as TodoPriority)}
        >
          <option value="low">Low Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="high">High Priority</option>
        </select>
      </div>

      <button 
        type="submit" 
        className="form-submit"
        disabled={!title.trim()}
      >
        Add Todo
      </button>
    </form>
  );
};