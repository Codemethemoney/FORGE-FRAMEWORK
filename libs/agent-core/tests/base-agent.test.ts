/**
 * @fileoverview Test suite for Base Agent implementation
 * @module @forge/agent-core/tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { BaseAgent, CustomAgent } from '../src/base/base-agent';
import {
  AgentConfig,
  AgentContext,
  AgentMessage,
  AgentResult,
  AgentRole,
  AgentStatus,
  AgentTask,
  LogLevel,
  Priority,
} from '../src/types';

// Mock implementation of BaseAgent for testing
class TestAgent extends BaseAgent {
  public testData: any = {};

  constructor(config?: Partial<AgentConfig>) {
    super({
      name: 'TestAgent',
      role: AgentRole.CUSTOM,
      version: '1.0.0',
      ...config,
    });
  }

  protected async onInitialize(context: AgentContext): Promise<void> {
    this.testData.initialized = true;
  }

  protected async onStart(): Promise<void> {
    this.testData.started = true;
  }

  protected async onPause(): Promise<void> {
    this.testData.paused = true;
  }

  protected async onResume(): Promise<void> {
    this.testData.resumed = true;
  }

  protected async onShutdown(): Promise<void> {
    this.testData.shutdown = true;
  }

  protected onCanHandle(task: AgentTask): boolean {
    return task.type === 'test-task';
  }

  protected async onPlan(task: AgentTask): Promise<AgentTask[]> {
    return [task];
  }

  protected async onExecute(task: AgentTask): Promise<AgentResult> {
    return {
      taskId: task.id,
      success: true,
      data: { test: 'result' },
      duration: 100,
    };
  }

  protected async onValidate(result: AgentResult): Promise<boolean> {
    return result.success;
  }

  protected async onSend(message: AgentMessage): Promise<void> {
    this.testData.sentMessage = message;
  }

  protected async onReceive(message: AgentMessage): Promise<void> {
    this.testData.receivedMessage = message;
  }
}

describe('BaseAgent', () => {
  let agent: TestAgent;

  beforeEach(() => {
    agent = new TestAgent();
  });

  afterEach(async () => {
    if (agent.status !== AgentStatus.TERMINATED) {
      await agent.shutdown();
    }
  });

  describe('initialization', () => {
    it('should initialize with correct defaults', () => {
      expect(agent.id).toBeDefined();
      expect(agent.name).toBe('TestAgent');
      expect(agent.role).toBe(AgentRole.CUSTOM);
      expect(agent.status).toBe(AgentStatus.INITIALIZING);
    });

    it('should initialize with custom config', () => {
      const customAgent = new TestAgent({
        name: 'CustomTestAgent',
        version: '2.0.0',
        maxConcurrency: 20,
      });

      expect(customAgent.name).toBe('CustomTestAgent');
      expect(customAgent.config.version).toBe('2.0.0');
      expect(customAgent.config.maxConcurrency).toBe(20);
    });

    it('should call onInitialize during initialization', async () => {
      const context: AgentContext = {
        agentId: agent.id,
        role: agent.role,
        sessionId: 'test-session',
        correlationId: 'test-correlation',
        environment: 'test',
        config: agent.config,
        metadata: {},
        startTime: Date.now(),
      };

      await agent.initialize(context);
      
      expect(agent.testData.initialized).toBe(true);
      expect(agent.status).toBe(AgentStatus.READY);
    });

    it('should throw error for invalid config', () => {
      expect(() => {
        new TestAgent({ name: '' });
      }).toThrow('Agent name is required');

      expect(() => {
        new TestAgent({ version: 'invalid' });
      }).toThrow('Valid semantic version is required');
    });
  });

  describe('lifecycle', () => {
    beforeEach(async () => {
      await agent.initialize(agent.context);
    });

    it('should start agent', async () => {
      await agent.start();
      expect(agent.testData.started).toBe(true);
      expect(agent.status).toBe(AgentStatus.READY);
    });

    it('should pause agent', async () => {
      await agent.start();
      await agent.pause();
      expect(agent.testData.paused).toBe(true);
      expect(agent.status).toBe(AgentStatus.PAUSED);
    });

    it('should resume agent', async () => {
      await agent.start();
      await agent.pause();
      await agent.resume();
      expect(agent.testData.resumed).toBe(true);
      expect(agent.status).toBe(AgentStatus.READY);
    });

    it('should shutdown agent', async () => {
      await agent.start();
      await agent.shutdown();
      expect(agent.testData.shutdown).toBe(true);
      expect(agent.status).toBe(AgentStatus.TERMINATED);
    });

    it('should prevent invalid state transitions', async () => {
      // Cannot start uninitialized agent
      const newAgent = new TestAgent();
      await expect(newAgent.start()).rejects.toThrow('Cannot start agent in status');

      // Cannot pause non-running agent
      await expect(agent.pause()).rejects.toThrow('Cannot pause agent in status');

      // Cannot resume non-paused agent
      await expect(agent.resume()).rejects.toThrow('Cannot resume agent in status');
    });
  });

  describe('task execution', () => {
    beforeEach(async () => {
      await agent.initialize(agent.context);
    });

    it('should check if agent can handle task', () => {
      const task: AgentTask = {
        id: 'test-1',
        type: 'test-task',
        priority: Priority.MEDIUM,
        payload: {},
        context: agent.context,
        createdAt: Date.now(),
      };

      expect(agent.canHandle(task)).toBe(true);
      expect(agent.canHandle({ ...task, type: 'unknown' })).toBe(false);
    });

    it('should plan task execution', async () => {
      const task: AgentTask = {
        id: 'test-1',
        type: 'test-task',
        priority: Priority.MEDIUM,
        payload: {},
        context: agent.context,
        createdAt: Date.now(),
      };

      const subtasks = await agent.plan(task);
      expect(subtasks).toHaveLength(1);
      expect(subtasks[0]).toBe(task);
    });

    it('should execute task successfully', async () => {
      const task: AgentTask = {
        id: 'test-1',
        type: 'test-task',
        priority: Priority.MEDIUM,
        payload: { data: 'test' },
        context: agent.context,
        createdAt: Date.now(),
      };

      const result = await agent.execute(task);
      
      expect(result.success).toBe(true);
      expect(result.taskId).toBe(task.id);
      expect(result.data).toEqual({ test: 'result' });
      expect(result.duration).toBeGreaterThan(0);
    });

    it('should validate result', async () => {
      const validResult: AgentResult = {
        taskId: 'test-1',
        success: true,
        data: {},
        duration: 100,
      };

      const invalidResult: AgentResult = {
        taskId: 'test-1',
        success: false,
        error: {
          code: 'TEST_ERROR',
          message: 'Test error',
          timestamp: Date.now(),
        },
        duration: 100,
      };

      expect(await agent.validate(validResult)).toBe(true);
      expect(await agent.validate(invalidResult)).toBe(false);
    });
  });

  describe('communication', () => {
    beforeEach(async () => {
      await agent.initialize(agent.context);
    });

    it('should send message', async () => {
      const message: AgentMessage = {
        id: 'msg-1',
        from: agent.id,
        to: 'target-agent',
        type: 'REQUEST' as any,
        priority: Priority.MEDIUM,
        payload: { test: 'data' },
        context: agent.context,
        timestamp: Date.now(),
      };

      await agent.send(message);
      expect(agent.testData.sentMessage).toEqual(message);
    });

    it('should receive message', async () => {
      const message: AgentMessage = {
        id: 'msg-1',
        from: 'sender-agent',
        to: agent.id,
        type: 'REQUEST' as any,
        priority: Priority.MEDIUM,
        payload: { test: 'data' },
        context: agent.context,
        timestamp: Date.now(),
      };

      await agent.receive(message);
      expect(agent.testData.receivedMessage).toEqual(message);
    });

    it('should broadcast event', () => {
      const eventSpy = vi.fn();
      agent.on('test-event', eventSpy);

      agent.broadcast('test-event', { data: 'test' });
      
      expect(eventSpy).toHaveBeenCalledWith({ data: 'test' });
    });
  });

  describe('memory management', () => {
    beforeEach(async () => {
      await agent.initialize(agent.context);
    });

    it('should save and retrieve memory', () => {
      agent.saveMemory('test-key', { value: 'test-data' });
      const retrieved = agent.getMemory('test-key');
      
      expect(retrieved).toEqual({ value: 'test-data' });
    });

    it('should clear memory', () => {
      agent.saveMemory('key1', 'value1');
      agent.saveMemory('key2', 'value2');
      
      agent.clearMemory();
      
      expect(agent.getMemory('key1')).toBeUndefined();
      expect(agent.getMemory('key2')).toBeUndefined();
    });

    it('should respect memory limits', () => {
      const largeData = new Array(1000000).fill('x').join(''); // ~1MB
      
      // Should handle large data gracefully
      agent.saveMemory('large', largeData);
      expect(agent.getMemory('large')).toBeDefined();
    });
  });

  describe('health and metrics', () => {
    beforeEach(async () => {
      await agent.initialize(agent.context);
    });

    it('should provide health status', () => {
      const health = agent.getHealth();
      
      expect(health.agentId).toBe(agent.id);
      expect(health.status).toBe(agent.status);
      expect(health.uptime).toBeGreaterThanOrEqual(0);
      expect(health.metrics).toBeDefined();
      expect(health.errors).toEqual([]);
    });

    it('should provide metrics', () => {
      const metrics = agent.getMetrics();
      
      expect(metrics.executionTime).toBeGreaterThanOrEqual(0);
      expect(metrics.memoryUsed).toBeGreaterThan(0);
      expect(metrics.cpuUsage).toBeGreaterThanOrEqual(0);
      expect(metrics.taskCount).toBeGreaterThanOrEqual(0);
      expect(metrics.latency).toBeDefined();
    });

    it('should provide telemetry', () => {
      const telemetry = agent.getTelemetry();
      
      expect(telemetry.spans).toBeDefined();
      expect(telemetry.metrics).toBeDefined();
      expect(telemetry.logs).toBeDefined();
      expect(telemetry.traces).toBeDefined();
    });
  });

  describe('error handling', () => {
    it('should handle initialization errors', async () => {
      class ErrorAgent extends TestAgent {
        protected async onInitialize(context: AgentContext): Promise<void> {
          throw new Error('Initialization failed');
        }
      }

      const errorAgent = new ErrorAgent();
      await expect(errorAgent.initialize(errorAgent.context)).rejects.toThrow(
        'Failed to initialize agent'
      );
      expect(errorAgent.status).toBe(AgentStatus.ERROR);
    });

    it('should handle execution errors', async () => {
      class ErrorAgent extends TestAgent {
        protected async onExecute(task: AgentTask): Promise<AgentResult> {
          throw new Error('Execution failed');
        }
      }

      const errorAgent = new ErrorAgent();
      await errorAgent.initialize(errorAgent.context);

      const task: AgentTask = {
        id: 'test-1',
        type: 'test-task',
        priority: Priority.MEDIUM,
        payload: {},
        context: errorAgent.context,
        createdAt: Date.now(),
      };

      await expect(errorAgent.execute(task)).rejects.toThrow('Execution failed');
    });

    it('should emit error events', async () => {
      const errorSpy = vi.fn();
      agent.on('agent:error', errorSpy);

      agent.emit('error', new Error('Test error'));
      
      expect(errorSpy).toHaveBeenCalled();
    });
  });
});

describe('CustomAgent', () => {
  it('should create custom agent with minimal config', () => {
    class MinimalCustomAgent extends CustomAgent {
      protected onCanHandle(task: AgentTask): boolean {
        return true;
      }

      protected async onPlan(task: AgentTask): Promise<AgentTask[]> {
        return [task];
      }

      protected async onExecute(task: AgentTask): Promise<AgentResult> {
        return {
          taskId: task.id,
          success: true,
          duration: 0,
        };
      }

      protected async onValidate(result: AgentResult): Promise<boolean> {
        return true;
      }
    }

    const agent = new MinimalCustomAgent({ name: 'MinimalAgent' });
    
    expect(agent.name).toBe('MinimalAgent');
    expect(agent.role).toBe(AgentRole.CUSTOM);
    expect(agent.config.version).toBe('1.0.0');
  });

  it('should support custom initialization', async () => {
    let customInitCalled = false;

    class InitCustomAgent extends CustomAgent {
      protected async customInitialize(context: AgentContext): Promise<void> {
        customInitCalled = true;
      }

      protected onCanHandle(task: AgentTask): boolean {
        return true;
      }

      protected async onPlan(task: AgentTask): Promise<AgentTask[]> {
        return [task];
      }

      protected async onExecute(task: AgentTask): Promise<AgentResult> {
        return {
          taskId: task.id,
          success: true,
          duration: 0,
        };
      }

      protected async onValidate(result: AgentResult): Promise<boolean> {
        return true;
      }
    }

    const agent = new InitCustomAgent();
    await agent.initialize(agent.context);
    
    expect(customInitCalled).toBe(true);
  });
});