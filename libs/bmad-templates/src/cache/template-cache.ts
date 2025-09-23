/**
 * Template Cache System
 * @module @forge/bmad-templates/cache
 * @version 1.0.0
 */

import { LRUCache } from 'lru-cache';
import { EventEmitter } from 'eventemitter3';
import {
  BMadTemplate,
  TemplateInstantiationResult,
  TemplateMatch,
  TemplateCacheEntry
} from '../types';
import { createLogger } from '../utils/logger';

/**
 * Cache configuration
 */
export interface TemplateCacheConfig {
  maxSize?: number;
  ttl?: number;
  updateAgeOnGet?: boolean;
  updateAgeOnHas?: boolean;
  allowStale?: boolean;
  sizeCalculation?: (value: any, key: string) => number;
}

/**
 * Cache statistics
 */
export interface CacheStatistics {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  clears: number;
  size: number;
  maxSize: number;
  hitRate: number;
  averageAge: number;
}

/**
 * Template cache for optimized template operations
 */
export class TemplateCache extends EventEmitter {
  private templateCache: LRUCache<string, TemplateCacheEntry>;
  private matchCache: LRUCache<string, TemplateMatch>;
  private instantiationCache: LRUCache<string, TemplateInstantiationResult>;
  private statistics: CacheStatistics;
  private logger: ReturnType<typeof createLogger>;

  constructor(config: TemplateCacheConfig = {}) {
    super();
    
    this.logger = createLogger('TemplateCache');
    
    // Initialize statistics
    this.statistics = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      clears: 0,
      size: 0,
      maxSize: config.maxSize || 1000,
      hitRate: 0,
      averageAge: 0
    };
    
    // Calculate size for cache entries
    const sizeCalculation = config.sizeCalculation || ((value: any) => 1);
    
    // Initialize template cache
    this.templateCache = new LRUCache<string, TemplateCacheEntry>({
      max: config.maxSize || 1000,
      ttl: config.ttl || 3600000, // 1 hour default
      updateAgeOnGet: config.updateAgeOnGet ?? true,
      updateAgeOnHas: config.updateAgeOnHas ?? false,
      allowStale: config.allowStale ?? false,
      sizeCalculation,
      dispose: (value, key) => {
        this.logger.debug('Template cache entry disposed', { key });
        this.emit('cache:dispose', { type: 'template', key, value });
      }
    });
    
    // Initialize match cache
    this.matchCache = new LRUCache<string, TemplateMatch>({
      max: config.maxSize || 1000,
      ttl: config.ttl || 1800000, // 30 minutes default
      updateAgeOnGet: config.updateAgeOnGet ?? true,
      sizeCalculation
    });
    
    // Initialize instantiation cache
    this.instantiationCache = new LRUCache<string, TemplateInstantiationResult>({
      max: Math.floor((config.maxSize || 1000) / 2),
      ttl: config.ttl || 600000, // 10 minutes default
      updateAgeOnGet: config.updateAgeOnGet ?? true,
      sizeCalculation
    });
    
    this.setupEventHandlers();
  }

  /**
   * Get template from cache
   */
  getTemplate(templateId: string): BMadTemplate | undefined {
    const entry = this.templateCache.get(templateId);
    
    if (entry) {
      this.statistics.hits++;
      this.updateHitRate();
      
      // Update access metadata
      entry.lastAccessed = new Date();
      entry.hitCount++;
      
      this.emit('cache:hit', { 
        type: 'template', 
        key: templateId,
        hitCount: entry.hitCount 
      });
      
      return entry.template;
    }
    
    this.statistics.misses++;
    this.updateHitRate();
    
    this.emit('cache:miss', { 
      type: 'template', 
      key: templateId 
    });
    
    return undefined;
  }

  /**
   * Set template in cache
   */
  setTemplate(template: BMadTemplate): void {
    const entry: TemplateCacheEntry = {
      template,
      instantiations: new Map(),
      lastAccessed: new Date(),
      hitCount: 0,
      averageConfidence: template.successRate
    };
    
    this.templateCache.set(template.id, entry);
    this.statistics.sets++;
    this.updateCacheSize();
    
    this.emit('cache:set', { 
      type: 'template', 
      key: template.id 
    });
    
    this.logger.debug('Template cached', { 
      templateId: template.id,
      name: template.name 
    });
  }

  /**
   * Get template match from cache
   */
  getMatch(key: string): TemplateMatch | undefined {
    const match = this.matchCache.get(key);
    
    if (match) {
      this.statistics.hits++;
      this.updateHitRate();
      
      this.emit('cache:hit', { 
        type: 'match', 
        key 
      });
      
      return match;
    }
    
    this.statistics.misses++;
    this.updateHitRate();
    
    this.emit('cache:miss', { 
      type: 'match', 
      key 
    });
    
    return undefined;
  }

  /**
   * Set template match in cache
   */
  setMatch(key: string, match: TemplateMatch): void {
    this.matchCache.set(key, match);
    this.statistics.sets++;
    this.updateCacheSize();
    
    this.emit('cache:set', { 
      type: 'match', 
      key,
      templateId: match.template.id 
    });
  }

  /**
   * Get instantiation result from cache
   */
  getInstantiation(key: string): TemplateInstantiationResult | undefined {
    const result = this.instantiationCache.get(key);
    
    if (result) {
      this.statistics.hits++;
      this.updateHitRate();
      
      this.emit('cache:hit', { 
        type: 'instantiation', 
        key 
      });
      
      return result;
    }
    
    this.statistics.misses++;
    this.updateHitRate();
    
    this.emit('cache:miss', { 
      type: 'instantiation', 
      key 
    });
    
    return undefined;
  }

  /**
   * Set instantiation result in cache
   */
  setInstantiation(
    key: string, 
    result: TemplateInstantiationResult,
    templateId?: string
  ): void {
    this.instantiationCache.set(key, result);
    this.statistics.sets++;
    
    // Also update template entry if provided
    if (templateId) {
      const entry = this.templateCache.get(templateId);
      if (entry) {
        entry.instantiations.set(key, result);
        
        // Update average confidence
        const confidences = Array.from(entry.instantiations.values())
          .map(r => r.confidence);
        entry.averageConfidence = confidences.reduce((a, b) => a + b, 0) / confidences.length;
      }
    }
    
    this.updateCacheSize();
    
    this.emit('cache:set', { 
      type: 'instantiation', 
      key,
      templateId 
    });
  }

  /**
   * Delete template from cache
   */
  deleteTemplate(templateId: string): boolean {
    const deleted = this.templateCache.delete(templateId);
    
    if (deleted) {
      this.statistics.deletes++;
      this.updateCacheSize();
      
      this.emit('cache:delete', { 
        type: 'template', 
        key: templateId 
      });
      
      // Also clear related instantiations
      this.clearInstantiationsForTemplate(templateId);
    }
    
    return deleted;
  }

  /**
   * Clear instantiations for a template
   */
  private clearInstantiationsForTemplate(templateId: string): void {
    const keysToDelete: string[] = [];
    
    this.instantiationCache.forEach((value, key) => {
      if (key.includes(templateId)) {
        keysToDelete.push(key);
      }
    });
    
    keysToDelete.forEach(key => this.instantiationCache.delete(key));
  }

  /**
   * Check if template exists in cache
   */
  hasTemplate(templateId: string): boolean {
    return this.templateCache.has(templateId);
  }

  /**
   * Check if match exists in cache
   */
  hasMatch(key: string): boolean {
    return this.matchCache.has(key);
  }

  /**
   * Clear all caches
   */
  clear(): void {
    this.templateCache.clear();
    this.matchCache.clear();
    this.instantiationCache.clear();
    
    this.statistics.clears++;
    this.updateCacheSize();
    
    this.emit('cache:clear');
    this.logger.info('All caches cleared');
  }

  /**
   * Clear template cache only
   */
  clearTemplates(): void {
    this.templateCache.clear();
    this.updateCacheSize();
    
    this.emit('cache:clear', { type: 'templates' });
  }

  /**
   * Clear match cache only
   */
  clearMatches(): void {
    this.matchCache.clear();
    this.updateCacheSize();
    
    this.emit('cache:clear', { type: 'matches' });
  }

  /**
   * Clear instantiation cache only
   */
  clearInstantiations(): void {
    this.instantiationCache.clear();
    this.updateCacheSize();
    
    this.emit('cache:clear', { type: 'instantiations' });
  }

  /**
   * Get cache statistics
   */
  getStatistics(): CacheStatistics {
    this.updateCacheSize();
    this.updateAverageAge();
    
    return { ...this.statistics };
  }

  /**
   * Prune stale entries
   */
  prune(): number {
    const beforeSize = this.getCacheSize();
    
    this.templateCache.purgeStale();
    this.matchCache.purgeStale();
    this.instantiationCache.purgeStale();
    
    const afterSize = this.getCacheSize();
    const pruned = beforeSize - afterSize;
    
    if (pruned > 0) {
      this.logger.info('Cache pruned', { 
        pruned,
        beforeSize,
        afterSize 
      });
      
      this.emit('cache:prune', { pruned });
    }
    
    this.updateCacheSize();
    
    return pruned;
  }

  /**
   * Warm cache with templates
   */
  async warmCache(templates: BMadTemplate[]): Promise<void> {
    const startTime = Date.now();
    let warmed = 0;
    
    for (const template of templates) {
      if (!this.hasTemplate(template.id)) {
        this.setTemplate(template);
        warmed++;
      }
    }
    
    const duration = Date.now() - startTime;
    
    this.logger.info('Cache warmed', {
      warmed,
      total: templates.length,
      duration
    });
    
    this.emit('cache:warm', { 
      warmed,
      duration 
    });
  }

  /**
   * Get cache size
   */
  getCacheSize(): number {
    return this.templateCache.size + 
           this.matchCache.size + 
           this.instantiationCache.size;
  }

  /**
   * Get cache sizes by type
   */
  getCacheSizes(): Record<string, number> {
    return {
      templates: this.templateCache.size,
      matches: this.matchCache.size,
      instantiations: this.instantiationCache.size,
      total: this.getCacheSize()
    };
  }

  /**
   * Update cache size in statistics
   */
  private updateCacheSize(): void {
    this.statistics.size = this.getCacheSize();
  }

  /**
   * Update hit rate
   */
  private updateHitRate(): void {
    const total = this.statistics.hits + this.statistics.misses;
    this.statistics.hitRate = total > 0 
      ? this.statistics.hits / total 
      : 0;
  }

  /**
   * Update average age
   */
  private updateAverageAge(): void {
    const ages: number[] = [];
    const now = Date.now();
    
    this.templateCache.forEach((value) => {
      ages.push(now - value.lastAccessed.getTime());
    });
    
    if (ages.length > 0) {
      this.statistics.averageAge = ages.reduce((a, b) => a + b, 0) / ages.length;
    } else {
      this.statistics.averageAge = 0;
    }
  }

  /**
   * Setup event handlers
   */
  private setupEventHandlers(): void {
    // Log cache events in debug mode
    if (process.env.NODE_ENV === 'development') {
      this.on('cache:hit', (data) => {
        this.logger.debug('Cache hit', data);
      });
      
      this.on('cache:miss', (data) => {
        this.logger.debug('Cache miss', data);
      });
    }
    
    // Periodic statistics logging
    setInterval(() => {
      const stats = this.getStatistics();
      if (stats.size > 0) {
        this.logger.debug('Cache statistics', {
          ...stats,
          hitRatePercent: `${(stats.hitRate * 100).toFixed(2)}%`
        });
      }
    }, 60000); // Every minute
  }

  /**
   * Export cache state
   */
  exportState(): string {
    const state = {
      templates: Array.from(this.templateCache.entries()),
      matches: Array.from(this.matchCache.entries()),
      instantiations: Array.from(this.instantiationCache.entries()),
      statistics: this.statistics,
      exportedAt: new Date().toISOString()
    };
    
    return JSON.stringify(state, null, 2);
  }

  /**
   * Import cache state
   */
  importState(json: string): void {
    try {
      const state = JSON.parse(json);
      
      // Clear existing cache
      this.clear();
      
      // Import templates
      for (const [key, value] of state.templates) {
        this.templateCache.set(key, value);
      }
      
      // Import matches
      for (const [key, value] of state.matches) {
        this.matchCache.set(key, value);
      }
      
      // Import instantiations
      for (const [key, value] of state.instantiations) {
        this.instantiationCache.set(key, value);
      }
      
      // Import statistics
      Object.assign(this.statistics, state.statistics);
      
      this.updateCacheSize();
      
      this.logger.info('Cache state imported', {
        templates: state.templates.length,
        matches: state.matches.length,
        instantiations: state.instantiations.length
      });
      
    } catch (error) {
      this.logger.error('Failed to import cache state', error as Error);
      throw error;
    }
  }
}
