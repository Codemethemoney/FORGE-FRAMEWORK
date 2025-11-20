/**
 * @module @forge/tcode-core/types
 * @fileoverview T-Code system type definitions - Re-exported from interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 *
 * This file now re-exports types from @forge/tcode-interfaces to break circular dependencies
 * while maintaining backward compatibility for existing imports.
 */
export * from '@forge/tcode-interfaces';
export type { TCodeHash, HashAlgorithm, StorageBackend, CompressionAlgorithm, DeduplicationStrategy, TenantIsolation, Priority, ChecksumAlgorithm, EvictionPolicy, ITCodeConfig as TCodeConfig, ICompressionConfig as CompressionConfig, IDeduplicationConfig as DeduplicationConfig, IIntegrityConfig as IntegrityConfig, IPerformanceConfig as PerformanceConfig, IStorageConfig as StorageConfig, IIndexingConfig as IndexingConfig, IRetrievalConfig as RetrievalConfig, ITenancyConfig as TenancyConfig, IResourceLimits as ResourceLimits, ITenantConfig as TenantConfig, IResourceQuotas as ResourceQuotas, ITCodeCore, ITCodeExtended, ITCodeBatch, ITCodeStorage as TCodeStorage, ITCodeStorageExtended, ITCodeRetrieval as TCodeRetrieval, ITCodeRetrievalExtended, ITCodeIndex as TCodeIndex, ITCodeIndexExtended, ITCodeProvider as TCodeProvider, ITCodeProviderExtended, TCodeMetadata, ContentDescriptor, IndexEntry, SearchCriteria, RequestContext, BatchOperation, BatchResult, HashOptions, StorageOptions, RetrievalOptions, IndexingOptions, PerformanceMetrics, OperationMetrics, IndexStats, StorageStats, CircuitBreakerStats, MemoryStats, DetailedMetrics, CacheMetrics, DeduplicationMetrics, HealthStatus, ValidationResult, ValidationError, ValidationWarning, Middleware, Plugin, TCodeErrorCode } from '@forge/tcode-interfaces';
/**
 * Migration helper to check if using new interfaces
 * This can be used by the feature flag system
 */
export declare function isUsingInterfaces(): boolean;
/**
 * Get the package version for type compatibility checking
 */
export declare const TYPES_VERSION = "1.0.0-interfaces";
//# sourceMappingURL=index.d.ts.map