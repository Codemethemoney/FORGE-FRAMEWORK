/**
 * @fileoverview Main memory manager implementation integrating all memory subsystems
 * @module @forge/agent-memory/memory-manager
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import { 
  IMemoryManager,
  MemoryManagerConfig,
  AgentId,
  MemoryEntry,
  MemoryQuery,
  QueryResult,
  OperationOptions,
  OperationResult,
  BatchOperation,
  OperationType,
  MemoryPriority,
  MemoryState,
  MemoryEventType,
  AgentContext,
  ContextMetadata,
  AgentState,
  StateCheckpoint,
  CacheStats,
  HealthStatus,
  StorageBackend,
  EvictionPolicy
} from './types';
import { StorageFactory, IStorageBackend } from './storage';
import { CacheFactory, ICache } from './cache';
import { ContextManager } from './context';
import { StateManager } from './state';
import {
  MemoryError,
  MemoryAllocationError,
  MemoryLimitError,
  ValidationError,
  TimeoutError,
  ConcurrentModificationError,
  ResourceNotFoundError
} from './errors';
import { randomBytes } from 'crypto';
import * as os from 'os';
import pLimit from 'p-limit';

/**
 * Comprehensive memory manager for agent systems
 */
export class MemoryManager extends EventEmitter implements IMemoryManager {
  private config: MemoryManagerConfig;
  private storage: IStorageBackend;
  private cache: ICache<any>;
  private contextManager: ContextManager;
  private stateManager: StateManager;
  private entries: Map<string, MemoryEntry>;
  private initialized: boolean = false;
  private shutdownInProgress: boolean = false;
  private concurrencyLimit: pLimit.Limit;
  private metrics: {
    totalOperations: number;
    successfulOperations: number;
    failedOperations: number;
    totalLatency: number;
    memoryUsage: number;
    lastGC: number;
  };

  constructor(config: MemoryManagerConfig) {
    super();
    
    this.config = this.validateConfig(config);
    this.entries = new Map();
    this.concurrencyLimit = pLimit(10); // Limit concurrent operations
    
    this.metrics = {
      totalOperations: 0,
      successfulOperations: 0,
      failedOperations: 0,
      totalLatency: 0,
      memoryUsage: 0,
      lastGC: Date.now()
    };

    // Initialize subsystems
    this.storage = StorageFactory.create(config.storage);
    this.cache = CacheFactory.create(config.cache);
    this.contextManager = new ContextManager(this.storage);
    this.stateManager = new StateManager(this.storage);

    this.setupEventHandlers();
  }

  /**
   * Initialize the memory manager
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      // Connect storage backend
      await this.storage.connect();

      // Initialize subsystems
      await Promise.all([
        this.contextManager.initialize(),
        this.stateManager.initialize()
      ]);

      // Load entries from storage
      await this.loadEntries();

      // Warmup cache if configured
      if (this.config.cache.warmupEntries) {
        await this.warmup(this.config.cache.warmupEntries);
      }

      // Start monitoring
      if (this.config.monitoring.enabled) {
        this.startMonitoring();
      }

      // Start optimization if configured
      if (this.config.optimization.autoEviction) {
        this.startAutoEviction();
      }

      this.initialized = true;
      this.emit('initialized');

    } catch (error) {
      this.emit('error', error);
      throw new MemoryError(
        'Failed to initialize memory manager',
        'INITIALIZATION_ERROR',
        { error: (error as Error).message }
      );
    }
  }

  /**
   * Shutdown the memory manager
   */
  async shutdown(): Promise<void> {
    if (this.shutdownInProgress) {
      return;
    }

    this.shutdownInProgress = true;
    this.emit('shutdown:start');

    try {
      // Stop monitoring
      this.stopMonitoring();
      this.stopAutoEviction();

      // Persist all entries
      if (this.config.persistence.enabled) {
        await this.persistAllEntries();
      }

      // Shutdown subsystems
      await Promise.all([
        this.contextManager.shutdown(),
        this.stateManager.shutdown()
      ]);

      // Disconnect storage
      await this.storage.disconnect();

      // Clear memory
      this.entries.clear();
      this.cache.clear();

      this.initialized = false;
      this.shutdownInProgress = false;
      this.emit('shutdown:complete');

    } catch (error) {
      this.emit('error', error);
      throw new MemoryError(
        'Failed to shutdown memory manager',
        'SHUTDOWN_ERROR',
        { error: (error as Error).message }
      );
    }
  }

  /**
   * Get a value from memory
   */
  async get<T>(agentId: AgentId, key: string): Promise<T | undefined> {
    return this.executeOperation(OperationType.GET, async () => {
      const entryKey = this.generateEntryKey(agentId, key);

      // Check cache first
      const cached = this.cache.get(entryKey);
      if (cached !== undefined) {
        this.updateEntryAccess(entryKey);
        this.emit(MemoryEventType.CACHE_HIT, { agentId, key });
        return cached as T;
      }

      // Check memory
      const entry = this.entries.get(entryKey);
      if (entry) {
        // Update cache
        this.cache.set(entryKey, entry.value, entry.metadata.ttl);
        this.updateEntryAccess(entryKey);
        return entry.value as T;
      }

      // Try storage
      const stored = await this.storage.get<MemoryEntry<T>>(entryKey);
      if (stored) {
        // Restore to memory and cache
        this.entries.set(entryKey, stored);
        this.cache.set(entryKey, stored.value, stored.metadata.ttl);
        this.updateEntryAccess(entryKey);
        return stored.value;
      }

      this.emit(MemoryEventType.CACHE_MISS, { agentId, key });
      return undefined;
    });
  }

  /**
   * Set a value in memory
   */
  async set<T>(
    agentId: AgentId,
    key: string,
    value: T,
    options?: OperationOptions
  ): Promise<void> {
    return this.executeOperation(OperationType.SET, async () => {
      const entryKey = this.generateEntryKey(agentId, key);

      // Check if exists and ifNotExists is set
      if (options?.ifNotExists && this.entries.has(entryKey)) {
        throw new ValidationError(
          `Entry already exists: ${entryKey}`,
          'key',
          entryKey
        );
      }

      // Check if doesn't exist and ifExists is set
      if (options?.ifExists && !this.entries.has(entryKey)) {
        throw new ResourceNotFoundError(entryKey);
      }

      // Check memory limit
      const size = this.calculateSize(value);
      await this.checkMemoryLimit(size);

      // Create entry
      const entry: MemoryEntry<T> = {
        id: this.generateId(),
        agentId,
        key,
        value,
        metadata: {
          type: typeof value,
          size,
          priority: options?.priority || MemoryPriority.MEDIUM,
          tags: [],
          ttl: options?.ttl,
          accessCount: 0
        },
        state: MemoryState.ACTIVE,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        accessedAt: Date.now(),
        expiresAt: options?.ttl ? Date.now() + options.ttl : undefined,
        version: 1
      };

      // Get previous value if requested
      const previous = options?.returnPrevious ? this.entries.get(entryKey) : undefined;

      // Store in all layers
      this.entries.set(entryKey, entry);
      this.cache.set(entryKey, value, options?.ttl);
      
      if (entry.metadata.priority >= MemoryPriority.HIGH) {
        await this.storage.set(entryKey, entry);
      }

      this.emit(MemoryEventType.ENTRY_ADDED, {
        agentId,
        key,
        previous: previous?.value
      });
    });
  }

  /**
   * Delete an entry from memory
   */
  async delete(agentId: AgentId, key: string): Promise<boolean> {
    return this.executeOperation(OperationType.DELETE, async () => {
      const entryKey = this.generateEntryKey(agentId, key);

      const deleted = this.entries.delete(entryKey);
      const cacheDeleted = this.cache.delete(entryKey);
      const storageDeleted = await this.storage.delete(entryKey);

      if (deleted || cacheDeleted || storageDeleted) {
        this.emit(MemoryEventType.ENTRY_DELETED, { agentId, key });
        return true;
      }

      return false;
    });
  }

  /**
   * Check if an entry exists
   */
  async has(agentId: AgentId, key: string): Promise<boolean> {
    const entryKey = this.generateEntryKey(agentId, key);
    return (
      this.entries.has(entryKey) ||
      this.cache.has(entryKey) ||
      await this.storage.has(entryKey)
    );
  }

  /**
   * Clear all entries for an agent or all agents
   */
  async clear(agentId?: AgentId): Promise<void> {
    return this.executeOperation(OperationType.DELETE, async () => {
      if (agentId) {
        // Clear entries for specific agent
        const prefix = `${agentId}:`;
        const toDelete: string[] = [];

        for (const key of this.entries.keys()) {
          if (key.startsWith(prefix)) {
            toDelete.push(key);
          }
        }

        for (const key of toDelete) {
          this.entries.delete(key);
          this.cache.delete(key);
          await this.storage.delete(key);
        }
      } else {
        // Clear all entries
        this.entries.clear();
        this.cache.clear();
        await this.storage.clear();
      }

      this.emit('cleared', { agentId });
    });
  }

  /**
   * Get multiple values in batch
   */
  async getBatch<T>(agentId: AgentId, keys: string[]): Promise<Map<string, T>> {
    const results = new Map<string, T>();
    
    await Promise.all(
      keys.map(async key => {
        const value = await this.get<T>(agentId, key);
        if (value !== undefined) {
          results.set(key, value);
        }
      })
    );

    return results;
  }

  /**
   * Set multiple values in batch
   */
  async setBatch(
    agentId: AgentId,
    entries: Map<string, any>,
    options?: OperationOptions
  ): Promise<void> {
    const operations: BatchOperation[] = [];

    for (const [key, value] of entries) {
      operations.push({
        type: OperationType.SET,
        key: this.generateEntryKey(agentId, key),
        value,
        options
      });
    }

    await this.executeBatch(operations);
  }

  /**
   * Delete multiple entries in batch
   */
  async deleteBatch(agentId: AgentId, keys: string[]): Promise<number> {
    let deleted = 0;

    await Promise.all(
      keys.map(async key => {
        if (await this.delete(agentId, key)) {
          deleted++;
        }
      })
    );

    return deleted;
  }

  /**
   * Execute batch operations
   */
  async executeBatch(operations: BatchOperation[]): Promise<OperationResult[]> {
    const results: OperationResult[] = [];

    for (const op of operations) {
      const startTime = Date.now();
      
      try {
        let result: any;

        switch (op.type) {
          case OperationType.GET:
            result = await this.storage.get(op.key);
            break;
          case OperationType.SET:
            await this.storage.set(op.key, op.value);
            break;
          case OperationType.DELETE:
            result = await this.storage.delete(op.key);
            break;
          default:
            throw new ValidationError(`Unknown operation type: ${op.type}`);
        }

        results.push({
          success: true,
          operation: op.type,
          data: result,
          duration: Date.now() - startTime
        });
      } catch (error) {
        results.push({
          success: false,
          operation: op.type,
          error: error as Error,
          duration: Date.now() - startTime
        });
      }
    }

    return results;
  }

  /**
   * Query entries
   */
  async query<T>(query: MemoryQuery): Promise<QueryResult<T>> {
    const entries: MemoryEntry<T>[] = [];
    let total = 0;

    // Apply filters
    for (const entry of this.entries.values()) {
      if (this.matchesQuery(entry, query)) {
        total++;

        // Apply pagination
        if (query.offset && total <= query.offset) {
          continue;
        }

        if (query.limit && entries.length >= query.limit) {
          break;
        }

        entries.push(entry as MemoryEntry<T>);
      }
    }

    // Sort results
    if (query.orderBy) {
      entries.sort((a, b) => {
        const aVal = (a as any)[query.orderBy!.field];
        const bVal = (b as any)[query.orderBy!.field];
        const direction = query.orderBy!.direction === 'asc' ? 1 : -1;
        return (aVal < bVal ? -1 : aVal > bVal ? 1 : 0) * direction;
      });
    }

    return {
      entries,
      total,
      offset: query.offset || 0,
      limit: query.limit || entries.length,
      hasMore: total > (query.offset || 0) + entries.length
    };
  }

  /**
   * Count entries matching query
   */
  async count(query?: MemoryQuery): Promise<number> {
    if (!query) {
      return this.entries.size;
    }

    let count = 0;
    for (const entry of this.entries.values()) {
      if (this.matchesQuery(entry, query)) {
        count++;
      }
    }

    return count;
  }

  /**
   * Get all keys matching pattern
   */
  async keys(agentId?: AgentId, pattern?: string): Promise<string[]> {
    const keys: string[] = [];
    const prefix = agentId ? `${agentId}:` : '';

    for (const [key, entry] of this.entries) {
      if (prefix && !key.startsWith(prefix)) {
        continue;
      }

      if (pattern && !this.matchesPattern(entry.key, pattern)) {
        continue;
      }

      keys.push(entry.key);
    }

    return keys;
  }

  /**
   * Create agent context
   */
  async createContext(
    agentId: AgentId,
    metadata: ContextMetadata
  ): Promise<AgentContext> {
    return this.contextManager.createContext(agentId, metadata);
  }

  /**
   * Get agent context
   */
  async getContext(agentId: AgentId): Promise<AgentContext | undefined> {
    try {
      return await this.contextManager.getContext(agentId);
    } catch {
      return undefined;
    }
  }

  /**
   * Update agent context
   */
  async updateContext(
    agentId: AgentId,
    updates: Partial<AgentContext>
  ): Promise<void> {
    await this.contextManager.updateContext(agentId, updates);
  }

  /**
   * Delete agent context
   */
  async deleteContext(agentId: AgentId): Promise<boolean> {
    return this.contextManager.deleteContext(agentId);
  }

  /**
   * Save agent state
   */
  async saveState(
    agentId: AgentId,
    state: Record<string, any>
  ): Promise<void> {
    await this.stateManager.saveState(agentId, state);
  }

  /**
   * Load agent state
   */
  async loadState(agentId: AgentId): Promise<AgentState | undefined> {
    return this.stateManager.loadState(agentId);
  }

  /**
   * Create state checkpoint
   */
  async createCheckpoint(
    agentId: AgentId,
    reason: string
  ): Promise<StateCheckpoint> {
    return this.stateManager.createCheckpoint(agentId, reason);
  }

  /**
   * Restore state from checkpoint
   */
  async restoreCheckpoint(
    agentId: AgentId,
    checkpointId: string
  ): Promise<void> {
    await this.stateManager.restoreCheckpoint(agentId, checkpointId);
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): CacheStats {
    return this.cache.stats();
  }

  /**
   * Evict entries from cache
   */
  async evict(count?: number): Promise<number> {
    const toEvict = count || 10;
    let evicted = 0;

    // Get entries sorted by priority and access time
    const sortedEntries = Array.from(this.entries.entries())
      .sort(([, a], [, b]) => {
        if (a.metadata.priority !== b.metadata.priority) {
          return a.metadata.priority - b.metadata.priority;
        }
        return a.accessedAt - b.accessedAt;
      });

    for (const [key, entry] of sortedEntries) {
      if (evicted >= toEvict) {
        break;
      }

      if (entry.metadata.priority <= MemoryPriority.LOW) {
        this.entries.delete(key);
        this.cache.delete(key);
        evicted++;

        this.emit(MemoryEventType.ENTRY_EVICTED, {
          key,
          reason: 'manual eviction'
        });
      }
    }

    return evicted;
  }

  /**
   * Compact memory
   */
  async compact(): Promise<void> {
    // Remove expired entries
    const now = Date.now();
    const expired: string[] = [];

    for (const [key, entry] of this.entries) {
      if (entry.expiresAt && entry.expiresAt < now) {
        expired.push(key);
      }
    }

    for (const key of expired) {
      this.entries.delete(key);
      this.cache.delete(key);
      await this.storage.delete(key);

      this.emit(MemoryEventType.ENTRY_EXPIRED, { key });
    }

    // Trigger garbage collection if available
    if (global.gc) {
      global.gc();
      this.metrics.lastGC = Date.now();
    }
  }

  /**
   * Warmup cache with specified keys
   */
  async warmup(keys: string[]): Promise<void> {
    for (const key of keys) {
      try {
        const stored = await this.storage.get<MemoryEntry>(key);
        if (stored) {
          this.entries.set(key, stored);
          this.cache.set(key, stored.value, stored.metadata.ttl);
        }
      } catch (error) {
        console.error(`Failed to warmup key ${key}:`, error);
      }
    }
  }

  /**
   * Get system health status
   */
  async health(): Promise<HealthStatus> {
    const memUsage = process.memoryUsage();
    const storageStatus = this.storage.getStatus();
    const cacheStats = this.cache.stats();

    return {
      healthy: this.initialized && !this.shutdownInProgress,
      memoryUsage: {
        used: memUsage.heapUsed,
        total: memUsage.heapTotal,
        percentage: (memUsage.heapUsed / memUsage.heapTotal) * 100,
        rss: memUsage.rss,
        heapUsed: memUsage.heapUsed,
        heapTotal: memUsage.heapTotal,
        external: memUsage.external
      },
      storageStatus,
      cacheStatus: {
        entries: cacheStats.entries,
        size: cacheStats.size,
        hitRate: cacheStats.hitRate,
        evictionRate: cacheStats.evictions / this.metrics.totalOperations
      },
      errors: []
    };
  }

  /**
   * Execute operation with error handling
   */
  private async executeOperation<T>(
    type: OperationType,
    fn: () => Promise<T>
  ): Promise<T> {
    if (!this.initialized) {
      throw new MemoryError('Memory manager not initialized', 'NOT_INITIALIZED');
    }

    const startTime = Date.now();
    this.metrics.totalOperations++;

    try {
      const result = await this.concurrencyLimit(() => fn());
      this.metrics.successfulOperations++;
      this.metrics.totalLatency += Date.now() - startTime;
      return result;
    } catch (error) {
      this.metrics.failedOperations++;
      this.metrics.totalLatency += Date.now() - startTime;
      this.emit('error', { type, error });
      throw error;
    }
  }

  /**
   * Generate entry key
   */
  private generateEntryKey(agentId: AgentId, key: string): string {
    return `${agentId}:${key}`;
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return randomBytes(16).toString('hex');
  }

  /**
   * Calculate size of value
   */
  private calculateSize(value: any): number {
    try {
      return Buffer.byteLength(JSON.stringify(value));
    } catch {
      return 100; // Default size for non-serializable objects
    }
  }

  /**
   * Check memory limit
   */
  private async checkMemoryLimit(requestedSize: number): Promise<void> {
    const currentUsage = process.memoryUsage().heapUsed;
    const limit = this.config.maxMemory;

    if (currentUsage + requestedSize > limit) {
      // Try to evict some entries
      const toEvict = Math.ceil((requestedSize + currentUsage - limit) / 1024);
      const evicted = await this.evict(toEvict);

      // Check again
      const newUsage = process.memoryUsage().heapUsed;
      if (newUsage + requestedSize > limit) {
        throw new MemoryLimitError(limit, requestedSize, newUsage);
      }
    }
  }

  /**
   * Update entry access metadata
   */
  private updateEntryAccess(key: string): void {
    const entry = this.entries.get(key);
    if (entry) {
      entry.accessedAt = Date.now();
      entry.metadata.accessCount++;
    }
  }

  /**
   * Check if entry matches query
   */
  private matchesQuery(entry: MemoryEntry, query: MemoryQuery): boolean {
    if (query.agentId && entry.agentId !== query.agentId) {
      return false;
    }

    if (query.keys && !query.keys.includes(entry.key)) {
      return false;
    }

    if (query.pattern && !this.matchesPattern(entry.key, query.pattern)) {
      return false;
    }

    if (query.tags && query.tags.length > 0) {
      const hasAllTags = query.tags.every(tag => 
        entry.metadata.tags.includes(tag)
      );
      if (!hasAllTags) {
        return false;
      }
    }

    if (query.state && entry.state !== query.state) {
      return false;
    }

    if (query.priority && entry.metadata.priority !== query.priority) {
      return false;
    }

    if (query.minSize && entry.metadata.size < query.minSize) {
      return false;
    }

    if (query.maxSize && entry.metadata.size > query.maxSize) {
      return false;
    }

    if (query.createdAfter && entry.createdAt < query.createdAfter) {
      return false;
    }

    if (query.createdBefore && entry.createdAt > query.createdBefore) {
      return false;
    }

    return true;
  }

  /**
   * Check if key matches pattern
   */
  private matchesPattern(key: string, pattern: string): boolean {
    const regex = new RegExp(
      pattern
        .replace(/\*/g, '.*')
        .replace(/\?/g, '.')
    );
    return regex.test(key);
  }

  /**
   * Load entries from storage
   */
  private async loadEntries(): Promise<void> {
    const keys = await this.storage.keys('*');
    
    for (const key of keys) {
      // Skip system keys
      if (key.startsWith('__') || key.includes(':context:') || key.includes(':state:')) {
        continue;
      }

      try {
        const entry = await this.storage.get<MemoryEntry>(key);
        if (entry) {
          this.entries.set(key, entry);
        }
      } catch (error) {
        console.error(`Failed to load entry ${key}:`, error);
      }
    }
  }

  /**
   * Persist all entries to storage
   */
  private async persistAllEntries(): Promise<void> {
    for (const [key, entry] of this.entries) {
      if (entry.metadata.priority >= MemoryPriority.MEDIUM) {
        await this.storage.set(key, entry);
      }
    }
  }

  /**
   * Validate configuration
   */
  private validateConfig(config: MemoryManagerConfig): MemoryManagerConfig {
    if (!config.maxMemory || config.maxMemory <= 0) {
      config.maxMemory = 512 * 1024 * 1024; // 512MB default
    }

    if (!config.storage) {
      config.storage = {
        backend: StorageBackend.MEMORY,
        options: {}
      };
    }

    if (!config.cache) {
      config.cache = {
        maxSize: Math.floor(config.maxMemory * 0.2),
        evictionPolicy: EvictionPolicy.LRU,
        ttl: 3600000 // 1 hour default
      };
    }

    if (!config.monitoring) {
      config.monitoring = {
        enabled: false,
        metricsInterval: 60000,
        alertThresholds: {
          memoryUsage: 0.9,
          cacheHitRate: 0.5,
          errorRate: 0.1,
          latency: 1000
        }
      };
    }

    if (!config.optimization) {
      config.optimization = {
        autoEviction: true,
        defragmentation: true,
        compression: false,
        deduplication: false,
        prefetching: false
      };
    }

    if (!config.persistence) {
      config.persistence = {
        enabled: false,
        interval: 300000,
        location: './memory',
        format: 'json'
      };
    }

    return config;
  }

  /**
   * Setup event handlers
   */
  private setupEventHandlers(): void {
    // Storage events
    this.storage.on('error', error => {
      this.emit('storage:error', error);
    });

    this.storage.on('connected', () => {
      this.emit('storage:connected');
    });

    this.storage.on('disconnected', () => {
      this.emit('storage:disconnected');
    });

    // Context events
    this.contextManager.on('contextCreated', data => {
      this.emit('context:created', data);
    });

    this.contextManager.on('contextDeleted', data => {
      this.emit('context:deleted', data);
    });

    // State events
    this.stateManager.on('stateCreated', data => {
      this.emit('state:created', data);
    });

    this.stateManager.on('checkpointCreated', data => {
      this.emit('checkpoint:created', data);
    });
  }

  /**
   * Start monitoring
   */
  private startMonitoring(): void {
    const interval = this.config.monitoring.metricsInterval;
    
    const timer = setInterval(async () => {
      const health = await this.health();
      
      // Check thresholds
      const thresholds = this.config.monitoring.alertThresholds;
      
      if (health.memoryUsage.percentage > thresholds.memoryUsage * 100) {
        this.emit(MemoryEventType.MEMORY_WARNING, {
          usage: health.memoryUsage.percentage,
          threshold: thresholds.memoryUsage * 100
        });
      }

      if (health.cacheStatus.hitRate < thresholds.cacheHitRate) {
        this.emit('cache:lowHitRate', {
          hitRate: health.cacheStatus.hitRate,
          threshold: thresholds.cacheHitRate
        });
      }

      const errorRate = this.metrics.failedOperations / this.metrics.totalOperations;
      if (errorRate > thresholds.errorRate) {
        this.emit('metrics:highErrorRate', {
          errorRate,
          threshold: thresholds.errorRate
        });
      }

      const avgLatency = this.metrics.totalLatency / this.metrics.totalOperations;
      if (avgLatency > thresholds.latency) {
        this.emit('metrics:highLatency', {
          latency: avgLatency,
          threshold: thresholds.latency
        });
      }

      // Send telemetry if configured
      if (this.config.monitoring.telemetry) {
        this.sendTelemetry(health);
      }
    }, interval);

    (this as any)._monitoringTimer = timer;
  }

  /**
   * Stop monitoring
   */
  private stopMonitoring(): void {
    const timer = (this as any)._monitoringTimer;
    if (timer) {
      clearInterval(timer);
      delete (this as any)._monitoringTimer;
    }
  }

  /**
   * Start auto-eviction
   */
  private startAutoEviction(): void {
    const timer = setInterval(async () => {
      const health = await this.health();
      
      if (health.memoryUsage.percentage > 80) {
        const toEvict = Math.ceil(this.entries.size * 0.1);
        await this.evict(toEvict);
      }
    }, 60000);

    (this as any)._evictionTimer = timer;
  }

  /**
   * Stop auto-eviction
   */
  private stopAutoEviction(): void {
    const timer = (this as any)._evictionTimer;
    if (timer) {
      clearInterval(timer);
      delete (this as any)._evictionTimer;
    }
  }

  /**
   * Send telemetry data
   */
  private async sendTelemetry(health: HealthStatus): Promise<void> {
    const telemetry = this.config.monitoring.telemetry;
    if (!telemetry) {
      return;
    }

    // Implementation would send metrics to telemetry endpoint
    console.log('Telemetry:', {
      timestamp: Date.now(),
      health,
      metrics: this.metrics
    });
  }
}

// Export factory function
export function createMemoryManager(config: MemoryManagerConfig): IMemoryManager {
  return new MemoryManager(config);
}
