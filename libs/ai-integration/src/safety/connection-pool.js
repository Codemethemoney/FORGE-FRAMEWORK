"use strict";
/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConnectionPool = void 0;
const index_js_1 = require("../types/index.js");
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
class ConnectionPool {
    config;
    clientFactory;
    connections = new Map();
    waitQueue = [];
    totalRequests = 0;
    totalWaitTime = 0;
    defaultConfig = {
        maxConnections: 250,
        minConnections: 10,
        acquireTimeout: 5000, // 5 seconds
        idleTimeout: 60000, // 60 seconds
        provider: 'anthropic',
    };
    constructor(config, clientFactory) {
        this.config = config;
        this.clientFactory = clientFactory;
        this.config = { ...this.defaultConfig, ...config };
        this.initialize();
    }
    /**
     * Initialize minimum connections
     */
    async initialize() {
        const minConnections = this.config.minConnections || this.defaultConfig.minConnections;
        for (let i = 0; i < minConnections; i++) {
            await this.createConnection();
        }
        // Start idle connection cleanup
        this.startIdleCleanup();
    }
    /**
     * Acquire a connection from the pool
     *
     * @returns Promise that resolves to a connection
     */
    async acquire() {
        this.totalRequests++;
        // Try to find an idle connection
        for (const conn of this.connections.values()) {
            if (!conn.inUse) {
                conn.inUse = true;
                conn.lastUsed = Date.now();
                conn.requestCount++;
                return conn;
            }
        }
        // No idle connections, try to create new one
        const maxConnections = this.config.maxConnections || this.defaultConfig.maxConnections;
        if (this.connections.size < maxConnections) {
            const conn = await this.createConnection();
            conn.inUse = true;
            conn.lastUsed = Date.now();
            conn.requestCount++;
            return conn;
        }
        // Pool exhausted, wait for connection to become available
        return this.waitForConnection();
    }
    /**
     * Release a connection back to the pool
     *
     * @param connection - Connection to release
     */
    async release(connection) {
        connection.inUse = false;
        connection.lastUsed = Date.now();
        // If there are waiting requests, give connection to next waiter
        const waiter = this.waitQueue.shift();
        if (waiter) {
            const waitTime = Date.now() - waiter.timestamp;
            this.totalWaitTime += waitTime;
            connection.inUse = true;
            connection.requestCount++;
            waiter.resolve(connection);
        }
    }
    /**
     * Create a new connection
     */
    async createConnection() {
        const id = `conn-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const client = this.clientFactory(this.config.provider);
        const connection = {
            id,
            provider: this.config.provider,
            client,
            createdAt: Date.now(),
            lastUsed: Date.now(),
            inUse: false,
            requestCount: 0,
        };
        this.connections.set(id, connection);
        return connection;
    }
    /**
     * Wait for a connection to become available
     */
    async waitForConnection() {
        const acquireTimeout = this.config.acquireTimeout || this.defaultConfig.acquireTimeout;
        return new Promise((resolve, reject) => {
            const timeoutId = setTimeout(() => {
                // Remove from queue
                const index = this.waitQueue.findIndex(w => w.resolve === resolve);
                if (index >= 0) {
                    this.waitQueue.splice(index, 1);
                }
                reject(new index_js_1.AIIntegrationError(`Connection acquisition timeout after ${acquireTimeout}ms`, 'CONNECTION_TIMEOUT', {
                    waitQueueLength: this.waitQueue.length,
                    activeConnections: this.getActiveConnectionCount(),
                    maxConnections: this.config.maxConnections,
                }));
            }, acquireTimeout);
            this.waitQueue.push({
                resolve: conn => {
                    clearTimeout(timeoutId);
                    resolve(conn);
                },
                reject: error => {
                    clearTimeout(timeoutId);
                    reject(error);
                },
                timestamp: Date.now(),
            });
        });
    }
    /**
     * Get pool statistics
     */
    getStats() {
        const activeConnections = this.getActiveConnectionCount();
        const idleConnections = this.connections.size - activeConnections;
        return {
            totalConnections: this.connections.size,
            activeConnections,
            idleConnections,
            waitingRequests: this.waitQueue.length,
            totalRequests: this.totalRequests,
            averageWaitTime: this.totalRequests > 0 ? this.totalWaitTime / this.totalRequests : 0,
        };
    }
    /**
     * Get count of active connections
     */
    getActiveConnectionCount() {
        let count = 0;
        for (const conn of this.connections.values()) {
            if (conn.inUse)
                count++;
        }
        return count;
    }
    /**
     * Start automatic cleanup of idle connections
     */
    startIdleCleanup() {
        const idleTimeout = this.config.idleTimeout || this.defaultConfig.idleTimeout;
        const minConnections = this.config.minConnections || this.defaultConfig.minConnections;
        setInterval(() => {
            const now = Date.now();
            const connectionsToRemove = [];
            for (const [id, conn] of this.connections.entries()) {
                // Don't remove if in use or below minimum
                if (conn.inUse || this.connections.size <= minConnections) {
                    continue;
                }
                // Remove if idle for too long
                if (now - conn.lastUsed > idleTimeout) {
                    connectionsToRemove.push(id);
                }
            }
            for (const id of connectionsToRemove) {
                this.connections.delete(id);
                console.log(`[ConnectionPool] Removed idle connection: ${id}`);
            }
        }, idleTimeout / 2); // Check at half the idle timeout interval
    }
    /**
     * Close all connections and shutdown pool
     */
    async shutdown() {
        // Wait for all active requests to complete (with timeout)
        const maxWait = 10000; // 10 seconds
        const startTime = Date.now();
        while (this.getActiveConnectionCount() > 0 && Date.now() - startTime < maxWait) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        // Close all connections
        this.connections.clear();
        // Reject any waiting requests
        for (const waiter of this.waitQueue) {
            waiter.reject(new index_js_1.AIIntegrationError('Connection pool shutting down', 'POOL_SHUTDOWN'));
        }
        this.waitQueue = [];
        console.log('[ConnectionPool] Shutdown complete');
    }
    /**
     * Health check for the pool
     */
    async healthCheck() {
        const issues = [];
        const stats = this.getStats();
        // Check if pool is saturated
        if (stats.waitingRequests > 10) {
            issues.push(`High wait queue: ${stats.waitingRequests} requests waiting`);
        }
        // Check average wait time
        if (stats.averageWaitTime > 1000) {
            // >1 second
            issues.push(`High average wait time: ${stats.averageWaitTime.toFixed(0)}ms`);
        }
        // Check if pool is at capacity
        const maxConnections = this.config.maxConnections || this.defaultConfig.maxConnections;
        if (stats.totalConnections >= maxConnections && stats.waitingRequests > 0) {
            issues.push('Pool at maximum capacity with waiting requests');
        }
        return {
            healthy: issues.length === 0,
            issues,
        };
    }
}
exports.ConnectionPool = ConnectionPool;
//# sourceMappingURL=connection-pool.js.map