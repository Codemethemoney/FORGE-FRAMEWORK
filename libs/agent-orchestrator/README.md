# @forge/agent-orchestrator

Advanced agent orchestration and task coordination system for the FORGE Framework.

## Overview

The Agent Orchestrator provides a sophisticated system for managing complex multi-agent workflows with automatic task decomposition, intelligent planning, resource allocation, and fault tolerance. It implements the B-Mad (Break-Make-Assemble-Deliver) methodology for breaking down complex tasks into manageable subtasks.

## Features

### Core Capabilities

- **B-Mad Task Decomposition**: Automatically breaks complex tasks into subtasks using multiple strategies
- **Intelligent Execution Planning**: Creates optimized execution plans using various algorithms (Critical Path, Genetic, etc.)
- **Dynamic Resource Allocation**: Efficiently allocates resources across agents with multiple strategies
- **Agent Coordination**: Manages agent communication and collaboration using various protocols
- **Progress Monitoring**: Real-time monitoring with metrics, alerts, and dashboards
- **Fault Tolerance & Recovery**: Automatic recovery with checkpoints, rollback, and circuit breakers

### Decomposition Strategies

- **B-Mad**: Break-Make-Assemble-Deliver methodology
- **Hierarchical**: Top-down task breakdown
- **Functional**: Function-based decomposition
- **Temporal**: Time-based task sequencing
- **Data Flow**: Data dependency-based decomposition
- **Hybrid**: Combination of multiple strategies

### Planning Algorithms

- **Critical Path Method (CPM)**: Identifies critical tasks and optimal scheduling
- **Shortest Job First (SJF)**: Prioritizes shorter tasks
- **Round Robin**: Equal time distribution
- **Priority-Based**: Task priority scheduling
- **Genetic Algorithm**: Evolutionary optimization
- **Adaptive**: Dynamic strategy selection

### Resource Allocation Strategies

- **Best Fit**: Minimizes resource waste
- **Worst Fit**: Maximizes remaining resources
- **First Fit**: Quick allocation
- **Round Robin**: Fair distribution
- **Weighted**: Capacity-based allocation
- **Priority**: Priority-based allocation
- **Binpack**: Maximum utilization

### Coordination Protocols

- **Centralized**: Single coordinator control
- **Decentralized**: Peer-to-peer coordination
- **Hierarchical**: Layered control structure
- **Contract Net**: Market-based task allocation
- **Blackboard**: Shared knowledge space
- **Consensus-Based**: Democratic decision making

### Recovery Mechanisms

- **Retry with Backoff**: Exponential, linear, or Fibonacci backoff
- **Circuit Breaker**: Prevents cascading failures
- **Bulkhead Isolation**: Resource isolation
- **Checkpoint/Restore**: State persistence and recovery
- **Rollback**: Return to previous state
- **Compensation**: Undo operations
- **Saga Pattern**: Long-running transaction management
- **Graceful Degradation**: Reduced functionality mode

## Installation

```bash
npm install @forge/agent-orchestrator
```

## Usage

### Basic Setup

```typescript
import { AgentOrchestrator } from '@forge/agent-orchestrator';
import { Agent } from '@forge/agent-core';
import { Task } from '@forge/agent-tasks';

// Create orchestrator with configuration
const orchestrator = new AgentOrchestrator({
  maxConcurrentTasks: 50,
  taskTimeout: 300000, // 5 minutes
  enableAutoRecovery: true,
  enableMetrics: true,
  decomposer: {
    strategy: 'bmad',
    maxDepth: 5,
    parallelThreshold: 3,
  },
  planner: {
    algorithm: 'critical-path',
    enableOptimization: true,
  },
  allocator: {
    strategy: 'best-fit',
    enablePreemption: false,
  },
  coordinator: {
    protocol: 'centralized',
    enableConsensus: false,
  },
  monitor: {
    interval: 5000,
    realTime: true,
    enableAnomalyDetection: true,
  },
  recovery: {
    autoRecover: true,
    checkpointInterval: 60000,
    enableRollback: true,
  },
});

// Start the orchestrator
await orchestrator.start();
```

### Registering Agents

```typescript
// Create and register agents
const developerAgent = new Agent({
  id: 'dev-1',
  type: 'developer',
  name: 'Developer Agent',
  capabilities: ['code', 'test', 'review'],
});

const testAgent = new Agent({
  id: 'test-1',
  type: 'tester',
  name: 'Test Agent',
  capabilities: ['unit-test', 'integration-test'],
});

await orchestrator.registerAgent(developerAgent);
await orchestrator.registerAgent(testAgent);
```

### Executing Tasks

```typescript
// Create a complex task
const task: Task = {
  id: 'task-001',
  name: 'Build Feature X',
  type: 'development',
  priority: 'high',
  context: {
    requirements: ['REQ-001', 'REQ-002'],
    dependencies: ['lib-auth', 'lib-data'],
  },
  metadata: {
    estimatedDuration: 7200000, // 2 hours
    complexity: 8,
  },
};

// Execute task (will be automatically decomposed and planned)
await orchestrator.executeTask(task);

// Execute multiple tasks
const tasks = [task1, task2, task3];
await orchestrator.executeTasks(tasks);
```

### Monitoring Progress

```typescript
// Get real-time progress report
const progress = orchestrator.getProgressReport();
console.log(`Overall Progress: ${progress.overallProgress}%`);
console.log(`Active Tasks: ${progress.activeTasks.length}`);
console.log(`Completed: ${progress.completedTasks}`);
console.log(`Failed: ${progress.failedTasks}`);

// Monitor specific metrics
orchestrator.on('task:completed', (task) => {
  console.log(`Task ${task.id} completed`);
});

orchestrator.on('alert', (alert) => {
  console.log(`Alert: ${alert.severity} - ${alert.message}`);
});
```

### Checkpoint and Recovery

```typescript
// Create checkpoint for a task
await orchestrator.createCheckpoint('task-001');

// Rollback to checkpoint if needed
await orchestrator.rollbackTask('task-001', 'checkpoint-id');

// Manual recovery
orchestrator.on('task:failed', async (task, error) => {
  console.error(`Task ${task.id} failed:`, error);
  
  // Attempt manual recovery
  const result = await orchestrator.resolveConflict(
    task.id,
    'resource-conflict',
    { strategy: 'retry', parameters: { maxAttempts: 3 } }
  );
});
```

### Task Control

```typescript
// Pause a running task
await orchestrator.pauseTask('task-001');

// Resume a paused task
await orchestrator.resumeTask('task-001');

// Cancel a task
await orchestrator.cancelTask('task-001');
```

### Advanced Configuration

```typescript
// Configure with custom strategies
const orchestrator = new AgentOrchestrator({
  decomposer: {
    enableBreak: true,
    enableMake: true,
    enableAssemble: true,
    enableDeliver: true,
    maxDepth: 10,
    minTaskSize: 2,
    parallelThreshold: 5,
    optimizationPasses: 5,
  },
  planner: {
    algorithm: 'genetic',
    maxIterations: 2000,
    convergenceThreshold: 0.001,
    timeLimit: 10000,
    enableHeuristics: true,
    parallelOptimization: true,
  },
  allocator: {
    strategy: 'binpack',
    enablePreemption: true,
    enableOvercommit: true,
    overcommitRatio: 1.5,
    pools: [
      {
        id: 'gpu-pool',
        name: 'GPU Resources',
        capacity: { gpu: 4, memory: 32768 },
      },
      {
        id: 'cpu-pool',
        name: 'CPU Resources',
        capacity: { cpu: 16, memory: 65536 },
      },
    ],
  },
  coordinator: {
    protocol: 'consensus',
    consensusAlgorithm: 'raft',
    quorumSize: 3,
    heartbeatInterval: 3000,
    responseTimeout: 15000,
  },
  recovery: {
    strategies: [
      {
        type: 'circuit-breaker',
        priority: 1,
        options: {
          failureThreshold: 5,
          resetTimeout: 30000,
        },
      },
      {
        type: 'retry',
        priority: 2,
        options: {
          maxAttempts: 5,
          backoffType: 'exponential',
        },
      },
    ],
  },
});
```

### Custom Event Handling

```typescript
// Task lifecycle events
orchestrator.on('task:started', (task) => {
  console.log(`Task ${task.name} started`);
});

orchestrator.on('task:completed', (task) => {
  console.log(`Task ${task.name} completed`);
});

orchestrator.on('task:failed', (task, error) => {
  console.error(`Task ${task.name} failed:`, error);
});

// Agent events
orchestrator.on('agent:registered', (agentId) => {
  console.log(`Agent ${agentId} registered`);
});

orchestrator.on('agent:failed', (agentId) => {
  console.warn(`Agent ${agentId} failed`);
});

// Resource events
orchestrator.on('resources:exhausted', () => {
  console.error('Resource pool exhausted!');
});

// Recovery events
orchestrator.on('recovery:started', (task) => {
  console.log(`Recovery started for task ${task.id}`);
});

orchestrator.on('recovery:completed', (task) => {
  console.log(`Recovery completed for task ${task.id}`);
});
```

## Architecture

### Components

1. **Task Decomposer**: Breaks down complex tasks using B-Mad methodology
2. **Execution Planner**: Creates optimized execution plans
3. **Resource Allocator**: Manages resource distribution
4. **Agent Coordinator**: Handles agent communication and collaboration
5. **Progress Monitor**: Tracks execution and generates reports
6. **Recovery Manager**: Handles failures and recovery

### Task Flow

```
Task Input
    ↓
[Decomposition] → Break into subtasks
    ↓
[Planning] → Create execution plan
    ↓
[Allocation] → Allocate resources
    ↓
[Coordination] → Assign to agents
    ↓
[Execution] → Run tasks
    ↓
[Monitoring] → Track progress
    ↓
[Recovery] → Handle failures
    ↓
Task Output
```

## API Reference

### AgentOrchestrator

#### Constructor

```typescript
new AgentOrchestrator(config?: Partial<OrchestratorConfig>)
```

#### Methods

- `start(): Promise<void>` - Start the orchestrator
- `stop(): Promise<void>` - Stop the orchestrator
- `executeTask(task: Task): Promise<void>` - Execute a single task
- `executeTasks(tasks: Task[]): Promise<void>` - Execute multiple tasks
- `registerAgent(agent: Agent): Promise<void>` - Register an agent
- `unregisterAgent(agentId: string): Promise<void>` - Unregister an agent
- `getProgressReport(): ProgressReport` - Get current progress
- `createCheckpoint(taskId: string): Promise<void>` - Create task checkpoint
- `rollbackTask(taskId: string, checkpointId?: string): Promise<void>` - Rollback task
- `pauseTask(taskId: string): Promise<void>` - Pause a task
- `resumeTask(taskId: string): Promise<void>` - Resume a task
- `cancelTask(taskId: string): Promise<void>` - Cancel a task
- `getState(): OrchestratorState` - Get orchestrator state
- `getMetrics(): Record<string, any>` - Get system metrics

#### Events

- `orchestrator:initialized` - Orchestrator initialized
- `orchestrator:started` - Orchestrator started
- `orchestrator:stopped` - Orchestrator stopped
- `task:started` - Task execution started
- `task:completed` - Task completed successfully
- `task:failed` - Task execution failed
- `task:paused` - Task paused
- `task:resumed` - Task resumed
- `task:cancelled` - Task cancelled
- `agent:registered` - Agent registered
- `agent:unregistered` - Agent unregistered
- `agent:failed` - Agent failure detected
- `resources:exhausted` - Resource pool exhausted
- `alert` - System alert generated

## Best Practices

1. **Task Granularity**: Keep tasks at an appropriate level of granularity for efficient decomposition
2. **Resource Planning**: Configure resource pools based on expected workload
3. **Agent Capabilities**: Ensure agents have clearly defined capabilities
4. **Checkpoint Strategy**: Create checkpoints at critical stages for recovery
5. **Error Handling**: Implement proper error handling and recovery strategies
6. **Monitoring**: Use real-time monitoring for production systems
7. **Scaling**: Configure concurrent task limits based on system capacity

## Performance Considerations

- **Decomposition Depth**: Deeper decomposition increases planning time but improves parallelization
- **Planning Algorithm**: Critical Path is fastest, Genetic provides best optimization
- **Resource Allocation**: Best Fit minimizes waste, First Fit is fastest
- **Checkpoint Frequency**: Balance between recovery granularity and overhead
- **Monitoring Interval**: Lower intervals provide better visibility but increase overhead

## License

MIT

## Support

For issues and questions, please refer to the [GitHub repository](https://github.com/tcode/forge-framework/issues).
