/**
 * @fileoverview Task Manager Tests
 * @module @forge/agent-tasks/tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  createTaskManager,
  TaskManager,
  TaskBuilder,
  TaskPriority,
  TaskStatus,
  TaskType,
  Task,
  PriorityTaskQueue,
  AdvancedTaskScheduler,
  AdvancedTaskExecutor,
  TaskGraphImpl,
  TaskStateMachineImpl,
  AdvancedTaskMonitor,
  AdvancedTaskAggregator,
  TaskNotFoundError,
  DependencyCycleError
} from '../src';
import { delay, waitFor, createMockTask } from './setup';

describe('Task Management System', () => {
  let taskManager: TaskManager;

  beforeEach(async () => {
    taskManager = createTaskManager({
      name: 'test-manager',
      maxConcurrency: 5,
      enablePersistence: false,
      enableMonitoring: true,
      enableScheduling: true
    });
    await taskManager.start();
  });

  afterEach(async () => {
    await taskManager.stop();
  });

  describe('Task Creation', () => {
    it('should create a task with builder', async () => {
      const task = new TaskBuilder()
        .withName('Test Task')
        .withDescription('A test task')
        .withType(TaskType.SEQUENTIAL)
        .withPriority(TaskPriority.HIGH)
        .withTags('test', 'unit')
        .withPayload({ data: 'test' })
        .build();

      expect(task.metadata.name).toBe('Test Task');
      expect(task.metadata.description).toBe('A test task');
      expect(task.metadata.type).toBe(TaskType.SEQUENTIAL);
      expect(task.metadata.priority).toBe(TaskPriority.HIGH);
      expect(task.metadata.tags).toContain('test');
      expect(task.payload).toEqual({ data: 'test' });
    });

    it('should create task via manager', async () => {
      const task = await taskManager.createTask({
        name: 'Manager Task',
        type: TaskType.PARALLEL,
        priority: TaskPriority.NORMAL,
        payload: { value: 42 }
      });

      expect(task.metadata.name).toBe('Manager Task');
      expect(task.payload.value).toBe(42);
    });

    it('should validate required fields', async () => {
      await expect(
        taskManager.createTask({
          name: '', // Empty name should fail
          payload: {}
        })
      ).rejects.toThrow('Invalid task configuration');
    });
  });

  describe('Task Submission and Execution', () => {
    it('should submit and execute a simple task', async () => {
      const executionResult = { success: true };
      
      const task = await taskManager.createTask({
        name: 'Simple Task',
        handler: async () => ({
          taskId: 'simple',
          status: TaskStatus.COMPLETED,
          data: executionResult,
          startedAt: new Date(),
          completedAt: new Date()
        }),
        payload: {}
      });

      const taskId = await taskManager.submitTask(task);
      expect(taskId).toBe(task.metadata.id);

      await delay(100); // Wait for execution

      const result = await taskManager.getTaskResult(taskId);
      expect(result?.status).toBe(TaskStatus.COMPLETED);
      expect(result?.data).toEqual(executionResult);
    });

    it('should handle task failure', async () => {
      const task = await taskManager.createTask({
        name: 'Failing Task',
        handler: async () => {
          throw new Error('Task failed intentionally');
        },
        payload: {}
      });

      await taskManager.submitTask(task);
      await delay(100);

      const result = await taskManager.getTaskResult(task.metadata.id);
      expect(result?.status).toBe(TaskStatus.FAILED);
      expect(result?.error?.message).toContain('Task failed intentionally');
    });

    it('should submit batch of tasks', async () => {
      const tasks: Task[] = [];
      
      for (let i = 0; i < 5; i++) {
        const task = await taskManager.createTask({
          name: `Batch Task ${i}`,
          payload: { index: i }
        });
        tasks.push(task);
      }

      const ids = await taskManager.submitBatch(tasks);
      expect(ids).toHaveLength(5);
      expect(ids[0]).toBe(tasks[0].metadata.id);
    });
  });

  describe('Task Queue Management', () => {
    it('should manage priority queue correctly', async () => {
      const queue = new PriorityTaskQueue('test-queue', 100);
      
      const highPriorityTask = createMockTask({
        id: 'high',
        priority: TaskPriority.HIGH
      });
      
      const normalPriorityTask = createMockTask({
        id: 'normal',
        priority: TaskPriority.NORMAL
      });
      
      const lowPriorityTask = createMockTask({
        id: 'low',
        priority: TaskPriority.LOW
      });

      await queue.enqueue(lowPriorityTask as any);
      await queue.enqueue(normalPriorityTask as any);
      await queue.enqueue(highPriorityTask as any);

      const first = await queue.dequeue();
      expect(first?.metadata.id).toBe('high');
      
      const second = await queue.dequeue();
      expect(second?.metadata.id).toBe('normal');
      
      const third = await queue.dequeue();
      expect(third?.metadata.id).toBe('low');
    });

    it('should handle queue overflow', async () => {
      const queue = new PriorityTaskQueue('small-queue', 2);
      
      const task1 = createMockTask({ id: '1' });
      const task2 = createMockTask({ id: '2' });
      const task3 = createMockTask({ id: '3' });

      await queue.enqueue(task1 as any);
      await queue.enqueue(task2 as any);
      
      await expect(queue.enqueue(task3 as any)).rejects.toThrow('Queue small-queue is full');
    });

    it('should track queue statistics', async () => {
      const queue = new PriorityTaskQueue('stats-queue', 100);
      
      const task = createMockTask();
      await queue.enqueue(task as any);
      await queue.dequeue();
      
      const stats = queue.getStats();
      expect(stats.totalEnqueued).toBe(1);
      expect(stats.totalDequeued).toBe(1);
      expect(stats.currentSize).toBe(0);
    });
  });

  describe('Task Dependencies', () => {
    it('should handle task dependencies correctly', async () => {
      const graph = new TaskGraphImpl();
      
      const task1 = createMockTask({ id: 'task1' });
      const task2 = createMockTask({ id: 'task2' });
      const task3 = createMockTask({ id: 'task3' });
      
      task2.dependencies.requires = ['task1'];
      task3.dependencies.requires = ['task1', 'task2'];
      
      graph.addTask(task1 as any);
      graph.addTask(task2 as any);
      graph.addTask(task3 as any);
      
      const order = graph.getExecutionOrder();
      expect(order).toEqual(['task1', 'task2', 'task3']);
    });

    it('should detect dependency cycles', () => {
      const graph = new TaskGraphImpl();
      
      const task1 = createMockTask({ id: 'task1' });
      const task2 = createMockTask({ id: 'task2' });
      const task3 = createMockTask({ id: 'task3' });
      
      graph.addTask(task1 as any);
      graph.addTask(task2 as any);
      graph.addTask(task3 as any);
      
      graph.addDependency('task1', 'task2');
      graph.addDependency('task2', 'task3');
      
      expect(() => graph.addDependency('task3', 'task1'))
        .toThrow('Adding dependency would create a cycle');
    });

    it('should calculate critical path', () => {
      const graph = new TaskGraphImpl();
      
      const task1 = createMockTask({ id: 'task1' });
      const task2 = createMockTask({ id: 'task2' });
      const task3 = createMockTask({ id: 'task3' });
      const task4 = createMockTask({ id: 'task4' });
      
      graph.addTask(task1 as any);
      graph.addTask(task2 as any);
      graph.addTask(task3 as any);
      graph.addTask(task4 as any);
      
      graph.addDependency('task1', 'task2');
      graph.addDependency('task2', 'task3');
      graph.addDependency('task3', 'task4');
      
      const criticalPath = graph.getCriticalPath();
      expect(criticalPath).toEqual(['task1', 'task2', 'task3', 'task4']);
    });
  });

  describe('Task State Machine', () => {
    it('should transition states correctly', async () => {
      const stateMachine = new TaskStateMachineImpl('test-task');
      
      expect(stateMachine.currentState).toBe(TaskStatus.CREATED);
      
      await stateMachine.transition(TaskStatus.QUEUED);
      expect(stateMachine.currentState).toBe(TaskStatus.QUEUED);
      
      await stateMachine.transition(TaskStatus.RUNNING);
      expect(stateMachine.currentState).toBe(TaskStatus.RUNNING);
      
      await stateMachine.transition(TaskStatus.COMPLETED);
      expect(stateMachine.currentState).toBe(TaskStatus.COMPLETED);
    });

    it('should prevent invalid transitions', async () => {
      const stateMachine = new TaskStateMachineImpl('test-task');
      
      expect(stateMachine.currentState).toBe(TaskStatus.CREATED);
      
      // Cannot transition directly from CREATED to COMPLETED
      const result = await stateMachine.transition(TaskStatus.COMPLETED);
      expect(result).toBe(false);
      expect(stateMachine.currentState).toBe(TaskStatus.CREATED);
    });

    it('should track state history', async () => {
      const stateMachine = new TaskStateMachineImpl('test-task');
      
      await stateMachine.transition(TaskStatus.QUEUED);
      await stateMachine.transition(TaskStatus.RUNNING);
      await stateMachine.transition(TaskStatus.COMPLETED);
      
      const history = stateMachine.getHistory();
      expect(history).toHaveLength(4); // Initial + 3 transitions
      expect(history[1].from).toBe(TaskStatus.CREATED);
      expect(history[1].to).toBe(TaskStatus.QUEUED);
    });
  });

  describe('Task Scheduling', () => {
    it('should schedule tasks for future execution', async () => {
      const scheduler = new AdvancedTaskScheduler();
      scheduler.start();
      
      const task = createMockTask({ id: 'scheduled-task' });
      const futureTime = new Date(Date.now() + 1000);
      
      const taskId = await scheduler.schedule(task as any, futureTime);
      expect(taskId).toBe('scheduled-task');
      
      const scheduled = await scheduler.getScheduledTasks();
      expect(scheduled).toHaveLength(1);
      
      scheduler.stop();
    });

    it('should handle recurring tasks', async () => {
      const scheduler = new AdvancedTaskScheduler();
      scheduler.start();
      
      const task = createMockTask({ id: 'recurring-task' });
      
      await scheduler.scheduleRecurring(task as any, {
        interval: 100, // Every 100ms
        maxRuns: 3
      });
      
      const scheduled = await scheduler.getScheduledTasks();
      expect(scheduled).toHaveLength(1);
      
      scheduler.stop();
    });
  });

  describe('Task Monitoring', () => {
    it('should monitor task execution', async () => {
      const monitor = new AdvancedTaskMonitor();
      const task = createMockTask({ id: 'monitored-task' });
      
      monitor.startMonitoring(task as any);
      
      // Simulate some metrics
      monitor.updateMetrics('monitored-task', {
        executionTime: 100,
        cpuUsage: 50,
        memoryUsage: 256
      });
      
      const metrics = monitor.getMetrics('monitored-task');
      expect(metrics?.executionTime).toBe(100);
      expect(metrics?.cpuUsage).toBe(50);
      expect(metrics?.memoryUsage).toBe(256);
      
      monitor.stopMonitoring('monitored-task');
    });

    it('should generate health status', () => {
      const monitor = new AdvancedTaskMonitor();
      
      const health = monitor.getHealthStatus();
      expect(health.healthy).toBe(true);
      expect(health.activeTasks).toBe(0);
      expect(health.errorRate).toBe(0);
    });

    it('should generate performance reports', () => {
      const monitor = new AdvancedTaskMonitor();
      
      const report = monitor.getPerformanceReport();
      expect(report.tasksProcessed).toBe(0);
      expect(report.successRate).toBe(0);
      expect(report.topErrors).toHaveLength(0);
    });
  });

  describe('Task Aggregation', () => {
    it('should aggregate task results', async () => {
      const aggregator = new AdvancedTaskAggregator();
      
      const results = [
        {
          taskId: 'task1',
          status: TaskStatus.COMPLETED,
          duration: 100,
          startedAt: new Date(),
          completedAt: new Date()
        },
        {
          taskId: 'task2',
          status: TaskStatus.COMPLETED,
          duration: 200,
          startedAt: new Date(),
          completedAt: new Date()
        },
        {
          taskId: 'task3',
          status: TaskStatus.FAILED,
          duration: 50,
          error: { code: 'ERROR', message: 'Failed', timestamp: new Date() },
          startedAt: new Date(),
          completedAt: new Date()
        }
      ];
      
      const aggregated = await aggregator.aggregate(results);
      
      expect(aggregated.totalTasks).toBe(3);
      expect(aggregated.successful).toBe(2);
      expect(aggregated.failed).toBe(1);
      expect(aggregated.averageDuration).toBe(350 / 3);
    });

    it('should calculate statistics', () => {
      const aggregator = new AdvancedTaskAggregator();
      
      const results = [
        {
          taskId: 'task1',
          status: TaskStatus.COMPLETED,
          duration: 100,
          startedAt: new Date(),
          completedAt: new Date()
        },
        {
          taskId: 'task2',
          status: TaskStatus.COMPLETED,
          duration: 200,
          startedAt: new Date(),
          completedAt: new Date()
        }
      ];
      
      const stats = aggregator.calculateStatistics(results);
      
      expect(stats.count).toBe(2);
      expect(stats.successRate).toBe(1);
      expect(stats.failureRate).toBe(0);
      expect(stats.averageDuration).toBe(150);
      expect(stats.medianDuration).toBe(150);
      expect(stats.minDuration).toBe(100);
      expect(stats.maxDuration).toBe(200);
    });

    it('should generate comprehensive reports', () => {
      const aggregator = new AdvancedTaskAggregator();
      
      const results = [
        {
          taskId: 'task1',
          status: TaskStatus.COMPLETED,
          duration: 100,
          startedAt: new Date(),
          completedAt: new Date()
        }
      ];
      
      const report = aggregator.generateReport(results);
      
      expect(report.tasksProcessed).toBe(1);
      expect(report.statistics.count).toBe(1);
      expect(report.recommendations).toHaveLength(1);
    });
  });

  describe('Error Handling', () => {
    it('should handle task not found errors', async () => {
      await expect(taskManager.cancelTask('non-existent'))
        .rejects.toThrow(TaskNotFoundError);
    });

    it('should handle task timeout', async () => {
      const task = await taskManager.createTask({
        name: 'Timeout Task',
        handler: async () => {
          await delay(10000); // Longer than timeout
          return {
            taskId: 'timeout',
            status: TaskStatus.COMPLETED,
            startedAt: new Date(),
            completedAt: new Date()
          };
        },
        options: {
          timeout: 100 // Very short timeout
        },
        payload: {}
      });

      await taskManager.submitTask(task);
      await delay(200);

      const result = await taskManager.getTaskResult(task.metadata.id);
      expect(result?.status).toBe(TaskStatus.FAILED);
      expect(result?.error?.code).toBe('TIMEOUT');
    });
  });

  describe('Integration Tests', () => {
    it('should handle complete task lifecycle', async () => {
      // Create task
      const task = await taskManager.createTask({
        name: 'Lifecycle Task',
        handler: async (t, ctx) => ({
          taskId: t.metadata.id,
          status: TaskStatus.COMPLETED,
          data: { result: 'success' },
          startedAt: new Date(),
          completedAt: new Date()
        }),
        payload: { input: 'test' }
      });

      // Submit task
      const taskId = await taskManager.submitTask(task);
      
      // Wait for completion
      await waitFor(async () => {
        const result = await taskManager.getTaskResult(taskId);
        return result?.status === TaskStatus.COMPLETED;
      });

      // Verify result
      const result = await taskManager.getTaskResult(taskId);
      expect(result?.data).toEqual({ result: 'success' });

      // Check health status
      const health = taskManager.getHealthStatus();
      expect(health.healthy).toBe(true);

      // Generate report
      const report = await taskManager.generateReport();
      expect(report.tasksProcessed).toBeGreaterThan(0);
    });

    it('should handle complex dependency chain', async () => {
      // Create tasks with dependencies
      const task1 = await taskManager.createTask({
        name: 'Task 1',
        handler: async () => ({
          taskId: 'task1',
          status: TaskStatus.COMPLETED,
          data: { step: 1 },
          startedAt: new Date(),
          completedAt: new Date()
        }),
        payload: {}
      });

      const task2 = await taskManager.createTask({
        name: 'Task 2',
        handler: async () => ({
          taskId: 'task2',
          status: TaskStatus.COMPLETED,
          data: { step: 2 },
          startedAt: new Date(),
          completedAt: new Date()
        }),
        dependencies: ['task1'],
        payload: {}
      });

      const task3 = await taskManager.createTask({
        name: 'Task 3',
        handler: async () => ({
          taskId: 'task3',
          status: TaskStatus.COMPLETED,
          data: { step: 3 },
          startedAt: new Date(),
          completedAt: new Date()
        }),
        dependencies: ['task1', 'task2'],
        payload: {}
      });

      // Submit all tasks
      await taskManager.submitBatch([task1, task2, task3]);

      // Wait for all to complete
      await waitFor(async () => {
        const result3 = await taskManager.getTaskResult(task3.metadata.id);
        return result3?.status === TaskStatus.COMPLETED;
      }, 10000);

      // Verify execution order
      const result1 = await taskManager.getTaskResult(task1.metadata.id);
      const result2 = await taskManager.getTaskResult(task2.metadata.id);
      const result3 = await taskManager.getTaskResult(task3.metadata.id);

      expect(result1?.status).toBe(TaskStatus.COMPLETED);
      expect(result2?.status).toBe(TaskStatus.COMPLETED);
      expect(result3?.status).toBe(TaskStatus.COMPLETED);
    });
  });
});
