"use strict";
/**
 * @fileoverview Retry Handler for resilient task execution
 * @module @forge/agent-core/utils/retry-handler
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.RetryHandler = void 0;
const errors_1 = require("../errors");
/**
 * Retry handler for implementing retry logic with exponential backoff
 */
class RetryHandler {
    policy;
    constructor(policy) {
        this.policy = policy;
    }
    /**
     * Execute a function with retry logic
     */
    async execute(fn, context) {
        let lastError;
        for (let attempt = 1; attempt <= this.policy.maxAttempts; attempt++) {
            try {
                return await fn();
            }
            catch (error) {
                lastError = error instanceof Error ? error : new Error(String(error));
                // Check if we should retry
                if (!this.shouldRetry(lastError, context?.shouldRetry)) {
                    throw lastError;
                }
                // Check if we have exhausted retries
                if (attempt === this.policy.maxAttempts) {
                    throw new errors_1.RetryExhaustedError(`Retry exhausted after ${attempt} attempts: ${lastError.message}`, lastError);
                }
                // Calculate delay for next attempt
                const delay = this.calculateDelay(attempt);
                // Notify about retry
                if (context?.onRetry) {
                    context.onRetry(attempt, lastError, delay);
                }
                // Wait before next attempt
                await this.sleep(delay);
            }
        }
        throw lastError || new Error('Unexpected retry handler state');
    }
    /**
     * Execute a function with custom retry count
     */
    async executeWithCount(fn, maxAttempts) {
        const customPolicy = { ...this.policy, maxAttempts };
        const customHandler = new RetryHandler(customPolicy);
        return customHandler.execute(fn);
    }
    /**
     * Check if an error is retryable
     */
    isRetryable(error) {
        if (!error)
            return false;
        const errorMessage = error instanceof Error ? error.message : String(error);
        const errorCode = error.code;
        // Check if error code is in retryable list
        if (errorCode && this.policy.retryableErrors?.includes(errorCode)) {
            return true;
        }
        // Check common retryable patterns
        const retryablePatterns = [
            /timeout/i,
            /network/i,
            /connection/i,
            /rate.?limit/i,
            /throttl/i,
            /temporary/i,
            /unavailable/i,
            /ECONNRESET/,
            /ETIMEDOUT/,
            /ENOTFOUND/,
            /ECONNREFUSED/,
            /503/,
            /504/,
            /429/,
        ];
        return retryablePatterns.some(pattern => pattern.test(errorMessage));
    }
    /**
     * Calculate delay for next retry attempt
     */
    calculateDelay(attempt) {
        const exponentialDelay = this.policy.initialDelay * Math.pow(this.policy.backoffMultiplier, attempt - 1);
        // Add jitter to prevent thundering herd
        const jitter = Math.random() * 0.3 * exponentialDelay;
        const delay = Math.min(exponentialDelay + jitter, this.policy.maxDelay);
        return Math.round(delay);
    }
    /**
     * Check if we should retry based on the error
     */
    shouldRetry(error, customCheck) {
        // Use custom check if provided
        if (customCheck) {
            return customCheck(error);
        }
        // Use default retryable check
        return this.isRetryable(error);
    }
    /**
     * Sleep for a specified duration
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    /**
     * Get retry statistics
     */
    getPolicy() {
        return { ...this.policy };
    }
    /**
     * Create a new retry handler with modified policy
     */
    withPolicy(modifications) {
        return new RetryHandler({
            ...this.policy,
            ...modifications,
        });
    }
}
exports.RetryHandler = RetryHandler;
//# sourceMappingURL=retry-handler.js.map