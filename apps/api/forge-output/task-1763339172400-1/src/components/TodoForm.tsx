import React, { useState, useCallback } from 'react';
import { validateTodoText } from '../utils/validation';
import './TodoForm.css';

interface TodoFormProps {
  /** Callback function called when a new todo is added */
  onAddTodo: (text: string) => void;
}

/**
 * Form component for adding new todo items
 * Handles input validation and form submission
 */
export const TodoForm: React.FC<TodoFormProps> = ({ onAddTodo }) => {
  const [inputValue, setInputValue] = useState<string>('');
  const [error, setError] = useState<string>('');

  /**
   * Handle form submission
   * Validates input and calls onAddTodo if valid
   */
  const handleSubmit = useCallback((e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    
    const validation = validateTodoText(inputValue);
    
    if (!validation.isValid) {
      setError(validation.error || 'Invalid input');
      return;
    }

    onAddTodo(inputValue.trim());
    setInputValue('');
    setError('');
  }, [inputValue, onAddTodo]);

  /**
   * Handle input change with validation
   */
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>): void => {
    const value = e.target.value;
    setInputValue(value);
    
    // Clear error when user starts typing
    if (error && value.trim()) {
      setError('');
    }
  }, [error]);

  return (
    <form className="todo-form" onSubmit={handleSubmit} noValidate>
      <div className="form-group">
        <div className="input-container">
          <input
            type="text"
            className={`todo-input ${error ? 'input-error' : ''}`}
            placeholder="What needs to be done?"
            value={inputValue}
            onChange={handleInputChange}
            maxLength={200}
            aria-label="New todo text"
            aria-describedby={error ? 'todo-error' : undefined}
          />
          <button
            type="submit"
            className="btn btn-primary add-btn"
            disabled={!inputValue.trim()}
            aria-label="Add new todo"
          >
            <span className="add-icon">+</span>
            Add
          </button>
        </div>
        
        {error && (
          <div id="todo-error" className="error-message" role="alert">
            {error}
          </div>
        )}
      </div>
    </form>
  );
};