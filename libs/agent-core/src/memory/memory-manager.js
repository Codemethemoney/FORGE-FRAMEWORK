"use strict";
/**
 * @fileoverview Memory Manager for Agent Framework
 * @module @forge/agent-core/memory
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemoryManager = void 0;
const errors_1 = require("../errors");
/**
 * LRU (Least Recently Used) cache implementation for memory management
 */
class MemoryManager {
    memory;
    accessOrder = new Map();
    accessCounter = 0;
    constructor(memory) {
        this.memory = memory;
    }
    /**
     * Set a value in memory with LRU eviction
     */
    set(key, value) {
        const size = this.estimateSize(value);
        // Check if we need to evict items
        while (this.memory.size + size > this.memory.maxSize && this.memory.data.size > 0) {
            this.evictLRU();
        }
        // Check if single item exceeds max size
        if (size > this.memory.maxSize) {
            throw new errors_1.MemoryLimitExceededError(`Item size (${size} bytes) exceeds maximum memory limit (${this.memory.maxSize} bytes)`);
        }
        // Remove old value if it exists
        if (this.memory.data.has(key)) {
            const oldValue = this.memory.data.get(key);
            this.memory.size -= this.estimateSize(oldValue);
        }
        // Set new value
        this.memory.data.set(key, value);
        this.memory.size += size;
        this.memory.lastAccessed = Date.now();
        // Update access order
        this.accessOrder.set(key, this.accessCounter++);
    }
    /**
     * Get a value from memory
     */
    get(key) {
        if (this.memory.data.has(key)) {
            this.memory.hits++;
            this.memory.lastAccessed = Date.now();
            // Update access order
            this.accessOrder.set(key, this.accessCounter++);
            return this.memory.data.get(key);
        }
        this.memory.misses++;
        return undefined;
    }
    /**
     * Check if a key exists in memory
     */
    has(key) {
        return this.memory.data.has(key);
    }
    /**
     * Delete a key from memory
     */
    delete(key) {
        if (this.memory.data.has(key)) {
            const value = this.memory.data.get(key);
            this.memory.size -= this.estimateSize(value);
            this.memory.data.delete(key);
            this.accessOrder.delete(key);
            return true;
        }
        return false;
    }
    /**
     * Clear all memory
     */
    clear() {
        this.memory.data.clear();
        this.accessOrder.clear();
        this.memory.size = 0;
        this.memory.hits = 0;
        this.memory.misses = 0;
        this.accessCounter = 0;
    }
    /**
     * Get memory statistics
     */
    getStats() {
        const total = this.memory.hits + this.memory.misses;
        const hitRate = total > 0 ? this.memory.hits / total : 0;
        return {
            size: this.memory.size,
            maxSize: this.memory.maxSize,
            utilization: this.memory.size / this.memory.maxSize,
            hitRate,
            itemCount: this.memory.data.size,
        };
    }
    /**
     * Get all keys in memory
     */
    keys() {
        return Array.from(this.memory.data.keys());
    }
    /**
     * Get all values in memory
     */
    values() {
        return Array.from(this.memory.data.values());
    }
    /**
     * Get all entries in memory
     */
    entries() {
        return Array.from(this.memory.data.entries());
    }
    /**
     * Compact memory by removing expired items
     */
    compact() {
        // This can be extended to support TTL-based expiration
        // For now, just trigger LRU eviction if over 90% capacity
        if (this.memory.size > this.memory.maxSize * 0.9) {
            const targetSize = this.memory.maxSize * 0.7;
            while (this.memory.size > targetSize && this.memory.data.size > 0) {
                this.evictLRU();
            }
        }
    }
    /**
     * Evict the least recently used item
     */
    evictLRU() {
        let lruKey;
        let lruAccess = Infinity;
        for (const [key, accessTime] of this.accessOrder) {
            if (accessTime < lruAccess) {
                lruAccess = accessTime;
                lruKey = key;
            }
        }
        if (lruKey !== undefined) {
            this.delete(lruKey);
        }
    }
    /**
     * Estimate the size of a value in bytes
     */
    estimateSize(value) {
        if (value === null || value === undefined) {
            return 0;
        }
        switch (typeof value) {
            case 'boolean':
                return 4;
            case 'number':
                return 8;
            case 'string':
                return value.length * 2; // UTF-16
            case 'object':
                if (value instanceof Date) {
                    return 8;
                }
                if (value instanceof RegExp) {
                    return value.source.length * 2;
                }
                if (Array.isArray(value)) {
                    return value.reduce((sum, item) => sum + this.estimateSize(item), 24);
                }
                if (value instanceof Map) {
                    let size = 24;
                    for (const [k, v] of value) {
                        size += this.estimateSize(k) + this.estimateSize(v);
                    }
                    return size;
                }
                if (value instanceof Set) {
                    let size = 24;
                    for (const item of value) {
                        size += this.estimateSize(item);
                    }
                    return size;
                }
                if (Buffer.isBuffer(value)) {
                    return value.length;
                }
                // For regular objects
                return JSON.stringify(value).length * 2;
            default:
                return 0;
        }
    }
    /**
     * Serialize memory state for persistence
     */
    serialize() {
        const data = {};
        for (const [key, value] of this.memory.data) {
            data[key] = value;
        }
        return JSON.stringify({
            data,
            stats: this.getStats(),
            timestamp: Date.now(),
        });
    }
    /**
     * Deserialize memory state from persistence
     */
    deserialize(serialized) {
        try {
            const parsed = JSON.parse(serialized);
            this.clear();
            for (const [key, value] of Object.entries(parsed.data)) {
                this.set(key, value);
            }
        }
        catch (error) {
            throw new Error(`Failed to deserialize memory: ${error}`);
        }
    }
}
exports.MemoryManager = MemoryManager;
//# sourceMappingURL=memory-manager.js.map