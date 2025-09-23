# @forge/tcode-interfaces

Pure interface definitions for the T-Code content-addressable storage system.

## Purpose

This package provides type-only interfaces to enable dependency inversion and eliminate circular dependencies in the T-Code system. It contains zero runtime code and has no dependencies.

## Installation

```bash
pnpm add @forge/tcode-interfaces
```

## Usage

```typescript
import type {
  ITCodeCore,
  ITCodeStorage,
  ITCodeRetrieval,
  ITCodeIndex,
  ITCodeProvider,
  TCodeHash,
  StorageOptions,
  RetrievalOptions
} from '@forge/tcode-interfaces';

// Implement interfaces in your concrete classes
class TCode implements ITCodeCore {
  async store(content: Uint8Array, options?: StorageOptions): Promise<TCodeHash> {
    // Implementation
  }

  async retrieve(hash: TCodeHash, options?: RetrievalOptions): Promise<Uint8Array> {
    // Implementation
  }

  // ... other interface methods
}
```

## Interfaces

### Core Interfaces

- **ITCodeCore** - Main T-Code system operations
- **ITCodeExtended** - Extended operations with batch, stats, health checks
- **ITCodeBatch** - Batch operation builder

### Storage Layer

- **ITCodeStorage** - Content storage operations
- **ITCodeStorageExtended** - Extended storage with batch operations
- **IStorageBackendFactory** - Storage backend factory

### Retrieval Layer

- **ITCodeRetrieval** - Content retrieval operations
- **ITCodeRetrievalExtended** - Extended retrieval with caching

### Indexing Layer

- **ITCodeIndex** - Content indexing operations
- **ITCodeIndexExtended** - Extended indexing with batch operations
- **IIndexingStrategy** - Indexing strategy interface

### Provider Layer

- **ITCodeProvider** - Hash generation provider
- **ITCodeProviderExtended** - Extended provider with streaming
- **IIncrementalHasher** - Incremental hash builder

### Configuration

- **ITCodeConfig** - Main configuration interface
- **ICompressionConfig** - Compression settings
- **IDeduplicationConfig** - Deduplication settings
- **IIntegrityConfig** - Integrity validation settings
- **IPerformanceConfig** - Performance tuning
- **IStorageConfig** - Storage backend configuration
- **IIndexingConfig** - Index configuration
- **IRetrievalConfig** - Retrieval and caching configuration
- **ITenancyConfig** - Multi-tenancy settings
- **IResourceLimits** - Resource constraints

### Events

- **ITCodeEventEmitter** - Event emitter interface
- **ITCodeEvents** - Typed event definitions
- Event data interfaces for all T-Code events

## Type Definitions

### Core Types

- **TCodeHash** - Content hash type
- **HashAlgorithm** - Supported hash algorithms
- **StorageBackend** - Storage backend types
- **CompressionAlgorithm** - Compression algorithms
- **DeduplicationStrategy** - Deduplication strategies

### Data Structures

- **TCodeMetadata** - Content metadata
- **ContentDescriptor** - Content with metadata
- **IndexEntry** - Index entry data
- **SearchCriteria** - Index search criteria
- **RequestContext** - Request tracing context
- **BatchOperation** - Batch operation descriptor
- **BatchResult** - Batch execution result

### Metrics & Stats

- **PerformanceMetrics** - System performance metrics
- **OperationMetrics** - Per-operation metrics
- **IndexStats** - Index statistics
- **StorageStats** - Storage statistics
- **CircuitBreakerStats** - Circuit breaker state
- **MemoryStats** - Memory usage statistics
- **CacheMetrics** - Cache performance metrics
- **DeduplicationMetrics** - Deduplication statistics

### Health & Validation

- **HealthStatus** - System health status
- **ValidationResult** - Validation results
- **ValidationError** - Validation error details
- **ValidationWarning** - Validation warning details

## Benefits

1. **Zero Dependencies** - Pure TypeScript interfaces
2. **Dependency Inversion** - Breaks circular dependencies
3. **Type Safety** - Strong typing for all T-Code operations
4. **Extensibility** - Easy to extend with new interfaces
5. **Documentation** - Self-documenting through JSDoc comments

## Migration Guide

To migrate from direct imports:

```typescript
// Before (causes circular dependency)
import { TCodeStorage } from '@forge/tcode-core/storage';

// After (no circular dependency)
import type { ITCodeStorage } from '@forge/tcode-interfaces';
import { TCodeStorage } from '@forge/tcode-core';
```

## License

MIT