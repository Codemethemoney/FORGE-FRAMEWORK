/**
 * @fileoverview Error Recovery - Handles errors and provides recovery mechanisms
 * @module @forge/bmad-integration/recovery
 */

import { EventEmitter } from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';
import pRetry from 'p-retry';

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
 * Recovery strategy types
 */
export enum RecoveryStrategy {
  RETRY = 'retry',
  ROLLBACK = 'rollback',
  SKIP = 'skip',
  COMPENSATE = 'compensate',
  MANUAL = 'manual',
  ESCALATE = 'escalate'
}

/**
 * Error context
 */
export interface ErrorContext {
  id: string;
  timestamp: Date;
  error: Error;
  severity: ErrorSeverity;
  source: string;
  phase?: string;
  taskId?: string;
  metadata?: Record<string, any>;
}

/**
 * Recovery action
 */
export interface RecoveryAction {
  id: string;
  strategy: RecoveryStrategy;
  description: string;
  handler: () => Promise<void>;
  rollback?: () => Promise<void>;
  timeout?: number;
  maxAttempts?: number;
}

/**
 * Recovery plan
 */
export interface RecoveryPlan {
  id: string;
  errorContext: ErrorContext;
  actions: RecoveryAction[];
  selectedStrategy: RecoveryStrategy;
  estimatedRecoveryTime: number;
  successProbability: number;
}

/**
 * Recovery result
 */
export interface RecoveryResult {
  success: boolean;
  strategy: RecoveryStrategy;
  attempts: number;
  duration: number;
  error?: Error;
  rollbackPerformed: boolean;
}

/**
 * Circuit breaker state
 */
export enum CircuitState {
  CLOSED = 'closed',
  OPEN = 'open',
  HALF_OPEN = 'half_open'
}

/**
 * Circuit breaker configuration
 */
export interface CircuitBreakerConfig {
  threshold: number;
  timeout: number;
  resetTimeout: number;
}

/**
 * Error Recovery Manager
 */
export class ErrorRecoveryManager extends EventEmitter {
  private errorHistory: ErrorContext[];
  private recoveryPlans: Map<string, RecoveryPlan>;
  private circuitBreakers: Map<string, CircuitBreaker>;
  private rollbackStack: Array<() => Promise<void>>;
  private recoveryHandlers: Map<RecoveryStrategy, RecoveryAction[]>;
  
  constructor(
    private config: {
      maxHistorySize?: number;
      enableCircuitBreaker?: boolean;
      defaultStrategy?: RecoveryStrategy;
      autoRecover?: boolean;
    } = {}
  ) {
    super();
    
    this.errorHistory = [];
    this.recoveryPlans = new Map();
    this.circuitBreakers = new Map();
    this.rollbackStack = [];
    this.recoveryHandlers = new Map();
    
    // Initialize default recovery handlers
    this.initializeDefaultHandlers();
  }
  
  /**
   * Initialize default recovery handlers
   */
  private initializeDefaultHandlers(): void {
    // Retry strategy
    this.registerRecoveryHandler(RecoveryStrategy.RETRY, {
      id: 'default-retry',
      strategy: RecoveryStrategy.RETRY,
      description: 'Retry the failed operation',
      handler: async () => {
        // Implementation would retry the operation
        await new Promise(resolve => setTimeout(resolve, 1000));
      },
      maxAttempts: 3
    });
    
    // Rollback strategy
    this.registerRecoveryHandler(RecoveryStrategy.ROLLBACK, {
      id: 'default-rollback',
      strategy: RecoveryStrategy.ROLLBACK,
      description: 'Rollback to previous state',
      handler: async () => {
        await this.executeRollbackStack();
      }
    });
    
    // Skip strategy
    this.registerRecoveryHandler(RecoveryStrategy.SKIP, {
      id: 'default-skip',
      strategy: RecoveryStrategy.SKIP,
      description: 'Skip the failed operation',
      handler: async () => {
        // Mark as skipped and continue
        this.emit('operation:skipped');
      }
    });
  }
  
  /**
   * Handle an error
   */
  public async handleError(
    error: Error,
    context: {
      source: string;
      phase?: string;
      taskId?: string;
      severity?: ErrorSeverity;
      metadata?: Record<string, any>;
    }
  ): Promise<RecoveryResult> {
    const errorContext: ErrorContext = {
      id: uuidv4(),
      timestamp: new Date(),
      error,
      severity: context.severity || this.determineSeverity(error),
      source: context.source,
      phase: context.phase,
      taskId: context.taskId,
      metadata: context.metadata
    };
    
    // Add to history
    this.addToHistory(errorContext);
    
    // Emit error event
    this.emit('error:occurred', errorContext);
    
    // Check circuit breaker
    if (this.config.enableCircuitBreaker) {
      const breaker = this.getOrCreateCircuitBreaker(context.source);
      if (breaker.state === CircuitState.OPEN) {
        throw new Error(`Circuit breaker is open for ${context.source}`);
      }
      breaker.recordFailure();
    }
    
    // Create recovery plan
    const plan = await this.createRecoveryPlan(errorContext);
    
    // Execute recovery if auto-recovery is enabled
    if (this.config.autoRecover) {
      return this.executeRecoveryPlan(plan);
    } else {
      // Manual intervention required
      this.emit('recovery:manual', plan);
      return {
        success: false,
        strategy: RecoveryStrategy.MANUAL,
        attempts: 0,
        duration: 0,
        rollbackPerformed: false
      };
    }
  }
  
  /**
   * Create a recovery plan
   */
  private async createRecoveryPlan(
    errorContext: ErrorContext
  ): Promise<RecoveryPlan> {
    const strategy = this.selectRecoveryStrategy(errorContext);
    const actions = this.getRecoveryActions(strategy);
    
    const plan: RecoveryPlan = {
      id: uuidv4(),
      errorContext,
      actions,
      selectedStrategy: strategy,
      estimatedRecoveryTime: this.estimateRecoveryTime(actions),
      successProbability: this.calculateSuccessProbability(errorContext, strategy)
    };
    
    this.recoveryPlans.set(plan.id, plan);
    this.emit('plan:created', plan);
    
    return plan;
  }
  
  /**
   * Select recovery strategy based on error context
   */
  private selectRecoveryStrategy(errorContext: ErrorContext): RecoveryStrategy {
    // Critical errors require rollback
    if (errorContext.severity === ErrorSeverity.CRITICAL) {
      return RecoveryStrategy.ROLLBACK;
    }
    
    // Network errors can be retried
    if (this.isRetriableError(errorContext.error)) {
      return RecoveryStrategy.RETRY;
    }
    
    // Non-critical errors can be skipped
    if (errorContext.severity === ErrorSeverity.LOW) {
      return RecoveryStrategy.SKIP;
    }
    
    // Default strategy
    return this.config.defaultStrategy || RecoveryStrategy.COMPENSATE;
  }
  
  /**
   * Check if error is retriable
   */
  private isRetriableError(error: Error): boolean {
    const retriableErrors = [
      'ETIMEDOUT',
      'ECONNRESET',
      'ENOTFOUND',
      'ECONNREFUSED',
      'EPIPE'
    ];
    
    return retriableErrors.some(code => 
      error.message.includes(code) || (error as any).code === code
    );
  }
  
  /**
   * Execute recovery plan
   */
  private async executeRecoveryPlan(
    plan: RecoveryPlan
  ): Promise<RecoveryResult> {
    const startTime = Date.now();
    let attempts = 0;
    let rollbackPerformed = false;
    
    this.emit('recovery:start', plan);
    
    try {
      for (const action of plan.actions) {
        attempts++;
        
        try {
          // Execute with retry if configured
          if (action.maxAttempts && action.maxAttempts > 1) {
            await pRetry(action.handler, {
              retries: action.maxAttempts - 1,
              onFailedAttempt: (error) => {
                this.emit('recovery:retry', {
                  action,
                  attempt: error.attemptNumber,
                  error: error
                });
              }
            });
          } else {
            await action.handler();
          }
          
          // Record success in circuit breaker
          if (this.config.enableCircuitBreaker) {
            const breaker = this.circuitBreakers.get(plan.errorContext.source);
            breaker?.recordSuccess();
          }
          
          // Recovery successful
          const result: RecoveryResult = {
            success: true,
            strategy: plan.selectedStrategy,
            attempts,
            duration: Date.now() - startTime,
            rollbackPerformed
          };
          
          this.emit('recovery:success', result);
          return result;
          
        } catch (actionError) {
          // Action failed, try rollback if available
          if (action.rollback) {
            try {
              await action.rollback();
              rollbackPerformed = true;
            } catch (rollbackError) {
              this.emit('rollback:error', { action, error: rollbackError });
            }
          }
        }
      }
      
      // All actions failed
      throw new Error('All recovery actions failed');
      
    } catch (error) {
      const result: RecoveryResult = {
        success: false,
        strategy: plan.selectedStrategy,
        attempts,
        duration: Date.now() - startTime,
        error: error as Error,
        rollbackPerformed
      };
      
      this.emit('recovery:failed', result);
      return result;
    }
  }
  
  /**
   * Register a rollback action
   */
  public registerRollback(rollback: () => Promise<void>): void {
    this.rollbackStack.push(rollback);
  }
  
  /**
   * Execute rollback stack
   */
  private async executeRollbackStack(): Promise<void> {
    this.emit('rollback:start', { count: this.rollbackStack.length });
    
    // Execute in reverse order
    while (this.rollbackStack.length > 0) {
      const rollback = this.rollbackStack.pop();
      if (rollback) {
        try {
          await rollback();
          this.emit('rollback:step', { remaining: this.rollbackStack.length });
        } catch (error) {
          this.emit('rollback:error', { error, remaining: this.rollbackStack.length });
          // Continue with other rollbacks
        }
      }
    }
    
    this.emit('rollback:complete');
  }
  
  /**
   * Register recovery handler
   */
  public registerRecoveryHandler(
    strategy: RecoveryStrategy,
    action: RecoveryAction
  ): void {
    if (!this.recoveryHandlers.has(strategy)) {
      this.recoveryHandlers.set(strategy, []);
    }
    
    this.recoveryHandlers.get(strategy)!.push(action);
  }
  
  /**
   * Get recovery actions for strategy
   */
  private getRecoveryActions(strategy: RecoveryStrategy): RecoveryAction[] {
    return this.recoveryHandlers.get(strategy) || [];
  }
  
  /**
   * Determine error severity
   */
  private determineSeverity(error: Error): ErrorSeverity {
    // Check for critical keywords
    const criticalKeywords = ['FATAL', 'CRITICAL', 'EMERGENCY'];
    if (criticalKeywords.some(kw => error.message.toUpperCase().includes(kw))) {
      return ErrorSeverity.CRITICAL;
    }
    
    // Check for high severity keywords
    const highKeywords = ['ERROR', 'FAILURE', 'EXCEPTION'];
    if (highKeywords.some(kw => error.message.toUpperCase().includes(kw))) {
      return ErrorSeverity.HIGH;
    }
    
    // Check for medium severity keywords
    const mediumKeywords = ['WARNING', 'WARN', 'RETRY'];
    if (mediumKeywords.some(kw => error.message.toUpperCase().includes(kw))) {
      return ErrorSeverity.MEDIUM;
    }
    
    return ErrorSeverity.LOW;
  }
  
  /**
   * Estimate recovery time
   */
  private estimateRecoveryTime(actions: RecoveryAction[]): number {
    return actions.reduce((total, action) => {
      const actionTime = action.timeout || 5000;
      const attempts = action.maxAttempts || 1;
      return total + (actionTime * attempts);
    }, 0);
  }
  
  /**
   * Calculate success probability
   */
  private calculateSuccessProbability(
    errorContext: ErrorContext,
    strategy: RecoveryStrategy
  ): number {
    // Base probability by strategy
    const baseProbabilities: Record<RecoveryStrategy, number> = {
      [RecoveryStrategy.RETRY]: 0.7,
      [RecoveryStrategy.ROLLBACK]: 0.9,
      [RecoveryStrategy.SKIP]: 1.0,
      [RecoveryStrategy.COMPENSATE]: 0.6,
      [RecoveryStrategy.MANUAL]: 0.5,
      [RecoveryStrategy.ESCALATE]: 0.4
    };
    
    let probability = baseProbabilities[strategy];
    
    // Adjust based on severity
    switch (errorContext.severity) {
      case ErrorSeverity.LOW:
        probability *= 1.2;
        break;
      case ErrorSeverity.MEDIUM:
        probability *= 1.0;
        break;
      case ErrorSeverity.HIGH:
        probability *= 0.8;
        break;
      case ErrorSeverity.CRITICAL:
        probability *= 0.5;
        break;
    }
    
    // Check error history
    const recentErrors = this.getRecentErrors(errorContext.source, 5);
    if (recentErrors.length > 3) {
      probability *= 0.7; // Reduce if many recent errors
    }
    
    return Math.min(Math.max(probability, 0), 1);
  }
  
  /**
   * Add error to history
   */
  private addToHistory(errorContext: ErrorContext): void {
    this.errorHistory.push(errorContext);
    
    // Maintain max history size
    const maxSize = this.config.maxHistorySize || 100;
    if (this.errorHistory.length > maxSize) {
      this.errorHistory.shift();
    }
  }
  
  /**
   * Get recent errors
   */
  private getRecentErrors(source: string, count: number): ErrorContext[] {
    return this.errorHistory
      .filter(e => e.source === source)
      .slice(-count);
  }
  
  /**
   * Get or create circuit breaker
   */
  private getOrCreateCircuitBreaker(source: string): CircuitBreaker {
    if (!this.circuitBreakers.has(source)) {
      const breaker = new CircuitBreaker({
        threshold: 5,
        timeout: 60000,
        resetTimeout: 30000
      });
      
      this.circuitBreakers.set(source, breaker);
    }
    
    return this.circuitBreakers.get(source)!;
  }
  
  /**
   * Get error statistics
   */
  public getErrorStats(): {
    total: number;
    bySeverity: Record<ErrorSeverity, number>;
    bySource: Record<string, number>;
    recentRate: number;
  } {
    const bySeverity: Record<ErrorSeverity, number> = {
      [ErrorSeverity.LOW]: 0,
      [ErrorSeverity.MEDIUM]: 0,
      [ErrorSeverity.HIGH]: 0,
      [ErrorSeverity.CRITICAL]: 0
    };
    
    const bySource: Record<string, number> = {};
    
    this.errorHistory.forEach(error => {
      bySeverity[error.severity]++;
      bySource[error.source] = (bySource[error.source] || 0) + 1;
    });
    
    // Calculate recent rate (errors per minute in last 5 minutes)
    const fiveMinutesAgo = Date.now() - (5 * 60 * 1000);
    const recentErrors = this.errorHistory.filter(
      e => e.timestamp.getTime() > fiveMinutesAgo
    );
    const recentRate = recentErrors.length / 5;
    
    return {
      total: this.errorHistory.length,
      bySeverity,
      bySource,
      recentRate
    };
  }
  
  /**
   * Clear error history
   */
  public clearHistory(): void {
    this.errorHistory = [];
    this.recoveryPlans.clear();
  }
  
  /**
   * Reset circuit breakers
   */
  public resetCircuitBreakers(): void {
    this.circuitBreakers.forEach(breaker => breaker.reset());
  }
}

/**
 * Circuit Breaker implementation
 */
class CircuitBreaker {
  public state: CircuitState = CircuitState.CLOSED;
  private failures: number = 0;
  private lastFailureTime?: number;
  private nextAttemptTime?: number;
  
  constructor(private config: CircuitBreakerConfig) {}
  
  public recordSuccess(): void {
    this.failures = 0;
    this.state = CircuitState.CLOSED;
  }
  
  public recordFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    
    if (this.failures >= this.config.threshold) {
      this.state = CircuitState.OPEN;
      this.nextAttemptTime = Date.now() + this.config.timeout;
      
      // Schedule half-open state
      setTimeout(() => {
        this.state = CircuitState.HALF_OPEN;
      }, this.config.resetTimeout);
    }
  }
  
  public reset(): void {
    this.failures = 0;
    this.state = CircuitState.CLOSED;
    this.lastFailureTime = undefined;
    this.nextAttemptTime = undefined;
  }
  
  public canAttempt(): boolean {
    if (this.state === CircuitState.CLOSED) {
      return true;
    }
    
    if (this.state === CircuitState.HALF_OPEN) {
      return true; // Allow one attempt
    }
    
    if (this.state === CircuitState.OPEN && this.nextAttemptTime) {
      return Date.now() >= this.nextAttemptTime;
    }
    
    return false;
  }
}

// Export types and classes
export {
  ErrorRecoveryManager as default,
  ErrorSeverity,
  RecoveryStrategy,
  ErrorContext,
  RecoveryAction,
  RecoveryPlan,
  RecoveryResult,
  CircuitState,
  CircuitBreakerConfig,
  CircuitBreaker
};
