# 📡 Agent Communication System

> High-performance, fault-tolerant inter-agent messaging infrastructure for the FORGE Framework

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)
[![Test Coverage](https://img.shields.io/badge/Coverage-95%25-green.svg)](./coverage)
[![Performance](https://img.shields.io/badge/Throughput-10K%20msg%2Fs-brightgreen.svg)](./benchmarks)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

## 🎯 Overview

The Agent Communication System provides a robust, scalable messaging infrastructure for inter-agent communication within the FORGE Framework. Built with enterprise-grade reliability, it supports multiple communication patterns, guarantees message delivery, and provides comprehensive monitoring and fault tolerance.

## ✨ Features

### Core Capabilities
- **🚀 High Performance**: 10,000+ messages/second throughput
- **⚡ Low Latency**: Sub-5ms message delivery (local)
- **🔄 Multiple Patterns**: Request-Response, Pub-Sub, Pipeline, Broadcast
- **🛡️ Fault Tolerance**: Circuit breakers, retry logic, dead letter queues
- **📊 Real-time Monitoring**: Comprehensive metrics and health checks
- **🔐 Security**: Message signing, encryption support
- **🎯 Smart Routing**: Multiple routing strategies with load balancing
- **💾 Message Persistence**: Optional message persistence and recovery

### Communication Patterns

#### Request-Response
Synchronous communication with timeout and retry support
```typescript
const response = await system.requestResponse.request(
  AgentType.ORCHESTRATOR,
  AgentType.DEVELOPER,
  { action: 'generateCode', spec: {...} },
  { timeout: 5000, priority: Priority.HIGH }
);
```

#### Pub-Sub
Topic-based asynchronous messaging with wildcards
```typescript
const subscription = system.pubSub.subscribe(
  'events/code/*',
  AgentType.TEST,
  async (message) => {
    console.log('Received:', message.payload);
  }
);

await system.pubSub.publish(
  'events/code/generated',
  AgentType.DEVELOPER,
  { code: '...' }
);
```

#### Pipeline
Sequential message processing through agent chain
```typescript
await system.pipeline.create([
  AgentType.DEVELOPER,
  AgentType.TEST,
  AgentType.AUDIT
]).process(message);
```

#### Broadcast
Send messages to all agents simultaneously
```typescript
await system.pubSub.broadcast(
  AgentType.ORCHESTRATOR,
  { announcement: 'System update' }
);
```

## 🚀 Quick Start

### Installation

```bash
npm install @forge/agent-communication
```

### Basic Usage

```typescript
import { createCommunicationSystem, AgentType, Priority } from '@forge/agent-communication';

// Create communication system
const system = await createCommunicationSystem({
  enableRequestResponse: true,
  enablePubSub: true,
  autoStart: true,
  busConfig: {
    transport: { type: 'IN_MEMORY' },
    router: { strategy: 'round-robin' },
    monitoring: { enabled: true }
  }
});

// Send a message
await system.bus.send({
  from: AgentType.ORCHESTRATOR,
  to: AgentType.DEVELOPER,
  type: MessageType.REQUEST,
  priority: Priority.HIGH,
  payload: { task: 'Generate component' }
});

// Subscribe to messages
system.bus.subscribe('requests', async (message) => {
  console.log('Received:', message);
});

// Check health
const health = await system.bus.getHealth();
console.log('System health:', health.status);

// Clean shutdown
await system.stop();
```

## 🏗️ Architecture

### System Components

```
┌─────────────────────────────────────────────────────────┐
│                  Communication System                    │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌──────────┐   ┌──────────┐   ┌──────────┐          │
│  │ Message  │   │  Router  │   │  Queue   │          │
│  │   Bus    │───│          │───│ Manager  │          │
│  └──────────┘   └──────────┘   └──────────┘          │
│        │              │              │                 │
│  ┌──────────┐   ┌──────────┐   ┌──────────┐          │
│  │Transport │   │  Serial- │   │ Circuit  │          │
│  │  Layer   │───│   izer   │───│ Breaker  │          │
│  └──────────┘   └──────────┘   └──────────┘          │
│        │              │              │                 │
│  ┌──────────┐   ┌──────────┐   ┌──────────┐          │
│  │ Metrics  │   │ Request/ │   │  Pub/Sub │          │
│  │Collector │   │ Response │   │  Pattern │          │
│  └──────────┘   └──────────┘   └──────────┘          │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Message Flow

1. **Message Creation**: Agent creates message with payload and metadata
2. **Serialization**: Message serialized (JSON/MessagePack)
3. **Routing**: Router determines destination based on strategy
4. **Queueing**: Message queued by priority
5. **Transport**: Message sent via configured transport
6. **Delivery**: Message delivered to recipient(s)
7. **Acknowledgment**: Delivery confirmed or retried

## 📋 API Reference

### Core Types

```typescript
interface AgentMessage<T = any> {
  id: string;
  from: AgentType;
  to: AgentType | AgentType[];
  type: MessageType;
  priority: Priority;
  payload: T;
  context: Context;
  timestamp: number;
  ttl?: number;
  headers?: Record<string, string>;
}

enum AgentType {
  ORCHESTRATOR, DEVELOPER, TEST, AUDIT, 
  MEMORY, PROVENANCE, SECURITY, PERFORMANCE
}

enum MessageType {
  REQUEST, RESPONSE, EVENT, COMMAND,
  QUERY, NOTIFICATION, BROADCAST
}

enum Priority {
  CRITICAL = 0, HIGH = 1, MEDIUM = 2, LOW = 3, IDLE = 4
}
```

### Configuration

```typescript
interface MessageBusConfig {
  transport: {
    type: TransportType;
    serialization?: 'json' | 'msgpack' | 'protobuf';
    compression?: CompressionConfig;
  };
  router?: RouterConfig;
  queue?: QueueConfig;
  monitoring?: MonitoringConfig;
}

interface RouterConfig {
  strategy: 'round-robin' | 'least-loaded' | 'random' | 
            'weighted' | 'consistent-hash';
  loadBalancing?: LoadBalancingConfig;
  circuitBreaker?: CircuitBreakerConfig;
  rateLimiting?: RateLimitingConfig;
}
```

## 🎯 Advanced Usage

### Custom Message Handlers

```typescript
// Type-safe message handler
system.requestResponse.onRequest<TaskRequest, TaskResponse>(
  AgentType.DEVELOPER,
  async (request, message) => {
    // Process request
    const result = await processTask(request);
    
    // Return response
    return {
      success: true,
      result,
      processedBy: AgentType.DEVELOPER,
      timestamp: Date.now()
    };
  }
);
```

### Retry Configuration

```typescript
await system.requestResponse.request(
  from, to, payload,
  {
    timeout: 5000,
    retry: {
      attempts: 3,
      backoff: 'exponential',
      delay: 1000
    }
  }
);
```

### Message Filtering

```typescript
system.pubSub.subscribe(
  'events/*',
  AgentType.AUDIT,
  handler,
  {
    filter: (msg) => msg.priority <= Priority.HIGH,
    transform: (msg) => ({ ...msg, audited: true }),
    deadLetter: {
      enabled: true,
      maxRetries: 3,
      queue: 'dlq/audit'
    }
  }
);
```

### Circuit Breaker Configuration

```typescript
const system = await createCommunicationSystem({
  busConfig: {
    router: {
      circuitBreaker: {
        enabled: true,
        threshold: 5,         // Failures before opening
        timeout: 60000,       // Time in open state
        resetTimeout: 30000   // Time before retry
      }
    }
  }
});
```

## 📊 Performance Metrics

### Throughput Benchmarks

| Message Size | Local (msg/s) | IPC (msg/s) | WebSocket (msg/s) |
|-------------|---------------|-------------|-------------------|
| 1 KB        | 15,000        | 8,000       | 5,000            |
| 10 KB       | 12,000        | 6,000       | 3,000            |
| 100 KB      | 8,000         | 3,000       | 1,500            |

### Latency Percentiles

| Percentile | Local (ms) | IPC (ms) | WebSocket (ms) |
|------------|------------|----------|----------------|
| P50        | 0.5        | 2        | 5              |
| P95        | 2          | 5        | 15             |
| P99        | 5          | 10       | 30             |

## 🔍 Monitoring

### Real-time Metrics

```typescript
const metrics = system.bus.getMetrics();
console.log({
  throughput: metrics.throughput,        // msg/sec
  avgLatency: metrics.avgLatency,        // ms
  p99Latency: metrics.p99Latency,       // ms
  errorRate: metrics.errorRate,          // %
  queueSizes: metrics.queueSizes,
  activeConnections: metrics.activeConnections
});
```

### Health Checks

```typescript
const health = await system.bus.getHealth();
if (health.status !== 'healthy') {
  console.warn('System degraded:', health.errors);
}
```

### Event Monitoring

```typescript
system.bus.on('message.failed', (event) => {
  logger.error('Message failed:', event);
});

system.bus.on('circuit.breaker.open', (event) => {
  alert('Circuit breaker opened!', event);
});

system.bus.on('anomaly', (anomaly) => {
  if (anomaly.type === 'high-latency') {
    // Handle high latency
  }
});
```

## 🛠️ Troubleshooting

### Common Issues

#### High Latency
- Check queue sizes: `metrics.queueSizes`
- Verify circuit breaker state
- Review routing strategy
- Check for message serialization overhead

#### Message Loss
- Enable message persistence
- Configure dead letter queues
- Increase retry attempts
- Check transport connectivity

#### Memory Issues
- Monitor queue sizes
- Implement message TTL
- Clear old subscriptions
- Use streaming for large payloads

### Debug Mode

```typescript
const system = await createCommunicationSystem({
  busConfig: {
    monitoring: {
      enabled: true,
      tracingEnabled: true,  // Enable detailed tracing
      metricsInterval: 1000   // More frequent metrics
    }
  }
});

// Enable debug logging
system.bus.on('*', (event, data) => {
  console.debug(`[${event}]`, data);
});
```

## 🧪 Testing

### Unit Tests

```bash
npm test                 # Run all tests
npm run test:unit       # Unit tests only
npm run test:integration # Integration tests
npm run test:coverage   # Coverage report
```

### Performance Tests

```bash
npm run test:performance  # Run benchmarks
npm run test:load        # Load testing
npm run test:stress      # Stress testing
```

### Example Test

```typescript
describe('Message Delivery', () => {
  it('should deliver messages with correct priority', async () => {
    const received: Priority[] = [];
    
    system.bus.subscribe('test', async (msg) => {
      received.push(msg.priority);
    });
    
    await system.bus.send({ 
      priority: Priority.LOW, 
      ...baseMessage 
    });
    
    await system.bus.send({ 
      priority: Priority.CRITICAL, 
      ...baseMessage 
    });
    
    expect(received[0]).toBe(Priority.CRITICAL);
  });
});
```

## 🚀 Deployment

### Production Configuration

```typescript
const productionConfig = {
  busConfig: {
    transport: {
      type: TransportType.REDIS,
      connection: {
        host: process.env.REDIS_HOST,
        port: 6379,
        secure: true
      }
    },
    queue: {
      maxSize: 100000,
      persistent: true
    },
    monitoring: {
      enabled: true,
      metricsInterval: 10000
    }
  }
};
```

### Scaling Considerations

- **Horizontal Scaling**: Use Redis/Kafka transport
- **Vertical Scaling**: Increase queue sizes and worker threads
- **Partitioning**: Shard by agent type or message type
- **Caching**: Enable message caching for frequent patterns

## 📚 Examples

### Multi-Agent Workflow

```typescript
// Orchestrator initiates workflow
await system.requestResponse.request(
  AgentType.ORCHESTRATOR,
  AgentType.DEVELOPER,
  { task: 'generateComponent', spec: componentSpec }
);

// Developer publishes completion event
await system.pubSub.publish(
  'workflow/component/generated',
  AgentType.DEVELOPER,
  { componentId: '123', code: '...' }
);

// Test agent subscribes to events
system.pubSub.subscribe(
  'workflow/component/generated',
  AgentType.TEST,
  async (message) => {
    const testResults = await runTests(message.payload);
    
    await system.pubSub.publish(
      'workflow/component/tested',
      AgentType.TEST,
      testResults
    );
  }
);
```

### Error Handling

```typescript
system.requestResponse.onRequest(
  AgentType.DEVELOPER,
  async (request) => {
    try {
      return await processRequest(request);
    } catch (error) {
      // Error automatically sent back
      throw new Error(`Processing failed: ${error.message}`);
    }
  }
);
```

## 🤝 Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development guidelines.

## 📄 License

MIT © FORGE Framework Team

## 🔗 Links

- [Documentation](https://forge-framework.dev/docs/communication)
- [API Reference](https://forge-framework.dev/api/communication)
- [Examples](./examples)
- [Benchmarks](./benchmarks)
- [Changelog](./CHANGELOG.md)
