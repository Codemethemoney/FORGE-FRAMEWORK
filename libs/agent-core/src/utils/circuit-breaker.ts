/**
 * @fileoverview Circuit Breaker implementation for fault tolerance
 * @module @forge/agent-core/utils/circuit-breaker
 * @version 1.0.0
 * @license MIT
 */

import { CircuitBreakerState, CircuitBreakerConfig } from '../types';
import { CircuitBreakerOpenError } from '../errors';

/**
 * Circuit breaker for protecting against cascading failures
 */
export class CircuitBreaker {
  private state: CircuitBreakerState;
  private failureCount: number = 0;
  private successCount: number = 0;
  private lastFailureTime?: number;
  private nextAttemptTime?: number;
  private readonly config: CircuitBreakerConfig;
  private readonly monitoringWindow: number[] = [];

  constructor(config: CircuitBreakerConfig) {
    this.config = config;
    this.state = CircuitBreakerState.CLOSED;
  }

  /**
   * Execute a function with circuit breaker protection
   */
  public async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (!this.canExecute()) {
      throw new CircuitBreakerOpenError(
        `Circuit breaker is ${this.state}. Next attempt at ${new Date(this.nextAttemptTime!).toISOString()}`
      );
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  /**
   * Check if execution is allowed
   */
  private canExecute(): boolean {
    switch (this.state) {
      case CircuitBreakerState.CLOSED:
        return true;
      
      case CircuitBreakerState.OPEN:
        if (Date.now() >= (this.nextAttemptTime || 0)) {
          this.state = CircuitBreakerState.HALF_OPEN;
          return true;
        }
        return false;
      
      case CircuitBreakerState.HALF_OPEN:
        return true;
      
      default:
        return false;
    }
  }

  /**
   * Handle successful execution
   */
  private onSuccess(): void {
    this.cleanupOldEntries();
    
    switch (this.state) {
      case CircuitBreakerState.HALF_OPEN:
        this.successCount++;
        if (this.successCount >= 3) {
          this.reset();
        }
        break;
      
      case CircuitBreakerState.CLOSED:
        this.failureCount = 0;
        break;
    }
  }

  /**
   * Handle failed execution
   */
  private onFailure(): void {
    this.cleanupOldEntries();
    
    const now = Date.now();
    this.lastFailureTime = now;
    this.monitoringWindow.push(now);
    
    switch (this.state) {
      case CircuitBreakerState.HALF_OPEN:
        this.open();
        break;
      
      case CircuitBreakerState.CLOSED:
        this.failureCount++;
        if (this.shouldOpen()) {
          this.open();
        }
        break;
    }
  }

  /**
   * Check if circuit should open
   */
  private shouldOpen(): boolean {
    const recentFailures = this.monitoringWindow.filter(
      timestamp => timestamp > Date.now() - this.config.monitoringPeriod
    ).length;

    return recentFailures >= this.config.threshold;
  }

  /**
   * Open the circuit
   */
  private open(): void {
    this.state = CircuitBreakerState.OPEN;
    this.nextAttemptTime = Date.now() + this.config.timeout;
    this.successCount = 0;
  }

  /**
   * Reset the circuit breaker
   */
  private reset(): void {
    this.state = CircuitBreakerState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = undefined;
    this.nextAttemptTime = undefined;
    this.monitoringWindow.length = 0;
  }

  /**
   * Clean up old monitoring entries
   */
  private cleanupOldEntries(): void {
    const cutoff = Date.now() - this.config.monitoringPeriod;
    let i = 0;
    while (i < this.monitoringWindow.length && this.monitoringWindow[i] < cutoff) {
      i++;
    }
    if (i > 0) {
      this.monitoringWindow.splice(0, i);
    }
  }

  /**
   * Get circuit breaker state
   */
  public getState(): CircuitBreakerState {
    return this.state;
  }

  /**
   * Get circuit breaker statistics
   */
  public getStats(): {
    state: CircuitBreakerState;
    failureCount: number;
    successCount: number;
    lastFailureTime?: number;
    nextAttemptTime?: number;
    recentFailures: number;
  } {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime,
      nextAttemptTime: this.nextAttemptTime,
      recentFailures: this.monitoringWindow.length,
    };
  }

  /**
   * Force reset the circuit breaker
   */
  public forceReset(): void {
    this.reset();
  }

  /**
   * Force open the circuit breaker
   */
  public forceOpen(): void {
    this.open();
  }
}