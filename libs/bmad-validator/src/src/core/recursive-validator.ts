/**
 * @fileoverview Core recursive validator for B-Mad tasks
 * @module @forge/bmad-validator/core
 */

import { EventEmitter } from 'eventemitter3';
import pLimit from 'p-limit';
import pRetry from 'p-retry';
import { BMadTask } from '@forge/bmad-core';
import { LRUCache } from 'lru-cache';
import { v4 as uuidv4 } from 'uuid';
import * as winston from 'winston';
import chalk from 'chalk';

import {
  ValidationPhase,
  ValidationStatus,
  ValidationReport,
  ValidationContext,
  ValidationConfig,
  ValidationCheckpoint,
  CheckpointResult,
  ValidationEventType,
  ValidationEvent,
  ValidationCallbacks,
  ValidationMetrics,
  RecursionDepthExceededError,
  ValidationTimeoutError
} from '../types';
import { CheckpointManager } from '../checkpoints/checkpoint-manager';
import { ConfidenceCalculator } from '../confidence/confidence-calculator';
import { ValidationProfiler } from '../utils/profiler';

/**
 * Recursive validator for B-Mad tasks
 */
export class RecursiveValidator extends EventEmitter {
  private readonly checkpointManager: CheckpointManager;
  private readonly confidenceCalculator: ConfidenceCalculator;
  private readonly profiler: ValidationProfiler;
  private readonly cache: LRUCache<string, ValidationReport>;
  private readonly logger: winston.Logger;
  private readonly config: ValidationConfig;
  private readonly callbacks: ValidationCallbacks;
  private readonly metrics: ValidationMetrics;
  private readonly limiter: pLimit.Limit;

  constructor(
    config: Partial<ValidationConfig> = {},
    callbacks: ValidationCallbacks = {}
  ) {
    super();
    
    // Initialize configuration
    this.config = {
      maxRecursionDepth: 10,
      defaultTimeout: 30000,
      retryAttempts: 3,
      retryDelay: 1000,
      parallelValidation: true,
      maxParallelValidations: 5,
      cacheResults: true,
      cacheTTL: 3600000, // 1 hour
      strictMode: false,
      failFast: false,
      enableProfiling: true,
      logLevel: 'info',
      ...config
    };

    // Initialize components
    this.checkpointManager = new CheckpointManager(this.config);
    this.confidenceCalculator = new ConfidenceCalculator();
    this.profiler = new ValidationProfiler(this.config.enableProfiling);
    this.callbacks = callbacks;

    // Initialize cache
    this.cache = new LRUCache<string, ValidationReport>({
      max: 1000,
      ttl: this.config.cacheTTL,
      updateAgeOnGet: true
    });

    // Initialize rate limiter
    this.limiter = pLimit(this.config.maxParallelValidations);

    // Initialize logger
    this.logger = winston.createLogger({
      level: this.config.logLevel,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message }) => 
          `${timestamp} [${level}]: ${message}`
        )
      ),
      transports: [new winston.transports.Console()]
    });

    // Initialize metrics
    this.metrics = {
      totalValidations: 0,
      successfulValidations: 0,
      failedValidations: 0,
      averageDuration: 0,
      averageConfidence: 0,
      criticalFailureRate: 0,
      errorRate: 0,
      warningRate: 0,
      retryRate: 0,
      timeoutRate: 0,
      cacheHitRate: 0,
      throughput: 0,
      p50Duration: 0,
      p95Duration: 0,
      p99Duration: 0
    };

    this.registerDefaultCheckpoints();
  }

  /**
   * Validate a task recursively
   */
  async validate(
    task: BMadTask,
    phase: ValidationPhase = ValidationPhase.PRE_EXECUTION,
    context?: Partial<ValidationContext>
  ): Promise<ValidationReport> {
    const validationId = uuidv4();
    const startTime = Date.now();

    // Check cache
    const cacheKey = `${task.id}-${phase}`;
    if (this.config.cacheResults) {
      const cached = this.cache.get(cacheKey);
      if (cached) {
        this.emitEvent(ValidationEventType.CACHE_HIT, { taskId: task.id, phase });
        this.metrics.cacheHitRate++;
        return cached;
      }
      this.emitEvent(ValidationEventType.CACHE_MISS, { taskId: task.id, phase });
    }

    // Create validation context
    const fullContext: ValidationContext = {
      taskId: task.id,
      phase,
      environment: process.env.NODE_ENV || 'development',
      session: validationId,
      variables: {},
      history: [],
      cache: new Map(),
      ...context
    };

    // Emit start event
    this.emitEvent(ValidationEventType.VALIDATION_STARTED, {
      taskId: task.id,
      phase,
      validationId
    });

    if (this.callbacks.onValidationStart) {
      this.callbacks.onValidationStart(task, fullContext);
    }

    try {
      // Start profiling
      this.profiler.start(validationId);

      // Perform recursive validation
      const report = await this.validateRecursively(
        task,
        phase,
        fullContext,
        0,
        this.config.maxRecursionDepth
      );

      // Calculate final confidence
      report.confidence = this.confidenceCalculator.calculate(report);

      // Cache result
      if (this.config.cacheResults) {
        this.cache.set(cacheKey, report);
      }

      // Update metrics
      this.updateMetrics(report, Date.now() - startTime);

      // Emit completion event
      this.emitEvent(ValidationEventType.VALIDATION_COMPLETED, {
        taskId: task.id,
        phase,
        validationId,
        report
      });

      if (this.callbacks.onValidationComplete) {
        this.callbacks.onValidationComplete(report);
      }

      // Stop profiling
      const profile = this.profiler.stop(validationId);
      if (profile) {
        this.logger.debug(`Validation profile: ${JSON.stringify(profile)}`);
      }

      return report;

    } catch (error) {
      // Handle validation error
      this.emitEvent(ValidationEventType.VALIDATION_FAILED, {
        taskId: task.id,
        phase,
        validationId,
        error
      });

      if (this.callbacks.onValidationError) {
        this.callbacks.onValidationError(error as Error, task);
      }

      this.metrics.failedValidations++;
      throw error;
    }
  }

  /**
   * Recursive validation implementation
   */
  private async validateRecursively(
    task: BMadTask,
    phase: ValidationPhase,
    context: ValidationContext,
    currentDepth: number,
    maxDepth: number
  ): Promise<ValidationReport> {
    // Check recursion depth
    if (currentDepth > maxDepth) {
      throw new RecursionDepthExceededError(maxDepth, currentDepth, task.id);
    }

    const startTime = Date.now();

    // Initialize report
    const report: ValidationReport = {
      taskId: task.id,
      taskName: task.name,
      level: task.level,
      depth: currentDepth,
      timestamp: startTime,
      phase,
      status: ValidationStatus.RUNNING,
      passed: true,
      checkpoints: [],
      childReports: [],
      confidence: 1.0,
      criticalFailures: 0,
      errors: 0,
      warnings: 0,
      duration: 0
    };

    // Emit recursion start event
    if (currentDepth > 0) {
      this.emitEvent(ValidationEventType.RECURSION_STARTED, {
        taskId: task.id,
        phase,
        depth: currentDepth
      });
    }

    try {
      // Validate current task
      const checkpoints = await this.checkpointManager.getCheckpoints(phase, task.type);
      
      for (const checkpoint of checkpoints) {
        // Check skip condition
        if (checkpoint.skipCondition && checkpoint.skipCondition(task)) {
          this.logger.debug(`Skipping checkpoint ${checkpoint.id} for task ${task.id}`);
          continue;
        }

        // Validate checkpoint
        const checkpointResult = await this.validateCheckpoint(
          task,
          checkpoint,
          context
        );

        report.checkpoints.push(checkpointResult);

        // Update report status
        if (!checkpointResult.passed) {
          report.passed = false;
          
          if (checkpointResult.status === ValidationStatus.FAILED) {
            report.errors++;
            
            // Handle critical failures
            const criticalCount = checkpointResult.criteria.filter(
              c => !c.passed && c.details?.severity === 'critical'
            ).length;
            
            if (criticalCount > 0) {
              report.criticalFailures += criticalCount;
              
              if (this.config.failFast) {
                report.status = ValidationStatus.FAILED;
                throw new Error(`Critical validation failure in checkpoint ${checkpoint.id}`);
              }
            }
          }
        }

        // Count warnings
        const warningCount = checkpointResult.criteria.filter(
          c => !c.passed && c.details?.severity === 'warning'
        ).length;
        report.warnings += warningCount;
      }

      // Recursively validate children
      if (task.children && task.children.length > 0 && currentDepth < maxDepth) {
        const childValidations = task.children.map(child =>
          this.limiter(() => this.validateRecursively(
            child,
            phase,
            { ...context, parentContext: context },
            currentDepth + 1,
            maxDepth
          ))
        );

        // Execute child validations
        const childReports = this.config.parallelValidation
          ? await Promise.all(childValidations)
          : await this.executeSequentially(childValidations);

        report.childReports = childReports;

        // Aggregate child results
        for (const childReport of childReports) {
          if (!childReport.passed) {
            report.passed = false;
          }
          report.criticalFailures += childReport.criticalFailures;
          report.errors += childReport.errors;
          report.warnings += childReport.warnings;
        }
      }

      // Set final status
      report.status = report.passed ? ValidationStatus.PASSED : ValidationStatus.FAILED;

    } catch (error) {
      report.status = ValidationStatus.ERROR;
      report.passed = false;
      throw error;
    } finally {
      report.duration = Date.now() - startTime;
      
      // Emit recursion completion event
      if (currentDepth > 0) {
        this.emitEvent(ValidationEventType.RECURSION_COMPLETED, {
          taskId: task.id,
          phase,
          depth: currentDepth,
          duration: report.duration
        });
      }
    }

    return report;
  }

  /**
   * Validate a single checkpoint
   */
  private async validateCheckpoint(
    task: BMadTask,
    checkpoint: ValidationCheckpoint,
    context: ValidationContext
  ): Promise<CheckpointResult> {
    const startTime = Date.now();

    // Emit checkpoint start event
    this.emitEvent(ValidationEventType.CHECKPOINT_STARTED, {
      taskId: task.id,
      checkpointId: checkpoint.id,
      phase: checkpoint.phase
    });

    if (this.callbacks.onCheckpointStart) {
      this.callbacks.onCheckpointStart(checkpoint, task);
    }

    const result: CheckpointResult = {
      checkpointId: checkpoint.id,
      phase: checkpoint.phase,
      type: checkpoint.type,
      status: ValidationStatus.RUNNING,
      passed: true,
      criteria: [],
      startTime,
      endTime: 0,
      duration: 0,
      confidence: 1.0
    };

    try {
      // Set timeout for checkpoint validation
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(new ValidationTimeoutError(
            checkpoint.timeout || this.config.defaultTimeout,
            task.id,
            checkpoint.id
          ));
        }, checkpoint.timeout || this.config.defaultTimeout);
      });

      // Validate all criteria
      const validationPromise = this.validateCriteria(
        task,
        checkpoint.criteria,
        context
      );

      // Race between validation and timeout
      result.criteria = await Promise.race([
        validationPromise,
        timeoutPromise
      ]) as typeof result.criteria;

      // Check if all criteria passed
      result.passed = result.criteria.every(c => c.passed);
      result.status = result.passed ? ValidationStatus.PASSED : ValidationStatus.FAILED;

    } catch (error) {
      result.status = ValidationStatus.ERROR;
      result.passed = false;
      result.errors = [error as Error];

      if (error instanceof ValidationTimeoutError) {
        result.status = ValidationStatus.TIMEOUT;
        this.metrics.timeoutRate++;
      }
    } finally {
      result.endTime = Date.now();
      result.duration = result.endTime - result.startTime;
      
      // Calculate checkpoint confidence
      result.confidence = this.calculateCheckpointConfidence(result);

      // Emit checkpoint completion event
      this.emitEvent(ValidationEventType.CHECKPOINT_COMPLETED, {
        taskId: task.id,
        checkpointId: checkpoint.id,
        phase: checkpoint.phase,
        result
      });

      if (this.callbacks.onCheckpointComplete) {
        this.callbacks.onCheckpointComplete(result);
      }
    }

    return result;
  }

  /**
   * Validate checkpoint criteria
   */
  private async validateCriteria(
    task: BMadTask,
    criteria: ValidationCheckpoint['criteria'],
    context: ValidationContext
  ): Promise<CheckpointResult['criteria']> {
    const results: CheckpointResult['criteria'] = [];

    for (const criterion of criteria) {
      const startTime = Date.now();
      
      try {
        // Retry logic for retryable criteria
        const passed = criterion.retryable
          ? await pRetry(
              () => criterion.check(task, context),
              {
                retries: this.config.retryAttempts,
                minTimeout: this.config.retryDelay,
                onFailedAttempt: (error) => {
                  this.emitEvent(ValidationEventType.RETRY_ATTEMPTED, {
                    taskId: task.id,
                    criterionId: criterion.id,
                    error
                  });
                  this.metrics.retryRate++;
                }
              }
            )
          : await criterion.check(task, context);

        const result = {
          criterionId: criterion.id,
          passed,
          message: passed ? undefined : criterion.errorMessage,
          duration: Date.now() - startTime,
          details: {
            severity: criterion.severity,
            weight: criterion.weight
          }
        };

        results.push(result);

        // Emit criterion event
        this.emitEvent(
          passed ? ValidationEventType.CRITERION_PASSED : ValidationEventType.CRITERION_FAILED,
          {
            taskId: task.id,
            criterionId: criterion.id,
            result
          }
        );

        // Call callbacks
        if (passed && this.callbacks.onCriterionPass) {
          this.callbacks.onCriterionPass(criterion, task);
        } else if (!passed && this.callbacks.onCriterionFail) {
          this.callbacks.onCriterionFail(criterion, new Error(criterion.errorMessage), task);
        }

      } catch (error) {
        const result = {
          criterionId: criterion.id,
          passed: false,
          message: (error as Error).message,
          error: error as Error,
          duration: Date.now() - startTime,
          details: {
            severity: criterion.severity,
            weight: criterion.weight
          }
        };

        results.push(result);

        this.emitEvent(ValidationEventType.CRITERION_FAILED, {
          taskId: task.id,
          criterionId: criterion.id,
          error
        });
      }
    }

    return results;
  }

  /**
   * Calculate checkpoint confidence
   */
  private calculateCheckpointConfidence(result: CheckpointResult): number {
    if (result.criteria.length === 0) return 1.0;

    let totalWeight = 0;
    let weightedScore = 0;

    for (const criterion of result.criteria) {
      const weight = criterion.details?.weight || 1;
      totalWeight += weight;
      weightedScore += criterion.passed ? weight : 0;
    }

    return totalWeight > 0 ? weightedScore / totalWeight : 0;
  }

  /**
   * Execute promises sequentially
   */
  private async executeSequentially<T>(
    promises: (() => Promise<T>)[]
  ): Promise<T[]> {
    const results: T[] = [];
    
    for (const promise of promises) {
      results.push(await promise());
    }
    
    return results;
  }

  /**
   * Register default validation checkpoints
   */
  private registerDefaultCheckpoints(): void {
    // Pre-execution validations
    this.checkpointManager.registerCheckpoint({
      id: 'pre-exec-schema',
      name: 'Schema Validation',
      description: 'Validate task against schema',
      phase: ValidationPhase.PRE_EXECUTION,
      type: 'schema',
      criteria: [],
      required: true,
      autoValidate: true
    });

    // Post-execution validations
    this.checkpointManager.registerCheckpoint({
      id: 'post-exec-completeness',
      name: 'Completeness Check',
      description: 'Verify all required outputs are present',
      phase: ValidationPhase.POST_EXECUTION,
      type: 'completeness',
      criteria: [],
      required: true,
      autoValidate: true
    });
  }

  /**
   * Update validation metrics
   */
  private updateMetrics(report: ValidationReport, duration: number): void {
    this.metrics.totalValidations++;
    
    if (report.passed) {
      this.metrics.successfulValidations++;
    } else {
      this.metrics.failedValidations++;
    }

    // Update averages
    const n = this.metrics.totalValidations;
    this.metrics.averageDuration = 
      (this.metrics.averageDuration * (n - 1) + duration) / n;
    this.metrics.averageConfidence = 
      (this.metrics.averageConfidence * (n - 1) + report.confidence) / n;

    // Update rates
    this.metrics.criticalFailureRate = 
      report.criticalFailures / Math.max(report.checkpoints.length, 1);
    this.metrics.errorRate = 
      report.errors / Math.max(report.checkpoints.length, 1);
    this.metrics.warningRate = 
      report.warnings / Math.max(report.checkpoints.length, 1);

    // Calculate throughput (validations per second)
    this.metrics.throughput = this.metrics.totalValidations / 
      ((Date.now() - this.startTime) / 1000);
  }

  /**
   * Emit validation event
   */
  private emitEvent(type: ValidationEventType, data?: any): void {
    const event: ValidationEvent = {
      type,
      timestamp: Date.now(),
      taskId: data?.taskId,
      phase: data?.phase,
      checkpointId: data?.checkpointId,
      criterionId: data?.criterionId,
      data,
      error: data?.error,
      metadata: data?.metadata
    };

    this.emit(type, event);
    
    // Log event
    if (this.config.logLevel === 'debug') {
      this.logger.debug(`Event: ${type}`, event);
    }
  }

  private startTime = Date.now();

  /**
   * Get validation metrics
   */
  getMetrics(): ValidationMetrics {
    return { ...this.metrics };
  }

  /**
   * Clear validation cache
   */
  clearCache(): void {
    this.cache.clear();
    this.logger.info('Validation cache cleared');
  }

  /**
   * Validate multiple tasks in parallel
   */
  async validateBatch(
    tasks: BMadTask[],
    phase: ValidationPhase = ValidationPhase.PRE_EXECUTION,
    context?: Partial<ValidationContext>
  ): Promise<ValidationReport[]> {
    const validations = tasks.map(task => 
      this.limiter(() => this.validate(task, phase, context))
    );

    return Promise.all(validations);
  }

  /**
   * Stop the validator
   */
  async stop(): Promise<void> {
    this.removeAllListeners();
    this.cache.clear();
    this.logger.info('Recursive validator stopped');
  }
}
