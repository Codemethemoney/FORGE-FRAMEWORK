import React, { useCallback } from 'react';
import { useTodoContext } from '../context/TodoContext';
import { formatDate } from '../utils/dateUtils';
import type { Todo } from '../types';
import './TodoItem.css';

interface TodoItemProps {
  todo: Todo;
}

/**
 * Individual todo item component
 */
export const TodoItem: React.FC<TodoItemProps> = ({ todo }) => {
  const { dispatch } = useTodoContext();

  // Toggle todo completion status
  const handleToggle = useCallback(() => {
    dispatch({
      type: 'TOGGLE_TODO',
      payload: { id: todo.id }
    });
  }, [dispatch, todo.id]);

  // Delete todo
  const handleDelete = useCallback(() => {
    dispatch({
      type: 'DELETE_TODO',
      payload: { id: todo.id }
    });
  }, [dispatch, todo.id]);

  return (
    <div className={`todo-item ${todo.completed ? 'todo-item--completed' : ''}`}>
      <div className="todo-item__content">
        <label className="todo-checkbox">
          <input
            type="checkbox"
            checked={todo.completed}
            onChange={handleToggle}
            className="todo-checkbox__input"
          />
          <span className="todo-checkbox__checkmark"></span>
        </label>

        <div className="todo-item__details">
          <h3 className="todo-item__title">{todo.title}</h3>
          <div className="todo-item__meta">
            <span className={`todo-priority todo-priority--${todo.priority}`}>
              {todo.priority}
            </span>
            <span className="todo-date">
              Created {formatDate(todo.createdAt)}
            </span>
          </div>
        </div>
      </div>

      <button
        className="todo-item__delete"
        onClick={handleDelete}
        aria-label="Delete todo"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M6.5 1h3a.5.5 0 0 1 .5.5v1H6v-1a.5.5 0 0 1 .5-.5ZM11 2.5v-1A1.5 1.5 0 0 0 9.5 0h-3A1.5 1.5 0 0 0 5 1.5v1H2.506a.58.58 0 0 0-.01 1.152l.557 10.032c.05.903.626 1.316 1.447 1.316h6c.821 0 1.397-.413 1.447-1.316l.557-10.032a.58.58 0 0 0-.01-1.152H11Z"/>
        </svg>
      </button>
    </div>
  );
};