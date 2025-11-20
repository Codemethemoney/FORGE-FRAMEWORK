/**
 * @module @forge/tcode-core/storage/redis
 * @fileoverview Redis storage adapter implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { StorageError } from '../errors';
/**
 * Redis storage adapter for distributed caching
 */
export class RedisAdapter {
    client = null;
    prefix;
    indexKey;
    connected = false;
    constructor(connectionString, prefix = 'tcode:') {
        this.prefix = prefix;
        this.indexKey = `${prefix}index`;
        this.initializeClient(connectionString);
    }
    /**
     * Initialize Redis client
     */
    async initializeClient(connectionString) {
        try {
            // Dynamic import to avoid dependency if not used
            const redis = await import('ioredis');
            this.client = new redis.default(connectionString);
            // Test connection
            await this.client.ping();
            this.connected = true;
            console.info('[RedisAdapter] Connected to Redis');
        }
        catch (error) {
            // Fallback to in-memory mock if Redis not available
            console.warn('[RedisAdapter] Redis not available, using in-memory mock');
            this.client = this.createMockClient();
            this.connected = true;
        }
    }
    /**
     * Create mock Redis client for testing
     */
    createMockClient() {
        const storage = new Map();
        const hashes = new Map();
        return {
            async get(key) {
                return storage.get(key) || null;
            },
            async set(key, value) {
                storage.set(key, value);
            },
            async del(key) {
                return storage.delete(key) ? 1 : 0;
            },
            async exists(key) {
                return storage.has(key) ? 1 : 0;
            },
            async hset(hash, field, value) {
                if (!hashes.has(hash)) {
                    hashes.set(hash, new Map());
                }
                hashes.get(hash).set(field, value);
                return 1;
            },
            async hget(hash, field) {
                return hashes.get(hash)?.get(field) || null;
            },
            async hdel(hash, field) {
                return hashes.get(hash)?.delete(field) ? 1 : 0;
            },
            async hgetall(hash) {
                const map = hashes.get(hash);
                if (!map)
                    return {};
                return Object.fromEntries(map);
            },
            async dbsize() {
                return storage.size;
            },
            async flushdb() {
                storage.clear();
                hashes.clear();
            },
            async ping() {
                return 'PONG';
            },
            async quit() {
                // No-op for mock
            }
        };
    }
    /**
     * Store content in Redis
     */
    async store(key, value) {
        await this.ensureConnected();
        try {
            const prefixedKey = this.prefix + key;
            // Convert Uint8Array to base64 for storage
            const base64 = Buffer.from(value).toString('base64');
            // Store content
            await this.client.set(prefixedKey, base64);
            // Update index with metadata
            await this.client.hset(this.indexKey, key, JSON.stringify({
                size: value.length,
                timestamp: Date.now()
            }));
        }
        catch (error) {
            throw new StorageError(`Failed to store in Redis: ${error.message}`);
        }
    }
    /**
     * Retrieve content from Redis
     */
    async retrieve(key) {
        await this.ensureConnected();
        try {
            const prefixedKey = this.prefix + key;
            const base64 = await this.client.get(prefixedKey);
            if (!base64) {
                return null;
            }
            // Convert base64 back to Uint8Array
            return new Uint8Array(Buffer.from(base64, 'base64'));
        }
        catch (error) {
            throw new StorageError(`Failed to retrieve from Redis: ${error.message}`);
        }
    }
    /**
     * Delete content from Redis
     */
    async delete(key) {
        await this.ensureConnected();
        try {
            const prefixedKey = this.prefix + key;
            // Delete content
            const deleted = await this.client.del(prefixedKey);
            // Remove from index
            await this.client.hdel(this.indexKey, key);
            return deleted > 0;
        }
        catch (error) {
            throw new StorageError(`Failed to delete from Redis: ${error.message}`);
        }
    }
    /**
     * Check if content exists in Redis
     */
    async exists(key) {
        await this.ensureConnected();
        try {
            const prefixedKey = this.prefix + key;
            const exists = await this.client.exists(prefixedKey);
            return exists > 0;
        }
        catch (error) {
            throw new StorageError(`Failed to check existence in Redis: ${error.message}`);
        }
    }
    /**
     * Clear all stored content
     */
    async clear() {
        await this.ensureConnected();
        try {
            // Get all keys from index
            const index = await this.client.hgetall(this.indexKey);
            // Delete all content keys
            for (const key of Object.keys(index)) {
                const prefixedKey = this.prefix + key;
                await this.client.del(prefixedKey);
            }
            // Clear index
            await this.client.del(this.indexKey);
        }
        catch (error) {
            throw new StorageError(`Failed to clear Redis storage: ${error.message}`);
        }
    }
    /**
     * Get total size of stored content
     */
    async getSize() {
        await this.ensureConnected();
        try {
            const index = await this.client.hgetall(this.indexKey);
            let totalSize = 0;
            for (const metadataStr of Object.values(index)) {
                const metadata = JSON.parse(metadataStr);
                totalSize += metadata.size;
            }
            return totalSize;
        }
        catch (error) {
            throw new StorageError(`Failed to get size from Redis: ${error.message}`);
        }
    }
    /**
     * Ensure connected to Redis
     */
    async ensureConnected() {
        if (!this.connected || !this.client) {
            throw new StorageError('Redis client not connected');
        }
        // Ping to verify connection
        try {
            await this.client.ping();
        }
        catch (error) {
            this.connected = false;
            throw new StorageError(`Redis connection lost: ${error.message}`);
        }
    }
    /**
     * Get storage statistics
     */
    async getStats() {
        await this.ensureConnected();
        try {
            const index = await this.client.hgetall(this.indexKey);
            const totalItems = Object.keys(index).length;
            const totalSize = await this.getSize();
            return {
                totalItems,
                totalSize,
                connected: this.connected
            };
        }
        catch (error) {
            return {
                totalItems: 0,
                totalSize: 0,
                connected: false
            };
        }
    }
    /**
     * Disconnect from Redis
     */
    async disconnect() {
        if (this.client && this.connected) {
            await this.client.quit();
            this.connected = false;
            console.info('[RedisAdapter] Disconnected from Redis');
        }
    }
}
//# sourceMappingURL=redis.js.map