import React from 'react';
import { TodoItem } from './TodoItem';
import { Todo } from '../types';
import './TodoList.css';

interface TodoListProps {
  /** Array of todo items to display */
  todos: Todo[];
  /** Callback for toggling todo completion */
  onToggleTodo: (id: string) => void;
  /** Callback for deleting a todo */
  onDeleteTodo: (id: string) => void;
}

/**
 * List component that renders all todo items
 * Handles empty state and provides accessibility features
 */
export const TodoList: React.FC<TodoListProps> = ({ 
  todos, 
  onToggleTodo, 
  onDeleteTodo 
}) => {
  if (todos.length === 0) {
    return (
      <div className="todo-list-empty" role="status" aria-live="polite">
        <div className="empty-state">
          <div className="empty-icon">📝</div>
          <h3 className="empty-title">No tasks yet</h3>
          <p className="empty-description">
            Add your first task above to get started!
          </p>
        </div>
      </div>
    );
  }

  return (
    <ul className="todo-list" role="list" aria-label="Todo items">
      {todos.map((todo) => (
        <TodoItem
          key={todo.id}
          todo={todo}
          onToggle={onToggleTodo}
          onDelete={onDeleteTodo}
        />
      ))}
    </ul>
  );
};