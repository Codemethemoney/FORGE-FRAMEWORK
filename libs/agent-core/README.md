# 🤖 FORGE Agent Core Framework

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/forge-framework/agent-core)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue.svg)](https://www.typescriptlang.org/)
[![Coverage](https://img.shields.io/badge/coverage-95%25+-brightgreen.svg)](./coverage)
[![Quality](https://img.shields.io/badge/quality-98%25+-brightgreen.svg)](./docs/quality.md)

## Overview

The FORGE Agent Core Framework is a powerful, extensible system for building autonomous agents that can orchestrate complex tasks, generate code, run tests, and perform audits. Built with TypeScript and designed for production use, it provides a robust foundation for creating intelligent, self-managing systems.

## ✨ Features

- 🎯 **Built-in Agents**: Orchestrator, Developer, Test, and Audit agents ready to use
- 🔧 **Extensible Architecture**: Create custom agents for your specific needs
- 📡 **Inter-Agent Communication**: Robust messaging system with priority queues
- 💾 **Memory Management**: LRU cache with automatic eviction
- 🔄 **Fault Tolerance**: Circuit breakers and retry mechanisms
- 📊 **Observability**: Comprehensive telemetry and metrics
- 🚀 **Performance**: Optimized for high throughput and low latency
- 🔒 **Type Safety**: 100% TypeScript with strict mode

## 📦 Installation

```bash
npm install @forge/agent-core
# or
yarn add @forge/agent-core
# or
pnpm add @forge/agent-core
```

## 🚀 Quick Start

### Basic Usage

```typescript
import {
  initializeFramework,
  agentRegistry,
  OrchestratorAgent,
  DeveloperAgent,
  TestAgent,
  AuditAgent,
} from '@forge/agent-core';

// Initialize the framework
await initializeFramework();

// Create and register built-in agents
const orchestrator = new OrchestratorAgent();
const developer = new DeveloperAgent();
const testAgent = new TestAgent();
const auditAgent = new AuditAgent();

await agentRegistry.register(orchestrator);
await agentRegistry.register(developer);
await agentRegistry.register(testAgent);
await agentRegistry.register(auditAgent);

// Start all agents
await agentRegistry.startAll();

// Execute a task
const task = {
  id: 'task-001',
  type: 'code-generation',
  priority: Priority.HIGH,
  payload: {
    specification: 'Create a REST API endpoint for user management',
    language: 'typescript',
    framework: 'express',
    includeTests: true,
  },
  context: orchestrator.context,
  createdAt: Date.now(),
};

const result = await orchestrator.execute(task);
console.log('Task completed:', result);
```

### Creating Custom Agents

```typescript
import { CustomAgent, AgentTask, AgentResult } from '@forge/agent-core';

class DataProcessingAgent extends CustomAgent {
  constructor() {
    super({
      name: 'DataProcessingAgent',
      version: '1.0.0',
      capabilities: [
        {
          name: 'data-processing',
          version: '1.0.0',
          description: 'Process and transform data',
        },
      ],
    });
  }

  protected onCanHandle(task: AgentTask): boolean {
    return task.type === 'process-data';
  }

  protected async onPlan(task: AgentTask): Promise<AgentTask[]> {
    // Break down the task into subtasks
    return [
      { ...task, id: `${task.id}-validate`, type: 'validate-data' },
      { ...task, id: `${task.id}-transform`, type: 'transform-data' },
      { ...task, id: `${task.id}-store`, type: 'store-data' },
    ];
  }

  protected async onExecute(task: AgentTask): Promise<AgentResult> {
    const data = task.payload;
    
    // Process the data
    const processed = await this.processData(data);
    
    return {
      taskId: task.id,
      success: true,
      data: processed,
      duration: Date.now() - task.createdAt,
    };
  }

  protected async onValidate(result: AgentResult): Promise<boolean> {
    // Validate the result
    return result.success && result.data !== undefined;
  }

  private async processData(data: any): Promise<any> {
    // Your data processing logic here
    return { ...data, processed: true };
  }
}

// Register and use the custom agent
const dataAgent = new DataProcessingAgent();
await dataAgent.initialize(dataAgent.context);
await agentRegistry.register(dataAgent);
```

## 🏗️ Architecture

### Core Components

#### 1. **Base Agent**
The foundation for all agents, providing lifecycle management, task execution, and communication capabilities.

```typescript
abstract class BaseAgent extends EventEmitter implements IAgent {
  // Lifecycle hooks
  protected abstract onInitialize(context: AgentContext): Promise<void>;
  protected abstract onStart(): Promise<void>;
  protected abstract onShutdown(): Promise<void>;
  
  // Task execution
  protected abstract onCanHandle(task: AgentTask): boolean;
  protected abstract onPlan(task: AgentTask): Promise<AgentTask[]>;
  protected abstract onExecute(task: AgentTask): Promise<AgentResult>;
  protected abstract onValidate(result: AgentResult): Promise<boolean>;
}
```

#### 2. **Agent Registry**
Manages agent lifecycle and discovery.

```typescript
const registry = agentRegistry;

// Register agents
await registry.register(agent);

// Discover agents
const developers = registry.getByRole(AgentRole.DEVELOPER);
const available = registry.getAvailable(AgentRole.TEST);

// Manage agents
await registry.startAll();
await registry.stopAll();
```

#### 3. **Message Broker**
Handles inter-agent communication with priority queuing.

```typescript
import { messageBroker } from '@forge/agent-core';

// Subscribe to messages
messageBroker.subscribe(agentId, async (message) => {
  console.log('Received:', message);
});

// Send messages
await messageBroker.send({
  from: 'agent-1',
  to: 'agent-2',
  type: MessageType.REQUEST,
  priority: Priority.HIGH,
  payload: { action: 'process' },
});

// Request-Response pattern
const response = await messageBroker.request({
  from: 'agent-1',
  to: 'agent-2',
  type: MessageType.REQUEST,
  payload: { query: 'status' },
}, 5000); // 5 second timeout
```

#### 4. **Memory Manager**
LRU cache with automatic eviction for agent memory management.

```typescript
// Built into every agent
agent.saveMemory('key', { data: 'value' });
const data = agent.getMemory('key');
agent.clearMemory();
```

## 📊 Built-in Agents

### Orchestrator Agent
Coordinates task execution across multiple agents.

**Capabilities:**
- Task decomposition
- Dependency resolution
- Execution planning
- Progress monitoring
- Error handling

### Developer Agent
Generates code based on specifications.

**Capabilities:**
- Code generation
- Multi-language support
- Context window management (4K, 8K, 16K, 32K)
- Template-based synthesis
- Code refactoring

### Test Agent
Generates and executes tests.

**Capabilities:**
- Unit test generation
- Integration test generation
- Mutation testing (80%+ mutation score)
- Coverage analysis
- Property-based testing

### Audit Agent
Performs compliance and quality checks.

**Capabilities:**
- Security scanning
- License compliance (SPDX)
- Code quality metrics
- Vulnerability detection
- Best practices enforcement

## 🔧 Configuration

```typescript
const config: AgentConfig = {
  name: 'MyAgent',
  role: AgentRole.CUSTOM,
  version: '1.0.0',
  maxConcurrency: 10,
  timeout: 30000,
  retryPolicy: {
    maxAttempts: 3,
    backoffMultiplier: 2,
    initialDelay: 1000,
    maxDelay: 30000,
  },
  memoryLimit: 100 * 1024 * 1024, // 100MB
  cpuLimit: 1,
  telemetryEnabled: true,
  healthCheckInterval: 30000,
};
```

## 📈 Performance

### Benchmarks

| Operation | Latency (p99) | Throughput |
|-----------|--------------|------------|
| Task Execution | < 100ms | 1000/sec |
| Message Send | < 5ms | 10000/sec |
| Memory Access | < 1ms | 100000/sec |
| Agent Discovery | < 10ms | 5000/sec |

### Resource Usage

| Component | Memory | CPU |
|-----------|--------|-----|
| Base Agent | ~10MB | <1% |
| Orchestrator | ~50MB | 2-5% |
| Developer | ~100MB | 5-10% |
| Test Agent | ~50MB | 5-10% |
| Audit Agent | ~30MB | 2-5% |

## 🧪 Testing

```bash
# Run tests
pnpm test

# Watch mode
pnpm test:watch

# Coverage report
pnpm test --coverage

# UI mode
pnpm test:ui
```

### Test Coverage

- **Unit Tests**: 95%+ coverage
- **Integration Tests**: Full agent interaction testing
- **Performance Tests**: Latency and throughput validation
- **Memory Tests**: Leak detection and limits

## 🔒 Security

- **No hardcoded secrets**: Environment variables only
- **Input validation**: All inputs sanitized
- **Rate limiting**: Built-in circuit breakers
- **Secure communication**: Message validation and TTL
- **Audit logging**: Comprehensive telemetry

## 📚 Examples

### Example 1: Database Migration Agent

```typescript
import { DatabaseMigrationAgent } from '@forge/agent-core/examples';

const migrationAgent = new DatabaseMigrationAgent();
await migrationAgent.initialize(migrationAgent.context);

// Register migrations
migrationAgent.registerMigration('001-create-users', async () => {
  // Migration logic
});

// Execute migrations
const result = await migrationAgent.execute({
  type: 'migrate',
  // ... task details
});
```

### Example 2: API Integration Agent

```typescript
import { APIIntegrationAgent } from '@forge/agent-core/examples';

const apiAgent = new APIIntegrationAgent();
await apiAgent.initialize(apiAgent.context);

// Make API calls
const result = await apiAgent.execute({
  type: 'api-call',
  payload: {
    service: 'github',
    method: 'GET',
    endpoint: '/repos/owner/repo',
  },
});
```

### Example 3: Performance Monitoring Agent

```typescript
import { PerformanceMonitoringAgent } from '@forge/agent-core/examples';

const perfAgent = new PerformanceMonitoringAgent();
await perfAgent.initialize(perfAgent.context);

// Monitor performance
const metrics = await perfAgent.execute({
  type: 'analyze-performance',
});
```

## 🛠️ Development

```bash
# Clone repository
git clone https://github.com/forge-framework/agent-core.git

# Install dependencies
pnpm install

# Build
pnpm build

# Development mode
pnpm dev

# Lint
pnpm lint

# Format
pnpm format
```

## 📖 API Reference

See the [full API documentation](./docs/api.md) for detailed information on all classes, interfaces, and methods.

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Built as part of the FORGE Framework ecosystem
- Inspired by modern agent architectures
- Community contributions and feedback

## 📞 Support

- 📧 Email: support@forge-framework.dev
- 💬 Discord: [Join our community](https://discord.gg/forge-framework)
- 📚 Documentation: [docs.forge-framework.dev](https://docs.forge-framework.dev)
- 🐛 Issues: [GitHub Issues](https://github.com/forge-framework/agent-core/issues)

## 🚦 Status

- ✅ **Production Ready**: v1.0.0
- ✅ **Test Coverage**: 95%+
- ✅ **Documentation**: Complete
- ✅ **Performance**: Optimized
- ✅ **Security**: Audited

---

Built with ❤️ by the FORGE Framework Team