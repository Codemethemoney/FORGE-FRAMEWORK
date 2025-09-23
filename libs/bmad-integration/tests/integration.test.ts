/**
 * @fileoverview Integration tests for B-MAD Integration Layer
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  BMadIntegration,
  PipelineExecutor,
  PipelineStage,
  EventCoordinator,
  EventType,
  PerformanceMonitor,
  ErrorRecoveryManager,
  RecoveryStrategy,
  createBMadIntegration
} from '../src';

describe('B-MAD Integration Layer', () => {
  let integration: BMadIntegration;
  
  beforeEach(() => {
    integration = createBMadIntegration({
      maxConcurrency: 5,
      enableMetrics: true,
      enableLogging: false
    });
  });
  
  afterEach(async () => {
    await integration.shutdown();
  });
  
  describe('BMadIntegration', () => {
    it('should initialize with configuration', () => {
      expect(integration).toBeDefined();
      expect(integration).toBeInstanceOf(BMadIntegration);
    });
    
    it('should execute full pipeline', async () => {
      // Mock components
      const mockClarifier = {
        clarify: vi.fn().mockResolvedValue({
          originalPrompt: 'test',
          clarifiedPrompt: 'test clarified',
          requirements: {},
          questions: [],
          confidence: 0.9,
          completeness: 0.95
        })
      };
      
      const mockDecomposer = {
        decompose: vi.fn().mockResolvedValue([
          {
            id: 'task-1',
            name: 'Test Task',
            type: 'atomic',
            level: 1,
            complexity: 'simple',
            dependencies: []
          }
        ])
      };
      
      const mockMapper = {
        mapToContract: vi.fn().mockResolvedValue({
          id: 'contract-1',
          version: '1.0.0'
        })
      };
      
      const mockValidator = {
        validate: vi.fn().mockResolvedValue({
          passed: true,
          confidence: 0.95
        })
      };
      
      const mockExecutor = {
        execute: vi.fn().mockResolvedValue({
          taskId: 'task-1',
          success: true,
          confidence: 0.9,
          metrics: { duration: 100 }
        })
      };
      
      const mockAggregator = {
        aggregate: vi.fn().mockResolvedValue({
          success: true,
          final: true
        })
      };
      
      const mockReporter = {
        generate: vi.fn().mockResolvedValue({
          id: 'report-1',
          summary: 'Success',
          details: [],
          recommendations: []
        })
      };
      
      integration.setComponents({
        clarifier: mockClarifier,
        decomposer: mockDecomposer,
        mapper: mockMapper,
        validator: mockValidator,
        executor: mockExecutor,
        aggregator: mockAggregator,
        reporter: mockReporter
      });
      
      const result = await integration.executeFullPipeline('test prompt');
      
      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.prompt).toBe('test prompt');
      expect(mockClarifier.clarify).toHaveBeenCalledWith('test prompt');
      expect(mockDecomposer.decompose).toHaveBeenCalled();
      expect(mockMapper.mapToContract).toHaveBeenCalled();
      expect(mockValidator.validate).toHaveBeenCalled();
      expect(mockExecutor.execute).toHaveBeenCalled();
      expect(mockAggregator.aggregate).toHaveBeenCalled();
      expect(mockReporter.generate).toHaveBeenCalled();
    });
    
    it('should handle pipeline errors', async () => {
      const mockClarifier = {
        clarify: vi.fn().mockRejectedValue(new Error('Clarification failed'))
      };
      
      integration.setComponents({
        clarifier: mockClarifier,
        decomposer: {} as any,
        mapper: {} as any,
        validator: {} as any,
        executor: {} as any,
        aggregator: {} as any,
        reporter: {} as any
      });
      
      await expect(
        integration.executeFullPipeline('test prompt')
      ).rejects.toThrow('Clarification failed');
    });
    
    it('should skip clarification when requested', async () => {
      const mockClarifier = {
        clarify: vi.fn()
      };
      
      const mockDecomposer = {
        decompose: vi.fn().mockResolvedValue([])
      };
      
      integration.setComponents({
        clarifier: mockClarifier,
        decomposer: mockDecomposer,
        mapper: { mapToContract: vi.fn().mockResolvedValue({}) } as any,
        validator: { validate: vi.fn().mockResolvedValue({}) } as any,
        executor: { execute: vi.fn().mockResolvedValue({}) } as any,
        aggregator: { aggregate: vi.fn().mockResolvedValue({}) } as any,
        reporter: { generate: vi.fn().mockResolvedValue({}) } as any
      });
      
      await integration.executeFullPipeline('test prompt', {
        skipClarification: true
      });
      
      expect(mockClarifier.clarify).not.toHaveBeenCalled();
      expect(mockDecomposer.decompose).toHaveBeenCalled();
    });
  });
  
  describe('PipelineExecutor', () => {
    let executor: PipelineExecutor;
    
    beforeEach(() => {
      executor = new PipelineExecutor({
        maxParallel: 3,
        timeout: 5000
      });
    });
    
    it('should execute pipeline stages', async () => {
      const handler = vi.fn().mockResolvedValue('result');
      
      const result = await executor.executeStage(
        PipelineStage.CLARIFYING,
        handler,
        'input'
      );
      
      expect(result).toBe('result');
      expect(handler).toHaveBeenCalledWith('input', expect.any(AbortSignal));
      expect(executor.getCurrentStage()).toBe(PipelineStage.CLARIFYING);
    });
    
    it('should handle stage timeouts', async () => {
      const handler = vi.fn().mockImplementation(
        () => new Promise(resolve => setTimeout(resolve, 10000))
      );
      
      const executor = new PipelineExecutor({
        timeout: 100
      });
      
      await expect(
        executor.executeStage(PipelineStage.EXECUTING, handler, {})
      ).rejects.toThrow('Stage executing timed out');
    });
    
    it('should execute tasks in parallel', async () => {
      const tasks = [1, 2, 3, 4, 5];
      const handler = vi.fn().mockImplementation(
        (task) => Promise.resolve(task * 2)
      );
      
      const results = await executor.executeParallel(tasks, handler);
      
      expect(results).toEqual([2, 4, 6, 8, 10]);
      expect(handler).toHaveBeenCalledTimes(5);
    });
    
    it('should execute with rollback', async () => {
      const execute = vi.fn().mockRejectedValue(new Error('Execution failed'));
      const rollback = vi.fn().mockResolvedValue(undefined);
      
      await expect(
        executor.executeWithRollback(execute, rollback)
      ).rejects.toThrow('Execution failed');
      
      expect(rollback).toHaveBeenCalled();
    });
    
    it('should build pipeline with fluent API', async () => {
      const pipeline = executor.createPipeline<number>()
        .pipe(x => x * 2)
        .pipe(x => x + 10)
        .filter(x => x > 10)
        .tap(x => console.log(x));
      
      const result = await pipeline.execute(5);
      expect(result).toBe(20);
    });
    
    it('should cancel pipeline execution', () => {
      executor.cancel();
      expect(executor.getCurrentStage()).toBe(PipelineStage.CANCELLED);
    });
  });
  
  describe('EventCoordinator', () => {
    let coordinator: EventCoordinator;
    
    beforeEach(() => {
      coordinator = new EventCoordinator({
        enableLogging: false,
        enableMetrics: true
      });
    });
    
    afterEach(() => {
      coordinator.shutdown();
    });
    
    it('should publish and subscribe to events', (done) => {
      const handler = vi.fn((event) => {
        expect(event.type).toBe(EventType.TASK_CREATED);
        expect(event.data).toEqual({ id: 'task-1' });
        done();
      });
      
      coordinator.subscribe(EventType.TASK_CREATED, handler);
      coordinator.publish(
        EventType.TASK_CREATED,
        'test-source',
        { id: 'task-1' }
      );
    });
    
    it('should handle pattern matching', () => {
      const handler = vi.fn();
      
      coordinator.subscribe(/task:.*/, handler);
      
      coordinator.publish(EventType.TASK_CREATED, 'source', {});
      coordinator.publish(EventType.TASK_COMPLETED, 'source', {});
      coordinator.publish(EventType.PIPELINE_START, 'source', {});
      
      expect(handler).toHaveBeenCalledTimes(2);
    });
    
    it('should wait for events', async () => {
      setTimeout(() => {
        coordinator.publish(EventType.SYSTEM_READY, 'source', { ready: true });
      }, 100);
      
      const event = await coordinator.waitFor(EventType.SYSTEM_READY, 1000);
      expect(event.data).toEqual({ ready: true });
    });
    
    it('should timeout waiting for events', async () => {
      await expect(
        coordinator.waitFor(EventType.SYSTEM_READY, 100)
      ).rejects.toThrow('Timeout waiting for event');
    });
    
    it('should track event metrics', () => {
      coordinator.publish(EventType.TASK_CREATED, 'source', {});
      coordinator.publish(EventType.TASK_CREATED, 'source', {});
      coordinator.publish(EventType.TASK_COMPLETED, 'source', {});
      
      const metrics = coordinator.getMetrics();
      expect(metrics[EventType.TASK_CREATED]).toBe(2);
      expect(metrics[EventType.TASK_COMPLETED]).toBe(1);
    });
  });
  
  describe('PerformanceMonitor', () => {
    let monitor: PerformanceMonitor;
    
    beforeEach(() => {
      monitor = new PerformanceMonitor({
        enableAutoMonitoring: false
      });
    });
    
    afterEach(() => {
      monitor.shutdown();
    });
    
    it('should track timers', () => {
      const stop = monitor.startTimer('test-operation');
      
      // Simulate some work
      const result = Array(1000).fill(0).map((_, i) => i * 2);
      
      const duration = stop();
      expect(duration).toBeGreaterThan(0);
      
      const stats = monitor.getMetricStats('test-operation');
      expect(stats).toBeDefined();
      expect(stats?.count).toBe(1);
    });
    
    it('should increment counters', () => {
      monitor.incrementCounter('requests');
      monitor.incrementCounter('requests');
      monitor.incrementCounter('requests', 3);
      
      const metrics = monitor.getAllMetrics();
      expect(metrics.get('requests')?.length).toBeGreaterThan(0);
    });
    
    it('should set gauges', () => {
      monitor.setGauge('active_connections', 10);
      monitor.setGauge('active_connections', 15);
      monitor.setGauge('active_connections', 12);
      
      const metrics = monitor.getAllMetrics();
      expect(metrics.get('active_connections')).toBeDefined();
    });
    
    it('should record histograms', () => {
      for (let i = 0; i < 100; i++) {
        monitor.recordHistogram('response_time', Math.random() * 1000);
      }
      
      const stats = monitor.getMetricStats('response_time');
      expect(stats).toBeDefined();
      expect(stats?.count).toBe(100);
      expect(stats?.mean).toBeGreaterThan(0);
      expect(stats?.stdDev).toBeGreaterThan(0);
    });
    
    it('should take performance snapshots', () => {
      const snapshot = monitor.takeSnapshot();
      
      expect(snapshot).toBeDefined();
      expect(snapshot.cpu).toBeDefined();
      expect(snapshot.memory).toBeDefined();
      expect(snapshot.memory.heapUsed).toBeGreaterThan(0);
    });
    
    it('should export Prometheus format', () => {
      monitor.incrementCounter('test_counter', 5);
      monitor.setGauge('test_gauge', 42);
      
      const prometheus = monitor.exportPrometheus();
      expect(prometheus).toContain('# TYPE test_counter counter');
      expect(prometheus).toContain('test_counter 5');
      expect(prometheus).toContain('# TYPE test_gauge gauge');
      expect(prometheus).toContain('test_gauge 42');
    });
  });
  
  describe('ErrorRecoveryManager', () => {
    let recovery: ErrorRecoveryManager;
    
    beforeEach(() => {
      recovery = new ErrorRecoveryManager({
        enableCircuitBreaker: true,
        autoRecover: true
      });
    });
    
    it('should handle errors with recovery', async () => {
      const error = new Error('Test error');
      
      const result = await recovery.handleError(error, {
        source: 'test',
        severity: 'low' as any
      });
      
      expect(result).toBeDefined();
      expect(result.strategy).toBeDefined();
    });
    
    it('should register rollback actions', async () => {
      const rollback1 = vi.fn().mockResolvedValue(undefined);
      const rollback2 = vi.fn().mockResolvedValue(undefined);
      
      recovery.registerRollback(rollback1);
      recovery.registerRollback(rollback2);
      
      const error = new Error('Critical error');
      await recovery.handleError(error, {
        source: 'test',
        severity: 'critical' as any
      });
      
      // Rollbacks should be called in reverse order
      expect(rollback2).toHaveBeenCalled();
      expect(rollback1).toHaveBeenCalled();
    });
    
    it('should track error statistics', async () => {
      await recovery.handleError(new Error('Error 1'), {
        source: 'service-a',
        severity: 'low' as any
      });
      
      await recovery.handleError(new Error('Error 2'), {
        source: 'service-b',
        severity: 'high' as any
      });
      
      await recovery.handleError(new Error('Error 3'), {
        source: 'service-a',
        severity: 'medium' as any
      });
      
      const stats = recovery.getErrorStats();
      expect(stats.total).toBe(3);
      expect(stats.bySeverity.low).toBe(1);
      expect(stats.bySeverity.high).toBe(1);
      expect(stats.bySeverity.medium).toBe(1);
      expect(stats.bySource['service-a']).toBe(2);
      expect(stats.bySource['service-b']).toBe(1);
    });
  });
  
  describe('Integration Adapters', () => {
    it('should transform BMad tasks to agent tasks', async () => {
      const { AgentAdapter } = await import('../src/adapters/integration-adapters');
      const adapter = new AgentAdapter();
      
      await adapter.initialize();
      
      const bmadTask = {
        id: 'task-1',
        name: 'Test Task',
        type: 'atomic',
        level: 1,
        complexity: 'simple',
        dependencies: [],
        metadata: {
          priority: 2
        }
      };
      
      const agentTask = await adapter.transform(bmadTask as any);
      
      expect(agentTask.id).toBe('task-1');
      expect(agentTask.type).toBe('execute');
      expect(agentTask.priority).toBe(2);
      
      await adapter.shutdown();
    });
    
    it('should transform BMad tasks to US-A contracts', async () => {
      const { ContractAdapter } = await import('../src/adapters/integration-adapters');
      const adapter = new ContractAdapter();
      
      await adapter.initialize();
      
      const bmadTask = {
        id: 'task-1',
        name: 'Implement feature',
        description: 'Add new feature X',
        type: 'composite',
        level: 1,
        complexity: 'moderate',
        dependencies: []
      };
      
      const contract = await adapter.transform(bmadTask as any);
      
      expect(contract.id).toBe('contract-task-1');
      expect(contract.intent.description).toBe('Add new feature X');
      expect(contract.scope.included).toContain('Implement feature');
      
      await adapter.shutdown();
    });
  });
  
  describe('End-to-End Integration', () => {
    it('should execute complete pipeline with real components', async () => {
      const integration = createBMadIntegration({
        maxConcurrency: 2,
        enableMetrics: true,
        enableLogging: false
      });
      
      // Mock minimal components
      const components = {
        clarifier: {
          clarify: async (prompt: string) => ({
            originalPrompt: prompt,
            clarifiedPrompt: `Clarified: ${prompt}`,
            requirements: { main: 'Build feature' },
            questions: [],
            confidence: 0.85,
            completeness: 0.9
          })
        },
        decomposer: {
          decompose: async () => [
            { id: '1', name: 'Task 1', type: 'atomic', level: 1 },
            { id: '2', name: 'Task 2', type: 'atomic', level: 1 }
          ]
        },
        mapper: {
          mapToContract: async (task: any) => ({
            id: `contract-${task.id}`,
            version: '1.0.0'
          })
        },
        validator: {
          validate: async () => ({ passed: true, confidence: 0.9 })
        },
        executor: {
          execute: async (task: any) => ({
            taskId: task.id,
            success: true,
            confidence: 0.85,
            metrics: { duration: 50 }
          })
        },
        aggregator: {
          aggregate: async (results: any[]) => ({
            success: results.every(r => r.success),
            final: true,
            count: results.length
          })
        },
        reporter: {
          generate: async () => ({
            id: 'report-final',
            summary: 'Pipeline completed successfully',
            details: [],
            recommendations: ['Continue monitoring']
          })
        }
      };
      
      integration.setComponents(components as any);
      
      const result = await integration.executeFullPipeline('Build a dashboard');
      
      expect(result.success).toBe(true);
      expect(result.tasks).toHaveLength(2);
      expect(result.contracts).toHaveLength(2);
      expect(result.report.summary).toContain('successfully');
      expect(result.metrics.totalTasks).toBe(2);
      expect(result.metrics.completedTasks).toBe(2);
      
      await integration.shutdown();
    });
  });
});
