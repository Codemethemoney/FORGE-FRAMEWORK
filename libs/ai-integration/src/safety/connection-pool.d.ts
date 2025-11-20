/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
import { ConnectionPoolConfig } from '../types/index.js';
export interface Connection {
    id: string;
    provider: 'anthropic' | 'openai';
    client: unknown;
    createdAt: number;
    lastUsed: number;
    inUse: boolean;
    requestCount: number;
}
export interface PoolStats {
    totalConnections: number;
    activeConnections: number;
    idleConnections: number;
    waitingRequests: number;
    totalRequests: number;
    averageWaitTime: number;
}
/**
 * Connection Pool for AI API clients
 *
 * Manages reusable connections to AI providers for optimal performance.
 * Supports 10,000 ops/sec target with 250 max connections.
 *
 * Features:
 * - Connection reuse for performance
 * - Automatic scaling (min/max connections)
 * - Connection health monitoring
 * - Graceful degradation
 * - Per-provider pooling
 */
export declare class ConnectionPool {
    private config;
    private clientFactory;
    private connections;
    private waitQueue;
    private totalRequests;
    private totalWaitTime;
    private readonly defaultConfig;
    constructor(config: ConnectionPoolConfig, clientFactory: (provider: string) => unknown);
    /**
     * Initialize minimum connections
     */
    private initialize;
    /**
     * Acquire a connection from the pool
     *
     * @returns Promise that resolves to a connection
     */
    acquire(): Promise<Connection>;
    /**
     * Release a connection back to the pool
     *
     * @param connection - Connection to release
     */
    release(connection: Connection): Promise<void>;
    /**
     * Create a new connection
     */
    private createConnection;
    /**
     * Wait for a connection to become available
     */
    private waitForConnection;
    /**
     * Get pool statistics
     */
    getStats(): PoolStats;
    /**
     * Get count of active connections
     */
    private getActiveConnectionCount;
    /**
     * Start automatic cleanup of idle connections
     */
    private startIdleCleanup;
    /**
     * Close all connections and shutdown pool
     */
    shutdown(): Promise<void>;
    /**
     * Health check for the pool
     */
    healthCheck(): Promise<{
        healthy: boolean;
        issues: string[];
    }>;
}
//# sourceMappingURL=connection-pool.d.ts.map