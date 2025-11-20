import React from 'react';
import TodoItem from './TodoItem';
import { Todo, TodoFilter } from './types';
import { filterTodos, getTodoStats } from './utils';

interface TodoListProps {
  todos: Todo[];
  filter: TodoFilter;
  onToggleTodo: (id: string) => void;
  onUpdateTodo: (id: string, text: string) => void;
  onDeleteTodo: (id: string) => void;
  onFilterChange: (filter: TodoFilter) => void;
  onClearCompleted: () => void;
}

/**
 * TodoList component for displaying the list of todos with filtering and actions
 */
const TodoList: React.FC<TodoListProps> = ({
  todos,
  filter,
  onToggleTodo,
  onUpdateTodo,
  onDeleteTodo,
  onFilterChange,
  onClearCompleted
}) => {
  // Filter todos based on current filter
  const filteredTodos = filterTodos(todos, filter);
  const stats = getTodoStats(todos);

  /**
   * Renders filter buttons with active state
   */
  const renderFilterButtons = () => {
    const filters: { key: TodoFilter; label: string }[] = [
      { key: 'all', label: 'All' },
      { key: 'active', label: 'Active' },
      { key: 'completed', label: 'Completed' }
    ];

    return (
      <div className="todo-filters" role="tablist" aria-label="Todo filters">
        {filters.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => onFilterChange(key)}
            className={`filter-btn ${filter === key ? 'active' : ''}`}
            role="tab"
            aria-selected={filter === key}
            aria-label={`Show ${label.toLowerCase()} todos`}
          >
            {label}
          </button>
        ))}
      </div>
    );
  };

  /**
   * Renders the todo statistics
   */
  const renderStats = () => (
    <div className="todo-stats" aria-live="polite">
      <span className="stats-item">
        Total: <strong>{stats.total}</strong>
      </span>
      <span className="stats-item">
        Active: <strong>{stats.active}</strong>
      </span>
      <span className="stats-item">
        Completed: <strong>{stats.completed}</strong>
      </span>
      {stats.total > 0 && (
        <span className="stats-item">
          Progress: <strong>{stats.completionRate}%</strong>
        </span>
      )}
    </div>
  );

  // Show message when no todos match the current filter
  if (filteredTodos.length === 0) {
    const emptyMessage = todos.length === 0 
      ? "No todos yet. Add one above to get started!" 
      : `No ${filter === 'all' ? '' : filter + ' '}todos found.`;

    return (
      <div className="todo-list-container">
        {renderFilterButtons()}
        <div className="empty-state" role="status" aria-live="polite">
          <p>{emptyMessage}</p>
        </div>
        {todos.length > 0 && renderStats()}
      </div>
    );
  }

  return (
    <div className="todo-list-container">
      {/* Filter buttons */}
      {renderFilterButtons()}

      {/* Todo list */}
      <ul 
        className="todo-list" 
        role="list" 
        aria-label={`${filteredTodos.length} ${filter === 'all' ? '' : filter + ' '}todos`}
      >
        {filteredTodos.map(todo => (
          <TodoItem
            key={todo.id}
            todo={todo}
            onToggle={onToggleTodo}
            onUpdate={onUpdateTodo}
            onDelete={onDeleteTodo}
          />
        ))}
      </ul>

      {/* Footer with stats and actions */}
      <div className="todo-list-footer">
        {renderStats()}
        
        {/* Clear completed button */}
        {stats.completed > 0 && (
          <button
            onClick={onClearCompleted}
            className="clear-completed-btn"
            aria-label={`Clear ${stats.completed} completed todos`}
          >
            Clear Completed ({stats.completed})
          </button>
        )}
      </div>
    </div>
  );
};

export default TodoList;