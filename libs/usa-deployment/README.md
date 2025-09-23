# US-A Deployment Pipeline

Production-grade deployment automation system with zero-downtime deployments, multiple strategies, and comprehensive monitoring.

## 🚀 Features

### Deployment Strategies
- **Blue-Green**: Zero-downtime deployments with instant rollback
- **Canary**: Progressive rollout with automated analysis
- **Rolling**: Gradual update with configurable surge
- **Recreate**: Simple replacement strategy

### Advanced Capabilities
- 🔄 Automatic rollback on failure
- 📊 Real-time metrics and monitoring
- 🚦 Traffic management and shifting
- 🔍 Health checking and validation
- 📝 GitOps integration
- 🎯 Multi-environment support
- 🔒 Security scanning
- 📈 Performance monitoring

## 📦 Installation

```bash
npm install @forge/usa-deployment
```

## 🔧 Configuration

### Basic Deployment

```typescript
import { DeploymentOrchestrator, DeploymentStrategy, Environment } from '@forge/usa-deployment';

const orchestrator = new DeploymentOrchestrator();

const config = {
  name: 'my-app',
  namespace: 'production',
  image: 'myregistry/my-app',
  version: '2.0.0',
  replicas: 5,
  strategy: DeploymentStrategy.BLUE_GREEN,
  environment: Environment.PRODUCTION
};

const result = await orchestrator.deploy(config);
```

### Blue-Green Deployment

```typescript
const config = {
  name: 'api-service',
  namespace: 'production',
  image: 'registry/api',
  version: '3.0.0',
  replicas: 10,
  strategy: DeploymentStrategy.BLUE_GREEN,
  environment: Environment.PRODUCTION,
  healthCheck: {
    enabled: true,
    path: '/health',
    port: 8080,
    initialDelaySeconds: 30,
    periodSeconds: 10,
    timeoutSeconds: 5,
    successThreshold: 1,
    failureThreshold: 3
  },
  rollback: {
    enabled: true,
    automaticRollback: true,
    preserveData: true
  }
};
```

### Canary Deployment

```typescript
const config = {
  name: 'frontend',
  namespace: 'production',
  image: 'registry/frontend',
  version: '2.5.0',
  replicas: 20,
  strategy: DeploymentStrategy.CANARY,
  environment: Environment.PRODUCTION,
  trafficManagement: {
    enabled: true,
    initialTrafficPercentage: 10,
    incrementPercentage: 20,
    intervalSeconds: 300, // 5 minutes
    maxLatencyMs: 1000,
    errorRateThreshold: 0.01
  }
};
```

## 🎯 CLI Usage

### Deploy Application

```bash
# Deploy with configuration file
forge-deploy deploy -f deployment.yaml

# Deploy with parameters
forge-deploy deploy \
  --name my-app \
  --image registry/my-app \
  --version 2.0.0 \
  --replicas 5 \
  --strategy blue-green \
  --auto-rollback
```

### Rollback Deployment

```bash
# Rollback a deployment
forge-deploy rollback <deployment-id>

# Force rollback without confirmation
forge-deploy rollback <deployment-id> --force
```

### Check Status

```bash
# Get deployment status
forge-deploy status <deployment-id>

# List all deployments
forge-deploy status --all

# Output as JSON
forge-deploy status --all --format json
```

### GitOps Sync

```bash
# Sync with Git repository
forge-deploy sync \
  --repo https://github.com/org/deployments \
  --branch main \
  --path deployments/ \
  --auto-deploy
```

## 🏗️ Architecture

### Component Overview

```
┌─────────────────────────────────────────────────────┐
│                Deployment Orchestrator               │
├─────────────────────────────────────────────────────┤
│                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────┐ │
│  │  Strategies  │  │Health Checker│  │ Rollback │ │
│  │              │  │              │  │ Manager  │ │
│  │ • Blue-Green │  │ • Liveness   │  │          │ │
│  │ • Canary     │  │ • Readiness  │  │ • Auto   │ │
│  │ • Rolling    │  │ • Startup    │  │ • Manual │ │
│  └──────────────┘  └──────────────┘  └──────────┘ │
│                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────┐ │
│  │   Traffic    │  │  Monitoring  │  │ GitOps   │ │
│  │   Manager    │  │              │  │          │ │
│  │              │  │ • Metrics    │  │ • Sync   │ │
│  │ • Shifting   │  │ • Analysis   │  │ • Deploy │ │
│  │ • Routing    │  │ • Alerts     │  │ • PR     │ │
│  └──────────────┘  └──────────────┘  └──────────┘ │
│                                                      │
│  ┌─────────────────────────────────────────────┐   │
│  │            Kubernetes API                    │   │
│  └─────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

### Deployment Flow

```mermaid
graph TD
    A[Start Deployment] --> B{Validate Config}
    B -->|Valid| C[Select Strategy]
    B -->|Invalid| Z[Fail]
    
    C --> D{Strategy Type}
    D -->|Blue-Green| E[Deploy to Inactive]
    D -->|Canary| F[Deploy Canary]
    D -->|Rolling| G[Rolling Update]
    
    E --> H[Health Check]
    F --> I[Progressive Traffic]
    G --> J[Update Pods]
    
    H --> K{Healthy?}
    I --> L{Metrics OK?}
    J --> M{All Updated?}
    
    K -->|Yes| N[Switch Traffic]
    K -->|No| O[Rollback]
    L -->|Yes| P[Increase Traffic]
    L -->|No| O
    M -->|Yes| Q[Complete]
    M -->|No| J
    
    N --> Q[Success]
    P --> I
    O --> R[Restore Previous]
    
    Q --> S[End]
    R --> S
    Z --> S
```

## 📊 Monitoring & Metrics

### Available Metrics

- `deployments_total`: Total number of deployments
- `deployment_duration_seconds`: Deployment duration
- `rollbacks_total`: Total rollbacks
- `active_deployments`: Currently active deployments
- `deployment_success_total`: Successful deployments
- `deployment_failure_total`: Failed deployments
- `pod_ready_time_seconds`: Time for pods to become ready
- `traffic_shift_duration_seconds`: Traffic shifting duration

### Grafana Dashboard

Import the included dashboard for visualization:

```bash
kubectl create configmap grafana-dashboard \
  --from-file=dashboards/deployment.json \
  -n monitoring
```

## 🔒 Security

### RBAC Configuration

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: deployment-orchestrator
rules:
- apiGroups: ["apps"]
  resources: ["deployments", "replicasets"]
  verbs: ["get", "list", "watch", "create", "update", "patch", "delete"]
- apiGroups: [""]
  resources: ["services", "endpoints", "pods"]
  verbs: ["get", "list", "watch", "create", "update", "patch"]
- apiGroups: ["networking.k8s.io"]
  resources: ["ingresses"]
  verbs: ["get", "list", "watch", "update", "patch"]
```

### Secret Management

```typescript
// Use Kubernetes secrets for sensitive data
const config = {
  name: 'secure-app',
  namespace: 'production',
  image: 'private-registry/app',
  imagePullSecrets: ['registry-credentials'],
  env: [
    {
      name: 'DB_PASSWORD',
      valueFrom: {
        secretKeyRef: {
          name: 'db-credentials',
          key: 'password'
        }
      }
    }
  ]
};
```

## 🧪 Testing

```bash
# Run unit tests
npm test

# Run integration tests
npm run test:integration

# Run with coverage
npm run test:coverage
```

## 📈 Performance

- **Deployment Time**: < 2 minutes for standard deployments
- **Rollback Time**: < 30 seconds
- **Traffic Shift**: Gradual with configurable intervals
- **Health Check**: Configurable probes with retry logic
- **Resource Usage**: Minimal overhead (~50MB memory)

## 🤝 Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for guidelines.

## 📄 License

MIT © FORGE Framework

## 🔗 Links

- [Documentation](../../docs/deployment.md)
- [API Reference](../../docs/api/deployment.md)
- [Examples](../../examples/deployment)
- [Troubleshooting](../../docs/troubleshooting.md)