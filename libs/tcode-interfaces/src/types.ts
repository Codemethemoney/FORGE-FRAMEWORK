/**
 * @module @forge/tcode-interfaces/types
 * @fileoverview Core T-Code type definitions
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

// ============================================================================
// Core Types
// ============================================================================

/**
 * T-Code hash type - Blake3 256-bit hash
 */
export type TCodeHash = string;

/**
 * Hash algorithm options
 */
export type HashAlgorithm = 'blake3' | 'sha256' | 'xxhash';

/**
 * Storage backend types
 */
export type StorageBackend = 'memory' | 'disk' | 'redis' | 's3';

/**
 * Compression algorithms
 */
export type CompressionAlgorithm = 'gzip' | 'brotli' | 'lz4' | 'snappy';

/**
 * Deduplication strategies
 */
export type DeduplicationStrategy = 'hash-based' | 'content-based' | 'rolling-hash';

/**
 * Tenant isolation levels
 */
export type TenantIsolation = 'logical' | 'physical' | 'hybrid';

/**
 * Operation priorities
 */
export type Priority = 'high' | 'medium' | 'low';

/**
 * Checksum algorithms for integrity validation
 */
export type ChecksumAlgorithm = 'crc32c' | 'md5' | 'sha1';

/**
 * Cache eviction policies
 */
export type EvictionPolicy = 'lru' | 'lfu' | 'fifo' | 'ttl';

// ============================================================================
// Data Structures
// ============================================================================

/**
 * Content metadata
 */
export interface TCodeMetadata {
  hash: TCodeHash;
  size: number;
  timestamp: number;
  algorithm: HashAlgorithm;
  compressed?: boolean;
  compressionAlgorithm?: CompressionAlgorithm;
  tenantId?: string;
  tags?: string[];
  checksum?: string;
}

/**
 * Content descriptor for storage
 */
export interface ContentDescriptor {
  hash: TCodeHash;
  content: Uint8Array;
  metadata: TCodeMetadata;
}

/**
 * Index entry for content tracking
 */
export interface IndexEntry {
  size: number;
  timestamp: number;
  compressed?: boolean;
  algorithm?: HashAlgorithm;
  tenantId?: string;
  accessCount?: number;
  lastAccessed?: number;
  tags?: string[];
}

/**
 * Search criteria for index queries
 */
export interface SearchCriteria {
  tenantId?: string;
  tags?: string[];
  sizeMin?: number;
  sizeMax?: number;
  timestampFrom?: number;
  timestampTo?: number;
  compressed?: boolean;
  limit?: number;
  offset?: number;
}

/**
 * Request context for tracing and multi-tenancy
 */
export interface RequestContext {
  requestId: string;
  tenantId?: string;
  userId?: string;
  traceId?: string;
  spanId?: string;
  priority?: Priority;
  metadata?: Record<string, any>;
}

/**
 * Batch operation descriptor
 */
export interface BatchOperation {
  type: 'store' | 'retrieve' | 'delete' | 'exists';
  hash?: TCodeHash;
  content?: Uint8Array;
  options?: any;
}

/**
 * Batch result
 */
export interface BatchResult {
  successful: number;
  failed: number;
  results: Array<{
    operation: BatchOperation;
    success: boolean;
    result?: any;
    error?: Error;
  }>;
}

// ============================================================================
// Options Types
// ============================================================================

/**
 * Hash generation options
 */
export interface HashOptions {
  algorithm?: HashAlgorithm;
  encoding?: 'hex' | 'base64' | 'base64url';
  prefix?: string;
}

/**
 * Storage operation options
 */
export interface StorageOptions {
  compress?: boolean;
  compressionLevel?: number;
  deduplicate?: boolean;
  tags?: string[];
  ttl?: number;
  priority?: Priority;
  maxRetries?: number;
  algorithm?: HashAlgorithm;
}

/**
 * Retrieval operation options
 */
export interface RetrievalOptions {
  decompress?: boolean;
  validateChecksum?: boolean;
  fromCache?: boolean;
  streaming?: boolean;
  maxRetries?: number;
  timeout?: number;
}

/**
 * Indexing operation options
 */
export interface IndexingOptions {
  batch?: boolean;
  parallel?: boolean;
  updateIfExists?: boolean;
}

// ============================================================================
// Metrics and Stats Types
// ============================================================================

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
  operations: {
    store: OperationMetrics;
    retrieve: OperationMetrics;
    delete: OperationMetrics;
  };
  sla: {
    violations: number;
    successRate: number;
  };
  throughput: {
    current: number;
    average: number;
    peak: number;
  };
  index?: IndexStats;
  storage?: StorageStats;
  circuitBreaker?: CircuitBreakerStats;
  memory?: MemoryStats;
}

/**
 * Operation metrics
 */
export interface OperationMetrics {
  count: number;
  totalDuration: number;
  averageDuration: number;
  minDuration: number;
  maxDuration: number;
  p50: number;
  p95: number;
  p99: number;
  errors: number;
  successRate: number;
}

/**
 * Index statistics
 */
export interface IndexStats {
  entries: number;
  size: number;
  hits: number;
  misses: number;
  hitRate: number;
}

/**
 * Storage statistics
 */
export interface StorageStats {
  items: number;
  totalSize: number;
  compressedSize: number;
  compressionRatio: number;
  deduplicationRatio: number;
}

/**
 * Circuit breaker statistics
 */
export interface CircuitBreakerStats {
  state: 'open' | 'closed' | 'half-open';
  failures: number;
  successes: number;
  lastFailure?: number;
  nextRetry?: number;
}

/**
 * Memory statistics
 */
export interface MemoryStats {
  used: number;
  available: number;
  pressure: number;
  gcRuns: number;
  lastGC?: number;
}

/**
 * Detailed metrics with aggregations
 */
export interface DetailedMetrics {
  operations: Record<string, OperationMetrics>;
  performance: Record<string, number[]>;
  errors: Record<string, number>;
  cache: CacheMetrics;
  memory: MemoryStats;
  deduplication: DeduplicationMetrics;
}

/**
 * Cache metrics
 */
export interface CacheMetrics {
  hits: number;
  misses: number;
  evictions: number;
  size: number;
  hitRate: number;
}

/**
 * Deduplication metrics
 */
export interface DeduplicationMetrics {
  duplicatesFound: number;
  spaceSaved: number;
  ratio: number;
}

// ============================================================================
// Health and Validation Types
// ============================================================================

/**
 * Health status
 */
export interface HealthStatus {
  healthy: boolean;
  components: Array<{
    name: string;
    status: 'healthy' | 'degraded' | 'unhealthy';
    error?: string;
    metrics?: any;
  }>;
  timestamp: number;
}

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  stats: {
    itemsChecked: number;
    errorsFound: number;
    warningsFound: number;
    duration: number;
  };
}

/**
 * Validation error
 */
export interface ValidationError {
  type: string;
  message: string;
  hash?: TCodeHash;
  details?: any;
}

/**
 * Validation warning
 */
export interface ValidationWarning {
  type: string;
  message: string;
  hash?: TCodeHash;
  details?: any;
}

// ============================================================================
// Middleware and Extension Types
// ============================================================================

/**
 * Middleware function type
 */
export type Middleware = (
  operation: string,
  args: any[],
  next: () => Promise<any>
) => Promise<any>;

/**
 * Plugin interface for extensions
 */
export interface Plugin {
  name: string;
  version: string;
  initialize(tcode: any): Promise<void>;
  shutdown?(): Promise<void>;
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * T-Code error codes
 */
export enum TCodeErrorCode {
  HASH_ERROR = 'HASH_ERROR',
  STORAGE_ERROR = 'STORAGE_ERROR',
  RETRIEVAL_ERROR = 'RETRIEVAL_ERROR',
  INDEX_ERROR = 'INDEX_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  SLA_VIOLATION = 'SLA_VIOLATION',
  MEMORY_PRESSURE = 'MEMORY_PRESSURE',
  CIRCUIT_BREAKER = 'CIRCUIT_BREAKER',
  TIMEOUT = 'TIMEOUT',
  NOT_FOUND = 'NOT_FOUND',
  ACCESS_DENIED = 'ACCESS_DENIED',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED'
}