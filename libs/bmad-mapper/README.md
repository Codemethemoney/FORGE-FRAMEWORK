# B-Mad Task-to-Contract Mapper

## Overview

The B-Mad Task-to-Contract Mapper is a sophisticated bidirectional mapping system that transforms clarified B-Mad tasks into US-A contracts and vice versa. It provides intelligent pattern-based template selection, constraint propagation, requirement traceability, and scope optimization.

## Features

### 🎯 Core Capabilities

- **Bidirectional Mapping**: Transform tasks to contracts and contracts back to tasks
- **Pattern-Based Templates**: Intelligent template selection based on task characteristics
- **Rule Engine**: Configurable mapping rules with dynamic weights
- **Requirement Extraction**: Automatic extraction of functional and non-functional requirements
- **Intent Formulation**: Smart intent generation from task descriptions
- **Scope Calculation**: Automatic scope boundary definition
- **Compliance Mapping**: Industry-specific compliance requirement mapping
- **Traceability Matrix**: Complete audit trail of all mappings
- **Performance Optimization**: Caching, batching, and concurrent processing
- **Machine Learning**: Learn from successful mappings to improve future transformations

### 🚀 Performance

- Task mapping: <50ms for simple tasks, <200ms for complex tasks
- Batch processing: Up to 50 tasks concurrently
- Cache hit rate: >90% for repeated mappings
- Memory efficient: <50MB overhead for 100+ mappings
- Confidence scoring: 0.1 to 0.99 scale

## Installation

```bash
npm install @forge/bmad-mapper
```

## Usage

### Basic Task-to-Contract Mapping

```typescript
import { TaskContractMapper } from '@forge/bmad-mapper';
import { BMadTask } from '@forge/bmad-core';

// Initialize mapper
const mapper = new TaskContractMapper({
  mode: 'adaptive',
  strategy: 'hybrid',
  cache: true,
  validateOutput: true,
  traceability: true,
  optimization: true
});

// Define a task
const task: BMadTask = {
  id: 'task-123',
  name: 'Implement user authentication',
  description: 'Add OAuth2 authentication with Google and GitHub',
  type: 'feature',
  complexity: 3,
  level: 0,
  dependencies: [],
  children: [],
  validation: {
    criteria: [
      {
        name: 'OAuth2 Flow',
        description: 'OAuth2 must be correctly implemented'
      }
    ]
  },
  status: 'pending',
  confidence: 0.8,
  metadata: {}
};

// Map to contract
const result = await mapper.mapTaskToContract(task);

if (result.success) {
  console.log('Contract generated:', result.contract);
  console.log('Confidence:', result.confidence);
  console.log('Traceability:', result.mappings);
}
```

### With Clarification

```typescript
import { ClarificationResult } from '@forge/bmad-clarifier';

// Use clarification for better mapping
const clarification: ClarificationResult = {
  originalPrompt: 'Add authentication',
  clarifiedPrompt: 'Implement OAuth2 authentication...',
  requirements: {
    functional: [
      'User can login with Google',
      'User can login with GitHub',
      'Session management with JWT'
    ],
    nonFunctional: [
      'Response time under 200ms',
      'Support 1000 concurrent users'
    ],
    constraints: [
      'Must use OAuth2 standard'
    ]
  },
  confidence: 0.9,
  ambiguityScore: 0.1,
  metadata: {}
};

const result = await mapper.mapTaskToContract(task, clarification);
```

### Reverse Mapping (Contract to Task)

```typescript
import { USAContract } from '@forge/usa-contracts';

const contract: USAContract = {
  id: 'contract-123',
  version: '1.0.0',
  intent: {
    primary: 'Implement OAuth2 Authentication',
    description: 'Add secure authentication'
  },
  scope: {
    boundaries: ['OAuth2 implementation', 'Provider integration'],
    inclusions: ['Google provider', 'GitHub provider'],
    exclusions: ['Other providers']
  },
  status: 'active',
  createdAt: Date.now(),
  updatedAt: Date.now()
};

const result = await mapper.mapContractToTask(contract);

if (result.success) {
  console.log('Task generated:', result.task);
}
```

### Batch Processing

```typescript
const tasks: BMadTask[] = [
  // ... multiple tasks
];

const clarifications = new Map<string, ClarificationResult>([
  ['task-1', clarification1],
  ['task-2', clarification2]
]);

const results = await mapper.batchMapTasks(tasks, clarifications);

console.log(`Processed ${results.length} tasks`);
console.log(`Success rate: ${results.filter(r => r.success).length / results.length * 100}%`);
```

## Configuration

### Mapper Configuration Options

```typescript
interface MapperConfig {
  mode: 'strict' | 'lenient' | 'adaptive';        // Mapping mode
  strategy: 'pattern_based' | 'similarity' | 'rule_based' | 'hybrid'; // Template strategy
  constraintStrategy: 'forward' | 'backward' | 'bidirectional'; // Constraint propagation
  maxDepth: number;          // Maximum recursion depth (default: 10)
  timeout: number;           // Timeout in milliseconds (default: 30000)
  retries: number;          // Number of retries on failure (default: 3)
  cache: boolean;           // Enable caching (default: true)
  validateOutput: boolean;  // Validate output (default: true)
  traceability: boolean;    // Enable traceability (default: true)
  optimization: boolean;    // Enable optimization (default: true)
  learning: boolean;        // Enable machine learning (default: true)
  telemetry: boolean;       // Enable telemetry (default: true)
}
```

## Advanced Features

### Custom Templates

```typescript
import { TemplateSelector } from '@forge/bmad-mapper';

const selector = new TemplateSelector();

selector.addTemplate({
  id: 'custom-api-template',
  name: 'API Development',
  description: 'Template for API development tasks',
  category: 'api',
  applicability: [
    { field: 'description', operator: 'contains', value: 'api' }
  ],
  mappings: [
    {
      source: 'name',
      target: 'intent.primary',
      required: true
    }
  ],
  transformers: ['api-transformer'],
  validators: ['api-validator'],
  priority: 95,
  confidence: 0.85
});
```

### Custom Rules

```typescript
import { RuleEngine } from '@forge/bmad-mapper';

const ruleEngine = new RuleEngine();

ruleEngine.addRule({
  id: 'security-rule',
  name: 'Security Requirements',
  description: 'Add security requirements for sensitive tasks',
  priority: 100,
  conditions: [
    { field: 'metadata.sensitive', operator: 'equals', value: true }
  ],
  actions: [
    { type: 'append', target: 'compliance.standards', value: 'OWASP Top 10' },
    { type: 'set', target: 'validation.security', value: true }
  ],
  enabled: true,
  category: 'security',
  tags: ['compliance', 'security']
});
```

### Traceability Reports

```typescript
import { TraceabilityManager } from '@forge/bmad-mapper';

const traceability = new TraceabilityManager();

// Generate traceability matrix
const matrix = await traceability.generateMatrix(tasks, contracts);

// Export report
const htmlReport = await traceability.exportReport('html');
const csvReport = await traceability.exportReport('csv');
const jsonReport = await traceability.exportReport('json');
```

### Performance Monitoring

```typescript
import { PerformanceMonitor } from '@forge/bmad-mapper';

const monitor = new PerformanceMonitor();

// Monitor mapping operation
const result = await monitor.monitor('critical_mapping', async () => {
  return mapper.mapTaskToContract(criticalTask);
});

// Get statistics
const stats = monitor.getStats('critical_mapping.duration');
console.log(`Average duration: ${stats.avg}ms`);
console.log(`P95 duration: ${stats.p95}ms`);

// Generate report
const report = monitor.generateReport();
console.log(report);
```

## Compliance Mapping

The mapper automatically detects and maps compliance requirements based on task metadata:

### Industry-Specific Compliance

```typescript
const healthcareTask = {
  ...task,
  metadata: {
    industry: 'healthcare',
    privacy: true,
    personalData: true
  }
};

const result = await mapper.mapTaskToContract(healthcareTask);
// Automatically includes HIPAA, HITECH, GDPR compliance
```

### Security Standards

```typescript
const secureTask = {
  ...task,
  metadata: {
    security: true,
    requiresSecurity: true
  }
};

const result = await mapper.mapTaskToContract(secureTask);
// Automatically includes OWASP Top 10, ISO 27001
```

## API Reference

### TaskContractMapper

Main mapping engine for task-to-contract transformation.

#### Methods

- `mapTaskToContract(task: BMadTask, clarification?: ClarificationResult): Promise<MappingResult>`
- `mapContractToTask(contract: USAContract): Promise<MappingResult>`
- `batchMapTasks(tasks: BMadTask[], clarifications?: Map<string, ClarificationResult>): Promise<MappingResult[]>`
- `getStats(): MapperStats`
- `resetStats(): void`
- `clearCache(): Promise<void>`
- `shutdown(): Promise<void>`

### TemplateSelector

Manages mapping templates and pattern matching.

#### Methods

- `loadTemplates(): Promise<void>`
- `selectTemplate(context: any): Promise<MappingTemplate>`
- `extractPatterns(task: BMadTask, contract: USAContract): Promise<PatternMatch[]>`
- `addTemplate(template: MappingTemplate): void`
- `removeTemplate(templateId: string): boolean`
- `getTemplates(): MappingTemplate[]`

### RuleEngine

Applies mapping rules and transformations.

#### Methods

- `loadRules(): Promise<void>`
- `applyRules(data: any, template: MappingTemplate): Promise<any>`
- `updateWeights(result: MappingResult): Promise<void>`
- `addRule(rule: MappingRule): void`
- `removeRule(ruleId: string): boolean`
- `getRules(): MappingRule[]`

## Testing

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run performance tests
npm run test:perf

# Run specific test
npm test -- --testPathPattern=mapper
```

## Benchmarks

| Operation | Simple Task | Complex Task | Batch (50 tasks) |
|-----------|------------|--------------|------------------|
| Mapping | <50ms | <200ms | <5s |
| With Cache | <5ms | <10ms | <500ms |
| With Optimization | <60ms | <250ms | <6s |
| Full Pipeline | <100ms | <500ms | <10s |

## Best Practices

1. **Use Clarification**: Always provide clarification results when available for better mapping accuracy
2. **Enable Caching**: Keep caching enabled for repeated mappings
3. **Batch Processing**: Use batch operations for multiple tasks
4. **Monitor Performance**: Use the performance monitor for production systems
5. **Custom Templates**: Create domain-specific templates for better results
6. **Traceability**: Enable traceability for audit requirements
7. **Optimization**: Enable optimization for large-scale deployments

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   TaskContractMapper                     │
├─────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │   Template   │  │     Rule     │  │  Requirement │ │
│  │   Selector   │  │    Engine    │  │  Extractor   │ │
│  └──────────────┘  └──────────────┘  └──────────────┘ │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │    Intent    │  │     Scope    │  │  Compliance  │ │
│  │  Formulator  │  │  Calculator  │  │    Mapper    │ │
│  └──────────────┘  └──────────────┘  └──────────────┘ │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │   Mapping    │  │ Traceability │  │    Scope     │ │
│  │  Validator   │  │   Manager    │  │  Optimizer   │ │
│  └──────────────┘  └──────────────┘  └──────────────┘ │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │   Mapping    │  │   Logger     │  │ Performance  │ │
│  │    Cache     │  │              │  │   Monitor    │ │
│  └──────────────┘  └──────────────┘  └──────────────┘ │
└─────────────────────────────────────────────────────────┘
```

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for details.

## License

MIT © FORGE Framework Team
