import { generateId } from '../utils/todoUtils';
import type { TodoState, TodoAction } from '../types';

/**
 * Initial state for todo reducer
 */
export const initialState: TodoState = {
  todos: [],
  filter: 'all',
};

/**
 * Todo reducer function for state management
 */
export const todoReducer = (state: TodoState, action: TodoAction): TodoState => {
  switch (action.type) {
    case 'ADD_TODO':
      return {
        ...state,
        todos: [
          ...state.todos,
          {
            id: generateId(),
            title: action.payload.title,
            priority: action.payload.priority,
            completed: false,
            createdAt: new Date(),
          },
        ],
      };

    case 'TOGGLE_TODO':
      return {
        ...state,
        todos: state.todos.map((todo) =>
          todo.id === action.payload.id
            ? { ...todo, completed: !todo.completed }
            : todo
        ),
      };

    case 'DELETE_TODO':
      return {
        ...state,
        todos: state.todos.filter((todo) => todo.id !== action.payload.id),
      };

    case 'SET_FILTER':
      return {
        ...state,
        filter: action.payload.filter,
      };

    default:
      return state;
  }
};