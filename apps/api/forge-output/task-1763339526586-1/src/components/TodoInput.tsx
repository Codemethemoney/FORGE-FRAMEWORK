import React, { useState, useCallback } from 'react';
import type { TodoInput as TodoInputType } from '../types/todo';
import { isValidTodoInput } from '../utils/todo.utils';

interface TodoInputProps {
  readonly onAddTodo: (input: TodoInputType) => void;
  readonly disabled?: boolean;
}

/**
 * Input component for adding new todos
 */
export const TodoInput: React.FC<TodoInputProps> = ({ onAddTodo, disabled = false }) => {
  const [inputValue, setInputValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback((event: React.FormEvent) => {
    event.preventDefault();
    
    if (!isValidTodoInput(inputValue)) {
      setError('Please enter a valid todo (1-500 characters)');
      return;
    }

    onAddTodo({ text: inputValue });
    setInputValue('');
    setError(null);
  }, [inputValue, onAddTodo]);

  const handleInputChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setInputValue(value);
    
    if (error && isValidTodoInput(value)) {
      setError(null);
    }
  }, [error]);

  return (
    <form className="todo-input-form" onSubmit={handleSubmit}>
      <div className="todo-input-container">
        <input
          type="text"
          className={`todo-input ${error ? 'todo-input--error' : ''}`}
          placeholder="What needs to be done?"
          value={inputValue}
          onChange={handleInputChange}
          disabled={disabled}
          maxLength={500}
          aria-label="Add new todo"
          aria-invalid={!!error}
          aria-describedby={error ? 'todo-input-error' : undefined}
        />
        <button
          type="submit"
          className="todo-input-submit"
          disabled={disabled || !inputValue.trim()}
          aria-label="Add todo"
        >
          Add
        </button>
      </div>
      {error && (
        <div id="todo-input-error" className="todo-input-error" role="alert">
          {error}
        </div>
      )}
    </form>
  );
};