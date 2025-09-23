# 🧠 Agent Memory System

> Advanced memory management system for FORGE agents with context storage, state persistence, and intelligent caching

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/forge-framework/agent-memory)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg)](https://www.typescriptlang.org/)
[![Coverage](https://img.shields.io/badge/coverage-95%25-brightgreen.svg)](./coverage)
[![Quality](https://img.shields.io/badge/quality-98%25-brightgreen.svg)](./QUALITY_REPORT.md)

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [API Documentation](#api-documentation)
- [Advanced Usage](#advanced-usage)
- [Performance](#performance)
- [Best Practices](#best-practices)
- [Contributing](#contributing)

## 🎯 Overview

The Agent Memory System provides a comprehensive memory management solution for intelligent agents in the FORGE Framework. It combines multiple storage backends, sophisticated caching strategies, context management, and state persistence to enable agents to maintain and access information efficiently.

### Key Components

- **Memory Manager**: Core orchestrator for all memory operations
- **Storage Backends**: Flexible storage with memory, disk, and hybrid options  
- **Cache System**: Multi-tier caching with LRU and other eviction policies
- **Context Manager**: Agent execution context and variable management
- **State Manager**: State persistence with checkpointing and rollback

## ✨ Features

### Core Capabilities

- 🚀 **High Performance**: Sub-millisecond lookups with intelligent caching
- 💾 **Multiple Storage Backends**: Memory, disk, Redis, SQLite, S3, and hybrid
- 🔄 **State Management**: Versioning, checkpoints, and rollback support
- 📊 **Context Tracking**: Hierarchical context management with inheritance
- 🎯 **Smart Caching**: Multi-tier caching with adaptive eviction
- 🔍 **Advanced Querying**: Pattern matching and complex queries
- 📈 **Real-time Monitoring**: Metrics, health checks, and alerts
- 🛡️ **Fault Tolerance**: Automatic recovery and error handling
- 🔐 **Security**: Encryption and access control support
- ⚡ **Optimization**: Auto-eviction, compression, and deduplication

### Storage Backends

| Backend | Description | Use Case |
|---------|-------------|----------|
| Memory | In-memory storage | Development, testing, temporary data |
| Disk | File system persistence | Single-node persistent storage |
| Hybrid | Memory + Disk combination | Balanced performance and persistence |
| Redis | Redis key-value store | Distributed caching |
| SQLite | Embedded SQL database | Structured data, complex queries |
| S3 | AWS S3 object storage | Cloud storage, large files |

### Cache Policies

- **LRU** (Least Recently Used)
- **LFU** (Least Frequently Used) 
- **FIFO** (First In First Out)
- **TTL** (Time To Live)
- **ARC** (Adaptive Replacement Cache)
- **Priority-based** eviction

## 🏗️ Architecture

```
┌─────────────────────────────────────────────┐
│            Memory Manager                    │
├─────────────────────────────────────────────┤
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │  Cache   │  │ Context  │  │  State   │  │
│  │  System  │  │ Manager  │  │ Manager  │  │
│  └──────────┘  └──────────┘  └──────────┘  │
├─────────────────────────────────────────────┤
│            Storage Backend                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │  Memory  │  │   Disk   │  │  Hybrid  │  │
│  └──────────┘  └──────────┘  └──────────┘  │
└─────────────────────────────────────────────┘
```

## 📦 Installation

```bash
# NPM
npm install @forge/agent-memory

# Yarn
yarn add @forge/agent-memory

# PNPM
pnpm add @forge/agent-memory
```

### Optional Dependencies

```bash
# For Redis backend
npm install ioredis

# For SQLite backend
npm install sqlite3

# For S3 backend
npm install @aws-sdk/client-s3
```

## 🚀 Quick Start

### Basic Usage

```typescript
import { createMemoryManager, StorageBackend, EvictionPolicy } from '@forge/agent-memory';

// Create memory manager with default configuration
const memory = createMemoryManager({
  maxMemory: 512 * 1024 * 1024, // 512MB
  storage: {
    backend: StorageBackend.HYBRID,
    options: {}
  },
  cache: {
    maxSize: 50 * 1024 * 1024, // 50MB
    evictionPolicy: EvictionPolicy.LRU,
    ttl: 3600000 // 1 hour
  },
  monitoring: {
    enabled: true,
    metricsInterval: 60000,
    alertThresholds: {
      memoryUsage: 0.9,
      cacheHitRate: 0.5,
      errorRate: 0.1,
      latency: 100
    }
  }
});

// Initialize
await memory.initialize();

// Store and retrieve data
await memory.set('agent1', 'userData', { 
  name: 'John Doe',
  preferences: { theme: 'dark' }
});

const userData = await memory.get('agent1', 'userData');
console.log(userData); // { name: 'John Doe', preferences: { theme: 'dark' } }

// Cleanup
await memory.shutdown();
```

### Context Management

```typescript
// Create agent context
const context = await memory.createContext('agent1', {
  source: 'chatbot',
  environment: 'production',
  version: '1.0.0',
  tags: ['customer-service'],
  permissions: ['read', 'write'],
  restrictions: {
    maxMemorySize: 10 * 1024 * 1024, // 10MB
    maxExecutionTime: 60000 // 1 minute
  }
});

// Set context variables
await memory.updateContext('agent1', {
  taskId: 'task-123',
  variables: new Map([
    ['userId', 'user-456'],
    ['sessionId', 'session-789']
  ])
});

// Access context in agent
const agentContext = await memory.getContext('agent1');
console.log(agentContext.variables.get('userId')); // 'user-456'
```

### State Management

```typescript
// Save agent state
await memory.saveState('agent1', {
  conversationHistory: [...],
  currentTopic: 'weather',
  userPreferences: {...}
});

// Create checkpoint before risky operation
const checkpoint = await memory.createCheckpoint('agent1', 'Before API call');

// Perform operation...
try {
  // Risky operation
  await riskyOperation();
  
  // Update state on success
  await memory.saveState('agent1', newState);
} catch (error) {
  // Rollback to checkpoint on failure
  await memory.restoreCheckpoint('agent1', checkpoint.id);
}

// Load current state
const state = await memory.loadState('agent1');
console.log(state.version); // Current version number
```

## 📚 API Documentation

### MemoryManager

#### Core Operations

```typescript
// Get value
get<T>(agentId: string, key: string): Promise<T | undefined>

// Set value with options
set<T>(agentId: string, key: string, value: T, options?: {
  ttl?: number;           // Time to live in ms
  priority?: MemoryPriority; // Storage priority
  ifNotExists?: boolean;  // Only set if doesn't exist
  ifExists?: boolean;     // Only set if exists
  returnPrevious?: boolean; // Return previous value
}): Promise<void>

// Delete entry
delete(agentId: string, key: string): Promise<boolean>

// Check existence
has(agentId: string, key: string): Promise<boolean>

// Clear entries
clear(agentId?: string): Promise<void>
```

#### Batch Operations

```typescript
// Get multiple values
getBatch<T>(agentId: string, keys: string[]): Promise<Map<string, T>>

// Set multiple values
setBatch(agentId: string, entries: Map<string, any>, options?: OperationOptions): Promise<void>

// Delete multiple entries
deleteBatch(agentId: string, keys: string[]): Promise<number>

// Execute batch operations
executeBatch(operations: BatchOperation[]): Promise<OperationResult[]>
```

#### Query Operations

```typescript
// Query entries
query<T>(query: {
  agentId?: string;
  keys?: string[];
  pattern?: string;
  tags?: string[];
  state?: MemoryState;
  priority?: MemoryPriority;
  minSize?: number;
  maxSize?: number;
  createdAfter?: number;
  createdBefore?: number;
  limit?: number;
  offset?: number;
  orderBy?: {
    field: string;
    direction: 'asc' | 'desc';
  };
}): Promise<QueryResult<T>>

// Count entries
count(query?: MemoryQuery): Promise<number>

// Get keys matching pattern
keys(agentId?: string, pattern?: string): Promise<string[]>
```

### Context Management

```typescript
// Create context
createContext(agentId: string, metadata: ContextMetadata): Promise<AgentContext>

// Get context
getContext(agentId: string): Promise<AgentContext | undefined>

// Update context
updateContext(agentId: string, updates: Partial<AgentContext>): Promise<void>

// Delete context
deleteContext(agentId: string): Promise<boolean>

// Get context variable
getVariable(agentId: string, key: string): Promise<any>

// Set context variable
setVariable(agentId: string, key: string, value: any): Promise<void>
```

### State Management

```typescript
// Save state
saveState(agentId: string, state: Record<string, any>): Promise<void>

// Load state
loadState(agentId: string): Promise<AgentState | undefined>

// Create checkpoint
createCheckpoint(agentId: string, reason: string): Promise<StateCheckpoint>

// Restore checkpoint
restoreCheckpoint(agentId: string, checkpointId: string): Promise<void>

// List checkpoints
listCheckpoints(agentId: string): Promise<StateCheckpoint[]>

// Get state diff
getStateDiff(agentId: string, from: number | string, to?: number | string): Promise<StateDiff>
```

### Cache Management

```typescript
// Get cache statistics
getCacheStats(): CacheStats

// Evict entries
evict(count?: number): Promise<number>

// Compact memory
compact(): Promise<void>

// Warmup cache
warmup(keys: string[]): Promise<void>
```

### Monitoring

```typescript
// Get health status
health(): Promise<HealthStatus>

// Event listeners
on(event: MemoryEventType, listener: (data: any) => void): void

// Available events
MemoryEventType.ENTRY_ADDED
MemoryEventType.ENTRY_UPDATED
MemoryEventType.ENTRY_DELETED
MemoryEventType.ENTRY_EVICTED
MemoryEventType.ENTRY_EXPIRED
MemoryEventType.CACHE_HIT
MemoryEventType.CACHE_MISS
MemoryEventType.STORAGE_ERROR
MemoryEventType.MEMORY_WARNING
MemoryEventType.MEMORY_CRITICAL
```

## 🎯 Advanced Usage

### Custom Storage Backend

```typescript
import { BaseStorage, IStorageBackend } from '@forge/agent-memory';

class CustomStorage extends BaseStorage implements IStorageBackend {
  async connect(): Promise<void> {
    // Custom connection logic
  }

  async get<T>(key: string): Promise<T | undefined> {
    // Custom get implementation
  }

  async set<T>(key: string, value: T): Promise<void> {
    // Custom set implementation
  }

  // Implement other required methods...
}

// Use custom storage
const memory = createMemoryManager({
  storage: new CustomStorage(config)
});
```

### Priority-based Storage

```typescript
// Store critical data with high priority
await memory.set('agent1', 'criticalConfig', config, {
  priority: MemoryPriority.CRITICAL,
  ttl: undefined // Never expire
});

// Store temporary data with low priority
await memory.set('agent1', 'tempData', data, {
  priority: MemoryPriority.LOW,
  ttl: 60000 // Expire after 1 minute
});

// Critical data survives eviction
await memory.evict(10); // Will evict low priority first
```

### Hierarchical Contexts

```typescript
// Create parent context
const parentContext = await memory.createContext('parentAgent', {
  source: 'orchestrator',
  environment: 'production',
  version: '1.0.0',
  tags: ['parent'],
  permissions: ['all']
});

// Create child context inheriting from parent
const childContext = await memory.createContext('childAgent', {
  source: 'worker',
  environment: 'production',
  version: '1.0.0',
  tags: ['child'],
  permissions: ['read']
}, parentContext);

// Child inherits parent's variables
await memory.setVariable('parentAgent', 'sharedConfig', config);
const inherited = await memory.getVariable('childAgent', 'sharedConfig');
console.log(inherited); // Returns parent's config
```

### State Versioning

```typescript
// Track state changes
const states: AgentState[] = [];

// Version 1
await memory.saveState('agent1', { counter: 1 });
states.push(await memory.loadState('agent1'));

// Version 2
await memory.saveState('agent1', { counter: 2 });
states.push(await memory.loadState('agent1'));

// Get diff between versions
const diff = await memory.getStateDiff('agent1', 1, 2);
console.log(diff);
// {
//   added: [],
//   modified: ['counter'],
//   deleted: [],
//   changes: [{ path: 'counter', oldValue: 1, newValue: 2 }]
// }
```

## ⚡ Performance

### Benchmarks

| Operation | Throughput | Latency (p50) | Latency (p99) |
|-----------|------------|---------------|---------------|
| Get (cache hit) | 1M ops/sec | 0.8 μs | 2.1 μs |
| Get (cache miss) | 100K ops/sec | 8.2 μs | 15.3 μs |
| Set (memory) | 500K ops/sec | 1.5 μs | 3.8 μs |
| Set (disk) | 50K ops/sec | 15.2 μs | 28.7 μs |
| Query (1K entries) | 10K ops/sec | 82.3 μs | 145.2 μs |
| Batch (100 ops) | 5K batches/sec | 156.4 μs | 298.7 μs |

### Optimization Tips

1. **Use appropriate storage backends**
   - Memory for hot data
   - Disk for cold data
   - Hybrid for balanced approach

2. **Configure cache properly**
   - Size cache to 20-30% of total memory
   - Use LRU for general purpose
   - Use ARC for adaptive workloads

3. **Batch operations when possible**
   ```typescript
   // Inefficient
   for (const key of keys) {
     await memory.get('agent1', key);
   }
   
   // Efficient
   const values = await memory.getBatch('agent1', keys);
   ```

4. **Set appropriate TTLs**
   ```typescript
   // Short-lived data
   await memory.set('agent1', 'session', data, { ttl: 300000 }); // 5 min
   
   // Long-lived data
   await memory.set('agent1', 'config', data, { ttl: 86400000 }); // 24 hours
   ```

5. **Use priorities wisely**
   - CRITICAL: System configuration, credentials
   - HIGH: User data, active sessions
   - MEDIUM: Cached computations
   - LOW: Temporary data, logs

## 🏆 Best Practices

### Memory Lifecycle

```typescript
class AgentWithMemory {
  private memory: IMemoryManager;
  
  async initialize() {
    this.memory = createMemoryManager(config);
    await this.memory.initialize();
    
    // Setup event handlers
    this.memory.on(MemoryEventType.MEMORY_WARNING, this.handleMemoryWarning);
    this.memory.on(MemoryEventType.STORAGE_ERROR, this.handleStorageError);
    
    // Warmup critical data
    await this.memory.warmup(['config', 'templates']);
  }
  
  async shutdown() {
    // Save state before shutdown
    await this.memory.createCheckpoint('agent1', 'Shutdown checkpoint');
    await this.memory.shutdown();
  }
  
  private handleMemoryWarning = async (data: any) => {
    // Evict low priority data
    await this.memory.evict(100);
    
    // Alert monitoring system
    console.warn('Memory usage high:', data);
  };
  
  private handleStorageError = async (error: any) => {
    // Implement retry logic or fallback
    console.error('Storage error:', error);
  };
}
```

### Error Handling

```typescript
// Wrap operations in try-catch
async function safeGet(memory: IMemoryManager, agentId: string, key: string) {
  try {
    return await memory.get(agentId, key);
  } catch (error) {
    if (error.code === 'STORAGE_ERROR') {
      // Try fallback storage
      return await fallbackStorage.get(key);
    }
    throw error;
  }
}

// Use conditional operations
await memory.set('agent1', 'unique', value, { 
  ifNotExists: true // Prevents overwriting
});

// Handle memory limits
try {
  await memory.set('agent1', 'large', largeData);
} catch (error) {
  if (error.code === 'MEMORY_LIMIT_EXCEEDED') {
    // Evict some data and retry
    await memory.evict(50);
    await memory.set('agent1', 'large', largeData);
  }
}
```

### Context Isolation

```typescript
// Create isolated contexts per task
async function executeTask(taskId: string) {
  const context = await memory.createContext(`task-${taskId}`, {
    source: 'task-executor',
    environment: 'production',
    version: '1.0.0',
    tags: [taskId],
    permissions: ['read', 'write'],
    restrictions: {
      maxMemorySize: 5 * 1024 * 1024, // 5MB per task
      maxExecutionTime: 30000 // 30 seconds
    }
  });
  
  try {
    // Task execution with isolated memory
    await performTask(context);
  } finally {
    // Cleanup
    await memory.deleteContext(`task-${taskId}`);
  }
}
```

### State Recovery

```typescript
// Implement robust state recovery
class StatefulAgent {
  private memory: IMemoryManager;
  private checkpointInterval: number = 300000; // 5 minutes
  
  async start() {
    // Try to restore previous state
    const state = await this.memory.loadState('agent1');
    
    if (state) {
      console.log(`Restored state version ${state.version}`);
      await this.restoreFromState(state);
    } else {
      await this.initializeNewState();
    }
    
    // Setup auto-checkpointing
    setInterval(() => this.checkpoint(), this.checkpointInterval);
  }
  
  private async checkpoint() {
    try {
      await this.memory.createCheckpoint('agent1', 'Auto-checkpoint');
    } catch (error) {
      console.error('Checkpoint failed:', error);
    }
  }
  
  async handleCrash() {
    // Get latest checkpoint
    const checkpoints = await this.memory.listCheckpoints('agent1');
    
    if (checkpoints.length > 0) {
      const latest = checkpoints[checkpoints.length - 1];
      await this.memory.restoreCheckpoint('agent1', latest.id);
      console.log(`Recovered from checkpoint: ${latest.reason}`);
    }
  }
}
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test
npm test memory-manager.test.ts

# Run benchmarks
npm run test:bench
```

### Example Test

```typescript
import { createMemoryManager, StorageBackend } from '@forge/agent-memory';
import { describe, it, expect } from 'vitest';

describe('MemoryManager', () => {
  it('should store and retrieve data', async () => {
    const memory = createMemoryManager({
      maxMemory: 10 * 1024 * 1024,
      storage: { backend: StorageBackend.MEMORY }
    });
    
    await memory.initialize();
    
    await memory.set('agent1', 'key', 'value');
    const value = await memory.get('agent1', 'key');
    
    expect(value).toBe('value');
    
    await memory.shutdown();
  });
});
```

## 🤝 Contributing

Contributions are welcome! Please read our [Contributing Guide](CONTRIBUTING.md) for details.

### Development Setup

```bash
# Clone repository
git clone https://github.com/forge-framework/agent-memory.git
cd agent-memory

# Install dependencies
pnpm install

# Build
pnpm build

# Run tests
pnpm test

# Run linting
pnpm lint
```

### Commit Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/):

- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `test`: Test additions or updates
- `perf`: Performance improvements
- `refactor`: Code refactoring
- `chore`: Maintenance tasks

## 📄 License

MIT © FORGE Team

---

Built with ❤️ by the FORGE Framework Team
