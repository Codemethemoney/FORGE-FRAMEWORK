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
export var CircuitState;
(function (CircuitState) {
    CircuitState["CLOSED"] = "closed";
    CircuitState["OPEN"] = "open";
    CircuitState["HALF_OPEN"] = "half-open";
})(CircuitState || (CircuitState = {}));
/**
 * Circuit breaker implementation for fault tolerance
 */
export class CircuitBreaker {
    state = CircuitState.CLOSED;
    config;
    failures = 0;
    successes = 0;
    trips = 0;
    consecutiveFailures = 0;
    consecutiveSuccesses = 0;
    lastFailureTime;
    lastTripTime;
    resetTimer;
    concurrentCalls = 0;
    errorMetrics;
    failureBuckets;
    constructor(config) {
        this.config = {
            threshold: config.threshold,
            timeout: config.timeout,
            resetTimeout: config.resetTimeout ?? 30000,
            enabled: config.enabled ?? true,
            maxConcurrent: config.maxConcurrent ?? 100,
            bucketSize: config.bucketSize ?? 60000
        };
        this.errorMetrics = {
            total: 0,
            byType: new Map(),
            rate: 0,
            lastError: undefined
        };
        this.failureBuckets = new Map();
    }
    /**
     * Execute function with circuit breaker protection
     * @param fn - Function to execute
     * @returns Function result
     */
    async execute(fn) {
        if (!this.config.enabled) {
            return fn();
        }
        // Check if circuit is open
        if (this.state === CircuitState.OPEN) {
            throw new Error(`Circuit breaker is OPEN. Last failure: ${this.lastFailureTime}`);
        }
        // Check concurrent calls limit
        if (this.concurrentCalls >= this.config.maxConcurrent) {
            throw new Error(`Too many concurrent calls: ${this.concurrentCalls}/${this.config.maxConcurrent}`);
        }
        this.concurrentCalls++;
        try {
            const result = await fn();
            this.onSuccess();
            return result;
        }
        catch (error) {
            this.onFailure(error);
            throw error;
        }
        finally {
            this.concurrentCalls--;
        }
    }
    /**
     * Handle successful execution
     */
    onSuccess() {
        this.successes++;
        this.consecutiveSuccesses++;
        this.consecutiveFailures = 0;
        // If half-open, check if we can close
        if (this.state === CircuitState.HALF_OPEN) {
            if (this.consecutiveSuccesses >= Math.ceil(this.config.threshold / 2)) {
                this.close();
            }
        }
        // Clean old failure buckets
        this.cleanFailureBuckets();
    }
    /**
     * Handle failed execution
     */
    onFailure(error) {
        this.failures++;
        this.consecutiveFailures++;
        this.consecutiveSuccesses = 0;
        this.lastFailureTime = Date.now();
        // Update error metrics
        this.errorMetrics.total++;
        this.errorMetrics.lastError = error;
        const errorType = error.constructor.name;
        this.errorMetrics.byType.set(errorType, (this.errorMetrics.byType.get(errorType) || 0) + 1);
        // Add to failure bucket
        const bucket = Math.floor(Date.now() / this.config.bucketSize);
        this.failureBuckets.set(bucket, (this.failureBuckets.get(bucket) || 0) + 1);
        // Check if we should trip
        if (this.state === CircuitState.CLOSED) {
            if (this.getRecentFailureCount() >= this.config.threshold) {
                this.trip();
            }
        }
        else if (this.state === CircuitState.HALF_OPEN) {
            // Single failure in half-open trips immediately
            this.trip();
        }
        // Update error rate
        this.updateErrorRate();
    }
    /**
     * Trip the circuit breaker
     */
    trip() {
        this.state = CircuitState.OPEN;
        this.trips++;
        this.lastTripTime = Date.now();
        console.warn(`[CircuitBreaker] Tripped after ${this.consecutiveFailures} failures`);
        // Set timer to move to half-open
        if (this.resetTimer) {
            clearTimeout(this.resetTimer);
        }
        this.resetTimer = setTimeout(() => {
            this.halfOpen();
        }, this.config.timeout);
    }
    /**
     * Move to half-open state
     */
    halfOpen() {
        this.state = CircuitState.HALF_OPEN;
        this.consecutiveFailures = 0;
        this.consecutiveSuccesses = 0;
        console.info('[CircuitBreaker] Moved to HALF-OPEN state');
        // Set timer to trip again if no activity
        if (this.resetTimer) {
            clearTimeout(this.resetTimer);
        }
        this.resetTimer = setTimeout(() => {
            if (this.state === CircuitState.HALF_OPEN) {
                this.trip();
            }
        }, this.config.resetTimeout);
    }
    /**
     * Close the circuit breaker
     */
    close() {
        this.state = CircuitState.CLOSED;
        this.consecutiveFailures = 0;
        if (this.resetTimer) {
            clearTimeout(this.resetTimer);
            this.resetTimer = undefined;
        }
        console.info('[CircuitBreaker] Circuit CLOSED');
    }
    /**
     * Get recent failure count from buckets
     */
    getRecentFailureCount() {
        const currentBucket = Math.floor(Date.now() / this.config.bucketSize);
        const recentBuckets = [currentBucket, currentBucket - 1];
        let count = 0;
        for (const bucket of recentBuckets) {
            count += this.failureBuckets.get(bucket) || 0;
        }
        return count;
    }
    /**
     * Clean old failure buckets
     */
    cleanFailureBuckets() {
        const currentBucket = Math.floor(Date.now() / this.config.bucketSize);
        const bucketsToKeep = 3;
        for (const [bucket] of this.failureBuckets) {
            if (bucket < currentBucket - bucketsToKeep) {
                this.failureBuckets.delete(bucket);
            }
        }
    }
    /**
     * Update error rate
     */
    updateErrorRate() {
        const total = this.successes + this.failures;
        this.errorMetrics.rate = total > 0 ? this.failures / total : 0;
    }
    /**
     * Get circuit breaker statistics
     */
    getStats() {
        return {
            state: this.state,
            failures: this.failures,
            successes: this.successes,
            trips: this.trips,
            lastFailure: this.lastFailureTime ? new Date(this.lastFailureTime) : undefined,
            lastTrip: this.lastTripTime ? new Date(this.lastTripTime) : undefined,
            consecutiveFailures: this.consecutiveFailures,
            consecutiveSuccesses: this.consecutiveSuccesses
        };
    }
    /**
     * Get error metrics
     */
    getErrorMetrics() {
        return {
            total: this.errorMetrics.total,
            byType: new Map(this.errorMetrics.byType),
            rate: this.errorMetrics.rate,
            lastError: this.errorMetrics.lastError
        };
    }
    /**
     * Manually reset the circuit breaker
     */
    reset() {
        this.state = CircuitState.CLOSED;
        this.failures = 0;
        this.successes = 0;
        this.consecutiveFailures = 0;
        this.consecutiveSuccesses = 0;
        this.lastFailureTime = undefined;
        this.failureBuckets.clear();
        if (this.resetTimer) {
            clearTimeout(this.resetTimer);
            this.resetTimer = undefined;
        }
        console.info('[CircuitBreaker] Manual reset');
    }
    /**
     * Force open the circuit breaker
     */
    forceOpen() {
        this.trip();
    }
    /**
     * Force close the circuit breaker
     */
    forceClose() {
        this.close();
    }
    /**
     * Check if circuit breaker is healthy
     */
    isHealthy() {
        return this.state === CircuitState.CLOSED;
    }
    /**
     * Get current state
     */
    getState() {
        return this.state;
    }
    /**
     * Update configuration
     */
    updateConfig(config) {
        this.config = { ...this.config, ...config };
    }
}
//# sourceMappingURL=circuit-breaker.js.map