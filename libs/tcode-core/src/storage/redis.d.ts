/**
 * @module @forge/tcode-core/storage/redis
 * @fileoverview Redis storage adapter implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
/**
 * Redis storage adapter for distributed caching
 */
export declare class RedisAdapter {
    private client;
    private prefix;
    private indexKey;
    private connected;
    constructor(connectionString: string, prefix?: string);
    /**
     * Initialize Redis client
     */
    private initializeClient;
    /**
     * Create mock Redis client for testing
     */
    private createMockClient;
    /**
     * Store content in Redis
     */
    store(key: string, value: Uint8Array): Promise<void>;
    /**
     * Retrieve content from Redis
     */
    retrieve(key: string): Promise<Uint8Array | null>;
    /**
     * Delete content from Redis
     */
    delete(key: string): Promise<boolean>;
    /**
     * Check if content exists in Redis
     */
    exists(key: string): Promise<boolean>;
    /**
     * Clear all stored content
     */
    clear(): Promise<void>;
    /**
     * Get total size of stored content
     */
    getSize(): Promise<number>;
    /**
     * Ensure connected to Redis
     */
    private ensureConnected;
    /**
     * Get storage statistics
     */
    getStats(): Promise<{
        totalItems: number;
        totalSize: number;
        connected: boolean;
    }>;
    /**
     * Disconnect from Redis
     */
    disconnect(): Promise<void>;
}
//# sourceMappingURL=redis.d.ts.map