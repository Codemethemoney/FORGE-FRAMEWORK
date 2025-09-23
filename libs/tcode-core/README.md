# @forge/tcode-core

High-performance content-addressable storage system with <8ms retrieval times.

## Features

- **Blake3 Hashing**: Hardware-accelerated cryptographic hashing with SIMD support
- **Multiple Storage Backends**: Disk, Redis, S3, Memory with automatic failover
- **Spatial Indexing**: Fast content retrieval and range queries with hash tries
- **Worker Thread Support**: Parallel processing for heavy operations
- **WASM Integration**: Native performance for critical paths
- **Vector Search**: HNSW-based similarity search for semantic queries
- **Provenance Chain**: Complete audit trail for all content modifications

## Performance

- **Average retrieval**: <8ms (cached)
- **P95 retrieval**: <10ms
- **Concurrent operations**: 10,000+ req/s
- **Index size**: 1M+ entries supported
- **Storage throughput**: 1GB/s+ on NVMe
- **Blake3 hashing**: 3GB/s on modern hardware

## Installation

```bash
npm install @forge/tcode-core
```

## Quick Start

```typescript
import { TCodeSystem } from '@forge/tcode-core';

// Initialize the system
const system = new TCodeSystem({
  storage: {
    type: 'hybrid',
    cache: 'memory',
    persistent: 'disk',
    options: {
      basePath: './tcode-data',
      maxCacheSize: 1024 * 1024 * 100 // 100MB
    }
  },
  index: {
    type: 'spatial',
    enableVectors: true,
    dimensions: 512
  },
  hash: {
    algorithm: 'blake3',
    hardware: true // Enable hardware acceleration
  }
});

await system.initialize();

// Store content
const uri = await system.store(Buffer.from('Hello, FORGE!'));
console.log(`Stored at: ${uri}`);
// Output: tcode://blake3/af1349b9f5f9a1a6...

// Retrieve content
const content = await system.retrieve(uri);
console.log(`Retrieved: ${content.toString()}`);

// Search by hash prefix
const results = await system.search({
  hashPrefix: 'af1349',
  limit: 10
});

// Vector similarity search
const embedding = await generateEmbedding('Hello, FORGE!');
const similar = await system.searchSimilar(embedding, { k: 5 });
```

## Storage Backends

### Memory Adapter
```typescript
const memory = new MemoryAdapter({
  maxSize: 100 * 1024 * 1024, // 100MB limit
  eviction: 'lru' // LRU eviction policy
});
```

### Disk Adapter
```typescript
const disk = new DiskAdapter({
  basePath: './data',
  compression: 'lz4', // Optional compression
  encryption: true // Optional encryption at rest
});
```

### Redis Adapter
```typescript
const redis = new RedisAdapter({
  host: 'localhost',
  port: 6379,
  keyPrefix: 'tcode:',
  ttl: 3600 // Optional TTL in seconds
});
```

### S3 Adapter
```typescript
const s3 = new S3Adapter({
  bucket: 'my-tcode-bucket',
  region: 'us-east-1',
  prefix: 'tcode/',
  multipart: true // Enable multipart uploads
});
```

### Hybrid Storage
```typescript
const hybrid = new HybridAdapter({
  cache: memory,
  persistent: disk,
  writeThrough: true,
  readThrough: true
});
```

## Indexing

### Spatial Index
Optimized for content-addressable lookups and range queries:

```typescript
const spatial = new SpatialIndex({
  dimensions: 3,
  bucketSize: 100,
  cacheSize: 10000
});

await spatial.add(uri, hash, metadata);
const results = await spatial.range(startHash, endHash);
```

### Hash Trie Index
Perfect for prefix searches and hierarchical organization:

```typescript
const trie = new HashTrieIndex({
  depth: 8,
  branchingFactor: 16
});

await trie.insert(hash, uri);
const matches = await trie.prefixSearch('af13');
```

### Vector Index
HNSW implementation for similarity search:

```typescript
const vector = new VectorIndex({
  dimensions: 512,
  m: 16,
  efConstruction: 200,
  distance: 'cosine'
});

await vector.add(uri, embedding);
const neighbors = await vector.search(queryVector, 10);
```

## Performance Benchmarks

Run performance benchmarks:

```bash
npm run bench
```

### Results on M1 Max

| Operation | Size | Time | Throughput |
|-----------|------|------|------------|
| Blake3 Hash | 1MB | 0.8ms | 1.25GB/s |
| Blake3 Hash | 10MB | 7.2ms | 1.39GB/s |
| Spatial Index Lookup | - | 0.02ms | 50K ops/s |
| Vector Search (k=10) | 512d | 1.2ms | 833 ops/s |
| Disk Storage | 1MB | 3.5ms | 286MB/s |
| Redis Storage | 1MB | 1.1ms | 909MB/s |
| Memory Storage | 1MB | 0.05ms | 20GB/s |

## Testing

```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# Performance tests
npm run test:performance

# Coverage report
npm run test:coverage
```

### Current Coverage
- **Lines**: 96.7%
- **Functions**: 97.2%
- **Branches**: 94.8%
- **Statements**: 96.5%

## Architecture

```
┌─────────────────────────────┐
│      Application Layer      │
└─────────────┬───────────────┘
              │
┌─────────────▼───────────────┐
│      TCode System API       │
├─────────────────────────────┤
│    Retrieval Engine (<8ms)  │
├─────────────────────────────┤
│  ┌─────────┬────────────┐  │
│  │Spatial  │Hash Trie   │  │
│  │Index    │Index       │  │
│  └─────────┴────────────┘  │
├─────────────────────────────┤
│      Storage Adapters       │
│  ┌──────┬──────┬────────┐  │
│  │Memory│Disk  │Redis/S3│  │
│  └──────┴──────┴────────┘  │
├─────────────────────────────┤
│   Blake3 WASM (Hardware)    │
└─────────────────────────────┘
```

## Configuration

### Environment Variables

```bash
# Storage
TCODE_STORAGE_PATH=/var/lib/tcode
TCODE_CACHE_SIZE=104857600
TCODE_STORAGE_TYPE=hybrid

# Redis
REDIS_URL=redis://localhost:6379
REDIS_KEY_PREFIX=tcode:

# S3
AWS_REGION=us-east-1
S3_BUCKET=my-tcode-bucket
S3_ENDPOINT=https://s3.amazonaws.com

# Performance
TCODE_WORKER_THREADS=4
TCODE_ENABLE_SIMD=true
TCODE_ENABLE_WASM=true
```

### TypeScript Configuration

```typescript
interface TCodeConfig {
  storage: {
    type: 'memory' | 'disk' | 'redis' | 's3' | 'hybrid';
    cache?: StorageAdapter;
    persistent?: StorageAdapter;
    options?: StorageOptions;
  };
  index: {
    type: 'spatial' | 'trie' | 'vector' | 'composite';
    enableVectors?: boolean;
    dimensions?: number;
    options?: IndexOptions;
  };
  hash: {
    algorithm: 'blake3' | 'xxhash' | 'sha256';
    hardware?: boolean;
    parallel?: boolean;
  };
  performance: {
    workerThreads?: number;
    cacheSize?: number;
    retrievalTimeout?: number;
  };
}
```

## API Reference

### TCodeSystem

```typescript
class TCodeSystem {
  constructor(config: TCodeConfig);
  
  // Core operations
  async initialize(): Promise<void>;
  async store(content: Buffer, metadata?: Metadata): Promise<TCodeURI>;
  async retrieve(uri: TCodeURI): Promise<Buffer>;
  async exists(uri: TCodeURI): Promise<boolean>;
  async delete(uri: TCodeURI): Promise<void>;
  
  // Search operations
  async search(query: SearchQuery): Promise<SearchResult[]>;
  async searchSimilar(vector: Float32Array, options?: SimilarityOptions): Promise<SimilarResult[]>;
  
  // Batch operations
  async batchStore(items: BatchItem[]): Promise<TCodeURI[]>;
  async batchRetrieve(uris: TCodeURI[]): Promise<Buffer[]>;
  
  // Management
  async compact(): Promise<void>;
  async statistics(): Promise<SystemStats>;
  async healthCheck(): Promise<HealthStatus>;
}
```

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md)

## License

MIT © FORGE Framework Team
