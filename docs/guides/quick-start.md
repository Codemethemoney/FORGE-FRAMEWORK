# Quick Start Guide

Get up and running with the FORGE Framework in 5 minutes!

## Prerequisites

Before you begin, ensure you have:
- Node.js 18+ installed
- pnpm 8+ installed
- Git installed
- A code editor (VS Code recommended)

## Installation

1. **Clone the repository:**
```bash
git clone https://github.com/your-org/forge-framework.git
cd forge-framework
```

2. **Install dependencies:**
```bash
pnpm install
```

3. **Build the project:**
```bash
pnpm build
```

4. **Run tests to verify installation:**
```bash
pnpm test
```

## Your First Agent

Create a simple agent that processes tasks:

```typescript
import { BaseAgent, AgentRole, AgentTask } from '@forge/agent-core';

export class MyFirstAgent extends BaseAgent {
  constructor() {
    super(AgentRole.CUSTOM);
  }

  async plan(task: AgentTask) {
    // Decompose the task into subtasks
    return [
      {
        id: `${task.id}-1`,
        type: 'analyze',
        priority: 1,
        dependencies: [],
        input: task.input
      },
      {
        id: `${task.id}-2`,
        type: 'process',
        priority: 2,
        dependencies: [`${task.id}-1`],
        input: {}
      }
    ];
  }

  async execute(task: AgentTask) {
    // Process the task
    console.log(`Executing task: ${task.id}`);
    
    return {
      taskId: task.id,
      status: 'completed',
      output: {
        result: 'Task completed successfully'
      }
    };
  }
}
```

## Running Your Agent

```typescript
import { MyFirstAgent } from './my-first-agent';

async function main() {
  const agent = new MyFirstAgent();
  
  await agent.initialize({
    sessionId: 'demo',
    projectId: 'quickstart'
  });

  const task = {
    id: 'task-001',
    type: 'demo',
    priority: 1,
    dependencies: [],
    input: {
      message: 'Hello, FORGE!'
    }
  };

  // Plan the task
  const subtasks = await agent.plan(task);
  console.log('Planned subtasks:', subtasks);

  // Execute the task
  const result = await agent.execute(task);
  console.log('Execution result:', result);
}

main().catch(console.error);
```

## Next Steps

Now that you have a basic agent running, explore:

1. **[Agent Framework Guide](./agent-framework.md)** - Deep dive into agent capabilities
2. **[T-Code System](./tcode-system.md)** - Learn about content-addressable storage
3. **[US-A Contracts](./usa-contracts.md)** - Define precise acceptance criteria
4. **[Testing Strategies](./testing-strategies.md)** - Write tests for your agents

## Common Patterns

### Task Decomposition
```typescript
async plan(task: AgentTask) {
  const subtasks = [];
  
  // Analyze the task complexity
  const complexity = this.assessComplexity(task);
  
  if (complexity > THRESHOLD) {
    // Break into smaller tasks
    subtasks.push(...this.decompose(task));
  } else {
    // Single execution task
    subtasks.push(task);
  }
  
  return subtasks;
}
```

### Error Handling
```typescript
async execute(task: AgentTask) {
  try {
    const result = await this.processTask(task);
    return this.createSuccessResult(task.id, result);
  } catch (error) {
    this.emit('error', { task, error });
    return this.createFailureResult(task.id, error);
  }
}
```

## Troubleshooting

### Common Issues

**Issue:** Dependencies not installing
```bash
# Clear cache and reinstall
pnpm store prune
pnpm install --force
```

**Issue:** Build failures
```bash
# Clean build artifacts
pnpm clean
pnpm build
```

**Issue:** Test failures
```bash
# Run tests with verbose output
pnpm test -- --verbose
```

## Resources

- [API Documentation](/api-reference/index.md)
- [Example Projects](https://github.com/your-org/forge-examples)
- [Community Forum](https://forum.forge-framework.dev)
- [Discord Server](https://discord.gg/forge-framework)

## Getting Help

If you encounter issues:

1. Check the [FAQ](./faq.md)
2. Search [existing issues](https://github.com/your-org/forge-framework/issues)
3. Ask in our [Discord server](https://discord.gg/forge-framework)
4. Open a [new issue](https://github.com/your-org/forge-framework/issues/new)

---

**Ready to build something amazing?** 🚀 Continue to the [Agent Framework Guide](./agent-framework.md) →
