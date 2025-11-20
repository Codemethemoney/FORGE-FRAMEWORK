import React from 'react';
import { TodoItem } from './TodoItem';
import type { Todo } from '../types';
import './TodoList.css';

interface TodoListProps {
  todos: Todo[];
}

/**
 * Component that renders a list of todos
 */
export const TodoList: React.FC<TodoListProps> = ({ todos }) => {
  if (todos.length === 0) {
    return (
      <div className="todo-list-empty">
        <p className="empty-message">No todos found</p>
        <p className="empty-subtitle">Create your first todo to get started!</p>
      </div>
    );
  }

  return (
    <div className="todo-list">
      {todos.map((todo) => (
        <TodoItem key={todo.id} todo={todo} />
      ))}
    </div>
  );
};