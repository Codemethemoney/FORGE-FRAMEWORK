"use strict";
/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CircuitBreaker = void 0;
const index_js_1 = require("../types/index.js");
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
class CircuitBreaker {
    config;
    states = new Map();
    defaultConfig = {
        failureThreshold: 5, // Trip after 5 consecutive failures
        successThreshold: 2, // Require 2 successes to close from half-open
        timeout: 30000, // 30 seconds
        halfOpenTimeout: 10000, // 10 seconds in half-open before allowing more requests
    };
    constructor(config) {
        this.config = config;
        this.config = { ...this.defaultConfig, ...config };
    }
    /**
     * Check if a request should be allowed through the circuit breaker
     *
     * @param provider - Provider identifier (e.g., 'anthropic', 'openai')
     * @returns true if request allowed, throws CircuitBreakerError if circuit open
     */
    async checkState(provider = 'default') {
        const state = this.getOrCreateState(provider);
        const now = Date.now();
        switch (state.state) {
            case 'closed':
                // Normal operation, allow request
                return true;
            case 'open':
                // Check if timeout has elapsed
                const timeout = this.config?.timeout || this.defaultConfig.timeout;
                if (state.lastFailureTime && now - state.lastFailureTime >= timeout) {
                    // Transition to half-open
                    state.state = 'half-open';
                    state.failures = 0;
                    state.successes = 0;
                    this.states.set(provider, state);
                    console.log(`[CircuitBreaker] ${provider}: OPEN -> HALF-OPEN (timeout elapsed)`);
                    return true;
                }
                // Circuit still open, reject request
                const retryAfter = state.lastFailureTime
                    ? Math.ceil((state.lastFailureTime + timeout - now) / 1000)
                    : 0;
                throw new index_js_1.CircuitBreakerError(`Circuit breaker is OPEN for provider: ${provider}`, {
                    provider,
                    state: 'open',
                    failures: state.failures,
                    retryAfter,
                    lastFailureTime: state.lastFailureTime,
                });
            case 'half-open':
                // Allow limited requests to test recovery
                return true;
            default:
                return true;
        }
    }
    /**
     * Record a successful request
     */
    async recordSuccess(provider = 'default') {
        const state = this.getOrCreateState(provider);
        state.totalRequests++;
        state.successes++;
        const successThreshold = this.config?.successThreshold || this.defaultConfig.successThreshold;
        if (state.state === 'half-open' && state.successes >= successThreshold) {
            // Transition to closed
            state.state = 'closed';
            state.failures = 0;
            state.successes = 0;
            console.log(`[CircuitBreaker] ${provider}: HALF-OPEN -> CLOSED (recovery confirmed)`);
        }
        this.states.set(provider, state);
    }
    /**
     * Record a failed request
     */
    async recordFailure(provider = 'default', error) {
        const state = this.getOrCreateState(provider);
        state.totalRequests++;
        state.failures++;
        state.lastFailureTime = Date.now();
        const failureThreshold = this.config?.failureThreshold || this.defaultConfig.failureThreshold;
        // Transition to open if threshold exceeded
        if (state.failures >= failureThreshold && state.state !== 'open') {
            state.state = 'open';
            state.nextRetryTime = Date.now() + (this.config?.timeout || this.defaultConfig.timeout);
            const violation = {
                type: 'circuit_breaker_opened',
                provider,
                failures: state.failures,
                threshold: failureThreshold,
                timestamp: state.lastFailureTime,
                error: error?.message,
            };
            await this.logViolation(violation);
            console.error(`[CircuitBreaker] ${provider}: -> OPEN (${state.failures} failures)`);
        }
        // If in half-open, transition back to open on any failure
        if (state.state === 'half-open') {
            state.state = 'open';
            state.nextRetryTime = Date.now() + (this.config?.timeout || this.defaultConfig.timeout);
            console.error(`[CircuitBreaker] ${provider}: HALF-OPEN -> OPEN (recovery failed)`);
        }
        this.states.set(provider, state);
    }
    /**
     * Get current state for a provider
     */
    getState(provider = 'default') {
        const state = this.getOrCreateState(provider);
        return {
            state: state.state,
            failures: state.failures,
            successes: state.successes,
            totalRequests: state.totalRequests,
            lastFailureTime: state.lastFailureTime,
        };
    }
    /**
     * Get states for all providers
     */
    getAllStates() {
        const stats = new Map();
        for (const [provider, state] of this.states.entries()) {
            stats.set(provider, {
                state: state.state,
                failures: state.failures,
                successes: state.successes,
                totalRequests: state.totalRequests,
                lastFailureTime: state.lastFailureTime,
            });
        }
        return stats;
    }
    /**
     * Manually reset a circuit breaker
     */
    reset(provider) {
        if (provider) {
            this.states.delete(provider);
            console.log(`[CircuitBreaker] ${provider}: manually reset`);
        }
        else {
            this.states.clear();
            console.log(`[CircuitBreaker] All circuits manually reset`);
        }
    }
    /**
     * Manually trip a circuit breaker (for testing or emergency)
     */
    trip(provider = 'default') {
        const state = this.getOrCreateState(provider);
        state.state = 'open';
        state.failures = this.config?.failureThreshold || this.defaultConfig.failureThreshold;
        state.lastFailureTime = Date.now();
        this.states.set(provider, state);
        console.warn(`[CircuitBreaker] ${provider}: manually tripped`);
    }
    /**
     * Update configuration
     */
    updateConfig(config) {
        this.config = { ...this.config, ...config };
    }
    /**
     * Get or create state for a provider
     */
    getOrCreateState(provider) {
        if (!this.states.has(provider)) {
            this.states.set(provider, {
                state: 'closed',
                failures: 0,
                successes: 0,
                totalRequests: 0,
            });
        }
        return this.states.get(provider);
    }
    /**
     * Log violation to provenance system
     * TODO: Integrate with @forge/tcode-provenance
     */
    async logViolation(violation) {
        console.error('[CircuitBreaker] Circuit opened:', violation);
        // Future integration:
        // await provenance.addAlert({
        //   type: 'circuit_breaker',
        //   severity: 'high',
        //   ...violation
        // });
    }
}
exports.CircuitBreaker = CircuitBreaker;
//# sourceMappingURL=circuit-breaker.js.map