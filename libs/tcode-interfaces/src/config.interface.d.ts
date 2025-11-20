/**
 * @module @forge/tcode-interfaces/config
 * @fileoverview T-Code configuration interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import type { HashAlgorithm, StorageBackend, CompressionAlgorithm, DeduplicationStrategy, TenantIsolation, ChecksumAlgorithm } from './types';
/**
 * Main T-Code configuration
 */
export interface ITCodeConfig {
    algorithm: HashAlgorithm;
    compression?: ICompressionConfig;
    deduplication?: IDeduplicationConfig;
    integrity?: IIntegrityConfig;
    performance?: IPerformanceConfig;
    storage?: IStorageConfig;
    indexing?: IIndexingConfig;
    retrieval?: IRetrievalConfig;
    tenancy?: ITenancyConfig;
    limits?: IResourceLimits;
}
/**
 * Compression configuration
 */
export interface ICompressionConfig {
    enabled: boolean;
    algorithm: CompressionAlgorithm;
    level: number;
    threshold: number;
}
/**
 * Deduplication configuration
 */
export interface IDeduplicationConfig {
    enabled: boolean;
    strategy: DeduplicationStrategy;
    windowSize: number;
}
/**
 * Integrity checking configuration
 */
export interface IIntegrityConfig {
    enabled: boolean;
    checksumAlgorithm: ChecksumAlgorithm;
    validateOnRead: boolean;
}
/**
 * Performance configuration
 */
export interface IPerformanceConfig {
    slaEnforcement: boolean;
    telemetryEnabled: boolean;
    circuitBreakerEnabled: boolean;
}
/**
 * Storage configuration
 */
export interface IStorageConfig {
    backend: StorageBackend;
    maxSize: number;
    compression: boolean;
    path?: string;
    connectionString?: string;
}
/**
 * Indexing configuration
 */
export interface IIndexingConfig {
    parallel: boolean;
    memoryEfficient: boolean;
    maxEntries: number;
}
/**
 * Retrieval configuration
 */
export interface IRetrievalConfig {
    caching: boolean;
    cacheSize: number;
    streaming: boolean;
    prefetch?: boolean;
}
/**
 * Multi-tenancy configuration
 */
export interface ITenancyConfig {
    enabled: boolean;
    isolation: TenantIsolation;
    maxTenants?: number;
}
/**
 * Resource limits
 */
export interface IResourceLimits {
    maxMemoryUsage: number;
    memoryPressureThreshold: number;
    maxConcurrentOperations?: number;
}
/**
 * Tenant-specific configuration
 */
export interface ITenantConfig {
    tenantId: string;
    quotas: IResourceQuotas;
    features?: ITenantFeatures;
    metadata?: Record<string, any>;
}
/**
 * Resource quotas for tenants
 */
export interface IResourceQuotas {
    maxStorage: number;
    maxOperationsPerSecond: number;
    maxContentSize: number;
    maxIndexEntries: number;
}
/**
 * Tenant feature flags
 */
export interface ITenantFeatures {
    compression?: boolean;
    deduplication?: boolean;
    streaming?: boolean;
    encryption?: boolean;
}
//# sourceMappingURL=config.interface.d.ts.map