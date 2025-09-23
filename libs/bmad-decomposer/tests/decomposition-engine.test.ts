/**
 * Decomposition Engine Tests
 * @module bmad-decomposer/tests
 */

import { DecompositionEngine } from '../src/engine/decomposition-engine';
import { 
  FunctionalDecompositionStrategy,
  TemporalDecompositionStrategy,
  DataDrivenDecompositionStrategy,
  ComplexityBasedDecompositionStrategy,
  RiskBasedDecompositionStrategy,
  DomainSpecificDecompositionStrategy
} from '../src/strategies';
import {
  BMadTask,
  ComplexityLevel,
  TaskType,
  TaskStatus
} from '@forge/bmad-core';
import { v4 as uuidv4 } from 'uuid';

describe('DecompositionEngine', () => {
  let engine: DecompositionEngine;
  let sampleTask: BMadTask;

  beforeEach(() => {
    engine = new DecompositionEngine({
      maxRecursionDepth: 5,
      enableCaching: true,
      enableValidation: true,
      minConfidenceThreshold: 0.6
    });

    sampleTask = createSampleTask();
  });

  afterEach(() => {
    engine.reset();
  });

  describe('Core Functionality', () => {
    it('should initialize with default strategies', () => {
      const strategies = engine.getAll();
      expect(strategies.size).toBeGreaterThanOrEqual(6);
      expect(strategies.has('functional')).toBe(true);
      expect(strategies.has('temporal')).toBe(true);
      expect(strategies.has('data-driven')).toBe(true);
    });

    it('should decompose a simple task', async () => {
      const result = await engine.decompose(sampleTask);
      
      expect(result).toBeDefined();
      expect(result.originalTask).toEqual(sampleTask);
      expect(result.subtasks.length).toBeGreaterThan(0);
      expect(result.strategy).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should respect recursion depth limit', async () => {
      const deepTask = createDeepTask(10);
      const result = await engine.decompose(deepTask);
      
      const maxDepth = Math.max(...result.subtasks.map(t => t.level));
      expect(maxDepth).toBeLessThanOrEqual(5); // maxRecursionDepth
    });

    it('should cache decomposition results', async () => {
      const startTime = Date.now();
      await engine.decompose(sampleTask);
      const firstTime = Date.now() - startTime;

      const cachedStart = Date.now();
      await engine.decompose(sampleTask);
      const cachedTime = Date.now() - cachedStart;

      expect(cachedTime).toBeLessThan(firstTime);
      
      const metrics = engine.getMetrics();
      expect(metrics.cacheHitRate).toBeGreaterThan(0);
    });

    it('should detect circular dependencies', async () => {
      const circularTask = createCircularTask();
      
      await expect(engine.decompose(circularTask)).rejects.toThrow('Circular dependency');
    });

    it('should validate decomposition completeness', async () => {
      const result = await engine.decompose(sampleTask);
      
      expect(result.validationResults).toBeDefined();
      result.validationResults?.forEach(validation => {
        expect(validation.completeness).toBeGreaterThan(0.5);
        expect(validation.coverage).toBeGreaterThan(0);
      });
    });
  });

  describe('Strategy Selection', () => {
    it('should select functional strategy for feature-based tasks', () => {
      const featureTask = createTaskWithDescription('Create user authentication system');
      const strategy = engine.selectBest(featureTask);
      
      expect(strategy).toBeInstanceOf(FunctionalDecompositionStrategy);
    });

    it('should select temporal strategy for time-based tasks', () => {
      const timeTask = createTaskWithDuration(86400); // 24 hours
      const strategy = engine.selectBest(timeTask);
      
      expect(['temporal', 'functional']).toContain(strategy.name);
    });

    it('should select data-driven strategy for data processing tasks', () => {
      const dataTask = createTaskWithDescription('Process CSV data pipeline with ETL');
      const strategy = engine.selectBest(dataTask);
      
      expect(['data-driven', 'domain-specific']).toContain(strategy.name);
    });

    it('should select complexity-based for highly complex tasks', () => {
      const complexTask = createTaskWithComplexity(ComplexityLevel.VERY_COMPLEX);
      const strategy = engine.selectBest(complexTask);
      
      expect(strategy).toBeDefined();
      expect(strategy.canDecompose(complexTask)).toBe(true);
    });

    it('should select risk-based for high-risk tasks', () => {
      const riskTask = createTaskWithDescription('Migrate critical production database with sensitive customer data');
      const strategy = engine.selectBest(riskTask);
      
      expect(['risk-based', 'domain-specific']).toContain(strategy.name);
    });

    it('should select domain-specific for recognized domains', () => {
      const webAppTask = createTaskWithDescription('Build web app with React frontend and Node.js API');
      const strategy = engine.selectBest(webAppTask);
      
      expect(strategy).toBeInstanceOf(DomainSpecificDecompositionStrategy);
    });
  });

  describe('Performance', () => {
    it('should decompose within timeout limit', async () => {
      const largeTask = createLargeTask(100);
      const startTime = Date.now();
      
      const result = await engine.decompose(largeTask);
      const elapsed = Date.now() - startTime;
      
      expect(elapsed).toBeLessThan(5000); // 5 seconds
      expect(result.subtasks.length).toBeGreaterThan(0);
    });

    it('should handle parallel decomposition efficiently', async () => {
      const parallelTasks = Array.from({ length: 10 }, () => createSampleTask());
      
      const startTime = Date.now();
      const results = await Promise.all(
        parallelTasks.map(task => engine.decompose(task))
      );
      const elapsed = Date.now() - startTime;
      
      expect(results).toHaveLength(10);
      expect(elapsed).toBeLessThan(10000); // 10 seconds for all
    });

    it('should track memory usage', async () => {
      const result = await engine.decompose(createLargeTask(50));
      const metrics = result.metrics;
      
      expect(metrics.memoryUsed).toBeDefined();
      expect(metrics.memoryUsed).toBeLessThan(512); // MB limit
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty task gracefully', async () => {
      const emptyTask = createEmptyTask();
      const result = await engine.decompose(emptyTask);
      
      expect(result.subtasks).toHaveLength(1);
      expect(result.subtasks[0].type).toBe(TaskType.ATOMIC);
    });

    it('should handle atomic tasks', async () => {
      const atomicTask = createAtomicTask();
      const result = await engine.decompose(atomicTask);
      
      expect(result.subtasks).toHaveLength(1);
      expect(result.subtasks[0].type).toBe(TaskType.ATOMIC);
    });

    it('should handle tasks with no applicable strategy', async () => {
      const unknownTask = createUnknownTask();
      const result = await engine.decompose(unknownTask);
      
      expect(result).toBeDefined();
      expect(result.strategy).toBeDefined();
    });

    it('should recover from strategy errors', async () => {
      const errorStrategy = {
        name: 'error-strategy',
        canDecompose: () => true,
        decompose: async () => { throw new Error('Strategy error'); },
        estimateComplexity: () => ComplexityLevel.MODERATE,
        maxDepth: 3
      };

      engine.register(errorStrategy);
      
      await expect(engine.decompose(sampleTask, 'error-strategy'))
        .rejects.toThrow('Strategy error');
    });
  });

  describe('Metrics and Monitoring', () => {
    it('should collect accurate metrics', async () => {
      const result = await engine.decompose(sampleTask);
      const metrics = result.metrics;
      
      expect(metrics.totalTasks).toBeGreaterThan(0);
      expect(metrics.maxDepth).toBeGreaterThan(0);
      expect(metrics.avgComplexity).toBeGreaterThanOrEqual(0);
      expect(metrics.strategyUsage.size).toBeGreaterThan(0);
    });

    it('should emit decomposition events', async () => {
      const events: string[] = [];
      
      engine.on('decomposition.started', () => events.push('started'));
      engine.on('decomposition.completed', () => events.push('completed'));
      engine.on('decomposition.strategy_selected', () => events.push('strategy'));
      
      await engine.decompose(sampleTask);
      
      expect(events).toContain('started');
      expect(events).toContain('completed');
      expect(events).toContain('strategy');
    });

    it('should track cache performance', async () => {
      // First decomposition - cache miss
      await engine.decompose(sampleTask);
      
      // Second decomposition - cache hit
      await engine.decompose(sampleTask);
      
      const metrics = engine.getMetrics();
      expect(metrics.cacheHitRate).toBeGreaterThan(0);
      expect(metrics.cacheHitRate).toBeLessThanOrEqual(1);
    });
  });
});

// Helper functions to create test tasks
function createSampleTask(): BMadTask {
  return {
    id: uuidv4(),
    parentId: undefined,
    level: 0,
    type: TaskType.COMPOSITE,
    name: 'Sample Task',
    description: 'Build a web application with user authentication and data processing',
    complexity: ComplexityLevel.MODERATE,
    dependencies: [],
    children: [],
    metadata: {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      createdBy: 'test',
      version: '1.0.0',
      tags: ['test'],
      priority: 5,
      estimatedDuration: 7200,
      resourceRequirements: {
        cpu: 2,
        memory: 1024,
        disk: 10240,
        network: 100
      }
    },
    status: TaskStatus.PENDING,
    confidence: 0.8
  };
}

function createDeepTask(depth: number): BMadTask {
  const task = createSampleTask();
  task.complexity = ComplexityLevel.VERY_COMPLEX;
  task.metadata.tags.push(`depth-${depth}`);
  return task;
}

function createCircularTask(): BMadTask {
  const task = createSampleTask();
  task.id = 'circular-1';
  task.dependencies = ['circular-3'];
  task.children = [
    {
      ...createSampleTask(),
      id: 'circular-2',
      dependencies: ['circular-1']
    },
    {
      ...createSampleTask(),
      id: 'circular-3',
      dependencies: ['circular-2']
    }
  ];
  return task;
}

function createTaskWithDescription(description: string): BMadTask {
  const task = createSampleTask();
  task.description = description;
  return task;
}

function createTaskWithDuration(duration: number): BMadTask {
  const task = createSampleTask();
  task.metadata.estimatedDuration = duration;
  return task;
}

function createTaskWithComplexity(complexity: ComplexityLevel): BMadTask {
  const task = createSampleTask();
  task.complexity = complexity;
  return task;
}

function createLargeTask(subtaskCount: number): BMadTask {
  const task = createSampleTask();
  task.description = `Large task with ${subtaskCount} subtasks including data processing`;
  task.complexity = ComplexityLevel.VERY_COMPLEX;
  return task;
}

function createEmptyTask(): BMadTask {
  return {
    ...createSampleTask(),
    name: '',
    description: '',
    dependencies: [],
    children: []
  };
}

function createAtomicTask(): BMadTask {
  return {
    ...createSampleTask(),
    type: TaskType.ATOMIC,
    complexity: ComplexityLevel.TRIVIAL
  };
}

function createUnknownTask(): BMadTask {
  return {
    ...createSampleTask(),
    description: 'Unknown task with no clear strategy',
    metadata: {
      ...createSampleTask().metadata,
      tags: ['unknown']
    }
  };
}
