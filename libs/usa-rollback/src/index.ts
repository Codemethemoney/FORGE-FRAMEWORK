/**
 * @fileoverview Main entry point for US-A Contract rollback mechanisms
 * @module @forge/usa-rollback
 * @version 1.0.0
 */

// Core exports
export * from './types';
export { SnapshotManager } from './snapshot-manager';
export { RollbackOrchestrator } from './rollback-orchestrator';
export { RecoveryVerifier } from './recovery-verifier';
export { StateBackup } from './state-backup';
export { AutomatedTriggers } from './automated-triggers';
export { VersionControl } from './version-control';

// Re-export commonly used types
export type {
  RollbackRequest,
  RollbackOperation,
  RollbackConfig,
  Snapshot,
  RecoveryPoint,
  ContractState,
  StateComparison,
  RecoveryVerification,
  RollbackHistory
} from './types';

// Re-export enums for convenience
export {
  RollbackStatus,
  RollbackTrigger,
  RollbackStrategy,
  SnapshotType,
  RollbackEvent
} from './types';

/**
 * Default rollback configuration
 */
export const DEFAULT_ROLLBACK_CONFIG: Partial<import('./types').RollbackConfig> = {
  enabled: true,
  autoRollback: false,
  maxSnapshots: 100,
  snapshotInterval: 3600000, // 1 hour
  retentionDays: 30,
  compressionEnabled: true,
  encryptionEnabled: false,
  storageLocation: '/var/forge/rollback',
  gitIntegration: true,
  healthCheckInterval: 30000,
  healthCheckTimeout: 5000,
  validation: {
    preRollback: [],
    postRollback: [],
    timeout: 30000,
    parallel: true,
    failFast: false
  }
};

/**
 * Create a rollback orchestrator with default configuration
 */
export function createRollbackOrchestrator(
  config?: Partial<import('./types').RollbackConfig>
): RollbackOrchestrator {
  const finalConfig: import('./types').RollbackConfig = {
    ...DEFAULT_ROLLBACK_CONFIG,
    ...config,
    notificationChannels: config?.notificationChannels || [],
    strategies: config?.strategies || []
  } as import('./types').RollbackConfig;
  
  return new RollbackOrchestrator({
    config: finalConfig
  });
}

/**
 * Version information
 */
export const VERSION = '1.0.0';
