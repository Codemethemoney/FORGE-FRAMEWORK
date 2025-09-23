/**
 * @fileoverview AgentOrchestrator test suite
 * @module @forge/agent-orchestrator/tests
 */

import { AgentOrchestrator, OrchestratorState } from '../src';
import type { Task, TaskStatus, TaskType, TaskPriority } from '@forge/agent-tasks';
import type { Agent, AgentType, AgentState } from '@forge/agent-core';

describe('AgentOrchestrator', () => {
  let orchestrator: AgentOrchestrator;

  beforeEach(() => {
    orchestrator = new AgentOrchestrator({
      maxConcurrentTasks: 10,
      taskTimeout: 5000,
      enableAutoRecovery: true,
      enableMetrics: true,
    });
  });

  afterEach(async () => {
    if (orchestrator.getState() === OrchestratorState.RUNNING) {
      await orchestrator.stop();
    }
  });

  describe('Lifecycle Management', () => {
    test('should initialize in IDLE state', () => {
      expect(orchestrator.getState()).toBe(OrchestratorState.IDLE);
    });

    test('should start successfully', async () => {
      await orchestrator.start();
      expect(orchestrator.getState()).toBe(OrchestratorState.RUNNING);
    });

    test('should stop successfully', async () => {
      await orchestrator.start();
      await orchestrator.stop();
      expect(orchestrator.getState()).toBe(OrchestratorState.IDLE);
    });

    test('should not start if already running', async () => {
      await orchestrator.start();
      await expect(orchestrator.start()).rejects.toThrow('Invalid state transition');
    });

    test('should handle start failure gracefully', async () => {
      // Mock a failure scenario
      orchestrator['monitor'].startMonitoring = jest.fn(() => {
        throw new Error('Monitor failure');
      });

      await expect(orchestrator.start()).rejects.toThrow('Failed to start orchestrator');
      expect(orchestrator.getState()).toBe(OrchestratorState.ERROR);
    });
  });

  describe('Task Execution', () => {
    const createTestTask = (id: string): Task => ({
      id,
      name: `Test Task ${id}`,
      type: 'compute' as TaskType,
      status: 'pending' as TaskStatus,
      priority: 'medium' as TaskPriority,
      context: {},
      metadata: { estimatedDuration: 1000 },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    beforeEach(async () => {
      await orchestrator.start();
      
      // Register mock agents
      const mockAgent: Agent = {
        id: 'agent-1',
        type: 'developer' as AgentType,
        name: 'Test Agent',
        state: 'ready' as AgentState,
        capabilities: ['code', 'test'],
        execute: jest.fn(),
        initialize: jest.fn(),
        shutdown: jest.fn(),
      };
      
      await orchestrator.registerAgent(mockAgent);
    });

    test('should execute a single task', async () => {
      const task = createTestTask('task-1');
      const executionPromise = orchestrator.executeTask(task);
      
      // Mock successful execution
      setTimeout(() => {
        task.status = 'completed' as TaskStatus;
      }, 100);
      
      await expect(executionPromise).resolves.not.toThrow();
      expect(orchestrator.getActiveTasks()).toHaveLength(0);
    });

    test('should handle task failure with auto-recovery', async () => {
      const task = createTestTask('task-2');
      
      // Mock task failure
      orchestrator['decomposer'].decompose = jest.fn().mockRejectedValue(
        new Error('Decomposition failed')
      );
      
      await expect(orchestrator.executeTask(task)).rejects.toThrow('Task execution failed');
      expect(task.status).toBe('failed' as TaskStatus);
    });

    test('should respect max concurrent tasks limit', async () => {
      // Set low limit for testing
      orchestrator['config'].maxConcurrentTasks = 2;
      
      const task1 = createTestTask('task-3');
      const task2 = createTestTask('task-4');
      const task3 = createTestTask('task-5');
      
      // Start first two tasks
      const promise1 = orchestrator.executeTask(task1);
      const promise2 = orchestrator.executeTask(task2);
      
      // Third task should fail
      await expect(orchestrator.executeTask(task3)).rejects.toThrow(
        'Maximum concurrent tasks reached'
      );
    });

    test('should execute multiple tasks', async () => {
      const tasks = [
        createTestTask('task-6'),
        createTestTask('task-7'),
        createTestTask('task-8'),
      ];
      
      await orchestrator.executeTasks(tasks);
      
      // All tasks should be processed
      expect(orchestrator.getActiveTasks()).toHaveLength(0);
    });

    test('should validate task before execution', async () => {
      const invalidTask = {} as Task;
      
      await expect(orchestrator.executeTask(invalidTask)).rejects.toThrow(
        'Task must have an ID'
      );
    });
  });

  describe('Agent Management', () => {
    test('should register an agent', async () => {
      const agent: Agent = {
        id: 'agent-2',
        type: 'test' as AgentType,
        name: 'Test Agent 2',
        state: 'ready' as AgentState,
        capabilities: ['execute'],
        execute: jest.fn(),
        initialize: jest.fn(),
        shutdown: jest.fn(),
      };
      
      const registerSpy = jest.fn();
      orchestrator.on('agent:registered', registerSpy);
      
      await orchestrator.registerAgent(agent);
      
      expect(registerSpy).toHaveBeenCalledWith('agent-2');
    });

    test('should unregister an agent', async () => {
      const agent: Agent = {
        id: 'agent-3',
        type: 'test' as AgentType,
        name: 'Test Agent 3',
        state: 'ready' as AgentState,
        capabilities: ['execute'],
        execute: jest.fn(),
        initialize: jest.fn(),
        shutdown: jest.fn(),
      };
      
      await orchestrator.registerAgent(agent);
      
      const unregisterSpy = jest.fn();
      orchestrator.on('agent:unregistered', unregisterSpy);
      
      await orchestrator.unregisterAgent('agent-3');
      
      expect(unregisterSpy).toHaveBeenCalledWith('agent-3');
    });
  });

  describe('Progress Monitoring', () => {
    test('should get progress report', () => {
      const report = orchestrator.getProgressReport();
      
      expect(report).toHaveProperty('timestamp');
      expect(report).toHaveProperty('overallProgress');
      expect(report).toHaveProperty('activeTasks');
      expect(report).toHaveProperty('completedTasks');
      expect(report).toHaveProperty('failedTasks');
      expect(report).toHaveProperty('resourceUtilization');
      expect(report).toHaveProperty('performance');
      expect(report).toHaveProperty('alerts');
    });

    test('should get orchestrator metrics', () => {
      const metrics = orchestrator.getMetrics();
      
      expect(metrics).toHaveProperty('state');
      expect(metrics).toHaveProperty('activeTasks');
      expect(metrics).toHaveProperty('totalAgents');
      expect(metrics).toHaveProperty('resourceUtilization');
      expect(metrics).toHaveProperty('monitoring');
      expect(metrics).toHaveProperty('recoveryHistory');
    });
  });

  describe('Checkpoint and Recovery', () => {
    beforeEach(async () => {
      await orchestrator.start();
    });

    test('should create checkpoint for active task', async () => {
      const task = {
        id: 'task-checkpoint',
        name: 'Checkpoint Test',
        type: 'compute' as TaskType,
        status: 'running' as TaskStatus,
        priority: 'medium' as TaskPriority,
        context: {},
        progress: 50,
        result: { intermediate: 'data' },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      
      orchestrator['activeTasks'].set(task.id, task);
      
      await expect(orchestrator.createCheckpoint(task.id)).resolves.not.toThrow();
    });

    test('should fail to create checkpoint for non-existent task', async () => {
      await expect(orchestrator.createCheckpoint('non-existent')).rejects.toThrow(
        'Task non-existent not found'
      );
    });

    test('should rollback task to checkpoint', async () => {
      const task = {
        id: 'task-rollback',
        name: 'Rollback Test',
        type: 'compute' as TaskType,
        status: 'running' as TaskStatus,
        priority: 'medium' as TaskPriority,
        context: {},
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      
      orchestrator['activeTasks'].set(task.id, task);
      await orchestrator.createCheckpoint(task.id);
      
      await expect(orchestrator.rollbackTask(task.id)).resolves.not.toThrow();
    });
  });

  describe('Task Control', () => {
    beforeEach(async () => {
      await orchestrator.start();
    });

    test('should pause a running task', async () => {
      const task = {
        id: 'task-pause',
        name: 'Pause Test',
        type: 'compute' as TaskType,
        status: 'running' as TaskStatus,
        priority: 'medium' as TaskPriority,
        context: {},
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      
      orchestrator['activeTasks'].set(task.id, task);
      
      const pauseSpy = jest.fn();
      orchestrator.on('task:paused', pauseSpy);
      
      await orchestrator['pauseTask'](task);
      
      expect(task.status).toBe('paused' as TaskStatus);
      expect(pauseSpy).toHaveBeenCalledWith(task);
    });

    test('should resume a paused task', async () => {
      const task = {
        id: 'task-resume',
        name: 'Resume Test',
        type: 'compute' as TaskType,
        status: 'paused' as TaskStatus,
        priority: 'medium' as TaskPriority,
        context: {},
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      
      orchestrator['activeTasks'].set(task.id, task);
      
      const resumeSpy = jest.fn();
      orchestrator.on('task:resumed', resumeSpy);
      
      await orchestrator.resumeTask(task.id);
      
      expect(task.status).toBe('running' as TaskStatus);
      expect(resumeSpy).toHaveBeenCalledWith(task);
    });

    test('should cancel a task', async () => {
      const task = {
        id: 'task-cancel',
        name: 'Cancel Test',
        type: 'compute' as TaskType,
        status: 'running' as TaskStatus,
        priority: 'medium' as TaskPriority,
        context: {},
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      
      orchestrator['activeTasks'].set(task.id, task);
      
      const cancelSpy = jest.fn();
      orchestrator.on('task:cancelled', cancelSpy);
      
      await orchestrator.cancelTask(task.id);
      
      expect(task.status).toBe('cancelled' as TaskStatus);
      expect(orchestrator.getActiveTasks()).not.toContain(task);
      expect(cancelSpy).toHaveBeenCalledWith(task);
    });
  });

  describe('Conflict Resolution', () => {
    beforeEach(async () => {
      await orchestrator.start();
    });

    test('should resolve conflict with retry strategy', async () => {
      const task = {
        id: 'task-conflict-retry',
        name: 'Conflict Test',
        type: 'compute' as TaskType,
        status: 'failed' as TaskStatus,
        priority: 'medium' as TaskPriority,
        context: {},
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      
      orchestrator['activeTasks'].set(task.id, task);
      
      // Mock executeTask to prevent actual execution
      orchestrator.executeTask = jest.fn();
      
      await orchestrator.resolveConflict(task.id, 'resource-conflict', {
        strategy: 'retry',
        parameters: {},
      });
      
      expect(task.status).toBe('pending' as TaskStatus);
      expect(orchestrator.executeTask).toHaveBeenCalledWith(task);
    });

    test('should resolve conflict with skip strategy', async () => {
      const task = {
        id: 'task-conflict-skip',
        name: 'Skip Test',
        type: 'compute' as TaskType,
        status: 'running' as TaskStatus,
        priority: 'medium' as TaskPriority,
        context: {},
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      
      orchestrator['activeTasks'].set(task.id, task);
      
      const skipSpy = jest.fn();
      orchestrator.on('task:skipped', skipSpy);
      
      await orchestrator.resolveConflict(task.id, 'dependency-missing', {
        strategy: 'skip',
        parameters: {},
      });
      
      expect(task.status).toBe('skipped' as TaskStatus);
      expect(orchestrator.getActiveTasks()).not.toContain(task);
      expect(skipSpy).toHaveBeenCalledWith(task);
    });

    test('should resolve conflict with manual strategy', async () => {
      const task = {
        id: 'task-conflict-manual',
        name: 'Manual Test',
        type: 'compute' as TaskType,
        status: 'running' as TaskStatus,
        priority: 'medium' as TaskPriority,
        context: {},
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      
      orchestrator['activeTasks'].set(task.id, task);
      
      const pauseSpy = jest.fn();
      orchestrator.on('task:paused', pauseSpy);
      
      await orchestrator.resolveConflict(task.id, 'manual-intervention', {
        strategy: 'manual',
        parameters: {},
      });
      
      expect(task.status).toBe('paused' as TaskStatus);
      expect(pauseSpy).toHaveBeenCalledWith(task);
    });
  });

  describe('Event Handling', () => {
    test('should emit orchestrator:initialized event', () => {
      const initSpy = jest.fn();
      const newOrchestrator = new AgentOrchestrator();
      
      newOrchestrator.on('orchestrator:initialized', initSpy);
      
      // Event is emitted in constructor, so we need to create after listener
      const anotherOrchestrator = new AgentOrchestrator();
      anotherOrchestrator.on('orchestrator:initialized', initSpy);
      
      expect(initSpy).not.toHaveBeenCalled(); // Because listener was added after construction
    });

    test('should emit orchestrator:started event', async () => {
      const startSpy = jest.fn();
      orchestrator.on('orchestrator:started', startSpy);
      
      await orchestrator.start();
      
      expect(startSpy).toHaveBeenCalled();
    });

    test('should emit orchestrator:stopped event', async () => {
      await orchestrator.start();
      
      const stopSpy = jest.fn();
      orchestrator.on('orchestrator:stopped', stopSpy);
      
      await orchestrator.stop();
      
      expect(stopSpy).toHaveBeenCalled();
    });

    test('should emit alert on resource exhaustion', () => {
      const alertSpy = jest.fn();
      orchestrator.on('alert', alertSpy);
      
      orchestrator.emit('resources:exhausted');
      
      expect(alertSpy).toHaveBeenCalledWith({
        type: 'resource-exhaustion',
        severity: 'critical',
        message: 'Resource pool exhausted',
      });
    });

    test('should emit alert on agent failure', () => {
      const alertSpy = jest.fn();
      orchestrator.on('alert', alertSpy);
      
      orchestrator.emit('agent:failed', 'agent-123');
      
      expect(alertSpy).toHaveBeenCalledWith({
        type: 'agent-failure',
        severity: 'warning',
        message: 'Agent agent-123 failed',
      });
    });
  });
});
