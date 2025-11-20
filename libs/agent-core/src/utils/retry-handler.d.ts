/**
 * @fileoverview Retry Handler for resilient task execution
 * @module @forge/agent-core/utils/retry-handler
 * @version 1.0.0
 * @license MIT
 */
import { RetryPolicy } from '../types';
/**
 * Retry handler for implementing retry logic with exponential backoff
 */
export declare class RetryHandler {
    private readonly policy;
    constructor(policy: RetryPolicy);
    /**
     * Execute a function with retry logic
     */
    execute<T>(fn: () => Promise<T>, context?: {
        onRetry?: (attempt: number, error: Error, delay: number) => void;
        shouldRetry?: (error: Error) => boolean;
    }): Promise<T>;
    /**
     * Execute a function with custom retry count
     */
    executeWithCount<T>(fn: () => Promise<T>, maxAttempts: number): Promise<T>;
    /**
     * Check if an error is retryable
     */
    isRetryable(error: Error | unknown): boolean;
    /**
     * Calculate delay for next retry attempt
     */
    private calculateDelay;
    /**
     * Check if we should retry based on the error
     */
    private shouldRetry;
    /**
     * Sleep for a specified duration
     */
    private sleep;
    /**
     * Get retry statistics
     */
    getPolicy(): RetryPolicy;
    /**
     * Create a new retry handler with modified policy
     */
    withPolicy(modifications: Partial<RetryPolicy>): RetryHandler;
}
//# sourceMappingURL=retry-handler.d.ts.map