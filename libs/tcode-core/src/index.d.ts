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
export { TCode } from './core/tcode';
export { TCodeBatch } from './core/batch';
export { TCodeValidator } from './core/validator';
export { createTCodeHash, validateHash } from './hash';
export { Blake3Hasher } from './hash/blake3';
export { FallbackHasher } from './hash/fallback';
export { HashProvider } from './hash/provider';
export { TCodeIndexer } from './index/index';
export { ParallelIndexer } from './index/parallel';
export { MemoryEfficientIndex } from './index/memory-efficient';
export { IndexValidator } from './index/validator';
export { TCodeStorage } from './storage';
export { CompressedStorage } from './storage/compressed';
export { DeduplicatedStorage } from './storage/deduplicated';
export { IntegrityStorage } from './storage/integrity';
export { TCodeRetrieval } from './retrieval';
export { FastRetrieval } from './retrieval/fast';
export { CachedRetrieval } from './retrieval/cached';
export { StreamingRetrieval } from './retrieval/streaming';
export { TCodeUtils } from './utils';
export { PerformanceMonitor } from './utils/performance';
export { CircuitBreaker } from './utils/circuit-breaker';
export { TelemetryCollector } from './utils/telemetry';
export { MetricsAggregator } from './utils/metrics-aggregator';
export { MemoryManager } from './utils/memory-manager';
export { TCodeError, HashingError, IndexingError, StorageError, RetrievalError, ValidationError, SLAViolationError, MemoryPressureError } from './errors';
export type { TCodeConfig, TCodeHash, TCodeProvider, TCodeIndex, TCodeStorage, TCodeRetrieval, HashOptions, StorageOptions, RetrievalOptions, IndexingOptions, BatchOperation, PerformanceMetrics, ValidationResult, RequestContext, HealthStatus, DetailedMetrics, TenantConfig, ResourceQuotas, Middleware, TCodeMetadata, ContentDescriptor, IndexEntry, StorageBackend, RetrievalStrategy, CompressionConfig, DeduplicationConfig, IntegrityConfig } from './types';
/**
 * Library version for runtime verification
 */
export declare const VERSION: string;
/**
 * T-Code system constants
 */
export declare const TCODE_CONSTANTS: {
    readonly SLA: {
        readonly HASH: 1;
        readonly RETRIEVAL: 5;
        readonly INDEXING: 8;
        readonly STORAGE: 10;
    };
    readonly ALGORITHMS: {
        readonly BLAKE3: {
            readonly id: "blake3";
            readonly outputSize: 32;
            readonly preferred: true;
            readonly hardwareAccelerated: true;
        };
        readonly SHA256: {
            readonly id: "sha256";
            readonly outputSize: 32;
            readonly preferred: false;
            readonly hardwareAccelerated: false;
        };
        readonly XXHASH: {
            readonly id: "xxhash";
            readonly outputSize: 8;
            readonly preferred: false;
            readonly hardwareAccelerated: true;
        };
    };
    readonly LIMITS: {
        readonly MAX_CONTENT_SIZE: number;
        readonly MAX_BATCH_SIZE: 1000;
        readonly MAX_INDEX_ENTRIES: 10000000;
        readonly MAX_MEMORY_USAGE: number;
    };
    readonly CACHE: {
        readonly DEFAULT_SIZE: 1000;
        readonly TTL_MS: 3600000;
        readonly EVICTION_POLICY: "lru";
    };
    readonly COMPRESSION: {
        readonly DEFAULT_LEVEL: 6;
        readonly MIN_SIZE_THRESHOLD: 1024;
        readonly ALGORITHMS: readonly ["gzip", "brotli", "lz4"];
    };
};
/**
 * Default T-Code configuration
 */
export declare const DEFAULT_CONFIG: {
    algorithm: "blake3";
    compression: {
        enabled: boolean;
        algorithm: "gzip";
        level: number;
        threshold: number;
    };
    deduplication: {
        enabled: boolean;
        strategy: "hash-based";
        windowSize: number;
    };
    integrity: {
        enabled: boolean;
        checksumAlgorithm: "crc32c";
        validateOnRead: boolean;
    };
    performance: {
        slaEnforcement: boolean;
        telemetryEnabled: boolean;
        circuitBreakerEnabled: boolean;
    };
    storage: {
        backend: "memory";
        maxSize: number;
        compression: boolean;
    };
    indexing: {
        parallel: boolean;
        memoryEfficient: boolean;
        maxEntries: 10000000;
    };
    retrieval: {
        caching: boolean;
        cacheSize: 1000;
        streaming: boolean;
    };
    tenancy: {
        enabled: boolean;
        isolation: "logical";
    };
    limits: {
        maxMemoryUsage: number;
        memoryPressureThreshold: number;
    };
};
/**
 * Quick hash function for single content items
 * @param content - Content to hash
 * @param algorithm - Hash algorithm to use
 * @returns Content hash
 */
export declare function quickHash(content: Uint8Array, algorithm?: string): Promise<string>;
/**
 * Validate hash format
 * @param hash - Hash to validate
 * @param algorithm - Expected algorithm
 * @returns True if valid
 */
export declare function isValidHash(hash: string, algorithm?: string): boolean;
/**
 * Get library version
 */
export declare function getVersion(): string;
/**
 * Check if hardware acceleration is available
 */
export declare function isHardwareAccelerated(): Promise<boolean>;
import { TCode } from './core/tcode';
export default TCode;
//# sourceMappingURL=index.d.ts.map