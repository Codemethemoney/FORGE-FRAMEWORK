```typescript
// FILE: src/utils/__tests__/helpers.test.ts
import { 
  generateId, 
  formatDate, 
  getPriorityClassName, 
  getStatusClassName, 
  filterTasks, 
  sortTasks 
} from '../helpers';
import { Task, TaskStatus, TaskPriority } from '../../types';

describe('helpers', () => {
  describe('generateId', () => {
    it('should generate a unique string ID', () => {
      const id1 = generateId();
      const id2 = generateId();
      
      expect(id1).toBeTruthy();
      expect(id2).toBeTruthy();
      expect(id1).not.toBe(id2);
      expect(typeof id1).toBe('string');
      expect(typeof id2).toBe('string');
    });

    it('should generate IDs with consistent format', () => {
      const id = generateId();
      expect(id.length).toBeGreaterThan(10);
    });
  });

  describe('formatDate', () => {
    beforeEach(() => {
      jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => ({
        format: jest.fn().mockReturnValue('Jan 1, 2023, 12:00 PM')
      } as any));
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should format date correctly', () => {
      const date = new Date('2023-01-01T12:00:00Z');
      const result = formatDate(date);
      
      expect(result).toBe('Jan 1, 2023, 12:00 PM');
      expect(Intl.DateTimeFormat).toHaveBeenCalledWith('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    });

    it('should handle invalid dates gracefully', () => {
      const invalidDate = new Date('invalid');
      expect(() => formatDate(invalidDate)).not.toThrow();
    });
  });

  describe('getPriorityClassName', () => {
    it('should return correct class for HIGH priority', () => {
      expect(getPriorityClassName(TaskPriority.HIGH)).toBe('priority-high');
    });

    it('should return correct class for MEDIUM priority', () => {
      expect(getPriorityClassName(TaskPriority.MEDIUM)).toBe('priority-medium');
    });

    it('should return correct class for LOW priority', () => {
      expect(getPriorityClassName(TaskPriority.LOW)).toBe('priority-low');
    });

    it('should return default class for invalid priority', () => {
      expect(getPriorityClassName('invalid' as TaskPriority)).toBe('priority-medium');
    });
  });

  describe('getStatusClassName', () => {
    it('should return correct class for TODO status', () => {
      expect(getStatusClassName(TaskStatus.TODO)).toBe('status-todo');
    });

    it('should return correct class for IN_PROGRESS status', () => {
      expect(getStatusClassName(TaskStatus.IN_PROGRESS)).toBe('status-in-progress');
    });

    it('should return correct class for COMPLETED status', () => {
      expect(getStatusClassName(TaskStatus.COMPLETED)).toBe('status-completed');
    });

    it('should return default class for invalid status', () => {
      expect(getStatusClassName('invalid' as TaskStatus)).toBe('status-todo');
    });
  });

  describe('filterTasks', () => {
    const mockTasks: Task[] = [
      {
        id: '1',
        title: 'Task One',
        description: 'Description one',
        status: TaskStatus.TODO,
        priority: TaskPriority.HIGH,
        createdAt: new Date('2023-01-01'),
        updatedAt: new Date('2023-01-01')
      },
      {
        id: '2',
        title: 'Task Two',
        description: 'Description two',
        status: TaskStatus.IN_PROGRESS,
        priority: TaskPriority.MEDIUM,
        createdAt: new Date('2023-01-02'),
        updatedAt: new Date('2023-01-02')
      },
      {
        id: '3',
        title: 'Important Task',
        description: 'Very important task',
        status: TaskStatus.COMPLETED,
        priority: TaskPriority.LOW,
        createdAt: new Date('2023-01-03'),
        updatedAt: new Date('2023-01-03')
      }
    ];

    it('should filter tasks by status', () => {
      const filters = { status: TaskStatus.TODO };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].status).toBe(TaskStatus.TODO);
    });

    it('should filter tasks by priority', () => {
      const filters = { priority: TaskPriority.HIGH };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].priority).toBe(TaskPriority.HIGH);
    });

    it('should filter tasks by search term in title', () => {
      const filters = { searchTerm: 'important' };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].title.toLowerCase()).toContain('important');
    });

    it('should filter tasks by search term in description', () => {
      const filters = { searchTerm: 'very' };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].description.toLowerCase()).toContain('very');
    });

    it('should filter by multiple criteria', () => {
      const filters = { 
        status: TaskStatus.TODO,
        priority: TaskPriority.HIGH 
      };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].status).toBe(TaskStatus.TODO);
      expect(result[0].priority).toBe(TaskPriority.HIGH);
    });

    it('should return all tasks when no filters applied', () => {
      const result = filterTasks(mockTasks, {});
      expect(result).toHaveLength(3);
    });

    it('should return empty array when no tasks match', () => {
      const filters = { searchTerm: 'nonexistent' };
      const result = filterTasks(mockTasks, filters);
      expect(result).toHaveLength(0);
    });

    it('should handle empty tasks array', () => {
      const result = filterTasks([], { status: TaskStatus.TODO });
      expect(result).toHaveLength(0);
    });

    it('should handle case insensitive search', () => {
      const filters = { searchTerm: 'IMPORTANT' };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].title.toLowerCase()).toContain('important');
    });
  });

  describe('sortTasks', () => {
    const mockTasks: Task[] = [
      {
        id: '1',
        title: 'Low Priority Old',
        description: 'Description',
        status: TaskStatus.TODO,
        priority: TaskPriority.LOW,
        createdAt: new Date('2023-01-01'),
        updatedAt: new Date('2023-01-01')
      },
      {
        id: '2',
        title: 'High Priority New',
        description: 'Description',
        status: TaskStatus.TODO,
        priority: TaskPriority.HIGH,
        createdAt: new Date('2023-01-03'),
        updatedAt: new Date('2023-01-03')
      },
      {
        id: '3',
        title: 'Medium Priority',
        description: 'Description',
        status: TaskStatus.IN_PROGRESS,
        priority: TaskPriority.MEDIUM,
        createdAt: new Date('2023-01-02'),
        updatedAt: new Date('2023-01-02')
      },
      {
        id: '4',
        title: 'Completed Task',
        description: 'Description',
        status: TaskStatus.COMPLETED,
        priority: TaskPriority.HIGH,
        createdAt: new Date('2023-01-04'),
        updatedAt: new Date('2023-01-04')
      }
    ];

    it('should place completed tasks last', () => {
      const result = sortTasks(mockTasks);
      const lastTask = result[result.length - 1];
      expect(lastTask.status).toBe(TaskStatus.COMPLETED);
    });

    it('should sort non-completed tasks by priority (high to low)', () => {
      const result = sortTasks(mockTasks);
      const nonCompleted = result.filter(task => task.status !== TaskStatus.COMPLETED);
      
      expect(nonCompleted[0].priority).toBe(TaskPriority.HIGH);
      expect(nonCompleted[1].priority).toBe(TaskPriority.MEDIUM);
      expect(nonCompleted[2].priority).toBe(TaskPriority.LOW);
    });

    it('should sort by creation date for same priority', () => {
      const samePriorityTasks: Task[] = [
        {
          id: '1',
          title: 'Old Task',
          description: 'Description',
          status: TaskStatus.TODO,
          priority: TaskPriority.HIGH,
          createdAt: new Date('2023-01-01'),
          updatedAt: new Date('2023-01-01')
        },
        {
          id: '2',
          title: 'New Task',
          description: 'Description',
          status: TaskStatus.TODO,
          priority: TaskPriority.HIGH,
          createdAt: new Date('2023-01-02'),
          updatedAt: new Date('2023-01-02')
        }
      ];
      
      const result = sortTasks(samePriorityTasks);
      expect(result[0].createdAt.getTime()).toBeGreaterThan(result[1].createdAt.getTime());
    });

    it('should not mutate original array', () => {
      const originalTasks = [...mockTasks];
      const result = sortTasks(mockTasks);
      
      expect(mockTasks).toEqual(originalTasks);
      expect(result).not.toBe(mockTasks);
    });

    it('should handle empty array', () => {
      const result = sortTasks([]);
      expect(result).toEqual([]);
    });

    it('should handle single task', () => {
      const singleTask = [mockTasks[0]];
      const result = sortTasks(singleTask);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(mockTasks[0]);
    });
  });
});

// FILE: src/hooks/__tests__/useTasks.test.ts
import { renderHook, act } from '@testing-library/react';
import { useTasks } from '../useTasks';
import { TaskStatus, TaskPriority, TaskFormData } from '../../types';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

// Mock helpers
jest.mock('../../utils/helpers', () => ({
  generateId: jest.fn(() => 'mock-id'),
  filterTasks: jest.fn((tasks, filters) => tasks),
  sortTasks: jest.fn(tasks => [...tasks])
}));

describe('useTasks', () => {
  beforeEach(() => {
    localStorageMock.getItem.mockClear();
    localStorageMock.setItem.mockClear();
    localStorageMock.removeItem.mockClear();
    localStorageMock.clear.mockClear();
  });

  describe('initialization', () => {
    it('should initialize with empty tasks when localStorage is empty', () => {
      localStorageMock.getItem.mockReturnValue(null);
      
      const { result } = renderHook(() => useTasks());
      
      expect(result.current.tasks).toEqual([]);
      expect(result.current.loading).toBe(false);
    });

    it('should load tasks from localStorage on mount', () => {
      const mockTasks = [
        {
          id: '1',
          title: 'Test Task',
          description: 'Test Description',
          status: TaskStatus.TODO,
          priority: TaskPriority.HIGH,
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-01T00:00:00.000Z'
        }
      ];
      
      localStorageMock.getItem.mockReturnValue(JSON.stringify(mockTasks));
      
      const { result } = renderHook(() => useTasks());
      
      expect(result.current.tasks).toHaveLength(1);
      expect(result.current.tasks[0].title).toBe('Test Task');
      expect(result.current.tasks[0].createdAt).toBeInstanceOf(Date);
    });

    it('should handle localStorage parsing errors', () => {
      localStorageMock.getItem.mockReturnValue('invalid json');
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      
      const { result } = renderHook(() => useTasks());
      
      expect(result.current.tasks).toEqual([]);
      expect(consoleSpy).toHaveBeenCalledWith(
        'Error loading tasks from localStorage:', 
        expect.any(SyntaxError)
      );
      
      consoleSpy.mockRestore();
    });
  });

  describe('createTask', () => {
    it('should create a new task', () => {
      const { result } = renderHook(() => useTasks());
      
      const formData: TaskFormData = {
        title: 'New Task',
        description: 'New Description',
        priority: TaskPriority.MEDIUM,
        dueDate: '2023-12-31T23:59'
      };

      act(() => {
        result.current.createTask(formData);
      });

      expect(result.current.tasks).toHaveLength(1);
      expect(result.current.tasks[0]).toMatchObject({
        id: 'mock-id',
        title: 'New Task',
        description: 'New Description',
        status: TaskStatus.TODO,
        priority: TaskPriority.MEDIUM
      });
      expect(result.current.tasks[0].createdAt).toBeInstanceOf(Date);
      expect(result.current.tasks[0].updatedAt).toBeInstanceOf(Date);
      expect(result.current.tasks[0].dueDate).toBeInstanceOf(Date);
    });

    it('should create task without dueDate when not provided', () => {
      const { result } = renderHook(() => useTasks());
      
      const formData: TaskFormData = {
        title: 'New Task',
        description: 'New Description',
        priority: TaskPriority.MEDIUM
      };

      act(() => {
        result.current.createTask(formData);
      });

      expect(result.current.tasks[0].dueDate).toBeUndefined();
    });

    it('should set and clear loading state', () => {
      const { result } = renderHook(() => useTasks());
      
      const formData: TaskFormData = {
        title: 'New Task',
        description: 'New Description',
        priority: TaskPriority.MEDIUM
      };

      act(() => {
        result.current.createTask(formData);
      });

      expect(result.current.loading).toBe(false);
    });
  });

  describe('updateTask', () => {
    it('should update existing task', () => {
      const { result } = renderHook(() => useTasks());
      
      // First create a task
      act(() => {
        result.current.createTask({
          title: 'Original Task',
          description: 'Original Description',
          priority: TaskPriority.LOW
        });
      });

      const taskId = result.current.tasks[0].id;
      const originalUpdatedAt = result.current.tasks[0].updatedAt;

      // Then update it
      act(() => {
        result.current.updateTask(taskId, {
          title: 'Updated Task',
          priority: TaskPriority.HIGH
        });
      });

      expect(result.current.tasks[0].title).toBe('Updated Task');
      expect(result.current.tasks[0].priority).toBe(TaskPriority.HIGH);
      expect(result.current.tasks[0].description).toBe('Original Description'); // unchanged
      expect(result.current.tasks[0].updatedAt.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
    });

    it('should not update non-existent task', () => {
      const { result } = renderHook(() => useTasks());
      
      act(() => {
        result.current.updateTask('non-existent', { title: 'Updated' });
      });

      expect(result.current.tasks).toHaveLength(0);
    });
  });

  describe('deleteTask', () => {
    it('should delete existing task', () => {
      const { result } = renderHook(() => useTasks());
      
      // Create tasks
      act(() => {
        result.current.createTask({
          title: 'Task 1',
          description: 'Description 1',
          priority: TaskPriority.LOW
        });
        result.current.createTask({
          title: 'Task 2',
          description: 'Description 2',
          priority: TaskPriority.HIGH
        });
      });

      const taskId = result.current.tasks[0].id;

      act(() => {
        result.current.deleteTask(taskId);
      });

      expect(result.current.tasks).toHaveLength(1);
      expect(result.current.tasks[0].title).toBe('Task 2');
    });

    it('should handle deleting non-existent task', () => {
      const { result } = renderHook(() => useTasks());
      
      act(() => {
        result.current.deleteTask('non-existent');
      });

      expect(result.current.tasks).toHaveLength(0);
    });
  });

  describe('changeTaskStatus', () => {
    it('should change task status', () => {
      const { result } = renderHook(() => useTasks());
      
      act(() => {
        result.current.createTask({
          title: 'Task',
          description: 'Description',
          priority: TaskPriority.MEDIUM
        });
      });

      const taskId = result.current.tasks[0].id;

      act(() => {
        result.current.changeTaskStatus(taskId, TaskStatus.IN_PROGRESS);
      });

      expect(result.current.tasks[0].status).toBe(TaskStatus.IN_PROGRESS);
    });
  });

  describe('getFilteredTasks', () => {
    it('should return filtered and sorted tasks', () => {
      const { result } = renderHook(() => useTasks());
      
      act(() => {
        result.current.createTask({
          title: 'Task',
          description: 'Description',
          priority: TaskPriority.MEDIUM
        });
      });

      const filters = { status: TaskStatus.TODO };
      const filteredTasks = result.current.getFilteredTasks(filters);

      expect(filteredTasks).toBeDefined();
    });
  });

  describe('localStorage integration', () => {
    it('should save tasks to localStorage when tasks change', () => {
      const { result } = renderHook(() => useTasks());
      
      act(() => {
        result.current.createTask({
          title: 'Task',
          description: 'Description',
          priority: TaskPriority.MEDIUM
        });
      });

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'tasks',
        expect.stringContaining('"title":"Task"')
      );
    });
  });
});

// FILE: src/components/__tests__/TaskForm.test.tsx
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskForm } from '../TaskForm';
import { TaskPriority } from '../../types';

describe('TaskForm', () => {
  const mockOnSubmit = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    mockOnSubmit.mockClear();
    mockOnCancel.mockClear();
  });

  describe('rendering', () => {
    it('should render create form by default', () => {
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      expect(screen.getByText('Create New Task')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Create Task' })).toBeInTheDocument();
    });

    it('should render edit form when isEditing is true', () => {
      render(
        <TaskForm 
          onSubmit={mockOnSubmit} 
          onCancel={mockOnCancel} 
          isEditing={true}
        />
      );
      
      expect(screen.getByText('Edit Task')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Update Task' })).toBeInTheDocument();
    });

    it('should render all form fields', () => {
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      expect(screen.getByLabelText(/title/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/description/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/priority/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/due date/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    });

    it('should populate form with initial data', () => {
      const initialData = {
        title: 'Test Task',
        description: 'Test Description',
        priority: TaskPriority.HIGH,
        dueDate: '2023-12-31T23:59'
      };

      render(
        <TaskForm 
          onSubmit={mockOnSubmit} 
          onCancel={mockOnCancel}
          initialData={initialData}
        />
      );

      expect(screen.getByDisplayValue('Test Task')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Test Description')).toBeInTheDocument();
      expect(screen.getByDisplayValue('high')).toBeInTheDocument();
      expect(screen.getByDisplayValue('2023-12-31T23:59')).toBeInTheDocument();
    });
  });

  describe('form validation', () => {
    it('should show error when title is empty', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const submitButton = screen.getByRole('button', { name: 'Create Task' });
      await user.click(submitButton);

      expect(screen.getByText('Title is required')).toBeInTheDocument();
      expect(mockOnSubmit).not.toHaveBeenCalled();
    });

    it('should show error when description is empty', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const titleInput = screen.getByLabelText(/title/i);
      await user.type(titleInput, 'Test Title');
      
      const submitButton = screen.getByRole('button', { name: 'Create Task' });
      await user.click(submitButton);

      expect(screen.getByText('Description is required')).toBeInTheDocument();
      expect(mockOnSubmit).not.toHaveBeenCalled();
    });

    it('should show errors for both empty title and description', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const submitButton = screen.getByRole('button', { name: 'Create Task' });
      await user.click(submitButton);

      expect(screen.getByText('Title is required')).toBeInTheDocument();
      expect(screen.getByText('Description is required')).toBeInTheDocument();
      expect(mockOnSubmit).not.toHaveBeenCalled();
    });

    it('should clear errors when user starts typing', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const submitButton = screen.getByRole('button', { name: 'Create Task' });
      await user.click(submitButton);

      expect(screen.getByText('Title is required')).toBeInTheDocument();

      const titleInput = screen.getByLabelText(/title/i);
      await user.type(titleInput, 'T');

      expect(screen.queryByText('Title is required')).not.toBeInTheDocument();
    });

    it('should apply error styles to invalid fields', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const submitButton = screen.getByRole('button', { name: 'Create Task' });
      await user.click(submitButton);

      const titleInput = screen.getByLabelText(/title/i);
      const descriptionInput = screen.getByLabelText(/description/i);

      expect(titleInput).toHaveClass('form-input-error');
      expect(descriptionInput).toHaveClass('form-input-error');
    });

    it('should not show errors for valid form', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const titleInput = screen.getByLabelText(/title/i);
      const descriptionInput = screen.getByLabelText(/description/i);
      
      await user.type(titleInput, 'Test Title');
      await user.type(descriptionInput, 'Test Description');

      const submitButton = screen.getByRole('button', { name: 'Create Task' });
      await user.click(submitButton);

      expect(screen.queryByText('Title is required')).not.toBeInTheDocument();
      expect(screen.queryByText('Description is required')).not.toBeInTheDocument();
    });
  });

  describe('form interactions', () => {
    it('should handle title input change', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const titleInput = screen.getByLabelText(/title/i);
      await user.type(titleInput, 'New Title');

      expect(titleInput).toHaveValue('New Title');
    });

    it('should handle description input change', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const descriptionInput = screen.getByLabelText(/description/i);
      await user.type(descriptionInput, 'New Description');

      expect(descriptionInput).toHaveValue('New Description');
    });

    it('should handle priority selection change', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const prioritySelect = screen.getByLabelText(/priority/i);
      await user.selectOptions(prioritySelect, 'high');

      expect(prioritySelect).toHaveValue('high');
    });

    it('should handle due date input change', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const dueDateInput = screen.getByLabelText(/due date/i);
      await user.type(dueDateInput, '2023-12-31T23:59');

      expect(dueDateInput).toHaveValue('2023-12-31T23:59');
    });

    it('should call onCancel when cancel button is clicked', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const cancelButton = screen.getByRole('button', { name: 'Cancel' });
      await user.click(cancelButton);

      expect(mockOnCancel).toHaveBeenCalledTimes(1);
    });

    it('should submit form with valid data', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const titleInput = screen.getByLabelText(/title/i);
      const descriptionInput = screen.getByLabelText(/description/i);
      const prioritySelect = screen.getByLabelText(/priority/i);
      const dueDateInput = screen.getByLabelText(/due date/i);
      
      await user.type(titleInput, 'Test Title');
      await user.type(descriptionInput, 'Test Description');
      await user.selectOptions(prioritySelect, 'high');
      await user.type(dueDateInput, '2023-12-31T23:59');

      const submitButton = screen.getByRole('button', { name: 'Create Task' });
      await user.click(submitButton);

      expect(mockOnSubmit).toHaveBeenCalledWith({
        title: 'Test Title',
        description: 'Test Description',
        priority: TaskPriority.HIGH,
        dueDate: '2023-12-31T23:59'
      });
    });

    it('should submit form without due date', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      const titleInput = screen.getByLabelText(/title/i);
      const descriptionInput = screen.getByLabelText(/description/i);
      
      await user.type(titleInput, 'Test Title');
      await user.type(descriptionInput, 'Test Description');

      const submitButton = screen.getByRole('button', { name: 'Create Task' });
      await user.click(submitButton);

      expect(mockOnSubmit).toHaveBeenCalledWith({
        title: 'Test Title',
        description: 'Test Description',
        priority: TaskPriority.MEDIUM,
        dueDate: ''
      });
    });
  });

  describe('accessibility', () => {
    it('should have proper form labels', () => {
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);
      
      expect(screen.getByLabelText(/title/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/description/i)).to