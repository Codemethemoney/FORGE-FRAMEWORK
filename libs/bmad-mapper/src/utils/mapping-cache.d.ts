/**
 * @fileoverview Mapping cache for performance optimization
 * @module @forge/bmad-mapper/utils
 */
import { MappingResult, MappingContext } from '../types/mapper.types';
import { BMadTask } from '@forge/bmad-core';
import { USAContract } from '@forge/usa-contracts';
interface CacheEntry {
    result: MappingResult;
    timestamp: number;
    hits: number;
    context: MappingContext;
}
interface PatternEntry {
    task: BMadTask;
    contract: USAContract;
    result: MappingResult;
    timestamp: number;
    frequency: number;
}
/**
 * Cache for mapping results
 */
export declare class MappingCache {
    private readonly cache;
    private readonly patterns;
    private readonly maxSize;
    private readonly ttl;
    constructor(maxSize?: number, ttl?: number);
    /**
     * Get cached mapping result
     */
    get(taskId: string, context: MappingContext): Promise<MappingResult | null>;
    /**
     * Set cached mapping result
     */
    set(taskId: string, result: MappingResult, context: MappingContext): Promise<void>;
    /**
     * Store successful pattern for learning
     */
    storePattern(task: BMadTask, contract: USAContract, result: MappingResult): Promise<void>;
    /**
     * Find similar patterns
     */
    findSimilarPatterns(task: BMadTask): PatternEntry[];
    /**
     * Clear cache
     */
    clear(): Promise<void>;
    /**
     * Get cache statistics
     */
    getStats(): {
        size: number;
        patterns: number;
        hitRate: number;
        avgHits: number;
    };
    /**
     * Generate cache key
     */
    private generateKey;
    /**
     * Generate pattern key
     */
    private generatePatternKey;
    /**
     * Check if entry is expired
     */
    private isExpired;
    /**
     * Evict least recently used entry
     */
    private evictLRU;
    /**
     * Calculate similarity between pattern keys
     */
    private calculateSimilarity;
    /**
     * Prune expired entries
     */
    pruneExpired(): number;
    /**
     * Warm cache with patterns
     */
    warmCache(patterns: PatternEntry[]): Promise<void>;
    /**
     * Export cache for persistence
     */
    export(): {
        cache: Array<[string, CacheEntry]>;
        patterns: Array<[string, PatternEntry]>;
    };
    /**
     * Import cache from persistence
     */
    import(data: {
        cache: Array<[string, CacheEntry]>;
        patterns: Array<[string, PatternEntry]>;
    }): void;
}
export {};
//# sourceMappingURL=mapping-cache.d.ts.map