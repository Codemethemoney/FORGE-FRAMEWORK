"use strict";
/**
 * @fileoverview Circuit Breaker implementation for fault tolerance
 * @module @forge/agent-core/utils/circuit-breaker
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CircuitBreaker = void 0;
const types_1 = require("../types");
const errors_1 = require("../errors");
/**
 * Circuit breaker for protecting against cascading failures
 */
class CircuitBreaker {
    state;
    failureCount = 0;
    successCount = 0;
    lastFailureTime;
    nextAttemptTime;
    config;
    monitoringWindow = [];
    constructor(config) {
        this.config = config;
        this.state = types_1.CircuitBreakerState.CLOSED;
    }
    /**
     * Execute a function with circuit breaker protection
     */
    async execute(fn) {
        if (!this.canExecute()) {
            throw new errors_1.CircuitBreakerOpenError(`Circuit breaker is ${this.state}. Next attempt at ${new Date(this.nextAttemptTime).toISOString()}`);
        }
        try {
            const result = await fn();
            this.onSuccess();
            return result;
        }
        catch (error) {
            this.onFailure();
            throw error;
        }
    }
    /**
     * Check if execution is allowed
     */
    canExecute() {
        switch (this.state) {
            case types_1.CircuitBreakerState.CLOSED:
                return true;
            case types_1.CircuitBreakerState.OPEN:
                if (Date.now() >= (this.nextAttemptTime || 0)) {
                    this.state = types_1.CircuitBreakerState.HALF_OPEN;
                    return true;
                }
                return false;
            case types_1.CircuitBreakerState.HALF_OPEN:
                return true;
            default:
                return false;
        }
    }
    /**
     * Handle successful execution
     */
    onSuccess() {
        this.cleanupOldEntries();
        switch (this.state) {
            case types_1.CircuitBreakerState.HALF_OPEN:
                this.successCount++;
                if (this.successCount >= 3) {
                    this.reset();
                }
                break;
            case types_1.CircuitBreakerState.CLOSED:
                this.failureCount = 0;
                break;
        }
    }
    /**
     * Handle failed execution
     */
    onFailure() {
        this.cleanupOldEntries();
        const now = Date.now();
        this.lastFailureTime = now;
        this.monitoringWindow.push(now);
        switch (this.state) {
            case types_1.CircuitBreakerState.HALF_OPEN:
                this.open();
                break;
            case types_1.CircuitBreakerState.CLOSED:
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
    shouldOpen() {
        const recentFailures = this.monitoringWindow.filter(timestamp => timestamp > Date.now() - this.config.monitoringPeriod).length;
        return recentFailures >= this.config.threshold;
    }
    /**
     * Open the circuit
     */
    open() {
        this.state = types_1.CircuitBreakerState.OPEN;
        this.nextAttemptTime = Date.now() + this.config.timeout;
        this.successCount = 0;
    }
    /**
     * Reset the circuit breaker
     */
    reset() {
        this.state = types_1.CircuitBreakerState.CLOSED;
        this.failureCount = 0;
        this.successCount = 0;
        this.lastFailureTime = undefined;
        this.nextAttemptTime = undefined;
        this.monitoringWindow.length = 0;
    }
    /**
     * Clean up old monitoring entries
     */
    cleanupOldEntries() {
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
    getState() {
        return this.state;
    }
    /**
     * Get circuit breaker statistics
     */
    getStats() {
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
    forceReset() {
        this.reset();
    }
    /**
     * Force open the circuit breaker
     */
    forceOpen() {
        this.open();
    }
}
exports.CircuitBreaker = CircuitBreaker;
//# sourceMappingURL=circuit-breaker.js.map