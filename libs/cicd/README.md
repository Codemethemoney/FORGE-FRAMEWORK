# FORGE Framework CI/CD Library

## Overview

The FORGE CI/CD library provides a comprehensive, enterprise-grade continuous integration and continuous deployment system with advanced features including multiple deployment strategies, security scanning, artifact management, and extensive monitoring capabilities.

## Features

### Pipeline Orchestration
- **Multi-stage pipelines** with sequential and parallel execution
- **Conditional execution** based on environment and triggers
- **Retry policies** with exponential backoff
- **Caching mechanisms** for improved performance
- **Artifact management** throughout pipeline lifecycle
- **WebHook triggers** (push, pull request, schedule, manual)
- **Pipeline validation** and dry-run capabilities

### Deployment Strategies
- **Blue-Green Deployments** - Zero-downtime deployments with instant rollback
- **Canary Deployments** - Gradual rollout with automatic promotion/rollback
- **Rolling Updates** - Progressive replacement of instances
- **Recreate Strategy** - Complete replacement with downtime

### Security Scanning
- **SAST** (Static Application Security Testing)
- **DAST** (Dynamic Application Security Testing) 
- **SCA** (Software Composition Analysis)
- **Container Scanning** with Trivy
- **Secret Detection** with GitLeaks
- **License Compliance** checking
- **IaC Security** scanning

### Monitoring & Observability
- **Prometheus metrics** integration
- **Custom metrics collection**
- **Health checking** with multiple protocols
- **Performance monitoring**
- **Deployment tracking**
- **Audit logging**

### Notifications
- **Multi-channel support** (Slack, Email, Teams, PagerDuty)
- **Customizable templates**
- **Event filtering**
- **Severity-based routing**

## Installation

```bash
npm install @forge/cicd
```

## Quick Start

### Basic Pipeline

```typescript
import { PipelineOrchestrator, PipelineConfig } from '@forge/cicd';

const orchestrator = new PipelineOrchestrator();

const config: PipelineConfig = {
  id: 'my-pipeline',
  name: 'My Application Pipeline',
  trigger: 'push',
  stages: ['checkout', 'build', 'test', 'deploy'],
  environment: {
    NODE_ENV: 'production'
  }
};

await orchestrator.registerPipeline(config);
const context = await orchestrator.executePipeline(
  'my-pipeline',
  'push',
  'ci-user'
);
```

### Blue-Green Deployment

```typescript
import { DeploymentOrchestrator, DeploymentConfig } from '@forge/cicd';

const orchestrator = new DeploymentOrchestrator();

const config: DeploymentConfig = {
  id: 'prod-deploy',
  name: 'my-app',
  version: '1.0.0',
  strategy: 'blue-green',
  environment: 'production',
  replicas: 3,
  target: {
    type: 'kubernetes',
    namespace: 'production'
  },
  healthCheck: {
    type: 'http',
    endpoint: 'app.example.com',
    port: 443,
    path: '/health'
  },
  rollback: {
    autoRollback: true,
    strategy: 'immediate'
  }
};

const status = await orchestrator.deploy(config);
```

### Security Scanning

```typescript
import { SecurityScanner } from '@forge/cicd';

const scanner = new SecurityScanner();

const result = await scanner.runScan(
  {
    type: 'sast',
    enabled: true,
    threshold: {
      critical: 0,
      high: 2,
      medium: 5,
      low: 10
    }
  },
  './src'
);

console.log(`Vulnerabilities found: ${result.summary.total}`);
console.log(`Scan ${result.passed ? 'passed' : 'failed'}`);
```

## CLI Usage

The library includes a comprehensive CLI for managing pipelines and deployments:

```bash
# Run a pipeline
forge-cicd pipeline run pipeline.yaml --env production

# Create a deployment
forge-cicd deploy create deployment.json --strategy canary

# Run security scan
forge-cicd security scan ./src --type sast --output json

# List deployments
forge-cicd deploy list --environment production

# Rollback a deployment
forge-cicd deploy rollback deploy-123 --reason "Failed health checks"

# Interactive mode
forge-cicd interactive
```

## Configuration

### Pipeline Configuration

Pipelines can be configured using YAML or JSON:

```yaml
id: example-pipeline
name: Example Pipeline
trigger: push
stages:
  - checkout
  - build
  - test
  - scan
  - deploy

parallel:
  - name: quality-checks
    stages:
      - lint
      - audit

build:
  command: npm run build
  artifacts:
    - path: dist/
      name: build-output
      type: build

security:
  scans:
    - type: sast
      threshold:
        critical: 0
        high: 2

deployment:
  strategy: canary
  canary:
    initialPercentage: 10
    incrementPercentage: 20

notifications:
  channels:
    - name: slack
      type: slack
      config:
        webhookUrl: ${SLACK_WEBHOOK_URL}
```

### Deployment Configuration

```json
{
  "id": "app-deployment",
  "name": "my-app",
  "version": "1.0.0",
  "strategy": "canary",
  "environment": "production",
  "replicas": 5,
  "canary": {
    "initialPercentage": 5,
    "incrementPercentage": 10,
    "successThreshold": {
      "errorRate": 0.5,
      "latencyP99": 200
    }
  },
  "healthCheck": {
    "type": "http",
    "path": "/health",
    "interval": 30000
  },
  "rollback": {
    "autoRollback": true,
    "strategy": "gradual"
  }
}
```

## Advanced Features

### Circuit Breaker

Protect against cascading failures:

```typescript
import { CircuitBreaker } from '@forge/cicd/utils';

const breaker = new CircuitBreaker({
  threshold: 5,
  timeout: 60000,
  errorThreshold: 50
});

try {
  await breaker.execute(async () => {
    // Potentially failing operation
    return await deploymentService.deploy();
  });
} catch (error) {
  console.error('Circuit breaker open or operation failed');
}
```

### Rate Limiting

Control request rates:

```typescript
import { RateLimiter } from '@forge/cicd/utils';

const limiter = new RateLimiter({
  maxRequests: 100,
  windowMs: 60000
});

if (await limiter.tryAcquire(context)) {
  // Proceed with operation
} else {
  // Rate limit exceeded
}
```

### Custom Metrics

Register and track custom metrics:

```typescript
import { MetricsCollector } from '@forge/cicd';

const collector = new MetricsCollector();

collector.registerMetric({
  name: 'custom_metric',
  type: 'gauge',
  help: 'Custom application metric'
});

const metric = collector.getMetric('custom_metric');
metric.set({ label: 'value' }, 42);
```

## Provider Support

### Kubernetes

Full Kubernetes integration with native API support:

```typescript
import { KubernetesClient } from '@forge/cicd/providers';

const k8s = new KubernetesClient();

// Deploy to Kubernetes
await k8s.createOrUpdateDeployment({
  name: 'my-app',
  namespace: 'production',
  replicas: 3,
  image: 'my-app:1.0.0',
  labels: {
    app: 'my-app',
    version: '1.0.0'
  }
});

// Check pod status
const pods = await k8s.getPods('production', { app: 'my-app' });
```

### Traffic Management

Advanced traffic routing capabilities:

```typescript
import { TrafficManager } from '@forge/cicd/traffic';

const traffic = new TrafficManager();

// Set traffic split for canary
await traffic.setTrafficSplit('my-service', {
  stable: 90,
  canary: 10
});

// Gradual traffic shift
await traffic.gradualShift(
  'my-service',
  { stable: 0, canary: 100 },
  5,  // steps
  60000  // interval
);
```

## Testing

The library includes comprehensive test suites:

```bash
# Run unit tests
npm test

# Run integration tests
npm run test:integration

# Run with coverage
npm run test:coverage
```

## Architecture

The CI/CD library follows a modular architecture:

```
├── pipeline/          # Pipeline orchestration
│   ├── orchestrator   # Main pipeline controller
│   ├── builder        # Pipeline construction
│   ├── executor       # Stage execution
│   └── scheduler      # Scheduling logic
├── deployment/        # Deployment management
│   ├── orchestrator   # Deployment controller
│   ├── strategies/    # Deployment strategies
│   ├── health-checker # Health monitoring
│   └── rollback       # Rollback management
├── security/          # Security scanning
│   └── scanner        # Multi-tool scanner
├── artifacts/         # Artifact management
│   └── manager        # Storage & retrieval
├── monitoring/        # Metrics & monitoring
│   └── collector      # Metrics collection
├── notifications/     # Alert & notifications
│   └── manager        # Multi-channel alerts
└── utils/            # Utilities
    ├── circuit-breaker
    └── rate-limiter
```

## Performance

- **Parallel execution** for independent stages
- **Caching** to avoid redundant operations
- **Connection pooling** for external services
- **Circuit breakers** to prevent cascade failures
- **Rate limiting** to prevent overload
- **Compression** for artifact storage
- **Metrics collection** with minimal overhead

## Security

- **Secret management** with encryption at rest
- **RBAC integration** for Kubernetes
- **Signed artifacts** with checksums
- **Vulnerability scanning** at multiple stages
- **License compliance** checking
- **Network policies** for deployment isolation
- **Audit logging** for all operations

## Contributing

Please see [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

## License

MIT License - see [LICENSE](./LICENSE) file for details.

## Support

- Documentation: [https://forge.example.com/docs/cicd](https://forge.example.com/docs/cicd)
- Issues: [GitHub Issues](https://github.com/forge/cicd/issues)
- Slack: [#forge-cicd](https://forge.slack.com/channels/forge-cicd)

## Roadmap

- [ ] GitOps integration
- [ ] Multi-cloud support (AWS, Azure, GCP)
- [ ] Progressive delivery features
- [ ] A/B testing capabilities
- [ ] Cost optimization features
- [ ] ML-based anomaly detection
- [ ] Automated rollback triggers
- [ ] Chaos engineering integration
