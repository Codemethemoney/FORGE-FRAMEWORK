/**
 * @fileoverview Tests for Recursive Validator
 */

import { RecursiveValidator } from '../src/core/recursive-validator';
import { CheckpointManager } from '../src/checkpoints/checkpoint-manager';
import { ConfidenceCalculator } from '../src/confidence/confidence-calculator';
import {
  ValidationPhase,
  ValidationStatus,
  ValidationSeverity,
  ValidationType,
  ValidationCheckpoint,
  ValidationContext,
  ValidationReport
} from '../src/types';
import { BMadTask, TaskType, TaskStatus, ComplexityLevel } from '@forge/bmad-core';

describe('RecursiveValidator', () => {
  let validator: RecursiveValidator;
  let mockTask: BMadTask;

  beforeEach(() => {
    validator = new RecursiveValidator({
      maxRecursionDepth: 5,
      defaultTimeout: 5000,
      cacheResults: true,
      failFast: false
    });

    mockTask = {
      id: 'task-1',
      parentId: undefined,
      name: 'Test Task',
      description: 'A test task for validation',
      type: TaskType.COMPOSITE,
      level: 0,
      complexity: ComplexityLevel.MODERATE,
      dependencies: [],
      children: [
        {
          id: 'task-1-1',
          parentId: 'task-1',
          name: 'Child Task 1',
          description: 'First child task',
          type: TaskType.ATOMIC,
          level: 1,
          complexity: ComplexityLevel.SIMPLE,
          dependencies: [],
          children: [],
          metadata: {
            depth: 1,
            maxDepth: 2,
            estimatedTime: 1000,
            confidence: 0.9,
            priority: 5,
            tags: ['test'],
            source: 'test',
            createdAt: Date.now(),
            updatedAt: Date.now()
          },
          status: TaskStatus.PENDING
        }
      ],
      metadata: {
        depth: 0,
        maxDepth: 2,
        estimatedTime: 5000,
        confidence: 0.85,
        priority: 7,
        tags: ['test', 'validation'],
        source: 'test-suite',
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
      status: TaskStatus.PENDING
    };
  });

  afterEach(() => {
    validator.stop();
  });

  describe('validate', () => {
    it('should validate a simple task successfully', async () => {
      const report = await validator.validate(mockTask, ValidationPhase.PRE_EXECUTION);

      expect(report).toBeDefined();
      expect(report.taskId).toBe(mockTask.id);
      expect(report.phase).toBe(ValidationPhase.PRE_EXECUTION);
      expect(report.status).toBe(ValidationStatus.PASSED);
      expect(report.passed).toBe(true);
    });

    it('should recursively validate child tasks', async () => {
      const report = await validator.validate(mockTask, ValidationPhase.PRE_EXECUTION);

      expect(report.childReports).toHaveLength(1);
      expect(report.childReports[0].taskId).toBe('task-1-1');
      expect(report.childReports[0].level).toBe(1);
    });

    it('should calculate confidence scores', async () => {
      const report = await validator.validate(mockTask, ValidationPhase.PRE_EXECUTION);

      expect(report.confidence).toBeGreaterThan(0);
      expect(report.confidence).toBeLessThanOrEqual(1);
    });

    it('should cache validation results', async () => {
      const report1 = await validator.validate(mockTask, ValidationPhase.PRE_EXECUTION);
      const startTime = Date.now();
      const report2 = await validator.validate(mockTask, ValidationPhase.PRE_EXECUTION);
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(100); // Should be fast due to cache
      expect(report2.taskId).toBe(report1.taskId);
    });

    it('should handle validation errors gracefully', async () => {
      // Create a task with invalid structure
      const invalidTask = { ...mockTask, id: undefined } as any;

      const report = await validator.validate(invalidTask, ValidationPhase.PRE_EXECUTION);
      
      expect(report.passed).toBe(false);
      expect(report.errors).toBeGreaterThan(0);
    });

    it('should respect max recursion depth', async () => {
      // Create deeply nested task structure
      const deepTask = createDeepTask(10);
      
      const report = await validator.validate(deepTask, ValidationPhase.PRE_EXECUTION);
      
      // Should validate up to max depth only
      expect(countDepth(report)).toBeLessThanOrEqual(5);
    });

    it('should handle parallel validation of children', async () => {
      // Create task with multiple children
      const parallelTask = {
        ...mockTask,
        children: Array(5).fill(null).map((_, i) => ({
          ...mockTask.children![0],
          id: `child-${i}`,
          name: `Child ${i}`
        }))
      };

      const startTime = Date.now();
      const report = await validator.validate(parallelTask, ValidationPhase.PRE_EXECUTION);
      const duration = Date.now() - startTime;

      expect(report.childReports).toHaveLength(5);
      expect(duration).toBeLessThan(3000); // Should be faster than sequential
    });
  });

  describe('validateBatch', () => {
    it('should validate multiple tasks in batch', async () => {
      const tasks = [mockTask, { ...mockTask, id: 'task-2' }, { ...mockTask, id: 'task-3' }];
      
      const reports = await validator.validateBatch(tasks, ValidationPhase.PRE_EXECUTION);
      
      expect(reports).toHaveLength(3);
      expect(reports[0].taskId).toBe('task-1');
      expect(reports[1].taskId).toBe('task-2');
      expect(reports[2].taskId).toBe('task-3');
    });
  });

  describe('metrics', () => {
    it('should track validation metrics', async () => {
      await validator.validate(mockTask, ValidationPhase.PRE_EXECUTION);
      await validator.validate(mockTask, ValidationPhase.POST_EXECUTION);
      
      const metrics = validator.getMetrics();
      
      expect(metrics.totalValidations).toBeGreaterThan(0);
      expect(metrics.averageDuration).toBeGreaterThan(0);
      expect(metrics.averageConfidence).toBeGreaterThan(0);
    });
  });
});

describe('CheckpointManager', () => {
  let manager: CheckpointManager;

  beforeEach(() => {
    manager = new CheckpointManager({
      maxRecursionDepth: 10,
      defaultTimeout: 30000,
      retryAttempts: 3,
      retryDelay: 1000,
      parallelValidation: true,
      maxParallelValidations: 5,
      cacheResults: true,
      cacheTTL: 3600000,
      strictMode: false,
      failFast: false,
      enableProfiling: true,
      logLevel: 'info'
    });
  });

  describe('registerCheckpoint', () => {
    it('should register a new checkpoint', () => {
      const checkpoint: ValidationCheckpoint = {
        id: 'custom-checkpoint',
        name: 'Custom Checkpoint',
        description: 'A custom validation checkpoint',
        phase: ValidationPhase.PRE_EXECUTION,
        type: ValidationType.CUSTOM,
        criteria: [],
        required: true,
        autoValidate: true
      };

      manager.registerCheckpoint(checkpoint);
      
      expect(manager.hasCheckpoint('custom-checkpoint')).toBe(true);
      expect(manager.getCheckpoint('custom-checkpoint')).toEqual(checkpoint);
    });

    it('should detect circular dependencies', () => {
      const checkpoint1: ValidationCheckpoint = {
        id: 'checkpoint-1',
        name: 'Checkpoint 1',
        phase: ValidationPhase.PRE_EXECUTION,
        type: ValidationType.CUSTOM,
        criteria: [],
        required: true,
        autoValidate: true,
        dependencies: ['checkpoint-2']
      };

      const checkpoint2: ValidationCheckpoint = {
        id: 'checkpoint-2',
        name: 'Checkpoint 2',
        phase: ValidationPhase.PRE_EXECUTION,
        type: ValidationType.CUSTOM,
        criteria: [],
        required: true,
        autoValidate: true,
        dependencies: ['checkpoint-1']
      };

      manager.registerCheckpoint(checkpoint1);
      
      expect(() => manager.registerCheckpoint(checkpoint2)).toThrow();
    });
  });

  describe('getCheckpoints', () => {
    it('should return checkpoints for a specific phase', () => {
      const checkpoints = manager.getCheckpoints(ValidationPhase.PRE_EXECUTION);
      
      expect(checkpoints).toBeDefined();
      expect(checkpoints.length).toBeGreaterThan(0);
      expect(checkpoints.every(cp => cp.phase === ValidationPhase.PRE_EXECUTION)).toBe(true);
    });

    it('should sort checkpoints by dependencies', () => {
      const checkpoint1: ValidationCheckpoint = {
        id: 'dependent',
        name: 'Dependent',
        phase: ValidationPhase.PRE_EXECUTION,
        type: ValidationType.CUSTOM,
        criteria: [],
        required: true,
        autoValidate: true,
        dependencies: ['independent']
      };

      const checkpoint2: ValidationCheckpoint = {
        id: 'independent',
        name: 'Independent',
        phase: ValidationPhase.PRE_EXECUTION,
        type: ValidationType.CUSTOM,
        criteria: [],
        required: true,
        autoValidate: true
      };

      manager.registerCheckpoint(checkpoint1);
      manager.registerCheckpoint(checkpoint2);

      const checkpoints = manager.getCheckpoints(ValidationPhase.PRE_EXECUTION);
      const independentIndex = checkpoints.findIndex(cp => cp.id === 'independent');
      const dependentIndex = checkpoints.findIndex(cp => cp.id === 'dependent');

      expect(independentIndex).toBeLessThan(dependentIndex);
    });
  });
});

describe('ConfidenceCalculator', () => {
  let calculator: ConfidenceCalculator;

  beforeEach(() => {
    calculator = new ConfidenceCalculator();
  });

  describe('calculate', () => {
    it('should calculate confidence for passed validations', () => {
      const report: ValidationReport = {
        taskId: 'task-1',
        taskName: 'Test Task',
        level: 0,
        depth: 0,
        timestamp: Date.now(),
        phase: ValidationPhase.PRE_EXECUTION,
        status: ValidationStatus.PASSED,
        passed: true,
        checkpoints: [
          {
            checkpointId: 'checkpoint-1',
            phase: ValidationPhase.PRE_EXECUTION,
            type: ValidationType.SCHEMA,
            status: ValidationStatus.PASSED,
            passed: true,
            criteria: [
              {
                criterionId: 'criterion-1',
                passed: true,
                duration: 10
              }
            ],
            startTime: Date.now() - 100,
            endTime: Date.now(),
            duration: 100,
            confidence: 1.0
          }
        ],
        childReports: [],
        confidence: 0,
        criticalFailures: 0,
        errors: 0,
        warnings: 0,
        duration: 100
      };

      const confidence = calculator.calculate(report);
      
      expect(confidence).toBeGreaterThan(0.5);
      expect(confidence).toBeLessThanOrEqual(1);
    });

    it('should reduce confidence for failed validations', () => {
      const report: ValidationReport = {
        taskId: 'task-1',
        taskName: 'Test Task',
        level: 0,
        depth: 0,
        timestamp: Date.now(),
        phase: ValidationPhase.PRE_EXECUTION,
        status: ValidationStatus.FAILED,
        passed: false,
        checkpoints: [
          {
            checkpointId: 'checkpoint-1',
            phase: ValidationPhase.PRE_EXECUTION,
            type: ValidationType.SCHEMA,
            status: ValidationStatus.FAILED,
            passed: false,
            criteria: [
              {
                criterionId: 'criterion-1',
                passed: false,
                message: 'Validation failed',
                duration: 10
              }
            ],
            startTime: Date.now() - 100,
            endTime: Date.now(),
            duration: 100,
            confidence: 0.3
          }
        ],
        childReports: [],
        confidence: 0,
        criticalFailures: 1,
        errors: 1,
        warnings: 0,
        duration: 100
      };

      const confidence = calculator.calculate(report);
      
      expect(confidence).toBeLessThan(0.5);
    });

    it('should apply depth penalty', () => {
      const shallowReport: ValidationReport = createReport(0);
      const deepReport: ValidationReport = createReport(5);

      const shallowConfidence = calculator.calculate(shallowReport);
      const deepConfidence = calculator.calculate(deepReport);

      expect(shallowConfidence).toBeGreaterThan(deepConfidence);
    });
  });

  describe('calculateTrend', () => {
    it('should detect improving trend', () => {
      const reports = [
        createReport(0, 0.5),
        createReport(0, 0.6),
        createReport(0, 0.7),
        createReport(0, 0.8)
      ];

      const trend = calculator.calculateTrend(reports);
      
      expect(trend.trend).toBe('improving');
      expect(trend.slope).toBeGreaterThan(0);
    });

    it('should detect declining trend', () => {
      const reports = [
        createReport(0, 0.8),
        createReport(0, 0.7),
        createReport(0, 0.6),
        createReport(0, 0.5)
      ];

      const trend = calculator.calculateTrend(reports);
      
      expect(trend.trend).toBe('declining');
      expect(trend.slope).toBeLessThan(0);
    });
  });
});

// Helper functions
function createDeepTask(depth: number, current = 0): BMadTask {
  const task: BMadTask = {
    id: `task-${current}`,
    name: `Task Level ${current}`,
    description: `Task at depth ${current}`,
    type: current === depth - 1 ? TaskType.ATOMIC : TaskType.COMPOSITE,
    level: current,
    complexity: ComplexityLevel.SIMPLE,
    dependencies: [],
    children: [],
    metadata: {
      depth: current,
      maxDepth: depth,
      estimatedTime: 1000,
      confidence: 0.9,
      priority: 5,
      tags: [],
      source: 'test',
      createdAt: Date.now(),
      updatedAt: Date.now()
    },
    status: TaskStatus.PENDING
  };

  if (current < depth - 1) {
    task.children = [createDeepTask(depth, current + 1)];
  }

  return task;
}

function countDepth(report: ValidationReport): number {
  let maxDepth = report.depth;
  
  for (const childReport of report.childReports) {
    const childDepth = countDepth(childReport);
    if (childDepth > maxDepth) {
      maxDepth = childDepth;
    }
  }

  return maxDepth;
}

function createReport(depth: number, confidence = 1.0): ValidationReport {
  return {
    taskId: `task-${depth}`,
    taskName: `Task ${depth}`,
    level: 0,
    depth,
    timestamp: Date.now(),
    phase: ValidationPhase.PRE_EXECUTION,
    status: ValidationStatus.PASSED,
    passed: true,
    checkpoints: [],
    childReports: [],
    confidence,
    criticalFailures: 0,
    errors: 0,
    warnings: 0,
    duration: 100
  };
}
