/**
 * @fileoverview Base storage backend implementation
 * @module @forge/agent-memory/storage/base
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import { IStorageBackend, StorageConfig, StorageStatus } from '../types';
import { StorageError, StorageConnectionError, TimeoutError } from '../errors';

/**
 * Abstract base class for storage backends
 */
export abstract class BaseStorage extends EventEmitter implements IStorageBackend {
  protected config: StorageConfig;
  protected connected: boolean = false;
  protected connectionAttempts: number = 0;
  protected lastError?: Error;
  protected metrics: {
    operations: number;
    errors: number;
    totalLatency: number;
    lastOperationTime: number;
  };

  constructor(config: StorageConfig) {
    super();
    this.config = config;
    this.metrics = {
      operations: 0,
      errors: 0,
      totalLatency: 0,
      lastOperationTime: 0
    };
  }

  /**
   * Connect to the storage backend
   */
  abstract connect(): Promise<void>;

  /**
   * Disconnect from the storage backend
   */
  abstract disconnect(): Promise<void>;

  /**
   * Get a value from storage
   */
  abstract get<T>(key: string): Promise<T | undefined>;

  /**
   * Set a value in storage
   */
  abstract set<T>(key: string, value: T): Promise<void>;

  /**
   * Delete a key from storage
   */
  abstract delete(key: string): Promise<boolean>;

  /**
   * Check if a key exists in storage
   */
  abstract has(key: string): Promise<boolean>;

  /**
   * Get all keys matching a pattern
   */
  abstract keys(pattern?: string): Promise<string[]>;

  /**
   * Clear all data from storage
   */
  abstract clear(): Promise<void>;

  /**
   * Get the size of the storage in bytes
   */
  abstract size(): Promise<number>;

  /**
   * Get storage status
   */
  getStatus(): StorageStatus {
    const averageLatency = this.metrics.operations > 0
      ? this.metrics.totalLatency / this.metrics.operations
      : 0;

    return {
      connected: this.connected,
      backend: this.config.backend,
      latency: averageLatency,
      errors: this.metrics.errors
    };
  }

  /**
   * Execute operation with metrics tracking
   */
  protected async executeOperation<T>(
    operation: string,
    fn: () => Promise<T>
  ): Promise<T> {
    if (!this.connected) {
      throw new StorageConnectionError(
        this.config.backend,
        'Storage backend is not connected'
      );
    }

    const startTime = Date.now();
    
    try {
      const result = await this.withTimeout(fn(), operation);
      const duration = Date.now() - startTime;
      
      this.metrics.operations++;
      this.metrics.totalLatency += duration;
      this.metrics.lastOperationTime = Date.now();
      
      this.emit('operation', {
        type: operation,
        duration,
        success: true
      });
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.metrics.errors++;
      this.lastError = error as Error;
      
      this.emit('operation', {
        type: operation,
        duration,
        success: false,
        error
      });
      
      throw error;
    }
  }

  /**
   * Execute operation with timeout
   */
  protected async withTimeout<T>(
    promise: Promise<T>,
    operation: string
  ): Promise<T> {
    const timeout = this.config.options?.connectionTimeout || 5000;
    
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new TimeoutError(operation, timeout));
      }, timeout);
      
      promise
        .then(result => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timer);
          reject(error);
        });
    });
  }

  /**
   * Retry operation with exponential backoff
   */
  protected async retryOperation<T>(
    fn: () => Promise<T>,
    operation: string
  ): Promise<T> {
    const maxAttempts = this.config.options?.retryAttempts || 3;
    const baseDelay = this.config.options?.retryDelay || 1000;
    
    let lastError: Error | undefined;
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;
        
        if (attempt === maxAttempts) {
          throw new StorageError(
            this.config.backend,
            operation,
            `Failed after ${maxAttempts} attempts: ${lastError.message}`,
            { attempts: maxAttempts }
          );
        }
        
        const delay = baseDelay * Math.pow(2, attempt - 1);
        await this.sleep(delay);
      }
    }
    
    throw lastError;
  }

  /**
   * Sleep for specified milliseconds
   */
  protected sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Validate key format
   */
  protected validateKey(key: string): void {
    if (!key || typeof key !== 'string') {
      throw new StorageError(
        this.config.backend,
        'validate',
        'Invalid key: must be a non-empty string'
      );
    }
    
    if (key.length > 250) {
      throw new StorageError(
        this.config.backend,
        'validate',
        'Invalid key: exceeds maximum length of 250 characters'
      );
    }
    
    // Check for invalid characters
    if (!/^[a-zA-Z0-9_\-:./]+$/.test(key)) {
      throw new StorageError(
        this.config.backend,
        'validate',
        'Invalid key: contains invalid characters'
      );
    }
  }

  /**
   * Check connection health
   */
  async checkHealth(): Promise<boolean> {
    try {
      // Try a simple operation to verify connection
      const testKey = `__health_check_${Date.now()}`;
      await this.set(testKey, { timestamp: Date.now() });
      await this.delete(testKey);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Start health check monitoring
   */
  protected startHealthCheck(): void {
    if (!this.config.options?.healthCheckInterval) {
      return;
    }
    
    const interval = this.config.options.healthCheckInterval;
    
    const healthCheckTimer = setInterval(async () => {
      const healthy = await this.checkHealth();
      
      if (!healthy && this.connected) {
        this.connected = false;
        this.emit('disconnected', {
          reason: 'Health check failed',
          error: this.lastError
        });
        
        if (this.config.options?.autoReconnect) {
          this.reconnect();
        }
      } else if (healthy && !this.connected) {
        this.connected = true;
        this.emit('connected');
      }
    }, interval);
    
    // Store timer reference for cleanup
    (this as any)._healthCheckTimer = healthCheckTimer;
  }

  /**
   * Stop health check monitoring
   */
  protected stopHealthCheck(): void {
    const timer = (this as any)._healthCheckTimer;
    if (timer) {
      clearInterval(timer);
      delete (this as any)._healthCheckTimer;
    }
  }

  /**
   * Reconnect to storage backend
   */
  protected async reconnect(): Promise<void> {
    const maxAttempts = this.config.options?.retryAttempts || 3;
    const baseDelay = this.config.options?.retryDelay || 1000;
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await this.connect();
        this.connectionAttempts = 0;
        this.emit('reconnected', { attempts: attempt });
        return;
      } catch (error) {
        this.connectionAttempts++;
        
        if (attempt === maxAttempts) {
          this.emit('reconnectFailed', {
            attempts: maxAttempts,
            error
          });
          throw error;
        }
        
        const delay = baseDelay * Math.pow(2, attempt - 1);
        await this.sleep(delay);
      }
    }
  }

  /**
   * Cleanup resources
   */
  protected async cleanup(): Promise<void> {
    this.stopHealthCheck();
    this.removeAllListeners();
    this.connected = false;
  }
}
