/**
 * @fileoverview Comprehensive type definitions for the Agent Memory System
 * @module @forge/agent-memory/types
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import { z } from 'zod';

// ============================================================================
// Core Types
// ============================================================================

/**
 * Unique identifier for memory entries
 */
export type MemoryId = string;

/**
 * Unique identifier for agents
 */
export type AgentId = string;

/**
 * Timestamp in milliseconds
 */
export type Timestamp = number;

/**
 * Memory priority levels
 */
export enum MemoryPriority {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  BACKGROUND = 'background'
}

/**
 * Memory entry states
 */
export enum MemoryState {
  ACTIVE = 'active',
  CACHED = 'cached',
  ARCHIVED = 'archived',
  EVICTED = 'evicted',
  CORRUPTED = 'corrupted'
}

/**
 * Storage backend types
 */
export enum StorageBackend {
  MEMORY = 'memory',
  DISK = 'disk',
  REDIS = 'redis',
  SQLITE = 'sqlite',
  S3 = 's3',
  HYBRID = 'hybrid'
}

/**
 * Cache eviction policies
 */
export enum EvictionPolicy {
  LRU = 'lru',        // Least Recently Used
  LFU = 'lfu',        // Least Frequently Used
  FIFO = 'fifo',      // First In First Out
  LIFO = 'lifo',      // Last In First Out
  TTL = 'ttl',        // Time To Live
  ARC = 'arc',        // Adaptive Replacement Cache
  PRIORITY = 'priority'
}

// ============================================================================
// Memory Entry Types
// ============================================================================

/**
 * Base memory entry structure
 */
export interface MemoryEntry<T = any> {
  id: MemoryId;
  agentId: AgentId;
  key: string;
  value: T;
  metadata: MemoryMetadata;
  state: MemoryState;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  accessedAt: Timestamp;
  expiresAt?: Timestamp;
  version: number;
}

/**
 * Memory metadata containing additional information
 */
export interface MemoryMetadata {
  type: string;
  size: number;
  priority: MemoryPriority;
  tags: string[];
  ttl?: number;
  compression?: CompressionType;
  encryption?: EncryptionType;
  checksum?: string;
  source?: string;
  dependencies?: MemoryId[];
  accessCount: number;
  lastAccessDuration?: number;
}

/**
 * Compression types for memory entries
 */
export enum CompressionType {
  NONE = 'none',
  GZIP = 'gzip',
  BROTLI = 'brotli',
  LZ4 = 'lz4',
  ZSTD = 'zstd'
}

/**
 * Encryption types for sensitive memory
 */
export enum EncryptionType {
  NONE = 'none',
  AES256 = 'aes256',
  CHACHA20 = 'chacha20'
}

// ============================================================================
// Context Management Types
// ============================================================================

/**
 * Agent execution context
 */
export interface AgentContext {
  agentId: AgentId;
  sessionId: string;
  taskId?: string;
  parentContext?: AgentContext;
  variables: Map<string, any>;
  metadata: ContextMetadata;
  createdAt: Timestamp;
  ttl?: number;
}

/**
 * Context metadata
 */
export interface ContextMetadata {
  source: string;
  environment: string;
  version: string;
  tags: string[];
  permissions: string[];
  restrictions?: ContextRestrictions;
}

/**
 * Context access restrictions
 */
export interface ContextRestrictions {
  maxMemorySize?: number;
  maxCpuPercent?: number;
  maxExecutionTime?: number;
  allowedOperations?: string[];
  deniedOperations?: string[];
}

// ============================================================================
// State Management Types
// ============================================================================

/**
 * Agent state snapshot
 */
export interface AgentState {
  agentId: AgentId;
  version: number;
  state: Record<string, any>;
  checkpoints: StateCheckpoint[];
  metadata: StateMetadata;
  createdAt: Timestamp;
  modifiedAt: Timestamp;
}

/**
 * State checkpoint for rollback
 */
export interface StateCheckpoint {
  id: string;
  version: number;
  state: Record<string, any>;
  reason: string;
  createdAt: Timestamp;
  size: number;
}

/**
 * State metadata
 */
export interface StateMetadata {
  persistent: boolean;
  replicated: boolean;
  encrypted: boolean;
  compressed: boolean;
  maxCheckpoints: number;
}

// ============================================================================
// Cache Management Types
// ============================================================================

/**
 * Cache configuration
 */
export interface CacheConfig {
  maxSize: number;
  maxEntries?: number;
  ttl?: number;
  evictionPolicy: EvictionPolicy;
  refreshOnAccess?: boolean;
  persistToDisk?: boolean;
  compressionThreshold?: number;
  warmupEntries?: string[];
}

/**
 * Cache statistics
 */
export interface CacheStats {
  hits: number;
  misses: number;
  evictions: number;
  size: number;
  entries: number;
  hitRate: number;
  averageAccessTime: number;
  lastEviction?: Timestamp;
}

/**
 * Cache entry with additional cache-specific metadata
 */
export interface CacheEntry<T = any> extends MemoryEntry<T> {
  hits: number;
  lastHit?: Timestamp;
  cost: number;
  pinned: boolean;
}

// ============================================================================
// Storage Types
// ============================================================================

/**
 * Storage configuration
 */
export interface StorageConfig {
  backend: StorageBackend;
  connectionString?: string;
  options?: StorageOptions;
  encryption?: EncryptionConfig;
  compression?: CompressionConfig;
  replication?: ReplicationConfig;
}

/**
 * Storage backend options
 */
export interface StorageOptions {
  maxConnections?: number;
  connectionTimeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  healthCheckInterval?: number;
  autoReconnect?: boolean;
}

/**
 * Encryption configuration
 */
export interface EncryptionConfig {
  type: EncryptionType;
  key?: string;
  keyRotationInterval?: number;
  algorithm?: string;
}

/**
 * Compression configuration
 */
export interface CompressionConfig {
  type: CompressionType;
  level?: number;
  threshold?: number;
}

/**
 * Replication configuration
 */
export interface ReplicationConfig {
  enabled: boolean;
  replicas: number;
  mode: 'sync' | 'async';
  endpoints?: string[];
}

// ============================================================================
// Memory Manager Types
// ============================================================================

/**
 * Memory manager configuration
 */
export interface MemoryManagerConfig {
  maxMemory: number;
  storage: StorageConfig;
  cache: CacheConfig;
  monitoring: MonitoringConfig;
  optimization: OptimizationConfig;
  persistence: PersistenceConfig;
}

/**
 * Monitoring configuration
 */
export interface MonitoringConfig {
  enabled: boolean;
  metricsInterval: number;
  alertThresholds: AlertThresholds;
  telemetry?: TelemetryConfig;
}

/**
 * Alert thresholds
 */
export interface AlertThresholds {
  memoryUsage: number;
  cacheHitRate: number;
  errorRate: number;
  latency: number;
}

/**
 * Telemetry configuration
 */
export interface TelemetryConfig {
  endpoint: string;
  apiKey?: string;
  sampleRate: number;
  batchSize: number;
}

/**
 * Optimization configuration
 */
export interface OptimizationConfig {
  autoEviction: boolean;
  defragmentation: boolean;
  compression: boolean;
  deduplication: boolean;
  prefetching: boolean;
}

/**
 * Persistence configuration
 */
export interface PersistenceConfig {
  enabled: boolean;
  interval: number;
  location: string;
  format: 'json' | 'msgpack' | 'protobuf';
}

// ============================================================================
// Operation Types
// ============================================================================

/**
 * Memory operation types
 */
export enum OperationType {
  GET = 'get',
  SET = 'set',
  DELETE = 'delete',
  UPDATE = 'update',
  EVICT = 'evict',
  PERSIST = 'persist',
  RESTORE = 'restore',
  COMPACT = 'compact',
  REPLICATE = 'replicate'
}

/**
 * Memory operation result
 */
export interface OperationResult<T = any> {
  success: boolean;
  operation: OperationType;
  data?: T;
  error?: Error;
  duration: number;
  metadata?: Record<string, any>;
}

/**
 * Batch operation request
 */
export interface BatchOperation {
  type: OperationType;
  key: string;
  value?: any;
  options?: OperationOptions;
}

/**
 * Operation options
 */
export interface OperationOptions {
  priority?: MemoryPriority;
  ttl?: number;
  ifNotExists?: boolean;
  ifExists?: boolean;
  returnPrevious?: boolean;
  atomic?: boolean;
}

// ============================================================================
// Event Types
// ============================================================================

/**
 * Memory event types
 */
export enum MemoryEventType {
  ENTRY_ADDED = 'entry:added',
  ENTRY_UPDATED = 'entry:updated',
  ENTRY_DELETED = 'entry:deleted',
  ENTRY_EVICTED = 'entry:evicted',
  ENTRY_EXPIRED = 'entry:expired',
  CACHE_HIT = 'cache:hit',
  CACHE_MISS = 'cache:miss',
  STORAGE_ERROR = 'storage:error',
  MEMORY_WARNING = 'memory:warning',
  MEMORY_CRITICAL = 'memory:critical',
  CHECKPOINT_CREATED = 'checkpoint:created',
  CHECKPOINT_RESTORED = 'checkpoint:restored'
}

/**
 * Memory event data
 */
export interface MemoryEvent {
  type: MemoryEventType;
  timestamp: Timestamp;
  agentId?: AgentId;
  key?: string;
  data?: any;
  metadata?: Record<string, any>;
}

// ============================================================================
// Query Types
// ============================================================================

/**
 * Memory query options
 */
export interface MemoryQuery {
  agentId?: AgentId;
  keys?: string[];
  pattern?: string;
  tags?: string[];
  state?: MemoryState;
  priority?: MemoryPriority;
  minSize?: number;
  maxSize?: number;
  createdAfter?: Timestamp;
  createdBefore?: Timestamp;
  limit?: number;
  offset?: number;
  orderBy?: QueryOrderBy;
}

/**
 * Query ordering options
 */
export interface QueryOrderBy {
  field: 'createdAt' | 'updatedAt' | 'accessedAt' | 'size' | 'priority';
  direction: 'asc' | 'desc';
}

/**
 * Query result
 */
export interface QueryResult<T = any> {
  entries: MemoryEntry<T>[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
}

// ============================================================================
// Memory Interfaces
// ============================================================================

/**
 * Main memory manager interface
 */
export interface IMemoryManager extends EventEmitter {
  // Basic operations
  get<T>(agentId: AgentId, key: string): Promise<T | undefined>;
  set<T>(agentId: AgentId, key: string, value: T, options?: OperationOptions): Promise<void>;
  delete(agentId: AgentId, key: string): Promise<boolean>;
  has(agentId: AgentId, key: string): Promise<boolean>;
  clear(agentId?: AgentId): Promise<void>;
  
  // Batch operations
  getBatch<T>(agentId: AgentId, keys: string[]): Promise<Map<string, T>>;
  setBatch(agentId: AgentId, entries: Map<string, any>, options?: OperationOptions): Promise<void>;
  deleteBatch(agentId: AgentId, keys: string[]): Promise<number>;
  executeBatch(operations: BatchOperation[]): Promise<OperationResult[]>;
  
  // Query operations
  query<T>(query: MemoryQuery): Promise<QueryResult<T>>;
  count(query?: MemoryQuery): Promise<number>;
  keys(agentId?: AgentId, pattern?: string): Promise<string[]>;
  
  // Context management
  createContext(agentId: AgentId, metadata: ContextMetadata): Promise<AgentContext>;
  getContext(agentId: AgentId): Promise<AgentContext | undefined>;
  updateContext(agentId: AgentId, updates: Partial<AgentContext>): Promise<void>;
  deleteContext(agentId: AgentId): Promise<boolean>;
  
  // State management
  saveState(agentId: AgentId, state: Record<string, any>): Promise<void>;
  loadState(agentId: AgentId): Promise<AgentState | undefined>;
  createCheckpoint(agentId: AgentId, reason: string): Promise<StateCheckpoint>;
  restoreCheckpoint(agentId: AgentId, checkpointId: string): Promise<void>;
  
  // Cache management
  getCacheStats(): CacheStats;
  evict(count?: number): Promise<number>;
  compact(): Promise<void>;
  warmup(keys: string[]): Promise<void>;
  
  // Lifecycle
  initialize(): Promise<void>;
  shutdown(): Promise<void>;
  health(): Promise<HealthStatus>;
}

/**
 * Storage backend interface
 */
export interface IStorageBackend {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<boolean>;
  has(key: string): Promise<boolean>;
  keys(pattern?: string): Promise<string[]>;
  clear(): Promise<void>;
  size(): Promise<number>;
}

/**
 * Cache interface
 */
export interface ICache<T = any> {
  get(key: string): T | undefined;
  set(key: string, value: T, ttl?: number): void;
  delete(key: string): boolean;
  has(key: string): boolean;
  clear(): void;
  size(): number;
  stats(): CacheStats;
}

// ============================================================================
// Health & Metrics Types
// ============================================================================

/**
 * System health status
 */
export interface HealthStatus {
  healthy: boolean;
  memoryUsage: MemoryUsage;
  storageStatus: StorageStatus;
  cacheStatus: CacheStatus;
  errors: HealthError[];
}

/**
 * Memory usage information
 */
export interface MemoryUsage {
  used: number;
  total: number;
  percentage: number;
  rss: number;
  heapUsed: number;
  heapTotal: number;
  external: number;
}

/**
 * Storage status
 */
export interface StorageStatus {
  connected: boolean;
  backend: StorageBackend;
  latency: number;
  errors: number;
}

/**
 * Cache status
 */
export interface CacheStatus {
  entries: number;
  size: number;
  hitRate: number;
  evictionRate: number;
}

/**
 * Health error information
 */
export interface HealthError {
  code: string;
  message: string;
  severity: 'warning' | 'error' | 'critical';
  timestamp: Timestamp;
}

// ============================================================================
// Zod Schemas for Validation
// ============================================================================

export const MemoryEntrySchema = z.object({
  id: z.string(),
  agentId: z.string(),
  key: z.string(),
  value: z.any(),
  metadata: z.object({
    type: z.string(),
    size: z.number(),
    priority: z.nativeEnum(MemoryPriority),
    tags: z.array(z.string()),
    ttl: z.number().optional(),
    compression: z.nativeEnum(CompressionType).optional(),
    encryption: z.nativeEnum(EncryptionType).optional(),
    checksum: z.string().optional(),
    source: z.string().optional(),
    dependencies: z.array(z.string()).optional(),
    accessCount: z.number(),
    lastAccessDuration: z.number().optional()
  }),
  state: z.nativeEnum(MemoryState),
  createdAt: z.number(),
  updatedAt: z.number(),
  accessedAt: z.number(),
  expiresAt: z.number().optional(),
  version: z.number()
});

export const AgentContextSchema = z.object({
  agentId: z.string(),
  sessionId: z.string(),
  taskId: z.string().optional(),
  parentContext: z.lazy(() => AgentContextSchema).optional(),
  variables: z.map(z.string(), z.any()),
  metadata: z.object({
    source: z.string(),
    environment: z.string(),
    version: z.string(),
    tags: z.array(z.string()),
    permissions: z.array(z.string()),
    restrictions: z.object({
      maxMemorySize: z.number().optional(),
      maxCpuPercent: z.number().optional(),
      maxExecutionTime: z.number().optional(),
      allowedOperations: z.array(z.string()).optional(),
      deniedOperations: z.array(z.string()).optional()
    }).optional()
  }),
  createdAt: z.number(),
  ttl: z.number().optional()
});

export const MemoryQuerySchema = z.object({
  agentId: z.string().optional(),
  keys: z.array(z.string()).optional(),
  pattern: z.string().optional(),
  tags: z.array(z.string()).optional(),
  state: z.nativeEnum(MemoryState).optional(),
  priority: z.nativeEnum(MemoryPriority).optional(),
  minSize: z.number().optional(),
  maxSize: z.number().optional(),
  createdAfter: z.number().optional(),
  createdBefore: z.number().optional(),
  limit: z.number().optional(),
  offset: z.number().optional(),
  orderBy: z.object({
    field: z.enum(['createdAt', 'updatedAt', 'accessedAt', 'size', 'priority']),
    direction: z.enum(['asc', 'desc'])
  }).optional()
});

// Type exports for convenience
export type ValidatedMemoryEntry = z.infer<typeof MemoryEntrySchema>;
export type ValidatedAgentContext = z.infer<typeof AgentContextSchema>;
export type ValidatedMemoryQuery = z.infer<typeof MemoryQuerySchema>;
