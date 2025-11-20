/**
 * @fileoverview Circuit Breaker implementation for fault tolerance
 * @module @forge/agent-core/utils/circuit-breaker
 * @version 1.0.0
 * @license MIT
 */
import { CircuitBreakerState, CircuitBreakerConfig } from '../types';
/**
 * Circuit breaker for protecting against cascading failures
 */
export declare class CircuitBreaker {
    private state;
    private failureCount;
    private successCount;
    private lastFailureTime?;
    private nextAttemptTime?;
    private readonly config;
    private readonly monitoringWindow;
    constructor(config: CircuitBreakerConfig);
    /**
     * Execute a function with circuit breaker protection
     */
    execute<T>(fn: () => Promise<T>): Promise<T>;
    /**
     * Check if execution is allowed
     */
    private canExecute;
    /**
     * Handle successful execution
     */
    private onSuccess;
    /**
     * Handle failed execution
     */
    private onFailure;
    /**
     * Check if circuit should open
     */
    private shouldOpen;
    /**
     * Open the circuit
     */
    private open;
    /**
     * Reset the circuit breaker
     */
    private reset;
    /**
     * Clean up old monitoring entries
     */
    private cleanupOldEntries;
    /**
     * Get circuit breaker state
     */
    getState(): CircuitBreakerState;
    /**
     * Get circuit breaker statistics
     */
    getStats(): {
        state: CircuitBreakerState;
        failureCount: number;
        successCount: number;
        lastFailureTime?: number;
        nextAttemptTime?: number;
        recentFailures: number;
    };
    /**
     * Force reset the circuit breaker
     */
    forceReset(): void;
    /**
     * Force open the circuit breaker
     */
    forceOpen(): void;
}
//# sourceMappingURL=circuit-breaker.d.ts.map