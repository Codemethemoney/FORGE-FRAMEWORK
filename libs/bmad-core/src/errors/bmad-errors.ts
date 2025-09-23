/**
 * B-Mad Error Handling
 * @module bmad-core/errors
 * @description Custom error types and graceful degradation strategies
 */

import { BMadEventBus } from '../events/event-bus';
import { BMadEventType } from '../types/bmad.types';

/**
 * Error severity levels
 */
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

/**
 * Error recovery strategies
 */
export enum RecoveryStrategy {
  RETRY = 'retry',
  RETRY_WITH_BACKOFF = 'retry_with_backoff',
  SKIP = 'skip',
  FALLBACK = 'fallback',
  PARTIAL_COMPLETION = 'partial_completion',
  FAIL_FAST = 'fail_fast',
  CIRCUIT_BREAK = 'circuit_break'
}

/**
 * Base B-Mad error class
 */
export class BMadError extends Error {
  public readonly code: string;
  public readonly severity: ErrorSeverity;
  public readonly context?: any;
  public readonly timestamp: number;
  public readonly recoveryStrategy?: RecoveryStrategy;
  public readonly retryable: boolean;

  constructor(
    message: string,
    code: string,
    context?: any,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    recoveryStrategy?: RecoveryStrategy,
    retryable: boolean = true
  ) {
    super(message);
    this.name = 'BMadError';
    this.code = code;
    this.severity = severity;
    this.context = context;
    this.timestamp = Date.now();
    this.recoveryStrategy = recoveryStrategy;
    this.retryable = retryable;

    // Ensure proper prototype chain
    Object.setPrototypeOf(this, BMadError.prototype);
  }

  /**
   * Convert to JSON for logging/serialization
   */
  toJSON(): any {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      severity: this.severity,
      context: this.context,
      timestamp: this.timestamp,
      recoveryStrategy: this.recoveryStrategy,
      retryable: this.retryable,
      stack: this.stack
    };
  }
}

/**
 * Specific error types
 */
export class TaskDecompositionError extends BMadError {
  constructor(message: string, context?: any) {
    super(
      message,
      'TASK_DECOMPOSITION_ERROR',
      context,
      ErrorSeverity.HIGH,
      RecoveryStrategy.RETRY_WITH_BACKOFF
    );
    this.name = 'TaskDecompositionError';
  }
}

export class ValidationError extends BMadError {
  constructor(message: string, context?: any) {
    super(
      message,
      'VALIDATION_ERROR',
      context,
      ErrorSeverity.MEDIUM,
      RecoveryStrategy.SKIP
    );
    this.name = 'ValidationError';
  }
}

export class CircularDependencyError extends BMadError {
  constructor(message: string, context?: any) {
    super(
      message,
      'CIRCULAR_DEPENDENCY',
      context,
      ErrorSeverity.CRITICAL,
      RecoveryStrategy.FAIL_FAST,
      false
    );
    this.name = 'CircularDependencyError';
  }
}

export class RecursionLimitError extends BMadError {
  constructor(message: string, context?: any) {
    super(
      message,
      'RECURSION_LIMIT',
      context,
      ErrorSeverity.HIGH,
      RecoveryStrategy.FALLBACK,
      false
    );
    this.name = 'RecursionLimitError';
  }
}

export class PerformanceError extends BMadError {
  constructor(message: string, context?: any) {
    super(
      message,
      'PERFORMANCE_ERROR',
      context,
      ErrorSeverity.MEDIUM,
      RecoveryStrategy.PARTIAL_COMPLETION
    );
    this.name = 'PerformanceError';
  }
}

export class StateError extends BMadError {
  constructor(message: string, context?: any) {
    super(
      message,
      'STATE_ERROR',
      context,
      ErrorSeverity.HIGH,
      RecoveryStrategy.RETRY
    );
    this.name = 'StateError';
  }
}

/**
 * Error handler with graceful degradation
 */
export class ErrorHandler {
  private static instance: ErrorHandler;
  private eventBus: BMadEventBus;
  private errorHistory: BMadError[] = [];
  private recoveryHandlers: Map<RecoveryStrategy, RecoveryHandler> = new Map();
  private circuitBreakers: Map<string, CircuitBreaker> = new Map();
  private readonly maxErrorHistory = 1000;

  private constructor() {
    this.eventBus = BMadEventBus.getInstance();
    this.setupDefaultRecoveryHandlers();
  }

  /**
   * Get singleton instance
   */
  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  /**
   * Handle error with graceful degradation
   */
  async handleError(error: BMadError | Error, taskId?: string): Promise<RecoveryResult> {
    // Convert standard errors to BMadError
    const bmadError = error instanceof BMadError ? error : 
      new BMadError(error.message, 'UNKNOWN_ERROR', { originalError: error });

    // Add to history
    this.addToHistory(bmadError);

    // Emit error event
    this.eventBus.emitEvent(
      BMadEventType.ERROR_OCCURRED,
      'ErrorHandler',
      bmadError.toJSON(),
      taskId
    );

    // Log based on severity
    this.logError(bmadError);

    // Apply recovery strategy
    const recoveryResult = await this.applyRecoveryStrategy(bmadError, taskId);

    // Update circuit breaker if applicable
    if (taskId) {
      this.updateCircuitBreaker(taskId, recoveryResult.success);
    }

    return recoveryResult;
  }

  /**
   * Register custom recovery handler
   */
  registerRecoveryHandler(strategy: RecoveryStrategy, handler: RecoveryHandler): void {
    this.recoveryHandlers.set(strategy, handler);
  }

  /**
   * Apply recovery strategy
   */
  private async applyRecoveryStrategy(
    error: BMadError,
    taskId?: string
  ): Promise<RecoveryResult> {
    const strategy = error.recoveryStrategy || RecoveryStrategy.FAIL_FAST;
    const handler = this.recoveryHandlers.get(strategy);

    if (!handler) {
      return {
        success: false,
        strategy,
        error: `No recovery handler for strategy: ${strategy}`
      };
    }

    try {
      const result = await handler(error, taskId);
      return {
        success: true,
        strategy,
        result
      };
    } catch (recoveryError) {
      return {
        success: false,
        strategy,
        error: (recoveryError as Error).message
      };
    }
  }

  /**
   * Setup default recovery handlers
   */
  private setupDefaultRecoveryHandlers(): void {
    // Retry strategy
    this.recoveryHandlers.set(RecoveryStrategy.RETRY, async (error, taskId) => {
      if (!error.retryable) {
        throw new Error('Error is not retryable');
      }
      
      console.log(`Retrying task ${taskId} after error: ${error.message}`);
      // Return retry instruction
      return { action: 'retry', delay: 0 };
    });

    // Retry with backoff strategy
    this.recoveryHandlers.set(RecoveryStrategy.RETRY_WITH_BACKOFF, async (error, taskId) => {
      if (!error.retryable) {
        throw new Error('Error is not retryable');
      }
      
      const retryCount = this.getRetryCount(taskId || 'unknown');
      const delay = Math.min(1000 * Math.pow(2, retryCount), 30000); // Max 30 seconds
      
      console.log(`Retrying task ${taskId} after ${delay}ms delay (attempt ${retryCount + 1})`);
      return { action: 'retry', delay };
    });

    // Skip strategy
    this.recoveryHandlers.set(RecoveryStrategy.SKIP, async (error, taskId) => {
      console.warn(`Skipping task ${taskId} due to error: ${error.message}`);
      return { action: 'skip' };
    });

    // Fallback strategy
    this.recoveryHandlers.set(RecoveryStrategy.FALLBACK, async (error, taskId) => {
      console.log(`Using fallback for task ${taskId} after error: ${error.message}`);
      return { action: 'fallback', fallbackValue: null };
    });

    // Partial completion strategy
    this.recoveryHandlers.set(RecoveryStrategy.PARTIAL_COMPLETION, async (error, taskId) => {
      console.log(`Partial completion for task ${taskId}: ${error.message}`);
      return { action: 'partial', completedPercentage: 0 };
    });

    // Fail fast strategy
    this.recoveryHandlers.set(RecoveryStrategy.FAIL_FAST, async (error, taskId) => {
      console.error(`Task ${taskId} failed fast: ${error.message}`);
      throw error;
    });

    // Circuit breaker strategy
    this.recoveryHandlers.set(RecoveryStrategy.CIRCUIT_BREAK, async (error, taskId) => {
      const breaker = this.getCircuitBreaker(taskId || 'unknown');
      
      if (breaker.state === 'open') {
        throw new Error('Circuit breaker is open');
      }
      
      console.log(`Circuit breaker activated for task ${taskId}`);
      return { action: 'circuit_break', state: breaker.state };
    });
  }

  /**
   * Get retry count for task
   */
  private getRetryCount(taskId: string): number {
    return this.errorHistory.filter(e => e.context?.taskId === taskId).length;
  }

  /**
   * Get or create circuit breaker
   */
  private getCircuitBreaker(taskId: string): CircuitBreaker {
    if (!this.circuitBreakers.has(taskId)) {
      this.circuitBreakers.set(taskId, {
        state: 'closed',
        failures: 0,
        successes: 0,
        lastFailureTime: 0,
        threshold: 5,
        timeout: 60000
      });
    }
    return this.circuitBreakers.get(taskId)!;
  }

  /**
   * Update circuit breaker state
   */
  private updateCircuitBreaker(taskId: string, success: boolean): void {
    const breaker = this.getCircuitBreaker(taskId);
    
    if (success) {
      breaker.successes++;
      if (breaker.state === 'half-open' && breaker.successes >= 3) {
        breaker.state = 'closed';
        breaker.failures = 0;
      }
    } else {
      breaker.failures++;
      breaker.lastFailureTime = Date.now();
      
      if (breaker.failures >= breaker.threshold) {
        breaker.state = 'open';
        setTimeout(() => {
          breaker.state = 'half-open';
        }, breaker.timeout);
      }
    }
  }

  /**
   * Log error based on severity
   */
  private logError(error: BMadError): void {
    const logMessage = `[${error.severity.toUpperCase()}] ${error.code}: ${error.message}`;
    
    switch (error.severity) {
      case ErrorSeverity.LOW:
        console.log(logMessage);
        break;
      case ErrorSeverity.MEDIUM:
        console.warn(logMessage);
        break;
      case ErrorSeverity.HIGH:
        console.error(logMessage);
        if (error.stack) console.error(error.stack);
        break;
      case ErrorSeverity.CRITICAL:
        console.error(`CRITICAL ERROR: ${logMessage}`);
        if (error.stack) console.error(error.stack);
        // Could trigger alerts or emergency procedures here
        break;
    }
  }

  /**
   * Add error to history
   */
  private addToHistory(error: BMadError): void {
    this.errorHistory.push(error);
    
    // Maintain circular buffer
    if (this.errorHistory.length > this.maxErrorHistory) {
      this.errorHistory = this.errorHistory.slice(-this.maxErrorHistory);
    }
  }

  /**
   * Get error statistics
   */
  getErrorStats(windowMs: number = 300000): ErrorStatistics {
    const since = Date.now() - windowMs;
    const recentErrors = this.errorHistory.filter(e => e.timestamp >= since);
    
    const bySeverity = new Map<ErrorSeverity, number>();
    const byCode = new Map<string, number>();
    
    recentErrors.forEach(error => {
      bySeverity.set(error.severity, (bySeverity.get(error.severity) || 0) + 1);
      byCode.set(error.code, (byCode.get(error.code) || 0) + 1);
    });

    return {
      totalErrors: recentErrors.length,
      bySeverity: Object.fromEntries(bySeverity),
      byCode: Object.fromEntries(byCode),
      errorRate: (recentErrors.length / windowMs) * 1000, // Errors per second
      lastError: recentErrors[recentErrors.length - 1]
    };
  }

  /**
   * Clear error history
   */
  clearHistory(): void {
    this.errorHistory = [];
  }
}

/**
 * Recovery handler function
 */
export type RecoveryHandler = (error: BMadError, taskId?: string) => Promise<any>;

/**
 * Recovery result
 */
export interface RecoveryResult {
  success: boolean;
  strategy: RecoveryStrategy;
  result?: any;
  error?: string;
}

/**
 * Circuit breaker state
 */
export interface CircuitBreaker {
  state: 'open' | 'closed' | 'half-open';
  failures: number;
  successes: number;
  lastFailureTime: number;
  threshold: number;
  timeout: number;
}

/**
 * Error statistics
 */
export interface ErrorStatistics {
  totalErrors: number;
  bySeverity: Record<string, number>;
  byCode: Record<string, number>;
  errorRate: number;
  lastError?: BMadError;
}