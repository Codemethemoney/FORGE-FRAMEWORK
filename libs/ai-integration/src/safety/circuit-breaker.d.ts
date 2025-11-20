/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
export interface CircuitBreakerConfig {
    failureThreshold: number;
    successThreshold: number;
    timeout: number;
    halfOpenTimeout: number;
}
export interface CircuitBreakerStats {
    state: 'closed' | 'open' | 'half-open';
    failures: number;
    successes: number;
    totalRequests: number;
    lastFailureTime?: number;
    lastSuccessTime?: number;
}
/**
 * Circuit Breaker for AI API calls
 *
 * Prevents cascading failures by automatically failing fast when errors occur.
 * Implements the Circuit Breaker pattern with three states:
 * - CLOSED: Normal operation, requests pass through
 * - OPEN: Too many failures, requests automatically fail
 * - HALF-OPEN: Testing if service recovered, limited requests allowed
 *
 * Features:
 * - Automatic failover after threshold failures (default: 5)
 * - Half-open retry after timeout (default: 30s)
 * - Per-provider circuit breakers
 * - Integration with provenance logging
 * - Real-time state monitoring
 */
export declare class CircuitBreaker {
    private config?;
    private states;
    private readonly defaultConfig;
    constructor(config?: Partial<CircuitBreakerConfig> | undefined);
    /**
     * Check if a request should be allowed through the circuit breaker
     *
     * @param provider - Provider identifier (e.g., 'anthropic', 'openai')
     * @returns true if request allowed, throws CircuitBreakerError if circuit open
     */
    checkState(provider?: string): Promise<boolean>;
    /**
     * Record a successful request
     */
    recordSuccess(provider?: string): Promise<void>;
    /**
     * Record a failed request
     */
    recordFailure(provider?: string, error?: Error): Promise<void>;
    /**
     * Get current state for a provider
     */
    getState(provider?: string): CircuitBreakerStats;
    /**
     * Get states for all providers
     */
    getAllStates(): Map<string, CircuitBreakerStats>;
    /**
     * Manually reset a circuit breaker
     */
    reset(provider?: string): void;
    /**
     * Manually trip a circuit breaker (for testing or emergency)
     */
    trip(provider?: string): void;
    /**
     * Update configuration
     */
    updateConfig(config: Partial<CircuitBreakerConfig>): void;
    /**
     * Get or create state for a provider
     */
    private getOrCreateState;
    /**
     * Log violation to provenance system
     * TODO: Integrate with @forge/tcode-provenance
     */
    private logViolation;
}
//# sourceMappingURL=circuit-breaker.d.ts.map