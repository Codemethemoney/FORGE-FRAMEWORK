/**
 * @fileoverview Mapping cache for performance optimization
 * @module @forge/bmad-mapper/utils
 */

import { MappingResult, MappingContext } from '../types/mapper.types';
import { BMadTask } from '@forge/bmad-core';
import { USAContract } from '@forge/usa-contracts';
import objectHash from 'object-hash';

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
export class MappingCache {
  private readonly cache: Map<string, CacheEntry>;
  private readonly patterns: Map<string, PatternEntry>;
  private readonly maxSize: number;
  private readonly ttl: number; // Time to live in milliseconds

  constructor(maxSize: number = 1000, ttl: number = 3600000) {
    this.cache = new Map();
    this.patterns = new Map();
    this.maxSize = maxSize;
    this.ttl = ttl;
  }

  /**
   * Get cached mapping result
   */
  public async get(
    taskId: string,
    context: MappingContext
  ): Promise<MappingResult | null> {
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
  public async set(
    taskId: string,
    result: MappingResult,
    context: MappingContext
  ): Promise<void> {
    const key = this.generateKey(taskId, context);

    // Enforce size limit
    if (this.cache.size >= this.maxSize) {
      this.evictLRU();
    }

    const entry: CacheEntry = {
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
  public async storePattern(
    task: BMadTask,
    contract: USAContract,
    result: MappingResult
  ): Promise<void> {
    if (result.confidence < 0.8) {
      return; // Only store high-confidence patterns
    }

    const patternKey = this.generatePatternKey(task);
    
    const existing = this.patterns.get(patternKey);
    if (existing) {
      existing.frequency++;
      existing.timestamp = Date.now();
    } else {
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
  public findSimilarPatterns(task: BMadTask): PatternEntry[] {
    const similar: PatternEntry[] = [];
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
      if (freqDiff !== 0) return freqDiff;
      return b.timestamp - a.timestamp;
    });

    return similar.slice(0, 5);
  }

  /**
   * Clear cache
   */
  public async clear(): Promise<void> {
    this.cache.clear();
    this.patterns.clear();
  }

  /**
   * Get cache statistics
   */
  public getStats(): {
    size: number;
    patterns: number;
    hitRate: number;
    avgHits: number;
  } {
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
  private generateKey(taskId: string, context: MappingContext): string {
    return `${taskId}-${context.direction}-${context.mode}`;
  }

  /**
   * Generate pattern key
   */
  private generatePatternKey(task: BMadTask): string {
    const pattern = {
      type: task.type,
      complexity: task.complexity,
      hasValidation: !!task.validation,
      dependencyCount: task.dependencies?.length || 0
    };

    return objectHash(pattern);
  }

  /**
   * Check if entry is expired
   */
  private isExpired(entry: CacheEntry): boolean {
    return Date.now() - entry.timestamp > this.ttl;
  }

  /**
   * Evict least recently used entry
   */
  private evictLRU(): void {
    let oldest: string | null = null;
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
  private calculateSimilarity(key1: string, key2: string): number {
    if (key1 === key2) return 1;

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
  public pruneExpired(): number {
    const expired: string[] = [];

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
  public async warmCache(patterns: PatternEntry[]): Promise<void> {
    for (const pattern of patterns) {
      this.patterns.set(
        this.generatePatternKey(pattern.task),
        pattern
      );
    }
  }

  /**
   * Export cache for persistence
   */
  public export(): {
    cache: Array<[string, CacheEntry]>;
    patterns: Array<[string, PatternEntry]>;
  } {
    return {
      cache: Array.from(this.cache.entries()),
      patterns: Array.from(this.patterns.entries())
    };
  }

  /**
   * Import cache from persistence
   */
  public import(data: {
    cache: Array<[string, CacheEntry]>;
    patterns: Array<[string, PatternEntry]>;
  }): void {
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
