/**
 * @fileoverview Memory Manager for Agent Framework
 * @module @forge/agent-core/memory
 * @version 1.0.0
 * @license MIT
 */
import { AgentMemory } from '../types';
/**
 * LRU (Least Recently Used) cache implementation for memory management
 */
export declare class MemoryManager {
    private readonly memory;
    private readonly accessOrder;
    private accessCounter;
    constructor(memory: AgentMemory);
    /**
     * Set a value in memory with LRU eviction
     */
    set(key: string, value: unknown): void;
    /**
     * Get a value from memory
     */
    get(key: string): unknown;
    /**
     * Check if a key exists in memory
     */
    has(key: string): boolean;
    /**
     * Delete a key from memory
     */
    delete(key: string): boolean;
    /**
     * Clear all memory
     */
    clear(): void;
    /**
     * Get memory statistics
     */
    getStats(): {
        size: number;
        maxSize: number;
        utilization: number;
        hitRate: number;
        itemCount: number;
    };
    /**
     * Get all keys in memory
     */
    keys(): string[];
    /**
     * Get all values in memory
     */
    values(): unknown[];
    /**
     * Get all entries in memory
     */
    entries(): Array<[string, unknown]>;
    /**
     * Compact memory by removing expired items
     */
    compact(): void;
    /**
     * Evict the least recently used item
     */
    private evictLRU;
    /**
     * Estimate the size of a value in bytes
     */
    private estimateSize;
    /**
     * Serialize memory state for persistence
     */
    serialize(): string;
    /**
     * Deserialize memory state from persistence
     */
    deserialize(serialized: string): void;
}
//# sourceMappingURL=memory-manager.d.ts.map