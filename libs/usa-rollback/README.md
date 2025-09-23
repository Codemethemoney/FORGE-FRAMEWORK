# 🔄 US-A Contract Rollback Mechanisms

## Overview

The US-A Contract Rollback Mechanisms provide comprehensive rollback capabilities for contract deployments, including state management, automated triggers, version control integration, and recovery verification.

## Features

### 🎯 Core Capabilities

- **Snapshot Management** - Full, incremental, and differential snapshots
- **Rollback Orchestration** - Coordinated rollback operations with multiple strategies
- **Recovery Verification** - Automated verification of successful recovery
- **State Backup** - Compressed and integrity-checked state backups
- **Automated Triggers** - Health-based and metric-driven rollback triggers
- **Version Control** - Git integration for rollback commits and history
- **Multiple Strategies** - Immediate, gradual, canary, blue-green, and feature flag rollbacks

### 📊 Rollback Strategies

1. **Immediate** - Instant switch to target version
2. **Gradual** - Progressive traffic shifting (10% → 25% → 50% → 75% → 100%)
3. **Canary** - Test in canary environment before production
4. **Blue-Green** - Switch between blue and green environments
5. **Feature Flag** - Toggle feature flags to rollback
6. **Database Migration** - Rollback database schema changes

## Installation

```bash
npm install @forge/usa-rollback
```

## Quick Start

### Basic Rollback

```typescript
import { createRollbackOrchestrator } from '@forge/usa-rollback';

// Create orchestrator with default config
const orchestrator = createRollbackOrchestrator({
  storageLocation: '/var/forge/rollback',
  gitIntegration: true,
  autoRollback: false
});

// Execute a rollback
const operation = await orchestrator.executeRollback({
  contractId: 'auth-service',
  targetVersion: '1.2.0',
  trigger: RollbackTrigger.MANUAL,
  strategy: RollbackStrategy.IMMEDIATE,
  reason: 'Performance regression in v1.3.0',
  requestedBy: 'ops-team'
});

console.log('Rollback status:', operation.status);
console.log('Duration:', operation.duration, 'ms');
```

### Create Snapshots

```typescript
import { SnapshotManager } from '@forge/usa-rollback';

const snapshotManager = new SnapshotManager({
  storageLocation: '/var/snapshots',
  maxSnapshots: 100,
  compressionEnabled: true,
  retentionDays: 30
});

// Create a snapshot
const snapshot = await snapshotManager.createSnapshot(
  contractState,
  SnapshotType.FULL,
  {
    reason: 'Pre-deployment backup',
    tags: ['production', 'release-2.0']
  }
);

// Restore from snapshot
const restoredState = await snapshotManager.restoreSnapshot(snapshot.id);
```

### Automated Monitoring

```typescript
// Setup automated rollback triggers
await orchestrator.setupAutomatedRollback('payment-service', {
  contractId: 'payment-service',
  healthEndpoint: 'https://api.example.com/health',
  metricsEndpoint: 'https://api.example.com/metrics',
  errorThreshold: 5, // 5% error rate
  responseTimeThreshold: 1000, // 1000ms
  availabilityThreshold: 99.9, // 99.9% uptime
  targetVersion: '2.1.0' // Rollback target
});

// Monitoring will automatically trigger rollback if thresholds are exceeded
```

## CLI Usage

### Execute Rollback

```bash
# Immediate rollback
forge-rollback execute auth-service 1.2.0 --reason "Critical bug"

# Dry run
forge-rollback execute auth-service 1.2.0 --dry-run

# Gradual rollback
forge-rollback execute auth-service 1.2.0 --strategy GRADUAL

# Force rollback without validation
forge-rollback execute auth-service 1.2.0 --force --skip-validation
```

### Snapshot Management

```bash
# Create snapshot
forge-rollback snapshot auth-service --type FULL --reason "Pre-release backup"

# List snapshots
forge-rollback list-snapshots auth-service --limit 10

# Verify recovery
forge-rollback verify auth-service 1.2.0
```

### Monitoring

```bash
# Setup monitoring
forge-rollback monitor payment-service \
  --health https://api.example.com/health \
  --metrics https://api.example.com/metrics \
  --error-threshold 5 \
  --response-time 1000 \
  --target-version 2.1.0

# Check status
forge-rollback status

# View specific operation
forge-rollback status <operation-id>
```

### Maintenance

```bash
# Clean up old snapshots and backups
forge-rollback cleanup --max-age 30

# Edit configuration
forge-rollback config --edit

# Show current configuration
forge-rollback config
```

## Configuration

### Configuration File

Create `.forge/rollback.config.yaml`:

```yaml
enabled: true
autoRollback: true
maxSnapshots: 100
snapshotInterval: 3600000 # 1 hour
retentionDays: 30
compressionEnabled: true
encryptionEnabled: false
storageLocation: /var/forge/rollback
gitIntegration: true
healthCheckInterval: 30000
healthCheckTimeout: 5000

strategies:
  - type: IMMEDIATE
    enabled: true
    priority: 1
    conditions:
      - metric: errorRate
        operator: GT
        threshold: 10
        window: 300000 # 5 minutes
      
  - type: GRADUAL
    enabled: true
    priority: 2
    conditions:
      - metric: responseTime
        operator: GT
        threshold: 2000
        aggregation: AVG

validation:
  preRollback:
    - name: Database Connection
      type: HEALTH_CHECK
      critical: true
      timeout: 5000
      retries: 3
      endpoint: http://localhost:5432/health
      
    - name: Dependencies Check
      type: DEPENDENCY_CHECK
      critical: true
      timeout: 10000
      retries: 2
      
  postRollback:
    - name: Smoke Test
      type: SMOKE_TEST
      critical: false
      timeout: 30000
      retries: 1
      script: ./scripts/smoke-test.sh
      
    - name: Contract Validation
      type: CONTRACT_VALIDATION
      critical: true
      timeout: 5000
      retries: 3

notificationChannels:
  - type: SLACK
    config:
      webhookUrl: https://hooks.slack.com/services/xxx
      channel: '#ops-alerts'
    events:
      - STARTED
      - COMPLETED
      - FAILED
      
  - type: EMAIL
    config:
      to: ops-team@example.com
      from: rollback@example.com
      smtpHost: smtp.example.com
    events:
      - FAILED
      - RECOVERY_VERIFIED
```

## API Reference

### RollbackOrchestrator

```typescript
class RollbackOrchestrator {
  // Execute a rollback operation
  executeRollback(request: RollbackRequest): Promise<RollbackOperation>
  
  // Perform dry run
  dryRun(request: RollbackRequest): Promise<StateComparison>
  
  // Cancel ongoing rollback
  cancelRollback(operationId: string): Promise<void>
  
  // Get operation status
  getOperationStatus(operationId: string): Promise<RollbackOperation | null>
  
  // List operations
  listOperations(contractId?: string, limit?: number): Promise<RollbackOperation[]>
  
  // Create recovery point
  createRecoveryPoint(
    contractId: string,
    version: string,
    metadata?: any
  ): Promise<RecoveryPoint>
  
  // Setup automated rollback
  setupAutomatedRollback(
    contractId: string,
    config: ContractMonitoringConfig
  ): Promise<void>
}
```

### SnapshotManager

```typescript
class SnapshotManager {
  // Create snapshot
  createSnapshot(
    state: ContractState,
    type?: SnapshotType,
    metadata?: Partial<SnapshotMetadata>
  ): Promise<Snapshot>
  
  // Restore snapshot
  restoreSnapshot(snapshotId: string): Promise<ContractState>
  
  // List snapshots
  listSnapshots(contractId: string, limit?: number): Promise<Snapshot[]>
  
  // Verify integrity
  verifySnapshot(snapshotId: string): Promise<boolean>
  
  // Delete snapshot
  deleteSnapshot(snapshotId: string): Promise<void>
  
  // Create incremental snapshot
  createIncrementalSnapshot(
    state: ContractState,
    baseSnapshotId: string,
    metadata?: Partial<SnapshotMetadata>
  ): Promise<Snapshot>
  
  // Export/Import
  exportSnapshot(snapshotId: string, outputPath: string): Promise<void>
  importSnapshot(archivePath: string): Promise<Snapshot>
  
  // Cleanup
  cleanupSnapshots(): Promise<number>
}
```

### RecoveryVerifier

```typescript
class RecoveryVerifier {
  // Verify recovery
  verifyRecovery(
    contractId: string,
    version: string
  ): Promise<RecoveryVerification>
  
  // Run validation rules
  runValidationRules(
    rules: ValidationRule[],
    operation: RollbackOperation
  ): Promise<VerificationCheck[]>
}
```

### AutomatedTriggers

```typescript
class AutomatedTriggers {
  // Start monitoring
  start(): Promise<void>
  
  // Stop monitoring
  stop(): Promise<void>
  
  // Register contract
  registerContract(
    contractId: string,
    config: ContractMonitoringConfig
  ): Promise<void>
  
  // Unregister contract
  unregisterContract(contractId: string): Promise<void>
  
  // Check if rollback needed
  checkRollbackNeeded(contractId: string): Promise<TriggerEvent | null>
  
  // Force trigger
  forceTrigger(contractId: string, reason: string): Promise<void>
  
  // Get status
  getMonitoringStatus(): MonitoringStatus
  
  // Get metrics
  getContractMetrics(contractId: string): any
}
```

## Events

The rollback system emits the following events:

```typescript
enum RollbackEvent {
  STARTED = 'STARTED',
  PROGRESS = 'PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  STEP_COMPLETED = 'STEP_COMPLETED',
  STEP_FAILED = 'STEP_FAILED',
  VALIDATION_FAILED = 'VALIDATION_FAILED',
  RECOVERY_VERIFIED = 'RECOVERY_VERIFIED'
}

// Listen to events
orchestrator.on(RollbackEvent.COMPLETED, (operation) => {
  console.log('Rollback completed:', operation.id);
});

orchestrator.on(RollbackEvent.FAILED, (operation) => {
  console.error('Rollback failed:', operation.errors);
});
```

## Best Practices

### 1. Snapshot Strategy

- Take snapshots before deployments
- Use incremental snapshots for minor changes
- Keep critical snapshots with HIGH priority
- Archive old snapshots instead of deleting

### 2. Rollback Strategy Selection

- **Immediate**: Critical bugs, security issues
- **Gradual**: Performance regressions, non-critical issues
- **Canary**: Complex changes, uncertain impact
- **Blue-Green**: Zero-downtime requirements
- **Feature Flag**: Feature-specific rollbacks
- **Database Migration**: Schema changes

### 3. Monitoring Configuration

```typescript
// Conservative thresholds for production
{
  errorThreshold: 1,         // 1% error rate
  responseTimeThreshold: 500, // 500ms
  availabilityThreshold: 99.99, // Four nines
  healthCheckInterval: 10000,   // 10 seconds
}

// Aggressive thresholds for staging
{
  errorThreshold: 5,          // 5% error rate
  responseTimeThreshold: 2000, // 2 seconds
  availabilityThreshold: 99,   // Two nines
  healthCheckInterval: 30000,  // 30 seconds
}
```

### 4. Validation Rules

Always include:
- Health checks for critical services
- Dependency verification
- Contract validation
- Database connectivity
- Performance baselines

### 5. Recovery Verification

```typescript
// Comprehensive verification
const verification = await recoveryVerifier.verifyRecovery(
  contractId,
  version
);

if (verification.score < 90) {
  // Consider manual intervention
  console.warn('Recovery score below threshold:', verification.score);
  
  // Review failed checks
  const failed = verification.checks.filter(c => !c.passed);
  console.error('Failed checks:', failed);
}
```

## Troubleshooting

### Common Issues

1. **Snapshot Storage Full**
   ```bash
   # Clean up old snapshots
   forge-rollback cleanup --max-age 7
   
   # Check storage usage
   du -sh /var/forge/rollback
   ```

2. **Rollback Stuck**
   ```bash
   # Check operation status
   forge-rollback status <operation-id>
   
   # Force cancel if needed
   curl -X POST http://localhost:3000/rollback/<operation-id>/cancel
   ```

3. **Verification Failures**
   ```bash
   # Run manual verification
   forge-rollback verify <contract-id> <version>
   
   # Check individual health endpoints
   curl http://localhost:3000/health
   ```

4. **Git Integration Issues**
   ```bash
   # Check git status
   cd /path/to/repo && git status
   
   # Reset if needed
   git reset --hard HEAD
   ```

## Performance Considerations

### Snapshot Performance

- Compression reduces size by 60-80%
- Incremental snapshots are 10x faster
- Parallel verification improves speed by 3-5x

### Rollback Timing

| Strategy | Typical Duration | Downtime |
|----------|-----------------|----------|
| Immediate | < 30s | Yes (brief) |
| Gradual | 5-10 min | No |
| Canary | 10-30 min | No |
| Blue-Green | < 1 min | No |
| Feature Flag | < 10s | No |

### Resource Usage

- Memory: ~512MB for orchestrator
- CPU: 1-2 cores during operations
- Disk: 10-100GB for snapshots (depends on state size)
- Network: Minimal, except during health checks

## Security

### Encryption

Enable encryption for sensitive data:

```yaml
encryptionEnabled: true
encryptionKey: ${ROLLBACK_ENCRYPTION_KEY}
encryptionAlgorithm: aes-256-gcm
```

### Access Control

```typescript
// Implement custom authorization
orchestrator.use(async (request, next) => {
  if (!isAuthorized(request.requestedBy)) {
    throw new Error('Unauthorized rollback attempt');
  }
  return next();
});
```

### Audit Logging

All rollback operations are logged with:
- Who initiated the rollback
- Why it was triggered
- What changes were made
- When it occurred
- Verification results

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for development guidelines.

## License

MIT © FORGE Framework Team
