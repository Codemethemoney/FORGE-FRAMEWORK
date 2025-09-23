# B-MAD Integration Layer

## Overview

The B-MAD Integration Layer provides system-wide orchestration and coordination for the entire B-MAD (Break-down, Map, Assemble, Deliver) pipeline. It integrates all FORGE components including agents, contracts, T-Code system, and B-MAD modules into a cohesive execution framework.

## Features

### 🎯 Core Capabilities

- **Full Pipeline Orchestration** - End-to-end execution from prompt clarification to final delivery
- **Cross-System Event Coordination** - Unified event bus for all components
- **Performance Monitoring** - Real-time metrics and performance tracking
- **Error Recovery** - Automatic error handling with multiple recovery strategies
- **Integration Adapters** - Seamless connection between different system components

### 🚀 Pipeline Stages

1. **Clarification** - Transform vague prompts into specific requirements
2. **Decomposition** - Break down complex tasks into manageable units
3. **Mapping** - Convert tasks to US-A contracts
4. **Validation** - Ensure all requirements are met
5. **Execution** - Run tasks with agent coordination
6. **Aggregation** - Combine results intelligently
7. **Reporting** - Generate comprehensive validation reports

### 📊 Monitoring & Metrics

- CPU and memory usage tracking
- Event loop monitoring
- Latency percentiles (p50, p95, p99)
- Throughput measurement
- Error rate tracking
- Custom metric collection

### 🛡️ Error Recovery

- Multiple recovery strategies (retry, rollback, skip, compensate)
- Circuit breaker pattern implementation
- Automatic rollback stack management
- Error severity classification
- Recovery plan generation

## Installation

```bash
npm install @forge/bmad-integration
```

## Usage

### Basic Integration

```typescript
import { createBMadIntegration } from '@forge/bmad-integration';

// Create integration instance
const integration = createBMadIntegration({
  maxConcurrency: 10,
  enableMetrics: true,
  enableLogging: true,
  timeout: 300000 // 5 minutes
});

// Set up components
integration.setComponents({
  clarifier: myClarifier,
  decomposer: myDecomposer,
  mapper: myMapper,
  validator: myValidator,
  executor: myExecutor,
  aggregator: myAggregator,
  reporter: myReporter
});

// Execute pipeline
const result = await integration.executeFullPipeline('Build a dashboard', {
  skipClarification: false,
  maxDepth: 5,
  confidence: 0.85
});

console.log('Pipeline completed:', result.success);
console.log('Tasks executed:', result.metrics.totalTasks);
console.log('Duration:', result.duration, 'ms');
```

### Pipeline Executor

```typescript
import { PipelineExecutor, PipelineStage } from '@forge/bmad-integration';

const executor = new PipelineExecutor({
  maxParallel: 5,
  timeout: 60000,
  checkpoints: true
});

// Execute a stage
const result = await executor.executeStage(
  PipelineStage.EXECUTING,
  async (input, signal) => {
    // Stage implementation
    return processInput(input);
  },
  inputData
);

// Execute tasks in parallel
const results = await executor.executeParallel(
  tasks,
  async (task) => processTask(task),
  { batchSize: 10, onProgress: (completed, total) => {
    console.log(`Progress: ${completed}/${total}`);
  }}
);

// Build pipeline with fluent API
const pipeline = executor.createPipeline<string>()
  .pipe(input => input.toUpperCase())
  .filter(input => input.length > 0)
  .tap(input => console.log('Processing:', input))
  .catch(error => 'fallback');

const output = await pipeline.execute('hello');
```

### Event Coordination

```typescript
import { EventCoordinator, EventType, EventPriority } from '@forge/bmad-integration';

const coordinator = new EventCoordinator({
  enableLogging: true,
  enableMetrics: true
});

// Subscribe to events
coordinator.subscribe(
  EventType.TASK_COMPLETED,
  async (event) => {
    console.log('Task completed:', event.data);
  },
  { priority: EventPriority.HIGH }
);

// Pattern matching
coordinator.subscribe(
  /pipeline:.*/,
  (event) => {
    console.log('Pipeline event:', event.type);
  }
);

// Publish events
coordinator.publish(
  EventType.TASK_CREATED,
  'my-service',
  { taskId: 'task-123', name: 'Process data' },
  EventPriority.NORMAL
);

// Wait for events
const readyEvent = await coordinator.waitFor(
  EventType.SYSTEM_READY,
  5000 // timeout
);
```

### Performance Monitoring

```typescript
import { PerformanceMonitor } from '@forge/bmad-integration';

const monitor = new PerformanceMonitor({
  sampleInterval: 5000,
  enableAutoMonitoring: true,
  thresholds: {
    cpuUsage: 80,
    memoryUsage: 1024, // MB
    latencyP99: 1000 // ms
  }
});

// Track operations
const stop = monitor.startTimer('database-query');
const data = await queryDatabase();
const duration = stop();

// Track metrics
monitor.incrementCounter('requests');
monitor.setGauge('active_connections', 42);
monitor.recordHistogram('response_time', duration);

// Get statistics
const stats = monitor.getMetricStats('response_time');
console.log('Average response time:', stats.mean);
console.log('P99 latency:', stats.p99);

// Export Prometheus metrics
const prometheus = monitor.exportPrometheus();
```

### Error Recovery

```typescript
import { 
  ErrorRecoveryManager, 
  ErrorSeverity, 
  RecoveryStrategy 
} from '@forge/bmad-integration';

const recovery = new ErrorRecoveryManager({
  enableCircuitBreaker: true,
  autoRecover: true,
  defaultStrategy: RecoveryStrategy.RETRY
});

// Register rollback actions
recovery.registerRollback(async () => {
  await restorePreviousState();
});

// Handle errors
try {
  await riskyOperation();
} catch (error) {
  const result = await recovery.handleError(error, {
    source: 'risky-operation',
    phase: 'execution',
    severity: ErrorSeverity.HIGH
  });
  
  if (!result.success) {
    console.error('Recovery failed:', result.error);
  }
}

// Get error statistics
const stats = recovery.getErrorStats();
console.log('Total errors:', stats.total);
console.log('Error rate:', stats.recentRate, 'per minute');
```

### Integration Adapters

```typescript
import { 
  AgentAdapter, 
  ContractAdapter,
  AdapterRegistry 
} from '@forge/bmad-integration';

// Create adapters
const agentAdapter = new AgentAdapter();
const contractAdapter = new ContractAdapter();

// Register adapters
const registry = AdapterRegistry.getInstance();
registry.register(agentAdapter);
registry.register(contractAdapter);

// Initialize all
await registry.initializeAll();

// Transform data
const agentTask = await agentAdapter.transform(bmadTask);
const contract = await contractAdapter.transform(bmadTask);

// Cleanup
await registry.shutdownAll();
```

## Architecture

### Component Hierarchy

```
BMadIntegration (Orchestrator)
├── PipelineExecutor (Execution flow)
├── EventCoordinator (Cross-system events)
├── PerformanceMonitor (Metrics & monitoring)
├── ErrorRecoveryManager (Error handling)
└── AdapterRegistry (Component adapters)
    ├── AgentAdapter
    ├── ContractAdapter
    ├── TCodeAdapter
    └── ResultAdapter
```

### Event Flow

```
Pipeline Start
    ↓
Clarification → Event: STAGE_START
    ↓
Decomposition → Event: TASK_CREATED
    ↓
Mapping → Event: TASK_MAPPED
    ↓
Validation → Event: TASK_VALIDATED
    ↓
Execution → Event: TASK_EXECUTED
    ↓
Aggregation → Event: TASK_COMPLETED
    ↓
Reporting → Event: PIPELINE_COMPLETE
```

## Performance

### Benchmarks

- Pipeline initialization: < 10ms
- Stage transition: < 5ms
- Event propagation: < 2ms
- Metric recording: < 1ms
- Error recovery: < 100ms

### Optimization Tips

1. **Concurrency Control** - Adjust `maxConcurrency` based on system resources
2. **Batch Processing** - Use `executeParallel` with appropriate batch sizes
3. **Circuit Breakers** - Enable for external service calls
4. **Caching** - Leverage built-in LRU cache for repeated operations
5. **Event Filtering** - Use specific patterns to reduce event processing overhead

## Testing

```bash
# Run all tests
npm test

# Run integration tests
npm run test:integration

# Run end-to-end tests
npm run test:e2e

# Coverage report
npm run test:coverage
```

## Configuration

### Environment Variables

```bash
# Performance
BMAD_MAX_CONCURRENCY=10
BMAD_TIMEOUT=300000
BMAD_CACHE_SIZE=100

# Monitoring
BMAD_ENABLE_METRICS=true
BMAD_SAMPLE_INTERVAL=5000
BMAD_RETENTION_PERIOD=3600000

# Error Recovery
BMAD_ENABLE_CIRCUIT_BREAKER=true
BMAD_AUTO_RECOVER=true
BMAD_RETRY_ATTEMPTS=3
BMAD_RETRY_DELAY=1000
```

## API Reference

### BMadIntegration

Main orchestrator class for the B-MAD pipeline.

#### Methods

- `executeFullPipeline(prompt: string, options?: ExecutionOptions): Promise<ExecutionResult>`
- `setComponents(components: ComponentSet): void`
- `registerAgent(agent: IAgent): void`
- `getExecutionStatus(executionId: string): ExecutionContext | undefined`
- `getExecutionHistory(limit?: number): ExecutionResult[]`
- `clearCache(): void`
- `shutdown(): Promise<void>`

### PipelineExecutor

Handles pipeline execution flow and stage management.

#### Methods

- `executeStage<T, R>(stage: PipelineStage, handler: Handler<T, R>, input: T): Promise<R>`
- `executeParallel<T, R>(tasks: T[], handler: Handler<T, R>, options?: ParallelOptions): Promise<R[]>`
- `executeBranch<T>(condition: Condition, trueBranch: Branch<T>, falseBranch?: Branch<T>): Promise<T>`
- `executeWithRollback<T>(execute: Execute<T>, rollback: Rollback): Promise<T>`
- `createPipeline<T>(): PipelineBuilder<T>`
- `cancel(): void`

### EventCoordinator

Manages cross-system event communication.

#### Methods

- `publish(type: EventType, source: string, data: any, priority?: EventPriority): void`
- `subscribe(pattern: Pattern, handler: EventHandler, options?: SubscribeOptions): string`
- `unsubscribe(handlerId: string): boolean`
- `waitFor(pattern: Pattern, timeout?: number): Promise<SystemEvent>`
- `getEventHistory(filter?: EventFilter): SystemEvent[]`

### PerformanceMonitor

Tracks and reports system performance metrics.

#### Methods

- `startTimer(name: string): StopFunction`
- `incrementCounter(name: string, value?: number): void`
- `setGauge(name: string, value: number): void`
- `recordHistogram(name: string, value: number): void`
- `takeSnapshot(): PerformanceSnapshot`
- `getMetricStats(name: string): MetricStats | undefined`
- `exportPrometheus(): string`

### ErrorRecoveryManager

Handles errors and provides recovery mechanisms.

#### Methods

- `handleError(error: Error, context: ErrorContext): Promise<RecoveryResult>`
- `registerRollback(rollback: RollbackFunction): void`
- `registerRecoveryHandler(strategy: RecoveryStrategy, action: RecoveryAction): void`
- `getErrorStats(): ErrorStatistics`
- `clearHistory(): void`
- `resetCircuitBreakers(): void`

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for development guidelines.

## License

MIT License - see [LICENSE](../../LICENSE) for details.
