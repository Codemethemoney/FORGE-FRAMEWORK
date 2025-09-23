/**
 * @module @forge/tcode-core
 * @fileoverview FORGE Framework T-Code Core - Ultra-fast content-addressable system
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 *
 * T-Code (Transformative Code) is FORGE Framework's content-addressable storage
 * system designed for sub-8ms retrieval with deterministic hashing and
 * ultra-granular indexing capabilities.
 *
 * @example
 * ```typescript
 * import { TCode, createTCodeHash } from '@forge/tcode-core';
 *
 * // Initialize T-Code system
 * const tcode = await TCode.initialize({
 *   algorithm: 'blake3',
 *   compression: true,
 *   deduplication: true,
 *   slaEnforcement: true
 * });
 *
 * // Store content with automatic hashing
 * const content = new TextEncoder().encode('Hello, FORGE!');
 * const hash = await tcode.store(content);
 * console.log(`Content stored with hash: ${hash}`);
 *
 * // Retrieve content by hash (sub-8ms target)
 * const retrieved = await tcode.retrieve(hash);
 * console.log(`Retrieved: ${new TextDecoder().decode(retrieved)}`);
 * ```
 */

import { version } from '../package.json' assert { type: 'json' };

// ============================================================================
// EXPORTS - MAIN API
// ============================================================================

// Core T-Code system (from proper modules, not duplicated here)
export { TCode } from './core/tcode';
export { TCodeBatch } from './core/batch';
export { TCodeValidator } from './core/validator';

// Hashing subsystem
export { createTCodeHash, validateHash } from './hash';
export { Blake3Hasher } from './hash/blake3';
export { FallbackHasher } from './hash/fallback';
export { HashProvider } from './hash/provider';

// Indexing subsystem
export { TCodeIndexer } from './index/index';
export { ParallelIndexer } from './index/parallel';
export { MemoryEfficientIndex } from './index/memory-efficient';
export { IndexValidator } from './index/validator';

// Storage subsystem
export { TCodeStorage } from './storage';
export { CompressedStorage } from './storage/compressed';
export { DeduplicatedStorage } from './storage/deduplicated';
export { IntegrityStorage } from './storage/integrity';

// Retrieval subsystem
export { TCodeRetrieval } from './retrieval';
export { FastRetrieval } from './retrieval/fast';
export { CachedRetrieval } from './retrieval/cached';
export { StreamingRetrieval } from './retrieval/streaming';

// Utilities and helpers
export { TCodeUtils } from './utils';
export { PerformanceMonitor } from './utils/performance';
export { CircuitBreaker } from './utils/circuit-breaker';
export { TelemetryCollector } from './utils/telemetry';
export { MetricsAggregator } from './utils/metrics-aggregator';
export { MemoryManager } from './utils/memory-manager';

// Error classes
export {
  TCodeError,
  HashingError,
  IndexingError,
  StorageError,
  RetrievalError,
  ValidationError,
  SLAViolationError,
  MemoryPressureError
} from './errors';

// Type exports - now from interfaces package
export type {
  TCodeConfig,
  TCodeHash,
  TCodeProvider,
  TCodeIndex,
  TCodeStorage,
  TCodeRetrieval,
  HashOptions,
  StorageOptions,
  RetrievalOptions,
  IndexingOptions,
  BatchOperation,
  PerformanceMetrics,
  ValidationResult,
  RequestContext,
  HealthStatus,
  DetailedMetrics,
  TenantConfig,
  ResourceQuotas,
  Middleware,
  TCodeMetadata,
  ContentDescriptor,
  IndexEntry,
  StorageBackend,
  RetrievalStrategy,
  CompressionConfig,
  DeduplicationConfig,
  IntegrityConfig
} from './types';

// ============================================================================
// LIBRARY CONSTANTS & CONFIGURATION
// ============================================================================

/**
 * Library version for runtime verification
 */
export const VERSION = version;

/**
 * T-Code system constants
 */
export const TCODE_CONSTANTS = {
  // Performance SLA thresholds (milliseconds)
  SLA: {
    HASH: 1,
    RETRIEVAL: 5,
    INDEXING: 8,
    STORAGE: 10
  },

  // Hash algorithms and their properties
  ALGORITHMS: {
    BLAKE3: {
      id: 'blake3',
      outputSize: 32,
      preferred: true,
      hardwareAccelerated: true
    },
    SHA256: {
      id: 'sha256',
      outputSize: 32,
      preferred: false,
      hardwareAccelerated: false
    },
    XXHASH: {
      id: 'xxhash',
      outputSize: 8,
      preferred: false,
      hardwareAccelerated: true
    }
  },

  // Content size limits
  LIMITS: {
    MAX_CONTENT_SIZE: 100 * 1024 * 1024,     // 100MB per item
    MAX_BATCH_SIZE: 1000,                     // 1000 items per batch
    MAX_INDEX_ENTRIES: 10_000_000,            // 10M entries
    MAX_MEMORY_USAGE: 512 * 1024 * 1024      // 512MB memory limit
  },

  // Cache configuration
  CACHE: {
    DEFAULT_SIZE: 1000,
    TTL_MS: 3600000,                          // 1 hour
    EVICTION_POLICY: 'lru'
  },

  // Compression settings
  COMPRESSION: {
    DEFAULT_LEVEL: 6,
    MIN_SIZE_THRESHOLD: 1024,                 // 1KB minimum
    ALGORITHMS: ['gzip', 'brotli', 'lz4']
  }
} as const;

/**
 * Default T-Code configuration
 */
export const DEFAULT_CONFIG = {
  algorithm: 'blake3' as const,
  compression: {
    enabled: true,
    algorithm: 'gzip' as const,
    level: 6,
    threshold: 1024
  },
  deduplication: {
    enabled: true,
    strategy: 'hash-based' as const,
    windowSize: 4096
  },
  integrity: {
    enabled: true,
    checksumAlgorithm: 'crc32c' as const,
    validateOnRead: true
  },
  performance: {
    slaEnforcement: true,
    telemetryEnabled: true,
    circuitBreakerEnabled: true
  },
  storage: {
    backend: 'memory' as const,
    maxSize: TCODE_CONSTANTS.LIMITS.MAX_CONTENT_SIZE,
    compression: true
  },
  indexing: {
    parallel: true,
    memoryEfficient: true,
    maxEntries: TCODE_CONSTANTS.LIMITS.MAX_INDEX_ENTRIES
  },
  retrieval: {
    caching: true,
    cacheSize: TCODE_CONSTANTS.CACHE.DEFAULT_SIZE,
    streaming: false
  },
  tenancy: {
    enabled: false,
    isolation: 'logical' as const
  },
  limits: {
    maxMemoryUsage: TCODE_CONSTANTS.LIMITS.MAX_MEMORY_USAGE,
    memoryPressureThreshold: 0.9
  }
};

// ============================================================================
// CONVENIENCE FUNCTIONS
// ============================================================================

/**
 * Quick hash function for single content items
 * @param content - Content to hash
 * @param algorithm - Hash algorithm to use
 * @returns Content hash
 */
export async function quickHash(
  content: Uint8Array,
  algorithm: string = 'blake3'
): Promise<string> {
  const { createTCodeHash } = await import('./hash');
  return createTCodeHash(content, { algorithm });
}

/**
 * Validate hash format
 * @param hash - Hash to validate
 * @param algorithm - Expected algorithm
 * @returns True if valid
 */
export function isValidHash(hash: string, algorithm?: string): boolean {
  const { validateHash } = require('./hash');
  return validateHash(hash, algorithm);
}

/**
 * Get library version
 */
export function getVersion(): string {
  return VERSION;
}

/**
 * Check if hardware acceleration is available
 */
export async function isHardwareAccelerated(): Promise<boolean> {
  try {
    const blake3 = await import('blake3');
    return blake3.hasHardwareAcceleration?.() ?? false;
  } catch {
    return false;
  }
}

// ============================================================================
// DEFAULT EXPORT
// ============================================================================

// Re-export TCode as default for convenience
import { TCode } from './core/tcode';
export default TCode;