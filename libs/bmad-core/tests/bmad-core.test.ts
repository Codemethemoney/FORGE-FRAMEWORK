/**
 * B-Mad Core Tests
 * @module bmad-core/tests
 * @description Comprehensive test suite for B-Mad Core Framework
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  BMadCore,
  BMadTask,
  TaskStatus,
  TaskType,
  ComplexityLevel,
  BMadEventType,
  BMadEventBus,
  TaskLifecycleManager,
  StateManager,
  RecursionController,
  PerformanceMonitor,
  ErrorHandler,
  BMadError,
  CircularDependencyError,
  RecursionLimitError
} from '../src';

describe('BMadCore', () => {
  let bmadCore: BMadCore;

  beforeEach(async () => {
    bmadCore = BMadCore.getInstance();
    await bmadCore.initialize({
      recursion: {
        maxDepth: 5,
        maxBreadth: 50,
        timeoutMs: 30000,
        memoryLimitMB: 200
      },
      performanceThresholds: {
        taskCreationMs: 10,
        stateTransitionMs: 5,
        eventPropagationMs: 2,
        memoryLimitMB: 50
      }
    });
  });

  afterEach(async () => {
    await bmadCore.shutdown();
  });

  describe('Task Creation', () => {
    it('should create a task successfully', async () => {
      const task = await bmadCore.createTask({
        name: 'Test Task',
        description: 'A test task for validation',
        type: TaskType.ATOMIC,
        complexity: ComplexityLevel.SIMPLE
      });

      expect(task).toBeDefined();
      expect(task.id).toBeDefined();
      expect(task.name).toBe('Test Task');
      expect(task.status).toBe(TaskStatus.PENDING);
      expect(task.confidence).toBe(1.0);
      expect(task.level).toBe(0);
    });

    it('should create a task with dependencies', async () => {
      const task1 = await bmadCore.createTask({
        name: 'Task 1',
        description: 'First task'
      });

      const task2 = await bmadCore.createTask({
        name: 'Task 2',
        description: 'Second task with dependency',
        dependencies: [task1.id]
      });

      expect(task2.dependencies).toContain(task1.id);
    });

    it('should create nested tasks respecting recursion limits', async () => {
      let currentTask = await bmadCore.createTask({
        name: 'Root Task',
        description: 'Root of the hierarchy'
      });

      // Create nested tasks up to max depth (5)
      for (let i = 1; i < 5; i++) {
        currentTask = await bmadCore.createTask({
          name: `Level ${i} Task`,
          description: `Task at level ${i}`,
          parentId: currentTask.id
        });
        expect(currentTask.level).toBe(i);
      }

      // Should throw when exceeding max depth
      await expect(
        bmadCore.createTask({
          name: 'Too Deep Task',
          description: 'This should exceed max depth',
          parentId: currentTask.id
        })
      ).rejects.toThrow('Maximum recursion depth');
    });

    it('should measure task creation performance', async () => {
      const startTime = performance.now();
      
      const task = await bmadCore.createTask({
        name: 'Performance Test Task',
        description: 'Testing creation performance'
      });
      
      const duration = performance.now() - startTime;
      
      expect(task).toBeDefined();
      expect(duration).toBeLessThan(10); // Should be < 10ms
    });
  });

  describe('Task Lifecycle Management', () => {
    let task: BMadTask;

    beforeEach(async () => {
      task = await bmadCore.createTask({
        name: 'Lifecycle Test Task',
        description: 'Task for lifecycle testing'
      });
    });

    it('should transition task through valid states', async () => {
      // PENDING -> DECOMPOSING
      task = await bmadCore.transitionTask(task.id, TaskStatus.DECOMPOSING);
      expect(task.status).toBe(TaskStatus.DECOMPOSING);

      // DECOMPOSING -> MAPPED
      task = await bmadCore.transitionTask(task.id, TaskStatus.MAPPED);
      expect(task.status).toBe(TaskStatus.MAPPED);

      // MAPPED -> VALIDATING
      task = await bmadCore.transitionTask(task.id, TaskStatus.VALIDATING);
      expect(task.status).toBe(TaskStatus.VALIDATING);

      // VALIDATING -> EXECUTING
      task = await bmadCore.transitionTask(task.id, TaskStatus.EXECUTING);
      expect(task.status).toBe(TaskStatus.EXECUTING);

      // EXECUTING -> ASSEMBLING
      task = await bmadCore.transitionTask(task.id, TaskStatus.ASSEMBLING);
      expect(task.status).toBe(TaskStatus.ASSEMBLING);

      // ASSEMBLING -> DELIVERED
      task = await bmadCore.transitionTask(task.id, TaskStatus.DELIVERED);
      expect(task.status).toBe(TaskStatus.DELIVERED);
    });

    it('should reject invalid state transitions', async () => {
      // PENDING -> DELIVERED (invalid)
      await expect(
        bmadCore.transitionTask(task.id, TaskStatus.DELIVERED)
      ).rejects.toThrow('Invalid transition');
    });

    it('should measure state transition performance', async () => {
      const startTime = performance.now();
      
      await bmadCore.transitionTask(task.id, TaskStatus.DECOMPOSING);
      
      const duration = performance.now() - startTime;
      expect(duration).toBeLessThan(5); // Should be < 5ms
    });

    it('should handle task cancellation', async () => {
      task = await bmadCore.transitionTask(task.id, TaskStatus.CANCELLED);
      expect(task.status).toBe(TaskStatus.CANCELLED);

      // Cannot transition from CANCELLED
      await expect(
        bmadCore.transitionTask(task.id, TaskStatus.PENDING)
      ).rejects.toThrow('Invalid transition');
    });

    it('should allow retry after failure', async () => {
      // Move to DECOMPOSING
      task = await bmadCore.transitionTask(task.id, TaskStatus.DECOMPOSING);
      
      // Fail the task
      task = await bmadCore.transitionTask(task.id, TaskStatus.FAILED);
      expect(task.status).toBe(TaskStatus.FAILED);

      // Retry by moving back to PENDING
      task = await bmadCore.transitionTask(task.id, TaskStatus.PENDING);
      expect(task.status).toBe(TaskStatus.PENDING);
    });
  });

  describe('Event System', () => {
    it('should emit and receive events', async () => {
      const eventBus = bmadCore.events;
      const receivedEvents: any[] = [];

      const unsubscribe = eventBus.subscribe(BMadEventType.TASK_CREATED, (event) => {
        receivedEvents.push(event);
      });

      const task = await bmadCore.createTask({
        name: 'Event Test Task',
        description: 'Testing event emission'
      });

      // Wait for event propagation
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(receivedEvents).toHaveLength(1);
      expect(receivedEvents[0].type).toBe(BMadEventType.TASK_CREATED);
      expect(receivedEvents[0].payload.id).toBe(task.id);

      unsubscribe();
    });

    it('should measure event propagation performance', async () => {
      const eventBus = bmadCore.events;
      let eventTime: number = 0;

      eventBus.subscribe(BMadEventType.TASK_CREATED, () => {
        eventTime = performance.now();
      });

      const startTime = performance.now();
      await bmadCore.createTask({
        name: 'Event Performance Task',
        description: 'Testing event performance'
      });

      await new Promise(resolve => setTimeout(resolve, 10));
      
      const propagationTime = eventTime - startTime;
      expect(propagationTime).toBeLessThan(2); // Should be < 2ms
    });

    it('should maintain event history', async () => {
      const eventBus = bmadCore.events;
      
      await bmadCore.createTask({
        name: 'History Task 1',
        description: 'First task'
      });

      await bmadCore.createTask({
        name: 'History Task 2',
        description: 'Second task'
      });

      const history = eventBus.getHistory({
        type: BMadEventType.TASK_CREATED
      });

      expect(history.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('State Management', () => {
    it('should persist and recover task state', async () => {
      const task = await bmadCore.createTask({
        name: 'State Test Task',
        description: 'Testing state persistence'
      });

      // Load task from state
      const loadedTask = await bmadCore.getTask(task.id);
      
      expect(loadedTask).toBeDefined();
      expect(loadedTask?.id).toBe(task.id);
      expect(loadedTask?.name).toBe(task.name);
    });

    it('should create and restore snapshots', async () => {
      // Create some tasks
      const task1 = await bmadCore.createTask({
        name: 'Snapshot Task 1',
        description: 'First task'
      });

      const task2 = await bmadCore.createTask({
        name: 'Snapshot Task 2',
        description: 'Second task'
      });

      // Create snapshot
      const snapshotId = await bmadCore.createSnapshot('test-snapshot');
      expect(snapshotId).toBeDefined();

      // Modify tasks
      await bmadCore.transitionTask(task1.id, TaskStatus.DECOMPOSING);
      await bmadCore.transitionTask(task2.id, TaskStatus.CANCELLED);

      // Restore snapshot
      await bmadCore.restoreSnapshot(snapshotId);

      // Check tasks are restored
      const restored1 = await bmadCore.getTask(task1.id);
      const restored2 = await bmadCore.getTask(task2.id);

      expect(restored1?.status).toBe(TaskStatus.PENDING);
      expect(restored2?.status).toBe(TaskStatus.PENDING);
    });

    it('should get tasks by status', async () => {
      await bmadCore.createTask({
        name: 'Pending Task',
        description: 'Should be pending'
      });

      const task2 = await bmadCore.createTask({
        name: 'Executing Task',
        description: 'Will be executing'
      });

      // Move task2 through states to EXECUTING
      await bmadCore.transitionTask(task2.id, TaskStatus.DECOMPOSING);
      await bmadCore.transitionTask(task2.id, TaskStatus.MAPPED);
      await bmadCore.transitionTask(task2.id, TaskStatus.VALIDATING);
      await bmadCore.transitionTask(task2.id, TaskStatus.EXECUTING);

      const pendingTasks = bmadCore.state.getTasksByStatus(TaskStatus.PENDING);
      const executingTasks = bmadCore.state.getTasksByStatus(TaskStatus.EXECUTING);

      expect(pendingTasks.length).toBeGreaterThanOrEqual(1);
      expect(executingTasks).toHaveLength(1);
      expect(executingTasks[0].id).toBe(task2.id);
    });
  });

  describe('Circular Dependency Detection', () => {
    it('should detect circular dependencies', async () => {
      const task1 = await bmadCore.createTask({
        name: 'Task A',
        description: 'First task'
      });

      const task2 = await bmadCore.createTask({
        name: 'Task B',
        description: 'Second task',
        dependencies: [task1.id]
      });

      const task3 = await bmadCore.createTask({
        name: 'Task C',
        description: 'Third task',
        dependencies: [task2.id]
      });

      // Create circular dependency
      task1.dependencies = [task3.id];
      await bmadCore.state.saveTaskState(task1);

      const result = bmadCore.detectCircularDependencies();
      
      expect(result.hasCircularDependency).toBe(true);
      expect(result.cycles.length).toBeGreaterThan(0);
      expect(result.affectedTasks.size).toBeGreaterThan(0);
      expect(result.suggestion).toBeDefined();
    });

    it('should pass when no circular dependencies exist', async () => {
      await bmadCore.createTask({
        name: 'Independent Task 1',
        description: 'No dependencies'
      });

      await bmadCore.createTask({
        name: 'Independent Task 2',
        description: 'No dependencies'
      });

      const result = bmadCore.detectCircularDependencies();
      
      expect(result.hasCircularDependency).toBe(false);
      expect(result.cycles).toHaveLength(0);
    });
  });

  describe('Performance Monitoring', () => {
    it('should collect performance metrics', async () => {
      // Perform some operations
      await bmadCore.createTask({
        name: 'Metrics Task',
        description: 'For metrics collection'
      });

      const report = bmadCore.getPerformanceReport(60000);
      
      expect(report).toBeDefined();
      expect(report.aggregatedMetrics).toBeDefined();
      expect(report.systemMetrics).toBeDefined();
      expect(report.summary.health).toMatch(/healthy|warning|critical/);
    });

    it('should track memory usage', () => {
      const systemMetrics = bmadCore.performance.getSystemMetrics();
      
      expect(systemMetrics.memoryUsageMB).toBeDefined();
      expect(systemMetrics.memoryUsageMB.heapUsed).toBeGreaterThan(0);
      expect(systemMetrics.memoryUsageMB.heapUsed).toBeLessThan(50); // Should be under 50MB base
    });

    it('should detect performance degradation', async () => {
      const violations: any[] = [];
      
      bmadCore.performance.on('threshold-violation', (violation) => {
        violations.push(violation);
      });

      // Simulate slow operation
      bmadCore.performance.recordMetric('task_creation_ms', 15); // > 10ms threshold
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(violations.length).toBeGreaterThan(0);
      expect(violations[0].metric.name).toBe('task_creation_ms');
    });
  });

  describe('Error Handling', () => {
    it('should handle errors gracefully', async () => {
      const error = new BMadError(
        'Test error',
        'TEST_ERROR',
        { testContext: true }
      );

      const result = await bmadCore.errors.handleError(error);
      
      expect(result).toBeDefined();
      expect(result.success).toBeDefined();
      expect(result.strategy).toBeDefined();
    });

    it('should track error statistics', async () => {
      // Generate some errors
      await bmadCore.errors.handleError(
        new BMadError('Error 1', 'ERROR_1')
      );
      
      await bmadCore.errors.handleError(
        new CircularDependencyError('Circular dependency', {})
      );

      const stats = bmadCore.getErrorStats(60000);
      
      expect(stats.totalErrors).toBeGreaterThanOrEqual(2);
      expect(stats.byCode).toBeDefined();
      expect(stats.errorRate).toBeDefined();
    });

    it('should apply recovery strategies', async () => {
      const retryError = new BMadError(
        'Retry error',
        'RETRY_ERROR',
        {},
        ErrorSeverity.MEDIUM,
        RecoveryStrategy.RETRY
      );

      const result = await bmadCore.errors.handleError(retryError, 'test-task');
      
      expect(result.strategy).toBe(RecoveryStrategy.RETRY);
      expect(result.success).toBe(true);
    });
  });

  describe('Integration Tests', () => {
    it('should handle complete task lifecycle with events', async () => {
      const events: any[] = [];
      
      // Subscribe to all events
      const unsubscribe = bmadCore.events.subscribeAll((event) => {
        events.push(event);
      });

      // Create and process task
      const task = await bmadCore.createTask({
        name: 'Integration Test Task',
        description: 'Full lifecycle test',
        type: TaskType.COMPOSITE,
        complexity: ComplexityLevel.MODERATE
      });

      // Process through lifecycle
      await bmadCore.transitionTask(task.id, TaskStatus.DECOMPOSING);
      await bmadCore.transitionTask(task.id, TaskStatus.MAPPED);
      await bmadCore.transitionTask(task.id, TaskStatus.VALIDATING);
      await bmadCore.transitionTask(task.id, TaskStatus.EXECUTING);
      await bmadCore.transitionTask(task.id, TaskStatus.ASSEMBLING);
      await bmadCore.transitionTask(task.id, TaskStatus.DELIVERED);

      // Wait for events
      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify events
      const eventTypes = events.map(e => e.type);
      expect(eventTypes).toContain(BMadEventType.TASK_CREATED);
      expect(eventTypes).toContain(BMadEventType.TASK_COMPLETED);

      // Verify final state
      const finalTask = await bmadCore.getTask(task.id);
      expect(finalTask?.status).toBe(TaskStatus.DELIVERED);

      unsubscribe();
    });

    it('should handle concurrent task operations', async () => {
      const taskPromises = [];

      // Create 10 tasks concurrently
      for (let i = 0; i < 10; i++) {
        taskPromises.push(
          bmadCore.createTask({
            name: `Concurrent Task ${i}`,
            description: `Concurrent test task ${i}`
          })
        );
      }

      const tasks = await Promise.all(taskPromises);
      
      expect(tasks).toHaveLength(10);
      tasks.forEach(task => {
        expect(task.id).toBeDefined();
        expect(task.status).toBe(TaskStatus.PENDING);
      });

      // Transition all tasks concurrently
      const transitionPromises = tasks.map(task =>
        bmadCore.transitionTask(task.id, TaskStatus.DECOMPOSING)
      );

      const transitionedTasks = await Promise.all(transitionPromises);
      
      transitionedTasks.forEach(task => {
        expect(task.status).toBe(TaskStatus.DECOMPOSING);
      });
    });
  });
});

// Export for re-use in other test files
export { BMadCore };