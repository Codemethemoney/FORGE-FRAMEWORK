/**
 * Test setup and utilities
 */

import { BMadExecution, BMadTask, BMadResult, TaskStatus } from '@forge/bmad-core';
import { ValidationReport, ExecutiveSummary, ReportType, ReportFormat } from '../src/types';
import { v4 as uuidv4 } from 'uuid';

/**
 * Create mock execution data
 */
export function createMockExecution(): BMadExecution {
  const rootTask: BMadTask = {
    id: 'root-task',
    name: 'Test Root Task',
    description: 'Root task for testing',
    type: 'composite',
    level: 0,
    complexity: 'MODERATE',
    dependencies: [],
    children: [
      {
        id: 'child-1',
        name: 'Child Task 1',
        description: 'First child task',
        type: 'atomic',
        level: 1,
        complexity: 'SIMPLE',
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
        status: TaskStatus.COMPLETED
      },
      {
        id: 'child-2',
        name: 'Child Task 2',
        description: 'Second child task',
        type: 'atomic',
        level: 1,
        complexity: 'SIMPLE',
        dependencies: ['child-1'],
        children: [],
        metadata: {
          depth: 1,
          maxDepth: 2,
          estimatedTime: 1500,
          confidence: 0.85,
          priority: 4,
          tags: ['test'],
          source: 'test',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        status: TaskStatus.COMPLETED
      }
    ],
    metadata: {
      depth: 0,
      maxDepth: 2,
      estimatedTime: 2500,
      confidence: 0.88,
      priority: 5,
      tags: ['test', 'root'],
      source: 'test',
      createdAt: Date.now(),
      updatedAt: Date.now()
    },
    status: TaskStatus.COMPLETED
  };

  const results = new Map<string, BMadResult>();
  
  // Add root task result
  results.set('root-task', {
    taskId: 'root-task',
    status: TaskStatus.COMPLETED,
    startTime: Date.now() - 3000,
    endTime: Date.now(),
    outputs: [{ data: 'root output' }],
    validations: [
      {
        checkpointId: 'pre-execution',
        passed: true,
        timestamp: Date.now() - 2500,
        details: {}
      }
    ],
    confidence: 0.88,
    component: 'executor'
  });

  // Add child task results
  results.set('child-1', {
    taskId: 'child-1',
    status: TaskStatus.COMPLETED,
    startTime: Date.now() - 2000,
    endTime: Date.now() - 1000,
    outputs: [{ data: 'child 1 output' }],
    validations: [
      {
        checkpointId: 'validation-1',
        passed: true,
        timestamp: Date.now() - 1500,
        details: {}
      }
    ],
    confidence: 0.9,
    component: 'executor'
  });

  results.set('child-2', {
    taskId: 'child-2',
    status: TaskStatus.COMPLETED,
    startTime: Date.now() - 1000,
    endTime: Date.now(),
    outputs: [{ data: 'child 2 output' }],
    validations: [
      {
        checkpointId: 'validation-2',
        passed: true,
        timestamp: Date.now() - 500,
        details: {}
      }
    ],
    confidence: 0.85,
    errors: [],
    component: 'executor'
  });

  return {
    id: `exec-${uuidv4()}`,
    projectName: 'Test Project',
    rootTask,
    results,
    startTime: Date.now() - 3000,
    endTime: Date.now(),
    status: TaskStatus.COMPLETED,
    metadata: {
      version: '1.0.0',
      environment: 'test',
      tags: ['test-execution']
    },
    tags: ['test']
  };
}

/**
 * Create mock execution with failures
 */
export function createFailedExecution(): BMadExecution {
  const execution = createMockExecution();
  
  // Add failed task
  const failedTask: BMadTask = {
    id: 'failed-task',
    name: 'Failed Task',
    description: 'Task that failed',
    type: 'atomic',
    level: 1,
    complexity: 'COMPLEX',
    dependencies: [],
    children: [],
    metadata: {
      depth: 1,
      maxDepth: 1,
      estimatedTime: 1000,
      confidence: 0.3,
      priority: 1,
      tags: ['failed'],
      source: 'test',
      createdAt: Date.now(),
      updatedAt: Date.now()
    },
    status: TaskStatus.FAILED
  };
  
  execution.rootTask.children?.push(failedTask);
  
  // Add failed result
  execution.results.set('failed-task', {
    taskId: 'failed-task',
    status: TaskStatus.FAILED,
    startTime: Date.now() - 1000,
    endTime: Date.now(),
    outputs: [],
    validations: [
      {
        checkpointId: 'validation-failed',
        passed: false,
        timestamp: Date.now() - 500,
        details: {
          error: 'Validation failed'
        }
      }
    ],
    confidence: 0.3,
    errors: [
      new Error('Task execution failed'),
      new Error('Dependency not satisfied')
    ],
    component: 'executor'
  });
  
  return execution;
}

/**
 * Create mock executive summary
 */
export function createMockSummary(): ExecutiveSummary {
  return {
    projectName: 'Test Project',
    executionId: 'exec-123',
    timestamp: Date.now(),
    duration: 3000,
    overallStatus: 'success',
    successRate: 0.95,
    keyMetrics: {
      tasksTotal: 10,
      tasksCompleted: 9,
      tasksFailed: 1,
      validationsPassed: 18,
      validationsFailed: 2,
      averageConfidence: 0.85,
      totalDuration: 3000
    },
    highlights: [
      'Achieved 95% task success rate',
      'Average confidence score of 85%',
      'All critical validations passed'
    ],
    concerns: [
      'One task failed to complete',
      'Performance slower than expected'
    ],
    recommendations: [
      'Review failed task for root cause',
      'Optimize slow performing components'
    ]
  };
}

/**
 * Create mock validation report
 */
export function createMockReport(): ValidationReport {
  return {
    id: `report-${uuidv4()}`,
    executionId: 'exec-123',
    taskId: 'root-task',
    timestamp: Date.now(),
    type: ReportType.COMPREHENSIVE,
    format: ReportFormat.HTML,
    summary: createMockSummary(),
    sections: [
      {
        id: 'summary',
        title: 'Executive Summary',
        type: 'summary',
        content: createMockSummary()
      }
    ],
    visualizations: [],
    recommendations: [],
    metadata: {
      version: '1.0.0',
      generatedAt: Date.now(),
      generatedBy: 'test-generator',
      environment: 'test',
      tags: ['test']
    },
    confidence: {
      score: 0.85,
      factors: [],
      breakdown: {}
    },
    passed: true,
    results: [],
    childReports: [],
    depth: 0
  };
}

/**
 * Wait for async operations
 */
export async function waitFor(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Mock console methods
 */
export function mockConsole() {
  const originalConsole = {
    log: console.log,
    error: console.error,
    warn: console.warn
  };
  
  console.log = jest.fn();
  console.error = jest.fn();
  console.warn = jest.fn();
  
  return () => {
    console.log = originalConsole.log;
    console.error = originalConsole.error;
    console.warn = originalConsole.warn;
  };
}
