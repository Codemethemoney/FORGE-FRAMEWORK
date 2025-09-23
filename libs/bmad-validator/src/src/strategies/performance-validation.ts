/**
 * @fileoverview Performance validation strategy
 * @module @forge/bmad-validator/strategies
 */

import { BMadTask } from '@forge/bmad-core';
import {
  ValidationStrategy,
  ValidationPhase,
  ValidationReport,
  ValidationContext,
  ValidationCheckpoint,
  ValidationType,
  ValidationSeverity,
  ValidationStatus
} from '../types';

/**
 * Performance metrics
 */
interface PerformanceMetrics {
  executionTime?: number;
  memoryUsage?: number;
  cpuUsage?: number;
  throughput?: number;
  latency?: number;
  errorRate?: number;
}

/**
 * Performance thresholds
 */
interface PerformanceThresholds {
  maxExecutionTime: number;
  maxMemoryUsage: number;
  maxCpuUsage: number;
  minThroughput: number;
  maxLatency: number;
  maxErrorRate: number;
}

/**
 * Performance validation strategy
 */
export class PerformanceValidationStrategy implements ValidationStrategy {
  name = 'PerformanceValidation';
  description = 'Validates task performance against defined thresholds';
  
  private defaultThresholds: PerformanceThresholds = {
    maxExecutionTime: 60000, // 60 seconds
    maxMemoryUsage: 512 * 1024 * 1024, // 512MB
    maxCpuUsage: 80, // 80%
    minThroughput: 10, // 10 ops/sec
    maxLatency: 1000, // 1 second
    maxErrorRate: 0.01 // 1%
  };

  private thresholdsByComplexity: Map<number, PerformanceThresholds>;

  constructor() {
    this.initializeThresholds();
  }

  /**
   * Initialize performance thresholds by complexity
   */
  private initializeThresholds(): void {
    this.thresholdsByComplexity = new Map();
    
    // Simple tasks (complexity 1-3)
    this.thresholdsByComplexity.set(1, {
      maxExecutionTime: 5000,
      maxMemoryUsage: 50 * 1024 * 1024,
      maxCpuUsage: 30,
      minThroughput: 100,
      maxLatency: 100,
      maxErrorRate: 0.001
    });

    // Moderate tasks (complexity 4-6)
    this.thresholdsByComplexity.set(5, {
      maxExecutionTime: 30000,
      maxMemoryUsage: 256 * 1024 * 1024,
      maxCpuUsage: 60,
      minThroughput: 20,
      maxLatency: 500,
      maxErrorRate: 0.005
    });

    // Complex tasks (complexity 7-10)
    this.thresholdsByComplexity.set(10, {
      maxExecutionTime: 120000,
      maxMemoryUsage: 1024 * 1024 * 1024,
      maxCpuUsage: 90,
      minThroughput: 5,
      maxLatency: 5000,
      maxErrorRate: 0.02
    });
  }

  /**
   * Check if strategy supports the task and phase
   */
  supports(task: BMadTask, phase: ValidationPhase): boolean {
    return [
      ValidationPhase.POST_EXECUTION,
      ValidationPhase.POST_AGGREGATION
    ].includes(phase);
  }

  /**
   * Validate task performance
   */
  async validate(
    task: BMadTask,
    context: ValidationContext
  ): Promise<ValidationReport> {
    const startTime = Date.now();
    
    // Get performance metrics from context
    const metrics = this.extractMetrics(context);
    
    // Get appropriate thresholds
    const thresholds = this.getThresholds(task);
    
    // Perform validations
    const validations = this.performValidations(metrics, thresholds, task);
    
    // Calculate passed status
    const allPassed = validations.every(v => v.passed);
    const errors = validations.filter(v => !v.passed && v.severity === ValidationSeverity.ERROR);
    const warnings = validations.filter(v => !v.passed && v.severity === ValidationSeverity.WARNING);

    // Create validation report
    const report: ValidationReport = {
      taskId: task.id,
      taskName: task.name,
      level: task.level,
      depth: 0,
      timestamp: startTime,
      phase: context.phase,
      status: allPassed ? ValidationStatus.PASSED : ValidationStatus.FAILED,
      passed: allPassed,
      checkpoints: [
        {
          checkpointId: 'performance-validation',
          phase: context.phase,
          type: ValidationType.PERFORMANCE,
          status: allPassed ? ValidationStatus.PASSED : ValidationStatus.FAILED,
          passed: allPassed,
          criteria: validations.map((v, i) => ({
            criterionId: `perf-check-${i}`,
            passed: v.passed,
            message: v.message,
            duration: 0,
            details: {
              severity: v.severity,
              metric: v.metric,
              actual: v.actual,
              threshold: v.threshold
            }
          })),
          startTime,
          endTime: Date.now(),
          duration: Date.now() - startTime,
          confidence: this.calculatePerformanceConfidence(validations),
          errors: errors.map(v => new Error(v.message)),
          warnings: warnings.map(v => v.message)
        }
      ],
      childReports: [],
      confidence: this.calculatePerformanceConfidence(validations),
      criticalFailures: 0,
      errors: errors.length,
      warnings: warnings.length,
      duration: Date.now() - startTime,
      metadata: {
        performanceMetrics: metrics,
        performanceThresholds: thresholds
      }
    };

    return report;
  }

  /**
   * Extract performance metrics from context
   */
  private extractMetrics(context: ValidationContext): PerformanceMetrics {
    return {
      executionTime: context.variables['executionTime'] as number,
      memoryUsage: context.variables['memoryUsage'] as number,
      cpuUsage: context.variables['cpuUsage'] as number,
      throughput: context.variables['throughput'] as number,
      latency: context.variables['latency'] as number,
      errorRate: context.variables['errorRate'] as number
    };
  }

  /**
   * Get performance thresholds for task
   */
  private getThresholds(task: BMadTask): PerformanceThresholds {
    // Check for custom thresholds in metadata
    if (task.metadata?.performanceThresholds) {
      return { ...this.defaultThresholds, ...task.metadata.performanceThresholds };
    }

    // Use complexity-based thresholds
    const complexity = task.complexity;
    
    // Find closest complexity threshold
    let closestComplexity = 1;
    let minDiff = Math.abs(complexity - 1);
    
    for (const [key] of this.thresholdsByComplexity) {
      const diff = Math.abs(complexity - key);
      if (diff < minDiff) {
        minDiff = diff;
        closestComplexity = key;
      }
    }

    return this.thresholdsByComplexity.get(closestComplexity) || this.defaultThresholds;
  }

  /**
   * Perform performance validations
   */
  private performValidations(
    metrics: PerformanceMetrics,
    thresholds: PerformanceThresholds,
    task: BMadTask
  ): Array<{
    passed: boolean;
    message: string;
    severity: ValidationSeverity;
    metric: string;
    actual?: number;
    threshold: number;
  }> {
    const validations: any[] = [];

    // Execution time validation
    if (metrics.executionTime !== undefined) {
      const passed = metrics.executionTime <= thresholds.maxExecutionTime;
      validations.push({
        passed,
        message: passed 
          ? `Execution time within limit (${metrics.executionTime}ms <= ${thresholds.maxExecutionTime}ms)`
          : `Execution time exceeded (${metrics.executionTime}ms > ${thresholds.maxExecutionTime}ms)`,
        severity: passed ? ValidationSeverity.INFO : ValidationSeverity.WARNING,
        metric: 'executionTime',
        actual: metrics.executionTime,
        threshold: thresholds.maxExecutionTime
      });
    }

    // Memory usage validation
    if (metrics.memoryUsage !== undefined) {
      const passed = metrics.memoryUsage <= thresholds.maxMemoryUsage;
      const mbUsed = Math.round(metrics.memoryUsage / (1024 * 1024));
      const mbThreshold = Math.round(thresholds.maxMemoryUsage / (1024 * 1024));
      
      validations.push({
        passed,
        message: passed
          ? `Memory usage within limit (${mbUsed}MB <= ${mbThreshold}MB)`
          : `Memory usage exceeded (${mbUsed}MB > ${mbThreshold}MB)`,
        severity: passed ? ValidationSeverity.INFO : ValidationSeverity.ERROR,
        metric: 'memoryUsage',
        actual: metrics.memoryUsage,
        threshold: thresholds.maxMemoryUsage
      });
    }

    // CPU usage validation
    if (metrics.cpuUsage !== undefined) {
      const passed = metrics.cpuUsage <= thresholds.maxCpuUsage;
      validations.push({
        passed,
        message: passed
          ? `CPU usage within limit (${metrics.cpuUsage}% <= ${thresholds.maxCpuUsage}%)`
          : `CPU usage exceeded (${metrics.cpuUsage}% > ${thresholds.maxCpuUsage}%)`,
        severity: passed ? ValidationSeverity.INFO : ValidationSeverity.WARNING,
        metric: 'cpuUsage',
        actual: metrics.cpuUsage,
        threshold: thresholds.maxCpuUsage
      });
    }

    // Throughput validation
    if (metrics.throughput !== undefined) {
      const passed = metrics.throughput >= thresholds.minThroughput;
      validations.push({
        passed,
        message: passed
          ? `Throughput meets requirement (${metrics.throughput} ops/s >= ${thresholds.minThroughput} ops/s)`
          : `Throughput below requirement (${metrics.throughput} ops/s < ${thresholds.minThroughput} ops/s)`,
        severity: passed ? ValidationSeverity.INFO : ValidationSeverity.WARNING,
        metric: 'throughput',
        actual: metrics.throughput,
        threshold: thresholds.minThroughput
      });
    }

    // Latency validation
    if (metrics.latency !== undefined) {
      const passed = metrics.latency <= thresholds.maxLatency;
      validations.push({
        passed,
        message: passed
          ? `Latency within limit (${metrics.latency}ms <= ${thresholds.maxLatency}ms)`
          : `Latency exceeded (${metrics.latency}ms > ${thresholds.maxLatency}ms)`,
        severity: passed ? ValidationSeverity.INFO : ValidationSeverity.WARNING,
        metric: 'latency',
        actual: metrics.latency,
        threshold: thresholds.maxLatency
      });
    }

    // Error rate validation
    if (metrics.errorRate !== undefined) {
      const passed = metrics.errorRate <= thresholds.maxErrorRate;
      const percentage = (metrics.errorRate * 100).toFixed(2);
      const thresholdPercentage = (thresholds.maxErrorRate * 100).toFixed(2);
      
      validations.push({
        passed,
        message: passed
          ? `Error rate within limit (${percentage}% <= ${thresholdPercentage}%)`
          : `Error rate exceeded (${percentage}% > ${thresholdPercentage}%)`,
        severity: passed ? ValidationSeverity.INFO : ValidationSeverity.ERROR,
        metric: 'errorRate',
        actual: metrics.errorRate,
        threshold: thresholds.maxErrorRate
      });
    }

    // If no metrics available, add warning
    if (validations.length === 0) {
      validations.push({
        passed: true,
        message: 'No performance metrics available for validation',
        severity: ValidationSeverity.WARNING,
        metric: 'none',
        threshold: 0
      });
    }

    return validations;
  }

  /**
   * Calculate confidence based on performance validations
   */
  private calculatePerformanceConfidence(validations: any[]): number {
    if (validations.length === 0) return 0.5;

    const weights = {
      executionTime: 0.25,
      memoryUsage: 0.2,
      cpuUsage: 0.15,
      throughput: 0.15,
      latency: 0.15,
      errorRate: 0.1
    };

    let weightedScore = 0;
    let totalWeight = 0;

    for (const validation of validations) {
      const weight = weights[validation.metric as keyof typeof weights] || 0.1;
      totalWeight += weight;
      
      if (validation.passed) {
        weightedScore += weight;
      } else {
        // Partial credit based on how close to threshold
        if (validation.actual !== undefined && validation.threshold) {
          const ratio = validation.metric === 'throughput'
            ? validation.actual / validation.threshold
            : validation.threshold / validation.actual;
          
          const partialCredit = Math.max(0, Math.min(1, ratio));
          weightedScore += weight * partialCredit * 0.5;
        }
      }
    }

    return totalWeight > 0 ? weightedScore / totalWeight : 0;
  }

  /**
   * Get checkpoints for performance validation
   */
  getCheckpoints(phase: ValidationPhase): ValidationCheckpoint[] {
    return [
      {
        id: 'performance-metrics',
        name: 'Performance Metrics',
        description: 'Validate task performance metrics',
        phase,
        type: ValidationType.PERFORMANCE,
        criteria: [
          {
            id: 'execution-time',
            name: 'Execution time within limits',
            check: async (task, context) => {
              const time = context?.variables['executionTime'] as number;
              if (!time) return true;
              const threshold = this.getThresholds(task).maxExecutionTime;
              return time <= threshold;
            },
            errorMessage: 'Task execution time exceeded maximum allowed',
            severity: ValidationSeverity.WARNING
          },
          {
            id: 'memory-usage',
            name: 'Memory usage within limits',
            check: async (task, context) => {
              const memory = context?.variables['memoryUsage'] as number;
              if (!memory) return true;
              const threshold = this.getThresholds(task).maxMemoryUsage;
              return memory <= threshold;
            },
            errorMessage: 'Task memory usage exceeded maximum allowed',
            severity: ValidationSeverity.ERROR
          },
          {
            id: 'error-rate',
            name: 'Error rate within tolerance',
            check: async (task, context) => {
              const errorRate = context?.variables['errorRate'] as number;
              if (errorRate === undefined) return true;
              const threshold = this.getThresholds(task).maxErrorRate;
              return errorRate <= threshold;
            },
            errorMessage: 'Task error rate exceeded tolerance',
            severity: ValidationSeverity.ERROR
          }
        ],
        required: false,
        autoValidate: true
      }
    ];
  }

  /**
   * Calculate confidence for performance validation
   */
  calculateConfidence(report: ValidationReport): number {
    const checkpoint = report.checkpoints[0];
    if (!checkpoint) return 0;

    return this.calculatePerformanceConfidence(
      checkpoint.criteria.map(c => ({
        passed: c.passed,
        metric: c.details?.metric || 'unknown',
        actual: c.details?.actual,
        threshold: c.details?.threshold
      }))
    );
  }

  /**
   * Predict performance based on task characteristics
   */
  predictPerformance(task: BMadTask): PerformanceMetrics {
    const baseTime = 1000; // 1 second base
    const complexityFactor = Math.pow(1.5, task.complexity);
    const depthFactor = Math.pow(1.1, task.level);
    const childFactor = task.children ? Math.log2(task.children.length + 1) : 1;

    return {
      executionTime: Math.round(baseTime * complexityFactor * depthFactor * childFactor),
      memoryUsage: Math.round(50 * 1024 * 1024 * complexityFactor), // 50MB base
      cpuUsage: Math.min(100, 10 * task.complexity),
      throughput: Math.max(1, 100 / task.complexity),
      latency: Math.round(100 * complexityFactor),
      errorRate: Math.min(0.1, 0.001 * task.complexity)
    };
  }
}
