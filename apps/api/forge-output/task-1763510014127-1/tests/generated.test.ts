```typescript
// FILE: __tests__/types.test.ts
import { Task, TaskStatus, TaskPriority, TaskFilters, TaskFormData, AppState } from '../src/types';

describe('Type Definitions', () => {
  describe('Task interface', () => {
    it('should allow creating a valid task object', () => {
      const task: Task = {
        id: 'test-id',
        title: 'Test Task',
        description: 'Test Description',
        status: 'todo',
        priority: 'high',
        createdAt: new Date('2023-01-01'),
        updatedAt: new Date('2023-01-01'),
        dueDate: new Date('2023-12-31'),
        tags: ['work', 'urgent']
      };

      expect(task.id).toBe('test-id');
      expect(task.title).toBe('Test Task');
      expect(task.status).toBe('todo');
      expect(task.priority).toBe('high');
      expect(task.tags).toHaveLength(2);
    });

    it('should allow optional dueDate', () => {
      const taskWithoutDueDate: Task = {
        id: 'test-id',
        title: 'Test Task',
        description: 'Test Description',
        status: 'todo',
        priority: 'medium',
        createdAt: new Date(),
        updatedAt: new Date(),
        tags: []
      };

      expect(taskWithoutDueDate.dueDate).toBeUndefined();
    });
  });

  describe('TaskStatus type', () => {
    it('should accept valid status values', () => {
      const validStatuses: TaskStatus[] = ['todo', 'in-progress', 'completed'];
      
      validStatuses.forEach(status => {
        expect(['todo', 'in-progress', 'completed']).toContain(status);
      });
    });
  });

  describe('TaskPriority type', () => {
    it('should accept valid priority values', () => {
      const validPriorities: TaskPriority[] = ['low', 'medium', 'high'];
      
      validPriorities.forEach(priority => {
        expect(['low', 'medium', 'high']).toContain(priority);
      });
    });
  });
});

// FILE: __tests__/utils/taskUtils.test.ts
import { generateTaskId, filterTasks, sortTasks, getTaskStats } from '../../src/utils/taskUtils';
import { Task, TaskFilters } from '../../src/types';

describe('TaskUtils', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateTaskId', () => {
    it('should generate unique task IDs', () => {
      const id1 = generateTaskId();
      const id2 = generateTaskId();
      
      expect(id1).not.toBe(id2);
      expect(id1).toMatch(/^task_\d+_[a-z0-9]{9}$/);
      expect(id2).toMatch(/^task_\d+_[a-z0-9]{9}$/);
    });

    it('should include timestamp and random string', () => {
      const mockDate = new Date('2023-01-01T12:00:00.000Z');
      jest.spyOn(Date, 'now').mockReturnValue(mockDate.getTime());
      jest.spyOn(Math, 'random').mockReturnValue(0.123456789);

      const id = generateTaskId();
      
      expect(id).toContain(`task_${mockDate.getTime()}`);
      expect(id).toMatch(/^task_\d+_[a-z0-9]{9}$/);
    });
  });

  describe('filterTasks', () => {
    let mockTasks: Task[];

    beforeEach(() => {
      mockTasks = [
        {
          id: '1',
          title: 'High Priority Task',
          description: 'Important work task',
          status: 'todo',
          priority: 'high',
          createdAt: new Date('2023-01-01'),
          updatedAt: new Date('2023-01-01'),
          tags: ['work', 'urgent']
        },
        {
          id: '2',
          title: 'Medium Priority Task',
          description: 'Regular task',
          status: 'in-progress',
          priority: 'medium',
          createdAt: new Date('2023-01-02'),
          updatedAt: new Date('2023-01-02'),
          tags: ['personal']
        },
        {
          id: '3',
          title: 'Low Priority Task',
          description: 'Can wait',
          status: 'completed',
          priority: 'low',
          createdAt: new Date('2023-01-03'),
          updatedAt: new Date('2023-01-03'),
          tags: ['hobby']
        }
      ];
    });

    it('should return all tasks when no filters are applied', () => {
      const result = filterTasks(mockTasks, {});
      
      expect(result).toHaveLength(3);
      expect(result).toEqual(mockTasks);
    });

    it('should filter by status', () => {
      const filters: TaskFilters = { status: 'todo' };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('1');
      expect(result[0].status).toBe('todo');
    });

    it('should filter by priority', () => {
      const filters: TaskFilters = { priority: 'high' };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('1');
      expect(result[0].priority).toBe('high');
    });

    it('should filter by search query in title', () => {
      const filters: TaskFilters = { searchQuery: 'High' };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].title).toContain('High');
    });

    it('should filter by search query in description', () => {
      const filters: TaskFilters = { searchQuery: 'Important' };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].description).toContain('Important');
    });

    it('should perform case-insensitive search', () => {
      const filters: TaskFilters = { searchQuery: 'important work' };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].description).toContain('Important work');
    });

    it('should filter by tags', () => {
      const filters: TaskFilters = { tags: ['work'] };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].tags).toContain('work');
    });

    it('should filter by multiple tags (OR logic)', () => {
      const filters: TaskFilters = { tags: ['work', 'personal'] };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(2);
      expect(result.some(task => task.tags.includes('work'))).toBe(true);
      expect(result.some(task => task.tags.includes('personal'))).toBe(true);
    });

    it('should apply multiple filters (AND logic)', () => {
      const filters: TaskFilters = { 
        status: 'todo',
        priority: 'high',
        searchQuery: 'Priority'
      };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('todo');
      expect(result[0].priority).toBe('high');
      expect(result[0].title).toContain('Priority');
    });

    it('should return empty array when no tasks match filters', () => {
      const filters: TaskFilters = { status: 'todo', priority: 'low' };
      const result = filterTasks(mockTasks, filters);
      
      expect(result).toHaveLength(0);
    });

    it('should handle empty tasks array', () => {
      const result = filterTasks([], { status: 'todo' });
      
      expect(result).toHaveLength(0);
    });
  });

  describe('sortTasks', () => {
    let mockTasks: Task[];

    beforeEach(() => {
      mockTasks = [
        {
          id: '1',
          title: 'Task 1',
          description: 'Description 1',
          status: 'todo',
          priority: 'low',
          createdAt: new Date('2023-01-01'),
          updatedAt: new Date('2023-01-01'),
          tags: []
        },
        {
          id: '2',
          title: 'Task 2',
          description: 'Description 2',
          status: 'todo',
          priority: 'high',
          createdAt: new Date('2023-01-02'),
          updatedAt: new Date('2023-01-02'),
          tags: []
        },
        {
          id: '3',
          title: 'Task 3',
          description: 'Description 3',
          status: 'todo',
          priority: 'medium',
          createdAt: new Date('2023-01-03'),
          updatedAt: new Date('2023-01-03'),
          tags: []
        },
        {
          id: '4',
          title: 'Task 4',
          description: 'Description 4',
          status: 'todo',
          priority: 'high',
          createdAt: new Date('2023-01-01T08:00:00'),
          updatedAt: new Date('2023-01-01'),
          tags: []
        }
      ];
    });

    it('should sort by priority (high to low)', () => {
      const result = sortTasks(mockTasks);
      
      expect(result[0].priority).toBe('high');
      expect(result[1].priority).toBe('high');
      expect(result[2].priority).toBe('medium');
      expect(result[3].priority).toBe('low');
    });

    it('should sort by creation date when priority is equal (newest first)', () => {
      const result = sortTasks(mockTasks);
      
      const highPriorityTasks = result.filter(task => task.priority === 'high');
      expect(highPriorityTasks[0].createdAt.getTime()).toBeGreaterThan(
        highPriorityTasks[1].createdAt.getTime()
      );
    });

    it('should not mutate original array', () => {
      const originalOrder = [...mockTasks];
      const result = sortTasks(mockTasks);
      
      expect(mockTasks).toEqual(originalOrder);
      expect(result).not.toBe(mockTasks);
    });

    it('should handle empty array', () => {
      const result = sortTasks([]);
      
      expect(result).toHaveLength(0);
    });

    it('should handle single task', () => {
      const singleTask = [mockTasks[0]];
      const result = sortTasks(singleTask);
      
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(mockTasks[0]);
    });
  });

  describe('getTaskStats', () => {
    let mockTasks: Task[];

    beforeEach(() => {
      mockTasks = [
        {
          id: '1',
          title: 'Task 1',
          description: 'Description 1',
          status: 'todo',
          priority: 'high',
          createdAt: new Date(),
          updatedAt: new Date(),
          tags: []
        },
        {
          id: '2',
          title: 'Task 2',
          description: 'Description 2',
          status: 'in-progress',
          priority: 'medium',
          createdAt: new Date(),
          updatedAt: new Date(),
          tags: []
        },
        {
          id: '3',
          title: 'Task 3',
          description: 'Description 3',
          status: 'completed',
          priority: 'low',
          createdAt: new Date(),
          updatedAt: new Date(),
          tags: []
        },
        {
          id: '4',
          title: 'Task 4',
          description: 'Description 4',
          status: 'completed',
          priority: 'high',
          createdAt: new Date(),
          updatedAt: new Date(),
          tags: []
        }
      ];
    });

    it('should calculate correct task statistics', () => {
      const stats = getTaskStats(mockTasks);
      
      expect(stats.total).toBe(4);
      expect(stats.todo).toBe(1);
      expect(stats.inProgress).toBe(1);
      expect(stats.completed).toBe(2);
      expect(stats.completionRate).toBe(50);
    });

    it('should handle empty tasks array', () => {
      const stats = getTaskStats([]);
      
      expect(stats.total).toBe(0);
      expect(stats.todo).toBe(0);
      expect(stats.inProgress).toBe(0);
      expect(stats.completed).toBe(0);
      expect(stats.completionRate).toBe(0);
    });

    it('should calculate 100% completion rate when all tasks are completed', () => {
      const allCompletedTasks = mockTasks.map(task => ({ ...task, status: 'completed' as const }));
      const stats = getTaskStats(allCompletedTasks);
      
      expect(stats.completionRate).toBe(100);
    });

    it('should calculate 0% completion rate when no tasks are completed', () => {
      const noCompletedTasks = mockTasks.map(task => ({ ...task, status: 'todo' as const }));
      const stats = getTaskStats(noCompletedTasks);
      
      expect(stats.completionRate).toBe(0);
    });

    it('should round completion rate to nearest integer', () => {
      const threeTasksOneCompleted = mockTasks.slice(0, 3);
      const stats = getTaskStats(threeTasksOneCompleted);
      
      expect(stats.completionRate).toBe(33); // 33.33... rounded to 33
    });
  });
});

// FILE: __tests__/hooks/useTasks.test.ts
import { renderHook, act } from '@testing-library/react';
import { useTasks } from '../../src/hooks/useTasks';
import { TaskFormData } from '../../src/types';
import * as taskUtils from '../../src/utils/taskUtils';

jest.mock('../../src/utils/taskUtils');

const mockTaskUtils = taskUtils as jest.Mocked<typeof taskUtils>;

describe('useTasks hook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTaskUtils.generateTaskId.mockReturnValue('mock-task-id');
    mockTaskUtils.filterTasks.mockImplementation((tasks, filters) => tasks);
    mockTaskUtils.sortTasks.mockImplementation((tasks) => tasks);
  });

  it('should initialize with empty tasks and filters', () => {
    const { result } = renderHook(() => useTasks());

    expect(result.current.tasks).toEqual([]);
    expect(result.current.filters).toEqual({});
    expect(result.current.filteredTasks).toEqual([]);
  });

  describe('createTask', () => {
    it('should create a new task with correct properties', () => {
      const { result } = renderHook(() => useTasks());
      const mockDate = new Date('2023-01-01T12:00:00.000Z');
      jest.spyOn(global, 'Date').mockImplementation(() => mockDate);

      const formData: TaskFormData = {
        title: 'Test Task',
        description: 'Test Description',
        priority: 'high',
        dueDate: '2023-12-31',
        tags: ['work', 'urgent']
      };

      act(() => {
        result.current.createTask(formData);
      });

      expect(result.current.tasks).toHaveLength(1);
      const createdTask = result.current.tasks[0];
      
      expect(createdTask.id).toBe('mock-task-id');
      expect(createdTask.title).toBe('Test Task');
      expect(createdTask.description).toBe('Test Description');
      expect(createdTask.priority).toBe('high');
      expect(createdTask.status).toBe('todo');
      expect(createdTask.tags).toEqual(['work', 'urgent']);
      expect(createdTask.dueDate).toEqual(new Date('2023-12-31'));
      expect(createdTask.createdAt).toEqual(mockDate);
      expect(createdTask.updatedAt).toEqual(mockDate);
    });

    it('should create task without dueDate when not provided', () => {
      const { result } = renderHook(() => useTasks());

      const formData: TaskFormData = {
        title: 'Test Task',
        description: 'Test Description',
        priority: 'medium',
        tags: []
      };

      act(() => {
        result.current.createTask(formData);
      });

      const createdTask = result.current.tasks[0];
      expect(createdTask.dueDate).toBeUndefined();
    });
  });

  describe('updateTask', () => {
    it('should update existing task and set new updatedAt', () => {
      const { result } = renderHook(() => useTasks());
      const initialDate = new Date('2023-01-01T12:00:00.000Z');
      const updateDate = new Date('2023-01-02T12:00:00.000Z');

      // Create initial task
      act(() => {
        result.current.createTask({
          title: 'Initial Task',
          description: 'Initial Description',
          priority: 'low',
          tags: []
        });
      });

      // Update task
      jest.spyOn(global, 'Date').mockImplementation(() => updateDate);
      
      act(() => {
        result.current.updateTask('mock-task-id', {
          title: 'Updated Task',
          description: 'Updated Description',
          priority: 'high'
        });
      });

      const updatedTask = result.current.tasks[0];
      expect(updatedTask.title).toBe('Updated Task');
      expect(updatedTask.description).toBe('Updated Description');
      expect(updatedTask.priority).toBe('high');
      expect(updatedTask.updatedAt).toEqual(updateDate);
    });

    it('should not update task if ID does not exist', () => {
      const { result } = renderHook(() => useTasks());

      act(() => {
        result.current.createTask({
          title: 'Test Task',
          description: 'Test Description',
          priority: 'medium',
          tags: []
        });
      });

      act(() => {
        result.current.updateTask('non-existent-id', {
          title: 'Should Not Update'
        });
      });

      const task = result.current.tasks[0];
      expect(task.title).toBe('Test Task');
    });
  });

  describe('deleteTask', () => {
    it('should remove task with matching ID', () => {
      const { result } = renderHook(() => useTasks());

      act(() => {
        result.current.createTask({
          title: 'Task 1',
          description: 'Description 1',
          priority: 'high',
          tags: []
        });
      });

      expect(result.current.tasks).toHaveLength(1);

      act(() => {
        result.current.deleteTask('mock-task-id');
      });

      expect(result.current.tasks).toHaveLength(0);
    });

    it('should not remove any tasks if ID does not exist', () => {
      const { result } = renderHook(() => useTasks());

      act(() => {
        result.current.createTask({
          title: 'Task 1',
          description: 'Description 1',
          priority: 'high',
          tags: []
        });
      });

      act(() => {
        result.current.deleteTask('non-existent-id');
      });

      expect(result.current.tasks).toHaveLength(1);
    });
  });

  describe('updateTaskStatus', () => {
    it('should update task status', () => {
      const { result } = renderHook(() => useTasks());

      act(() => {
        result.current.createTask({
          title: 'Test Task',
          description: 'Test Description',
          priority: 'medium',
          tags: []
        });
      });

      act(() => {
        result.current.updateTaskStatus('mock-task-id', 'completed');
      });

      expect(result.current.tasks[0].status).toBe('completed');
    });
  });

  describe('updateFilters', () => {
    it('should update filters correctly', () => {
      const { result } = renderHook(() => useTasks());

      act(() => {
        result.current.updateFilters({ status: 'todo' });
      });

      expect(result.current.filters.status).toBe('todo');

      act(() => {
        result.current.updateFilters({ priority: 'high' });
      });

      expect(result.current.filters.status).toBe('todo');
      expect(result.current.filters.priority).toBe('high');
    });
  });

  describe('clearFilters', () => {
    it('should reset filters to empty object', () => {
      const { result } = renderHook(() => useTasks());

      act(() => {
        result.current.updateFilters({ status: 'todo', priority: 'high' });
      });

      expect(result.current.filters).toEqual({ status: 'todo', priority: 'high' });

      act(() => {
        result.current.clearFilters();
      });

      expect(result.current.filters).toEqual({});
    });
  });

  describe('filteredTasks', () => {
    it('should call filterTasks and sortTasks with correct parameters', () => {
      const { result } = renderHook(() => useTasks());
      
      act(() => {
        result.current.createTask({
          title: 'Test Task',
          description: 'Test Description',
          priority: 'medium',
          tags: []
        });
        result.current.updateFilters({ status: 'todo' });
      });

      expect(mockTaskUtils.filterTasks).toHaveBeenCalledWith(
        result.current.tasks,
        { status: 'todo' }
      );
      expect(mockTaskUtils.sortTasks).toHaveBeenCalled();
    });
  });
});

// FILE: __tests__/components/TaskCard.test.tsx
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { TaskCard } from '../../src/components/TaskCard';
import { Task } from '../../src/types';

describe('TaskCard', () => {
  let mockTask: Task;
  let mockOnStatusChange: jest.Mock;
  let mockOnEdit: jest.Mock;
  let mockOnDelete: jest.Mock;

  beforeEach(() => {
    mockTask = {
      id: 'test-id',
      title: 'Test Task',
      description: 'Test Description',
      status: 'todo',
      priority: 'high',
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-01'),
      dueDate: new Date('2023-12-31'),
      tags: ['work', 'urgent']
    };

    mockOnStatusChange = jest.fn();
    mockOnEdit = jest.fn();
    mockOnDelete = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should render task information correctly', () => {
    render(
      <TaskCard
        task={mockTask}
        onStatusChange={mockOnStatusChange}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );

    expect(screen.getByText('Test Task')).toBeInTheDocument();
    expect(screen.getByText('Test Description')).toBeInTheDocument();
    expect(screen.getByText('HIGH')).toBeInTheDocument();
    expect(screen.getByText('work')).toBeInTheDocument();
    expect(screen.getByText('urgent')).toBeInTheDocument();
  });

  it('should apply correct priority class', () => {
    const { container } = render(
      <TaskCard
        task={mockTask}
        onStatusChange={mockOnStatusChange}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );

    const taskCard = container.querySelector('.task-card');
    expect(taskCard).toHaveClass('task-card--priority-high');
  });

  it('should render different priority classes', () => {
    const mediumPriorityTask = { ...mockTask, priority: 'medium' as const };
    const { container, rerender } = render(
      <TaskCard
        task={mediumPriorityTask}
        onStatusChange={mockOnStatusChange}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );

    expect(container.querySelector('.task-card')).toHaveClass('task-card--priority-medium');

    const lowPriorityTask = { ...mockTask, priority: 'low' as const };
    rerender(
      <TaskCard
        task={lowPriorityTask}
        onStatusChange={mockOnStatusChange}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );

    expect(container.querySelector('.task-card')).toHaveClass('task-card--priority-low');
  });

  it('should handle status change', () => {
    render(
      <TaskCard
        task={mockTask}
        onStatusChange={mockOnStatusChange}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );

    const statusSelect = screen.getByDisplayValue('To Do');
    fireEvent.change(statusSelect, { target: { value: 'completed' } });

    expect(mockOnStatusChange).toHaveBeenCalledWith('test-id', 'completed');
  });

  it('should call onEdit when edit button is clicked', () => {
    render(
      <TaskCard
        task={mockTask}
        onStatusChange={mockOnStatusChange}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );

    const editButton = screen.getByLabelText('Edit task');
    fireEvent.click(editButton);

    expect(mockOnEdit).toHaveBeenCalledWith(mockTask);
  });

  it('should call onDelete when delete button is clicked', () => {
    render(
      <TaskCard
        task={mockTask}
        onStatusChange={mockOnStatusChange}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );

    const deleteButton = screen.getByLabelText('Delete task');
    fireEvent.click(deleteButton);

    expect(mockOnDelete).toHaveBeenCalledWith('test-id');
  });

  it('should format dates correctly', () => {
    render(
      <TaskCard
        task={mockTask}
        onStatusChange={mockOnStatusChange}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );

    expect(screen.getByText('Created: Jan 1, 2023')).toBeInTheDocument();
    expect(screen.getByText('Due: Dec 31, 2023')).toBeInTheDocument();
  });

  it('should not render due date section when dueDate is not provided', () => {
    const taskWithoutDueDate = { ...mockTask, dueDate: undefined };
    render(
      <TaskCard
        task={taskWithoutDueDate}
        onStatusChange={mockOnStatusChange}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );

    expect(screen.queryByText(/Due:/)).not.toBeInTheDocument();
    expect(screen.getByText('Created: Jan 1, 2023')).toBeInTheDocument();
  });

  it('should not render tags section when no tags are provided', () => {
    const taskWithoutTags = { ...mockTask, tags: [] };
    render(
      <TaskCard
        task={taskWithoutTags}
        onStatusChange={mockOnStatusChange}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );

    const tagsContainer = screen.queryByTestId('task-card__tags');
    expect(tagsContainer).not.toBeInTheDocument();
  });

  it('should render correct status select options', () => {
    render(
      <TaskCard
        task={mockTask}
        onStatusChange={mockOnStatusChange}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );

    const statusSelect = screen.getByDisplayValue('To Do');
    expect(statusSelect).toBeInTheDocument();

    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(3);
    expect(options[0]).toHaveValue('todo');
    expect(options[1]).toHaveValue('in-progress');
    expect(options[2]).toHaveValue('completed');
  });
});

// FILE: __tests__/components/TaskForm.test.tsx
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskForm } from '../../src/components/TaskForm';
import { Task } from '../../src/types';

// Mock alert
global.alert = jest.fn();

describe('TaskForm', () => {
  let mockOnSubmit: jest.Mock;
  let mockOnCancel: jest.Mock;

  beforeEach(() => {
    mockOnSubmit = jest.fn();
    mockOnCancel = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Create Mode', () => {
    it('should render create form with default values', () => {
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);

      expect(screen.getByText('Create New Task')).toBeInTheDocument();
      expect(screen.getByDisplayValue('')).toBeInTheDocument(); // title input
      expect(screen.getByDisplayValue('medium')).toBeInTheDocument(); // priority select
      expect(screen.getByText('Create Task')).toBeInTheDocument();
    });

    it('should submit form with correct data', async () => {
      const user = userEvent.setup();
      render(<TaskForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />);

      await user.type(screen.getByLabelText(/title/i), 'New Task');
      await user.type(screen.getByLabelText(/description/i), 'Task description');
      await user.selectOptions(screen.getByLabelText(/priority/i), 'high');
      await user.type(screen.getByLabelText(/due date/i), '2023-12-31');

      fireEvent.click(screen