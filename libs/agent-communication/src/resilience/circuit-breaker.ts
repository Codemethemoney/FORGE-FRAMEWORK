/**
 * @fileoverview Circuit Breaker for fault tolerance
 * @module @forge/agent-communication/resilience
 * @version 1.0.0
 */

import { EventEmitter } from 'eventemitter3';

/**
 * Circuit breaker states
 */
export enum CircuitState {
  CLOSED = 'CLOSED',     // Normal operation
  OPEN = 'OPEN',         // Failing, rejecting requests
  HALF_OPEN = 'HALF_OPEN' // Testing if service recovered
}

/**
 * Circuit breaker configuration
 */
export interface CircuitBreakerConfig {
  /** Failure threshold before opening */
  threshold: number;
  /** Timeout in open state (ms) */
  timeout: number;
  /** Reset timeout after successful request (ms) */
  resetTimeout: number;
  /** Volume threshold for statistical significance */
  volumeThreshold?: number;
  /** Error threshold percentage */
  errorThresholdPercentage?: number;
  /** Rolling window size for metrics (ms) */
  rollingWindowSize?: number;
}

/**
 * Circuit breaker metrics
 */
export interface CircuitMetrics {
  /** Current state */
  state: CircuitState;
  /** Total requests */
  requests: number;
  /** Successful requests */
  successes: number;
  /** Failed requests */
  failures: number;
  /** Consecutive failures */
  consecutiveFailures: number;
  /** Success rate */
  successRate: number;
  /** Last failure timestamp */
  lastFailure?: number;
  /** Last success timestamp */
  lastSuccess?: number;
  /** State changes */
  stateChanges: number;
  /** Time in current state (ms) */
  timeInState: number;
}

/**
 * Circuit Breaker implementation for fault tolerance
 */
export class CircuitBreaker extends EventEmitter {
  private config: CircuitBreakerConfig;
  private state: CircuitState = CircuitState.CLOSED;
  private failures: number = 0;
  private successes: number = 0;
  private requests: number = 0;
  private consecutiveFailures: number = 0;
  private lastFailureTime?: number;
  private lastSuccessTime?: number;
  private nextAttempt?: number;
  private stateChangeTime: number = Date.now();
  private stateChanges: number = 0;
  private rollingWindow: Array<{ timestamp: number; success: boolean }> = [];
  private halfOpenRequests: number = 0;
  private readonly maxHalfOpenRequests: number = 1;

  constructor(config: CircuitBreakerConfig) {
    super();
    this.config = {
      volumeThreshold: 20,
      errorThresholdPercentage: 50,
      rollingWindowSize: 10000, // 10 seconds
      ...config
    };
  }

  /**
   * Execute a function with circuit breaker protection
   */
  public async execute<T>(fn: () => Promise<T>): Promise<T> {
    // Check if circuit should allow request
    if (!this.canRequest()) {
      throw new Error(`Circuit breaker is ${this.state}`);
    }
    
    // For half-open state, limit concurrent requests
    if (this.state === CircuitState.HALF_OPEN) {
      if (this.halfOpenRequests >= this.maxHalfOpenRequests) {
        throw new Error('Circuit breaker is testing recovery');
      }
      this.halfOpenRequests++;
    }
    
    const startTime = Date.now();
    
    try {
      // Execute the function
      const result = await fn();
      
      // Record success
      this.recordSuccess();
      
      // Reset half-open counter
      if (this.state === CircuitState.HALF_OPEN) {
        this.halfOpenRequests = 0;
      }
      
      return result;
    } catch (error) {
      // Record failure
      this.recordFailure();
      
      // Reset half-open counter
      if (this.state === CircuitState.HALF_OPEN) {
        this.halfOpenRequests = 0;
      }
      
      throw error;
    } finally {
      // Update rolling window
      this.updateRollingWindow(Date.now() - startTime, !this.lastFailureTime || this.lastFailureTime < startTime);
    }
  }

  /**
   * Check if request can proceed
   */
  private canRequest(): boolean {
    this.updateState();
    
    switch (this.state) {
      case CircuitState.CLOSED:
        return true;
        
      case CircuitState.OPEN:
        return false;
        
      case CircuitState.HALF_OPEN:
        return this.halfOpenRequests < this.maxHalfOpenRequests;
        
      default:
        return false;
    }
  }

  /**
   * Update circuit state
   */
  private updateState(): void {
    const now = Date.now();
    
    switch (this.state) {
      case CircuitState.CLOSED:
        // Check if should open
        if (this.shouldOpen()) {
          this.transition(CircuitState.OPEN);
        }
        break;
        
      case CircuitState.OPEN:
        // Check if should transition to half-open
        if (this.nextAttempt && now >= this.nextAttempt) {
          this.transition(CircuitState.HALF_OPEN);
        }
        break;
        
      case CircuitState.HALF_OPEN:
        // State will be updated based on request results
        break;
    }
  }

  /**
   * Check if circuit should open
   */
  private shouldOpen(): boolean {
    // Check consecutive failures
    if (this.consecutiveFailures >= this.config.threshold) {
      return true;
    }
    
    // Check error rate if volume threshold met
    if (this.config.volumeThreshold && this.config.errorThresholdPercentage) {
      const recentRequests = this.getRecentRequests();
      
      if (recentRequests.length >= this.config.volumeThreshold) {
        const failures = recentRequests.filter(r => !r.success).length;
        const errorRate = (failures / recentRequests.length) * 100;
        
        if (errorRate >= this.config.errorThresholdPercentage) {
          return true;
        }
      }
    }
    
    return false;
  }

  /**
   * Get recent requests from rolling window
   */
  private getRecentRequests(): Array<{ timestamp: number; success: boolean }> {
    const cutoff = Date.now() - this.config.rollingWindowSize!;
    return this.rollingWindow.filter(r => r.timestamp >= cutoff);
  }

  /**
   * Update rolling window
   */
  private updateRollingWindow(duration: number, success: boolean): void {
    const now = Date.now();
    
    // Add new entry
    this.rollingWindow.push({
      timestamp: now,
      success
    });
    
    // Remove old entries
    const cutoff = now - this.config.rollingWindowSize!;
    this.rollingWindow = this.rollingWindow.filter(r => r.timestamp >= cutoff);
  }

  /**
   * Transition to a new state
   */
  private transition(newState: CircuitState): void {
    const oldState = this.state;
    this.state = newState;
    this.stateChangeTime = Date.now();
    this.stateChanges++;
    
    // Set next attempt time for open state
    if (newState === CircuitState.OPEN) {
      this.nextAttempt = Date.now() + this.config.timeout;
    } else {
      this.nextAttempt = undefined;
    }
    
    // Reset consecutive failures on close
    if (newState === CircuitState.CLOSED) {
      this.consecutiveFailures = 0;
    }
    
    // Emit state change event
    this.emit(newState.toLowerCase(), { from: oldState, to: newState });
  }

  /**
   * Record a successful request
   */
  public recordSuccess(): void {
    this.requests++;
    this.successes++;
    this.consecutiveFailures = 0;
    this.lastSuccessTime = Date.now();
    
    // Close circuit if in half-open state
    if (this.state === CircuitState.HALF_OPEN) {
      this.transition(CircuitState.CLOSED);
    }
    
    this.emit('success');
  }

  /**
   * Record a failed request
   */
  public recordFailure(): void {
    this.requests++;
    this.failures++;
    this.consecutiveFailures++;
    this.lastFailureTime = Date.now();
    
    // Open circuit if in half-open state
    if (this.state === CircuitState.HALF_OPEN) {
      this.transition(CircuitState.OPEN);
    }
    
    this.emit('failure');
  }

  /**
   * Reset the circuit breaker
   */
  public reset(): void {
    this.state = CircuitState.CLOSED;
    this.failures = 0;
    this.successes = 0;
    this.requests = 0;
    this.consecutiveFailures = 0;
    this.lastFailureTime = undefined;
    this.lastSuccessTime = undefined;
    this.nextAttempt = undefined;
    this.stateChangeTime = Date.now();
    this.stateChanges = 0;
    this.rollingWindow = [];
    this.halfOpenRequests = 0;
    
    this.emit('reset');
  }

  /**
   * Force open the circuit
   */
  public forceOpen(): void {
    this.transition(CircuitState.OPEN);
  }

  /**
   * Force close the circuit
   */
  public forceClose(): void {
    this.transition(CircuitState.CLOSED);
  }

  /**
   * Get current state
   */
  public getState(): CircuitState {
    this.updateState();
    return this.state;
  }

  /**
   * Check if circuit is open
   */
  public isOpen(): boolean {
    return this.getState() === CircuitState.OPEN;
  }

  /**
   * Check if circuit is closed
   */
  public isClosed(): boolean {
    return this.getState() === CircuitState.CLOSED;
  }

  /**
   * Check if circuit is half-open
   */
  public isHalfOpen(): boolean {
    return this.getState() === CircuitState.HALF_OPEN;
  }

  /**
   * Get circuit metrics
   */
  public getMetrics(): CircuitMetrics {
    const successRate = this.requests > 0
      ? (this.successes / this.requests) * 100
      : 100;
    
    return {
      state: this.state,
      requests: this.requests,
      successes: this.successes,
      failures: this.failures,
      consecutiveFailures: this.consecutiveFailures,
      successRate,
      lastFailure: this.lastFailureTime,
      lastSuccess: this.lastSuccessTime,
      stateChanges: this.stateChanges,
      timeInState: Date.now() - this.stateChangeTime
    };
  }

  /**
   * Health check
   */
  public isHealthy(): boolean {
    return this.getState() !== CircuitState.OPEN;
  }
}
