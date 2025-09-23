/**
 * @fileoverview Retry Handler for resilient task execution
 * @module @forge/agent-core/utils/retry-handler
 * @version 1.0.0
 * @license MIT
 */

import { RetryPolicy } from '../types';
import { RetryExhaustedError } from '../errors';

/**
 * Retry handler for implementing retry logic with exponential backoff
 */
export class RetryHandler {
  private readonly policy: RetryPolicy;

  constructor(policy: RetryPolicy) {
    this.policy = policy;
  }

  /**
   * Execute a function with retry logic
   */
  public async execute<T>(
    fn: () => Promise<T>,
    context?: {
      onRetry?: (attempt: number, error: Error, delay: number) => void;
      shouldRetry?: (error: Error) => boolean;
    }
  ): Promise<T> {
    let lastError: Error | undefined;
    
    for (let attempt = 1; attempt <= this.policy.maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        // Check if we should retry
        if (!this.shouldRetry(lastError, context?.shouldRetry)) {
          throw lastError;
        }

        // Check if we have exhausted retries
        if (attempt === this.policy.maxAttempts) {
          throw new RetryExhaustedError(
            `Retry exhausted after ${attempt} attempts: ${lastError.message}`,
            lastError
          );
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
  public async executeWithCount<T>(
    fn: () => Promise<T>,
    maxAttempts: number
  ): Promise<T> {
    const customPolicy = { ...this.policy, maxAttempts };
    const customHandler = new RetryHandler(customPolicy);
    return customHandler.execute(fn);
  }

  /**
   * Check if an error is retryable
   */
  public isRetryable(error: Error | unknown): boolean {
    if (!error) return false;

    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorCode = (error as any).code;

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
  private calculateDelay(attempt: number): number {
    const exponentialDelay = 
      this.policy.initialDelay * Math.pow(this.policy.backoffMultiplier, attempt - 1);
    
    // Add jitter to prevent thundering herd
    const jitter = Math.random() * 0.3 * exponentialDelay;
    
    const delay = Math.min(
      exponentialDelay + jitter,
      this.policy.maxDelay
    );

    return Math.round(delay);
  }

  /**
   * Check if we should retry based on the error
   */
  private shouldRetry(
    error: Error,
    customCheck?: (error: Error) => boolean
  ): boolean {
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
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get retry statistics
   */
  public getPolicy(): RetryPolicy {
    return { ...this.policy };
  }

  /**
   * Create a new retry handler with modified policy
   */
  public withPolicy(modifications: Partial<RetryPolicy>): RetryHandler {
    return new RetryHandler({
      ...this.policy,
      ...modifications,
    });
  }
}