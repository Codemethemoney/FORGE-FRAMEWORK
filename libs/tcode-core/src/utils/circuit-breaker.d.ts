/**
 * @module @forge/tcode-core/utils/circuit-breaker
 * @fileoverview Circuit breaker pattern implementation for resilience
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
/**
 * Circuit breaker states
 */
export declare enum CircuitState {
    CLOSED = "closed",
    OPEN = "open",
    HALF_OPEN = "half-open"
}
/**
 * Circuit breaker configuration
 */
interface CircuitBreakerConfig {
    threshold: number;
    timeout: number;
    resetTimeout?: number;
    enabled?: boolean;
    maxConcurrent?: number;
    bucketSize?: number;
}
/**
 * Circuit breaker statistics
 */
interface CircuitBreakerStats {
    state: CircuitState;
    failures: number;
    successes: number;
    trips: number;
    lastFailure?: Date;
    lastTrip?: Date;
    consecutiveFailures: number;
    consecutiveSuccesses: number;
}
/**
 * Error metrics for circuit breaker
 */
interface ErrorMetrics {
    total: number;
    byType: Map<string, number>;
    rate: number;
    lastError?: Error;
}
/**
 * Circuit breaker implementation for fault tolerance
 */
export declare class CircuitBreaker {
    private state;
    private config;
    private failures;
    private successes;
    private trips;
    private consecutiveFailures;
    private consecutiveSuccesses;
    private lastFailureTime?;
    private lastTripTime?;
    private resetTimer?;
    private concurrentCalls;
    private errorMetrics;
    private failureBuckets;
    constructor(config: CircuitBreakerConfig);
    /**
     * Execute function with circuit breaker protection
     * @param fn - Function to execute
     * @returns Function result
     */
    execute<T>(fn: () => Promise<T>): Promise<T>;
    /**
     * Handle successful execution
     */
    private onSuccess;
    /**
     * Handle failed execution
     */
    private onFailure;
    /**
     * Trip the circuit breaker
     */
    private trip;
    /**
     * Move to half-open state
     */
    private halfOpen;
    /**
     * Close the circuit breaker
     */
    private close;
    /**
     * Get recent failure count from buckets
     */
    private getRecentFailureCount;
    /**
     * Clean old failure buckets
     */
    private cleanFailureBuckets;
    /**
     * Update error rate
     */
    private updateErrorRate;
    /**
     * Get circuit breaker statistics
     */
    getStats(): CircuitBreakerStats;
    /**
     * Get error metrics
     */
    getErrorMetrics(): ErrorMetrics;
    /**
     * Manually reset the circuit breaker
     */
    reset(): void;
    /**
     * Force open the circuit breaker
     */
    forceOpen(): void;
    /**
     * Force close the circuit breaker
     */
    forceClose(): void;
    /**
     * Check if circuit breaker is healthy
     */
    isHealthy(): boolean;
    /**
     * Get current state
     */
    getState(): CircuitState;
    /**
     * Update configuration
     */
    updateConfig(config: Partial<CircuitBreakerConfig>): void;
}
export {};
//# sourceMappingURL=circuit-breaker.d.ts.map