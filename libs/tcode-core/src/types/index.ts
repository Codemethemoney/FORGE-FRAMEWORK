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

// ============================================================================
// RE-EXPORT ALL TYPES FROM INTERFACES PACKAGE
// ============================================================================

// Re-export everything from the interfaces package
export * from '@forge/tcode-interfaces';

// For backward compatibility, also export specific commonly used types
export type {
  // Core Types
  TCodeHash,
  HashAlgorithm,
  StorageBackend,
  CompressionAlgorithm,
  DeduplicationStrategy,
  TenantIsolation,
  Priority,
  ChecksumAlgorithm,
  EvictionPolicy,

  // Configuration
  ITCodeConfig as TCodeConfig,
  ICompressionConfig as CompressionConfig,
  IDeduplicationConfig as DeduplicationConfig,
  IIntegrityConfig as IntegrityConfig,
  IPerformanceConfig as PerformanceConfig,
  IStorageConfig as StorageConfig,
  IIndexingConfig as IndexingConfig,
  IRetrievalConfig as RetrievalConfig,
  ITenancyConfig as TenancyConfig,
  IResourceLimits as ResourceLimits,
  ITenantConfig as TenantConfig,
  IResourceQuotas as ResourceQuotas,

  // Interfaces
  ITCodeCore,
  ITCodeExtended,
  ITCodeBatch,
  ITCodeStorage as TCodeStorage,
  ITCodeStorageExtended,
  ITCodeRetrieval as TCodeRetrieval,
  ITCodeRetrievalExtended,
  ITCodeIndex as TCodeIndex,
  ITCodeIndexExtended,
  ITCodeProvider as TCodeProvider,
  ITCodeProviderExtended,

  // Data Structures
  TCodeMetadata,
  ContentDescriptor,
  IndexEntry,
  SearchCriteria,
  RequestContext,
  BatchOperation,
  BatchResult,

  // Options
  HashOptions,
  StorageOptions,
  RetrievalOptions,
  IndexingOptions,

  // Metrics & Stats
  PerformanceMetrics,
  OperationMetrics,
  IndexStats,
  StorageStats,
  CircuitBreakerStats,
  MemoryStats,
  DetailedMetrics,
  CacheMetrics,
  DeduplicationMetrics,

  // Health & Validation
  HealthStatus,
  ValidationResult,
  ValidationError,
  ValidationWarning,

  // Middleware
  Middleware,
  Plugin,

  // Error Codes
  TCodeErrorCode
} from '@forge/tcode-interfaces';

// ============================================================================
// BACKWARD COMPATIBILITY LAYER
// ============================================================================

/**
 * Migration helper to check if using new interfaces
 * This can be used by the feature flag system
 */
export function isUsingInterfaces(): boolean {
  return true; // We're now using interfaces
}

/**
 * Get the package version for type compatibility checking
 */
export const TYPES_VERSION = '1.0.0-interfaces';