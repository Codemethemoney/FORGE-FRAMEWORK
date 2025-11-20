"use strict";
/**
 * @fileoverview Mapping cache for performance optimization
 * @module @forge/bmad-mapper/utils
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MappingCache = void 0;
const object_hash_1 = __importDefault(require("object-hash"));
/**
 * Cache for mapping results
 */
class MappingCache {
    constructor(maxSize = 1000, ttl = 3600000) {
        this.cache = new Map();
        this.patterns = new Map();
        this.maxSize = maxSize;
        this.ttl = ttl;
    }
    /**
     * Get cached mapping result
     */
    async get(taskId, context) {
        const key = this.generateKey(taskId, context);
        const entry = this.cache.get(key);
        if (!entry) {
            return null;
        }
        // Check if entry is expired
        if (this.isExpired(entry)) {
            this.cache.delete(key);
            return null;
        }
        // Update hit count
        entry.hits++;
        entry.timestamp = Date.now();
        return entry.result;
    }
    /**
     * Set cached mapping result
     */
    async set(taskId, result, context) {
        const key = this.generateKey(taskId, context);
        // Enforce size limit
        if (this.cache.size >= this.maxSize) {
            this.evictLRU();
        }
        const entry = {
            result,
            timestamp: Date.now(),
            hits: 0,
            context
        };
        this.cache.set(key, entry);
    }
    /**
     * Store successful pattern for learning
     */
    async storePattern(task, contract, result) {
        if (result.confidence < 0.8) {
            return; // Only store high-confidence patterns
        }
        const patternKey = this.generatePatternKey(task);
        const existing = this.patterns.get(patternKey);
        if (existing) {
            existing.frequency++;
            existing.timestamp = Date.now();
        }
        else {
            this.patterns.set(patternKey, {
                task,
                contract,
                result,
                timestamp: Date.now(),
                frequency: 1
            });
        }
    }
    /**
     * Find similar patterns
     */
    findSimilarPatterns(task) {
        const similar = [];
        const taskKey = this.generatePatternKey(task);
        for (const [key, pattern] of this.patterns) {
            const similarity = this.calculateSimilarity(taskKey, key);
            if (similarity > 0.7) {
                similar.push(pattern);
            }
        }
        // Sort by frequency and recency
        similar.sort((a, b) => {
            const freqDiff = b.frequency - a.frequency;
            if (freqDiff !== 0)
                return freqDiff;
            return b.timestamp - a.timestamp;
        });
        return similar.slice(0, 5);
    }
    /**
     * Clear cache
     */
    async clear() {
        this.cache.clear();
        this.patterns.clear();
    }
    /**
     * Get cache statistics
     */
    getStats() {
        let totalHits = 0;
        let totalEntries = 0;
        for (const entry of this.cache.values()) {
            totalHits += entry.hits;
            totalEntries++;
        }
        return {
            size: this.cache.size,
            patterns: this.patterns.size,
            hitRate: totalEntries > 0 ? totalHits / totalEntries : 0,
            avgHits: totalEntries > 0 ? totalHits / totalEntries : 0
        };
    }
    /**
     * Generate cache key
     */
    generateKey(taskId, context) {
        return `${taskId}-${context.direction}-${context.mode}`;
    }
    /**
     * Generate pattern key
     */
    generatePatternKey(task) {
        const pattern = {
            type: task.type,
            complexity: task.complexity,
            hasValidation: !!task.validation,
            dependencyCount: task.dependencies?.length || 0
        };
        return (0, object_hash_1.default)(pattern);
    }
    /**
     * Check if entry is expired
     */
    isExpired(entry) {
        return Date.now() - entry.timestamp > this.ttl;
    }
    /**
     * Evict least recently used entry
     */
    evictLRU() {
        let oldest = null;
        let oldestTime = Infinity;
        for (const [key, entry] of this.cache) {
            if (entry.timestamp < oldestTime) {
                oldest = key;
                oldestTime = entry.timestamp;
            }
        }
        if (oldest) {
            this.cache.delete(oldest);
        }
    }
    /**
     * Calculate similarity between pattern keys
     */
    calculateSimilarity(key1, key2) {
        if (key1 === key2)
            return 1;
        // Simple character-based similarity
        const len1 = key1.length;
        const len2 = key2.length;
        const maxLen = Math.max(len1, len2);
        let matches = 0;
        const minLen = Math.min(len1, len2);
        for (let i = 0; i < minLen; i++) {
            if (key1[i] === key2[i]) {
                matches++;
            }
        }
        return matches / maxLen;
    }
    /**
     * Prune expired entries
     */
    pruneExpired() {
        const expired = [];
        for (const [key, entry] of this.cache) {
            if (this.isExpired(entry)) {
                expired.push(key);
            }
        }
        for (const key of expired) {
            this.cache.delete(key);
        }
        return expired.length;
    }
    /**
     * Warm cache with patterns
     */
    async warmCache(patterns) {
        for (const pattern of patterns) {
            this.patterns.set(this.generatePatternKey(pattern.task), pattern);
        }
    }
    /**
     * Export cache for persistence
     */
    export() {
        return {
            cache: Array.from(this.cache.entries()),
            patterns: Array.from(this.patterns.entries())
        };
    }
    /**
     * Import cache from persistence
     */
    import(data) {
        this.cache.clear();
        this.patterns.clear();
        for (const [key, entry] of data.cache) {
            if (!this.isExpired(entry)) {
                this.cache.set(key, entry);
            }
        }
        for (const [key, pattern] of data.patterns) {
            this.patterns.set(key, pattern);
        }
    }
}
exports.MappingCache = MappingCache;
//# sourceMappingURL=mapping-cache.js.map