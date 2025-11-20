import React from 'react';
import type { Todo } from '../types/todo';
import { TodoItem } from './TodoItem';

interface TodoListProps {
  readonly todos: readonly Todo[];
  readonly onToggleTodo: (id: string) => void;
  readonly onDeleteTodo: (id: string) => void;
  readonly onUpdateTodo: (id: string, text: string) => void;
}

/**
 * Container component for rendering the list of todos
 */
export const TodoList: React.FC<TodoListProps> = ({
  todos,
  onToggleTodo,
  onDeleteTodo,
  onUpdateTodo,
}) => {
  if (todos.length === 0) {
    return (
      <div className="todo-list--empty">
        <p className="todo-list__empty-message">No todos yet. Add one above!</p>
      </div>
    );
  }

  return (
    <ul className="todo-list" role="list">
      {todos.map(todo => (
        <TodoItem
          key={todo.id}
          todo={todo}
          onToggle={onToggleTodo}
          onDelete={onDeleteTodo}
          onUpdate={onUpdateTodo}
        />
      ))}
    </ul>
  );
};