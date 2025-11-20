```typescript
// FILE: __tests__/types/todo.test.ts
import type { Todo, TodoInput, FilterType, TodoState, TodoActions } from '../../src/types/todo';

describe('Todo Types', () => {
  describe('Todo interface', () => {
    it('should have all required properties with correct types', () => {
      const todo: Todo = {
        id: 'test-id',
        text: 'Test todo',
        completed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(typeof todo.id).toBe('string');
      expect(typeof todo.text).toBe('string');
      expect(typeof todo.completed).toBe('boolean');
      expect(todo.createdAt).toBeInstanceOf(Date);
      expect(todo.updatedAt).toBeInstanceOf(Date);
    });

    it('should have readonly properties', () => {
      const todo: Todo = {
        id: 'test-id',
        text: 'Test todo',
        completed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // TypeScript compilation will fail if these properties are not readonly
      expect(() => {
        // @ts-expect-error - Should be readonly
        todo.id = 'new-id';
      }).toBeDefined();
    });
  });

  describe('TodoInput type', () => {
    it('should only contain text property', () => {
      const input: TodoInput = { text: 'Test input' };
      
      expect(input).toHaveProperty('text');
      expect(typeof input.text).toBe('string');
      expect(Object.keys(input)).toHaveLength(1);
    });
  });

  describe('FilterType', () => {
    it('should accept valid filter values', () => {
      const filters: FilterType[] = ['all', 'active', 'completed'];
      
      filters.forEach(filter => {
        expect(['all', 'active', 'completed']).toContain(filter);
      });
    });
  });

  describe('TodoState interface', () => {
    it('should have todos array and filter property', () => {
      const state: TodoState = {
        todos: [],
        filter: 'all',
      };

      expect(Array.isArray(state.todos)).toBe(true);
      expect(['all', 'active', 'completed']).toContain(state.filter);
    });
  });

  describe('TodoActions interface', () => {
    it('should have all required action methods', () => {
      const mockActions: TodoActions = {
        addTodo: jest.fn(),
        toggleTodo: jest.fn(),
        deleteTodo: jest.fn(),
        updateTodo: jest.fn(),
        setFilter: jest.fn(),
        clearCompleted: jest.fn(),
      };

      expect(typeof mockActions.addTodo).toBe('function');
      expect(typeof mockActions.toggleTodo).toBe('function');
      expect(typeof mockActions.deleteTodo).toBe('function');
      expect(typeof mockActions.updateTodo).toBe('function');
      expect(typeof mockActions.setFilter).toBe('function');
      expect(typeof mockActions.clearCompleted).toBe('function');
    });
  });
});

// FILE: __tests__/utils/todo.utils.test.ts
import {
  generateId,
  createTodo,
  toggleTodoCompletion,
  updateTodoText,
  filterTodos,
  getTodoStats,
  isValidTodoInput,
} from '../../src/utils/todo.utils';
import type { Todo, TodoInput, FilterType } from '../../src/types/todo';

describe('Todo Utils', () => {
  const mockDate = new Date('2023-01-01T00:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Date, 'now').mockReturnValue(mockDate.getTime());
    jest.spyOn(Math, 'random').mockReturnValue(0.123456789);
    global.Date = jest.fn(() => mockDate) as any;
    global.Date.now = jest.fn(() => mockDate.getTime());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('generateId', () => {
    it('should generate unique IDs with correct format', () => {
      const id1 = generateId();
      const id2 = generateId();

      expect(id1).toMatch(/^todo-\d+-[a-z0-9]{9}$/);
      expect(id2).toMatch(/^todo-\d+-[a-z0-9]{9}$/);
      expect(id1).not.toBe(id2);
    });

    it('should include timestamp in ID', () => {
      const id = generateId();
      
      expect(id).toContain(mockDate.getTime().toString());
    });

    it('should generate different IDs on subsequent calls', () => {
      jest.spyOn(Math, 'random')
        .mockReturnValueOnce(0.123456789)
        .mockReturnValueOnce(0.987654321);

      const id1 = generateId();
      const id2 = generateId();

      expect(id1).not.toBe(id2);
    });
  });

  describe('createTodo', () => {
    it('should create todo with all required properties', () => {
      const input: TodoInput = { text: 'Test todo' };
      const todo = createTodo(input);

      expect(todo).toEqual({
        id: expect.stringMatching(/^todo-\d+-[a-z0-9]{9}$/),
        text: 'Test todo',
        completed: false,
        createdAt: mockDate,
        updatedAt: mockDate,
      });
    });

    it('should trim whitespace from input text', () => {
      const input: TodoInput = { text: '  Test todo  ' };
      const todo = createTodo(input);

      expect(todo.text).toBe('Test todo');
    });

    it('should set completed to false by default', () => {
      const input: TodoInput = { text: 'Test todo' };
      const todo = createTodo(input);

      expect(todo.completed).toBe(false);
    });

    it('should set createdAt and updatedAt to same time', () => {
      const input: TodoInput = { text: 'Test todo' };
      const todo = createTodo(input);

      expect(todo.createdAt).toEqual(todo.updatedAt);
      expect(todo.createdAt).toEqual(mockDate);
    });

    it('should handle empty string after trimming', () => {
      const input: TodoInput = { text: '   ' };
      const todo = createTodo(input);

      expect(todo.text).toBe('');
    });
  });

  describe('toggleTodoCompletion', () => {
    const baseTodo: Todo = {
      id: 'test-id',
      text: 'Test todo',
      completed: false,
      createdAt: new Date('2022-01-01'),
      updatedAt: new Date('2022-01-01'),
    };

    it('should toggle completed from false to true', () => {
      const result = toggleTodoCompletion(baseTodo);

      expect(result.completed).toBe(true);
      expect(result.updatedAt).toEqual(mockDate);
    });

    it('should toggle completed from true to false', () => {
      const completedTodo = { ...baseTodo, completed: true };
      const result = toggleTodoCompletion(completedTodo);

      expect(result.completed).toBe(false);
      expect(result.updatedAt).toEqual(mockDate);
    });

    it('should preserve other properties', () => {
      const result = toggleTodoCompletion(baseTodo);

      expect(result.id).toBe(baseTodo.id);
      expect(result.text).toBe(baseTodo.text);
      expect(result.createdAt).toBe(baseTodo.createdAt);
    });

    it('should update updatedAt timestamp', () => {
      const result = toggleTodoCompletion(baseTodo);

      expect(result.updatedAt).toEqual(mockDate);
      expect(result.updatedAt).not.toEqual(baseTodo.updatedAt);
    });

    it('should not mutate original todo', () => {
      const originalCompleted = baseTodo.completed;
      toggleTodoCompletion(baseTodo);

      expect(baseTodo.completed).toBe(originalCompleted);
    });
  });

  describe('updateTodoText', () => {
    const baseTodo: Todo = {
      id: 'test-id',
      text: 'Original text',
      completed: false,
      createdAt: new Date('2022-01-01'),
      updatedAt: new Date('2022-01-01'),
    };

    it('should update text and timestamp', () => {
      const result = updateTodoText(baseTodo, 'Updated text');

      expect(result.text).toBe('Updated text');
      expect(result.updatedAt).toEqual(mockDate);
    });

    it('should trim whitespace from new text', () => {
      const result = updateTodoText(baseTodo, '  Updated text  ');

      expect(result.text).toBe('Updated text');
    });

    it('should preserve other properties', () => {
      const result = updateTodoText(baseTodo, 'Updated text');

      expect(result.id).toBe(baseTodo.id);
      expect(result.completed).toBe(baseTodo.completed);
      expect(result.createdAt).toBe(baseTodo.createdAt);
    });

    it('should handle empty string after trimming', () => {
      const result = updateTodoText(baseTodo, '   ');

      expect(result.text).toBe('');
    });

    it('should not mutate original todo', () => {
      const originalText = baseTodo.text;
      updateTodoText(baseTodo, 'Updated text');

      expect(baseTodo.text).toBe(originalText);
    });
  });

  describe('filterTodos', () => {
    const mockTodos: Todo[] = [
      {
        id: '1',
        text: 'Active todo 1',
        completed: false,
        createdAt: mockDate,
        updatedAt: mockDate,
      },
      {
        id: '2',
        text: 'Completed todo 1',
        completed: true,
        createdAt: mockDate,
        updatedAt: mockDate,
      },
      {
        id: '3',
        text: 'Active todo 2',
        completed: false,
        createdAt: mockDate,
        updatedAt: mockDate,
      },
    ];

    it('should return all todos for "all" filter', () => {
      const result = filterTodos(mockTodos, 'all');

      expect(result).toHaveLength(3);
      expect(result).toEqual(mockTodos);
    });

    it('should return only active todos for "active" filter', () => {
      const result = filterTodos(mockTodos, 'active');

      expect(result).toHaveLength(2);
      expect(result.every(todo => !todo.completed)).toBe(true);
      expect(result.map(todo => todo.id)).toEqual(['1', '3']);
    });

    it('should return only completed todos for "completed" filter', () => {
      const result = filterTodos(mockTodos, 'completed');

      expect(result).toHaveLength(1);
      expect(result.every(todo => todo.completed)).toBe(true);
      expect(result[0].id).toBe('2');
    });

    it('should handle empty todos array', () => {
      const result = filterTodos([], 'all');

      expect(result).toEqual([]);
    });

    it('should handle unknown filter type by returning all todos', () => {
      const result = filterTodos(mockTodos, 'unknown' as FilterType);

      expect(result).toEqual(mockTodos);
    });

    it('should return empty array when no todos match filter', () => {
      const allCompletedTodos = mockTodos.map(todo => ({ ...todo, completed: true }));
      const result = filterTodos(allCompletedTodos, 'active');

      expect(result).toEqual([]);
    });

    it('should not mutate original todos array', () => {
      const originalLength = mockTodos.length;
      filterTodos(mockTodos, 'active');

      expect(mockTodos).toHaveLength(originalLength);
    });
  });

  describe('getTodoStats', () => {
    it('should return correct stats for mixed todos', () => {
      const mockTodos: Todo[] = [
        { id: '1', text: 'Todo 1', completed: false, createdAt: mockDate, updatedAt: mockDate },
        { id: '2', text: 'Todo 2', completed: true, createdAt: mockDate, updatedAt: mockDate },
        { id: '3', text: 'Todo 3', completed: false, createdAt: mockDate, updatedAt: mockDate },
        { id: '4', text: 'Todo 4', completed: true, createdAt: mockDate, updatedAt: mockDate },
      ];

      const stats = getTodoStats(mockTodos);

      expect(stats).toEqual({
        total: 4,
        completed: 2,
        active: 2,
      });
    });

    it('should return zero stats for empty array', () => {
      const stats = getTodoStats([]);

      expect(stats).toEqual({
        total: 0,
        completed: 0,
        active: 0,
      });
    });

    it('should handle all completed todos', () => {
      const allCompletedTodos: Todo[] = [
        { id: '1', text: 'Todo 1', completed: true, createdAt: mockDate, updatedAt: mockDate },
        { id: '2', text: 'Todo 2', completed: true, createdAt: mockDate, updatedAt: mockDate },
      ];

      const stats = getTodoStats(allCompletedTodos);

      expect(stats).toEqual({
        total: 2,
        completed: 2,
        active: 0,
      });
    });

    it('should handle all active todos', () => {
      const allActiveTodos: Todo[] = [
        { id: '1', text: 'Todo 1', completed: false, createdAt: mockDate, updatedAt: mockDate },
        { id: '2', text: 'Todo 2', completed: false, createdAt: mockDate, updatedAt: mockDate },
      ];

      const stats = getTodoStats(allActiveTodos);

      expect(stats).toEqual({
        total: 2,
        completed: 0,
        active: 2,
      });
    });

    it('should handle single todo', () => {
      const singleTodo: Todo[] = [
        { id: '1', text: 'Todo 1', completed: true, createdAt: mockDate, updatedAt: mockDate },
      ];

      const stats = getTodoStats(singleTodo);

      expect(stats).toEqual({
        total: 1,
        completed: 1,
        active: 0,
      });
    });
  });

  describe('isValidTodoInput', () => {
    it('should return true for valid input', () => {
      expect(isValidTodoInput('Valid todo')).toBe(true);
      expect(isValidTodoInput('A')).toBe(true);
      expect(isValidTodoInput('   Valid todo   ')).toBe(true);
    });

    it('should return false for empty string', () => {
      expect(isValidTodoInput('')).toBe(false);
    });

    it('should return false for whitespace-only string', () => {
      expect(isValidTodoInput('   ')).toBe(false);
      expect(isValidTodoInput('\t\n')).toBe(false);
    });

    it('should return false for input longer than 500 characters', () => {
      const longInput = 'a'.repeat(501);
      expect(isValidTodoInput(longInput)).toBe(false);
    });

    it('should return true for input exactly 500 characters', () => {
      const exactInput = 'a'.repeat(500);
      expect(isValidTodoInput(exactInput)).toBe(true);
    });

    it('should return true for input with 500 characters after trimming', () => {
      const inputWithWhitespace = '  ' + 'a'.repeat(500) + '  ';
      expect(isValidTodoInput(inputWithWhitespace)).toBe(true);
    });

    it('should return false for input longer than 500 characters after trimming', () => {
      const inputWithWhitespace = '  ' + 'a'.repeat(501) + '  ';
      expect(isValidTodoInput(inputWithWhitespace)).toBe(false);
    });

    it('should handle special characters', () => {
      expect(isValidTodoInput('Todo with émojis 🎉')).toBe(true);
      expect(isValidTodoInput('Special chars: !@#$%^&*()')).toBe(true);
    });
  });
});

// FILE: __tests__/hooks/useTodos.test.ts
import { renderHook, act } from '@testing-library/react';
import { useTodos } from '../../src/hooks/useTodos';
import * as todoUtils from '../../src/utils/todo.utils';

// Mock the todo utils
jest.mock('../../src/utils/todo.utils', () => ({
  createTodo: jest.fn(),
  toggleTodoCompletion: jest.fn(),
  updateTodoText: jest.fn(),
  filterTodos: jest.fn(),
  getTodoStats: jest.fn(),
}));

describe('useTodos', () => {
  const mockCreateTodo = todoUtils.createTodo as jest.MockedFunction<typeof todoUtils.createTodo>;
  const mockToggleTodoCompletion = todoUtils.toggleTodoCompletion as jest.MockedFunction<typeof todoUtils.toggleTodoCompletion>;
  const mockUpdateTodoText = todoUtils.updateTodoText as jest.MockedFunction<typeof todoUtils.updateTodoText>;
  const mockFilterTodos = todoUtils.filterTodos as jest.MockedFunction<typeof todoUtils.filterTodos>;
  const mockGetTodoStats = todoUtils.getTodoStats as jest.MockedFunction<typeof todoUtils.getTodoStats>;

  const mockTodo = {
    id: 'test-id',
    text: 'Test todo',
    completed: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockFilterTodos.mockImplementation((todos, filter) => {
      if (filter === 'active') return todos.filter(t => !t.completed);
      if (filter === 'completed') return todos.filter(t => t.completed);
      return todos;
    });

    mockGetTodoStats.mockReturnValue({
      total: 0,
      completed: 0,
      active: 0,
    });
  });

  it('should initialize with empty todos and "all" filter', () => {
    const { result } = renderHook(() => useTodos());

    expect(result.current.todos).toEqual([]);
    expect(result.current.filter).toBe('all');
  });

  it('should initialize with empty stats', () => {
    const { result } = renderHook(() => useTodos());

    expect(result.current.stats).toEqual({
      total: 0,
      completed: 0,
      active: 0,
    });
  });

  describe('addTodo', () => {
    it('should add a new todo when input has text', () => {
      mockCreateTodo.mockReturnValue(mockTodo);
      mockFilterTodos.mockReturnValue([mockTodo]);
      mockGetTodoStats.mockReturnValue({
        total: 1,
        completed: 0,
        active: 1,
      });

      const { result } = renderHook(() => useTodos());

      act(() => {
        result.current.addTodo({ text: 'Test todo' });
      });

      expect(mockCreateTodo).toHaveBeenCalledWith({ text: 'Test todo' });
      expect(result.current.todos).toEqual([mockTodo]);
    });

    it('should not add todo when input text is empty', () => {
      const { result } = renderHook(() => useTodos());

      act(() => {
        result.current.addTodo({ text: '' });
      });

      expect(mockCreateTodo).not.toHaveBeenCalled();
    });

    it('should not add todo when input text is only whitespace', () => {
      const { result } = renderHook(() => useTodos());

      act(() => {
        result.current.addTodo({ text: '   ' });
      });

      expect(mockCreateTodo).not.toHaveBeenCalled();
    });

    it('should update stats after adding todo', () => {
      mockCreateTodo.mockReturnValue(mockTodo);
      mockGetTodoStats.mockReturnValue({
        total: 1,
        completed: 0,
        active: 1,
      });

      const { result } = renderHook(() => useTodos());

      act(() => {
        result.current.addTodo({ text: 'Test todo' });
      });

      expect(mockGetTodoStats).toHaveBeenCalled();
      expect(result.current.stats.total).toBe(1);
    });
  });

  describe('toggleTodo', () => {
    it('should toggle todo completion status', () => {
      const toggledTodo = { ...mockTodo, completed: true };
      mockCreateTodo.mockReturnValue(mockTodo);
      mockToggleTodoCompletion.mockReturnValue(toggledTodo);
      mockFilterTodos.mockReturnValue([toggledTodo]);

      const { result } = renderHook(() => useTodos());

      // First add a todo
      act(() => {
        result.current.addTodo({ text: 'Test todo' });
      });

      // Then toggle it
      act(() => {
        result.current.toggleTodo('test-id');
      });

      expect(mockToggleTodoCompletion).toHaveBeenCalledWith(mockTodo);
    });

    it('should not affect todos with different IDs', () => {
      const todo1 = { ...mockTodo, id: 'todo-1' };
      const todo2 = { ...mockTodo, id: 'todo-2' };
      
      mockCreateTodo
        .mockReturnValueOnce(todo1)
        .mockReturnValueOnce(todo2);

      const { result } = renderHook(() => useTodos());

      // Add two todos
      act(() => {
        result.current.addTodo({ text: 'Todo 1' });
        result.current.addTodo({ text: 'Todo 2' });
      });

      // Toggle only the first todo
      act(() => {
        result.current.toggleTodo('todo-1');
      });

      expect(mockToggleTodoCompletion).toHaveBeenCalledTimes(1);
    });

    it('should handle toggling non-existent todo gracefully', () => {
      const { result } = renderHook(() => useTodos());

      act(() => {
        result.current.toggleTodo('non-existent-id');
      });

      expect(mockToggleTodoCompletion).not.toHaveBeenCalled();
    });
  });

  describe('deleteTodo', () => {
    it('should remove todo with matching ID', () => {
      mockCreateTodo.mockReturnValue(mockTodo);
      mockFilterTodos.mockReturnValueOnce([mockTodo]).mockReturnValueOnce([]);

      const { result } = renderHook(() => useTodos());

      // First add a todo
      act(() => {
        result.current.addTodo({ text: 'Test todo' });
      });

      // Then delete it
      act(() => {
        result.current.deleteTodo('test-id');
      });

      expect(result.current.todos).toEqual([]);
    });

    it('should not affect todos with different IDs', () => {
      const todo1 = { ...mockTodo, id: 'todo-1' };
      const todo2 = { ...mockTodo, id: 'todo-2' };
      
      mockCreateTodo
        .mockReturnValueOnce(todo1)
        .mockReturnValueOnce(todo2);
      
      mockFilterTodos.mockReturnValue([todo2]);

      const { result } = renderHook(() => useTodos());

      // Add two todos
      act(() => {
        result.current.addTodo({ text: 'Todo 1' });
        result.current.addTodo({ text: 'Todo 2' });
      });

      // Delete only the first todo
      act(() => {
        result.current.deleteTodo('todo-1');
      });

      expect(result.current.todos).toEqual([todo2]);
    });

    it('should handle deleting non-existent todo gracefully', () => {
      const { result } = renderHook(() => useTodos());

      act(() => {
        result.current.deleteTodo('non-existent-id');
      });

      expect(result.current.todos).toEqual([]);
    });
  });

  describe('updateTodo', () => {
    it('should update todo text', () => {
      const updatedTodo = { ...mockTodo, text: 'Updated text' };
      mockCreateTodo.mockReturnValue(mockTodo);
      mockUpdateTodoText.mockReturnValue(updatedTodo);
      mockFilterTodos.mockReturnValue([updatedTodo]);

      const { result } = renderHook(() => useTodos());

      // First add a todo
      act(() => {
        result.current.addTodo({ text: 'Test todo' });
      });

      // Then update it
      act(() => {
        result.current.updateTodo('test-id', 'Updated text');
      });

      expect(mockUpdateTodoText).toHaveBeenCalledWith(mockTodo, 'Updated text');
    });

    it('should not affect todos with different IDs', () => {
      const todo1 = { ...mockTodo, id: 'todo-1' };
      const todo2 = { ...mockTodo, id: 'todo-2' };
      const updatedTodo1 = { ...todo1, text: 'Updated text' };
      
      mockCreateTodo
        .mockReturnValueOnce(todo1)
        .mockReturnValueOnce(todo2);
      
      mockUpdateTodoText.mockReturnValue(updatedTodo1);
      mockFilterTodos.mockReturnValue([updatedTodo1, todo2]);

      const { result } = renderHook(() => useTodos());

      // Add two todos
      act(() => {
        result.current.addTodo({ text: 'Todo 1' });
        result.current.addTodo({ text: 'Todo 2' });
      });

      // Update only the first todo
      act(() => {
        result.current.updateTodo('todo-1', 'Updated text');
      });

      expect(mockUpdateTodoText).toHaveBeenCalledTimes(1);
      expect(mockUpdateTodoText).toHaveBeenCalledWith(todo1, 'Updated text');
    });

    it('should handle updating non-existent todo gracefully', () => {
      const { result } = renderHook(() => useTodos());

      act(() => {
        result.current.updateTodo('non-existent-id', 'Updated text');
      });

      expect(mockUpdateTodoText).not.toHaveBeenCalled();
    });
  });

  describe('setFilter', () => {
    it('should change filter and update filtered todos', () => {
      const activeTodo = { ...mockTodo, completed: false };
      const completedTodo = { ...mockTodo, id: 'todo-2', completed: true };
      
      mockCreateTodo
        .mockReturnValueOnce(activeTodo)
        .mockReturnValueOnce(completedTodo);
      
      mockFilterTodos
        .mockReturnValueOnce([activeTodo, completedTodo]) // initial load
        .mockReturnValueOnce([activeTodo, completedTodo]) // after first add
        .mockReturnValueOnce([activeTodo, completedTodo]) // after second add
        .mockReturnValueOnce([activeTodo]); // after filter change to 'active'

      const { result } = renderHook(() => useTodos());

      // Add todos
      act(() => {
        result.current.addTodo({ text: 'Active todo' });
        result.current.addTodo({ text: 'Completed todo' });
      });

      // Change filter to active
      act(() => {
        result.current.setFilter('active');
      });

      expect(result.current.filter).toBe('active');
      expect(mockFilterTodos).toHaveBeenLastCalledWith(expect.any(Array), 'active');
    });

    it('should accept all valid filter types', () => {
      const { result } = renderHook(() => useTodos());

      act(() => {
        result.current.setFilter('all');
      });
      expect(result.current.filter).toBe('all');

      act(() => {
        result.current.setFilter('active');
      });
      expect(result.current.filter).toBe('active');

      act(() => {
        result.current.setFilter('completed');
      });
      expect(result.current.filter).toBe('completed');
    });
  });

  describe('clearCompleted', () => {
    it('should remove all completed todos', () => {
      const activeTodo = { ...mockTodo, id: 'active', completed: false };
      const completedTodo = { ...mockTodo, id: 'completed', completed: true };
      
      mockCreateTodo
        .mockReturnValueOnce(activeTodo)
        .mockReturnValueOnce(completedTodo);
      
      mockFilterTodos.mockReturnValue([activeTodo]);

      const { result } = renderHook(() => useTodos());

      // Add todos
      act(() => {
        result.current.addTodo({ text: 'Active todo' });
        result.current.addTodo({ text: 'Completed todo' });
      });

      // Clear completed
      act(() => {
        result.current.clearCompleted();
      });

      expect(result.current.todos).toEqual([activeTodo]);
    });

    it('should not affect active todos', () => {
      const activeTodo1 = { ...mockTodo, id: 'active-1', completed: false };
      const activeTodo2 = { ...mockTodo, id: 'active-2', completed: false };
      
      mockCreateTodo
        .mockReturnValueOnce(activeTodo1)
        .mockReturnValueOnce(activeTodo2);
      
      mockFilterTodos.mockReturnValue([activeTodo1, activeTodo2]);

      const { result } = renderHook(() => useTodos());

      // Add todos
      act(() => {
        result.current.addTodo({ text: 'Active todo 1' });
        result.current.addTodo({ text: 'Active todo 2' });
      });

      // Clear completed (should do nothing)
      act(() => {
        result.current.clearCompleted();
      });

      expect(result.current.todos).toEqual([activeTodo1, activeTodo2]);
    });

    it('should handle empty todos array', () => {
      const { result } = renderHook(() => useTodos());

      act(() => {
        result.