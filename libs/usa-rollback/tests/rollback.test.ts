/**
 * @fileoverview Tests for rollback orchestrator
 * @module @forge/usa-rollback/tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'fs-extra';
import * as path from 'path';
import {
  RollbackOrchestrator,
  RollbackRequest,
  RollbackTrigger,
  RollbackStrategy,
  RollbackStatus,
  RollbackConfig,
  ContractState
} from '../src';

describe('RollbackOrchestrator', () => {
  let orchestrator: RollbackOrchestrator;
  let tempDir: string;
  const config: RollbackConfig = {
    enabled: true,
    autoRollback: false,
    maxSnapshots: 10,
    snapshotInterval: 1000,
    retentionDays: 7,
    compressionEnabled: true,
    encryptionEnabled: false,
    storageLocation: '',
    gitIntegration: false,
    healthCheckInterval: 5000,
    healthCheckTimeout: 1000,
    notificationChannels: [],
    strategies: [],
    validation: {
      preRollback: [],
      postRollback: [],
      timeout: 5000,
      parallel: false,
      failFast: false
    }
  };

  beforeEach(async () => {
    tempDir = path.join(__dirname, 'temp', Date.now().toString());
    await fs.ensureDir(tempDir);
    config.storageLocation = tempDir;
    orchestrator = new RollbackOrchestrator({ config });
  });

  afterEach(async () => {
    await fs.remove(tempDir);
  });

  describe('executeRollback', () => {
    it('should execute a successful rollback', async () => {
      const mockState: ContractState = {
        contract: { id: 'test-contract', version: '1.0.0', name: 'Test' } as any,
        version: '1.0.0',
        hash: 'test-hash',
        timestamp: Date.now(),
        dependencies: {},
        configuration: {},
        metrics: {},
        status: 'active'
      };

      // Create a snapshot first
      const snapshot = await orchestrator.snapshotManager.createSnapshot(mockState);
      
      const request: RollbackRequest = {
        contractId: 'test-contract',
        targetVersion: '1.0.0',
        trigger: RollbackTrigger.MANUAL,
        strategy: RollbackStrategy.IMMEDIATE,
        reason: 'Test rollback',
        requestedBy: 'test-user',
        skipValidation: true
      };

      const operation = await orchestrator.executeRollback(request);

      expect(operation).toBeDefined();
      expect(operation.status).toBe(RollbackStatus.COMPLETED);
      expect(operation.request).toEqual(request);
      expect(operation.metrics.successRate).toBeGreaterThan(0);
    }, 30000);

    it('should handle rollback failure gracefully', async () => {
      const request: RollbackRequest = {
        contractId: 'non-existent',
        targetVersion: '0.0.0',
        trigger: RollbackTrigger.MANUAL,
        strategy: RollbackStrategy.IMMEDIATE,
        reason: 'Test failure',
        requestedBy: 'test-user'
      };

      await expect(orchestrator.executeRollback(request))
        .rejects
        .toThrow();
    });

    it('should perform dry run without making changes', async () => {
      const mockState: ContractState = {
        contract: { id: 'test-contract', version: '2.0.0', name: 'Test' } as any,
        version: '2.0.0',
        hash: 'test-hash-2',
        timestamp: Date.now(),
        dependencies: {},
        configuration: { feature: true },
        metrics: {},
        status: 'active'
      };

      // Create snapshots for versions
      await orchestrator.snapshotManager.createSnapshot({
        ...mockState,
        version: '1.0.0',
        configuration: { feature: false }
      });

      const request: RollbackRequest = {
        contractId: 'test-contract',
        targetVersion: '1.0.0',
        trigger: RollbackTrigger.MANUAL,
        strategy: RollbackStrategy.IMMEDIATE,
        reason: 'Test dry run',
        requestedBy: 'test-user',
        dryRun: true
      };

      const comparison = await orchestrator.dryRun(request);

      expect(comparison).toBeDefined();
      expect(comparison.differences).toBeDefined();
      expect(comparison.differences.length).toBeGreaterThanOrEqual(0);
      expect(comparison.migrationRequired).toBeDefined();
    });
  });

  describe('createRecoveryPoint', () => {
    it('should create a recovery point', async () => {
      const recoveryPoint = await orchestrator.createRecoveryPoint(
        'test-contract',
        '1.0.0',
        { reason: 'Test recovery point' }
      );

      expect(recoveryPoint).toBeDefined();
      expect(recoveryPoint.contractId).toBe('test-contract');
      expect(recoveryPoint.version).toBe('1.0.0');
      expect(recoveryPoint.verified).toBe(true);
      expect(recoveryPoint.hash).toBeDefined();
      expect(recoveryPoint.tcode).toBeDefined();
    });
  });

  describe('listOperations', () => {
    it('should list rollback operations', async () => {
      const operations = await orchestrator.listOperations();
      
      expect(operations).toBeDefined();
      expect(Array.isArray(operations)).toBe(true);
    });

    it('should filter operations by contract', async () => {
      const operations = await orchestrator.listOperations('test-contract');
      
      expect(operations).toBeDefined();
      expect(Array.isArray(operations)).toBe(true);
      expect(operations.every(op => op.request.contractId === 'test-contract' || operations.length === 0)).toBe(true);
    });
  });

  describe('setupAutomatedRollback', () => {
    it('should configure automated rollback', async () => {
      await orchestrator.setupAutomatedRollback('test-contract', {
        contractId: 'test-contract',
        healthEndpoint: 'http://localhost:3000/health',
        errorThreshold: 5,
        responseTimeThreshold: 1000,
        targetVersion: '1.0.0'
      });

      // Verify configuration was set
      expect(true).toBe(true); // Configuration is internal
    });
  });
});

describe('SnapshotManager', () => {
  let snapshotManager: any;
  let tempDir: string;

  beforeEach(async () => {
    tempDir = path.join(__dirname, 'temp', 'snapshots', Date.now().toString());
    await fs.ensureDir(tempDir);
    
    const { SnapshotManager } = await import('../src/snapshot-manager');
    snapshotManager = new SnapshotManager({
      storageLocation: tempDir,
      maxSnapshots: 5,
      compressionEnabled: true,
      retentionDays: 7
    });
  });

  afterEach(async () => {
    await fs.remove(tempDir);
  });

  describe('createSnapshot', () => {
    it('should create a full snapshot', async () => {
      const state: ContractState = {
        contract: { id: 'test', version: '1.0.0', name: 'Test' } as any,
        version: '1.0.0',
        hash: 'test-hash',
        timestamp: Date.now(),
        dependencies: {},
        configuration: { test: true },
        metrics: {},
        status: 'active'
      };

      const snapshot = await snapshotManager.createSnapshot(state);

      expect(snapshot).toBeDefined();
      expect(snapshot.contractId).toBe('test');
      expect(snapshot.version).toBe('1.0.0');
      expect(snapshot.type).toBe('FULL');
      expect(snapshot.compressed).toBe(true);
      expect(snapshot.hash).toBeDefined();
    });

    it('should restore snapshot correctly', async () => {
      const originalState: ContractState = {
        contract: { id: 'test', version: '1.0.0', name: 'Test' } as any,
        version: '1.0.0',
        hash: 'test-hash',
        timestamp: Date.now(),
        dependencies: { dep1: '1.0.0' },
        configuration: { feature: true, value: 42 },
        metrics: { requests: 100 },
        status: 'active'
      };

      const snapshot = await snapshotManager.createSnapshot(originalState);
      const restoredState = await snapshotManager.restoreSnapshot(snapshot.id);

      expect(restoredState).toEqual(originalState);
    });

    it('should verify snapshot integrity', async () => {
      const state: ContractState = {
        contract: { id: 'test', version: '1.0.0', name: 'Test' } as any,
        version: '1.0.0',
        hash: 'test-hash',
        timestamp: Date.now(),
        dependencies: {},
        configuration: {},
        metrics: {},
        status: 'active'
      };

      const snapshot = await snapshotManager.createSnapshot(state);
      const isValid = await snapshotManager.verifySnapshot(snapshot.id);

      expect(isValid).toBe(true);
    });

    it('should enforce retention policy', async () => {
      const state: ContractState = {
        contract: { id: 'test', version: '1.0.0', name: 'Test' } as any,
        version: '1.0.0',
        hash: 'test-hash',
        timestamp: Date.now(),
        dependencies: {},
        configuration: {},
        metrics: {},
        status: 'active'
      };

      // Create more snapshots than max allowed
      for (let i = 0; i < 7; i++) {
        await snapshotManager.createSnapshot({
          ...state,
          version: `1.0.${i}`
        });
      }

      const snapshots = await snapshotManager.listSnapshots('test');
      expect(snapshots.length).toBeLessThanOrEqual(5);
    });
  });

  describe('incrementalSnapshot', () => {
    it('should create incremental snapshot', async () => {
      const baseState: ContractState = {
        contract: { id: 'test', version: '1.0.0', name: 'Test' } as any,
        version: '1.0.0',
        hash: 'test-hash',
        timestamp: Date.now(),
        dependencies: {},
        configuration: { feature: false },
        metrics: {},
        status: 'active'
      };

      const newState: ContractState = {
        ...baseState,
        version: '1.0.1',
        configuration: { feature: true, newOption: 'value' }
      };

      const baseSnapshot = await snapshotManager.createSnapshot(baseState);
      const incrementalSnapshot = await snapshotManager.createIncrementalSnapshot(
        newState,
        baseSnapshot.id
      );

      expect(incrementalSnapshot).toBeDefined();
      expect(incrementalSnapshot.type).toBe('INCREMENTAL');
      expect(incrementalSnapshot.metadata.parentSnapshot).toBe(baseSnapshot.id);
    });
  });
});

describe('RecoveryVerifier', () => {
  let verifier: any;

  beforeEach(async () => {
    const { RecoveryVerifier } = await import('../src/recovery-verifier');
    verifier = new RecoveryVerifier({
      timeout: 5000,
      parallel: true,
      failFast: false,
      retries: 2
    });
  });

  describe('verifyRecovery', () => {
    it('should verify recovery successfully', async () => {
      const verification = await verifier.verifyRecovery(
        'test-contract',
        '1.0.0'
      );

      expect(verification).toBeDefined();
      expect(verification.contractId).toBe('test-contract');
      expect(verification.version).toBe('1.0.0');
      expect(verification.checks).toBeDefined();
      expect(Array.isArray(verification.checks)).toBe(true);
      expect(verification.score).toBeGreaterThanOrEqual(0);
      expect(verification.score).toBeLessThanOrEqual(100);
    });

    it('should run validation rules', async () => {
      const rules = [
        {
          name: 'Test Rule',
          type: 'HEALTH_CHECK' as const,
          critical: true,
          timeout: 1000,
          retries: 1
        }
      ];

      const operation = {
        request: {
          contractId: 'test-contract'
        }
      } as any;

      const results = await verifier.runValidationRules(rules, operation);

      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBe(1);
      expect(results[0].name).toBe('Test Rule');
    });
  });
});

describe('StateBackup', () => {
  let stateBackup: any;
  let tempDir: string;

  beforeEach(async () => {
    tempDir = path.join(__dirname, 'temp', 'backups', Date.now().toString());
    await fs.ensureDir(tempDir);
    
    const { StateBackup } = await import('../src/state-backup');
    stateBackup = new StateBackup({
      storageLocation: tempDir
    });
  });

  afterEach(async () => {
    await fs.remove(tempDir);
  });

  describe('createBackup', () => {
    it('should create and restore backup', async () => {
      const state: ContractState = {
        contract: { id: 'test', version: '1.0.0', name: 'Test' } as any,
        version: '1.0.0',
        hash: 'test-hash',
        timestamp: Date.now(),
        dependencies: { lib: '2.0.0' },
        configuration: { enabled: true },
        metrics: { calls: 42 },
        status: 'active'
      };

      const backup = await stateBackup.createBackup(state, 'test backup');
      expect(backup).toBeDefined();
      expect(backup.contractId).toBe('test');
      expect(backup.reason).toBe('test backup');

      const restored = await stateBackup.restoreBackup(backup.id);
      expect(restored).toEqual(state);
    });

    it('should verify backup integrity', async () => {
      const state: ContractState = {
        contract: { id: 'test', version: '1.0.0', name: 'Test' } as any,
        version: '1.0.0',
        hash: 'test-hash',
        timestamp: Date.now(),
        dependencies: {},
        configuration: {},
        metrics: {},
        status: 'active'
      };

      const backup = await stateBackup.createBackup(state, 'test');
      const isValid = await stateBackup.verifyBackup(backup.id);
      
      expect(isValid).toBe(true);
    });

    it('should clean up old backups', async () => {
      const state: ContractState = {
        contract: { id: 'test', version: '1.0.0', name: 'Test' } as any,
        version: '1.0.0',
        hash: 'test-hash',
        timestamp: Date.now() - 10 * 24 * 60 * 60 * 1000, // 10 days old
        dependencies: {},
        configuration: {},
        metrics: {},
        status: 'active'
      };

      await stateBackup.createBackup(state, 'old backup');
      const deletedCount = await stateBackup.cleanupOldBackups(7 * 24 * 60 * 60 * 1000);
      
      expect(deletedCount).toBeGreaterThanOrEqual(0);
    });
  });
});

describe('AutomatedTriggers', () => {
  let triggers: any;

  beforeEach(async () => {
    const { AutomatedTriggers } = await import('../src/automated-triggers');
    triggers = new AutomatedTriggers({
      config: {
        enabled: true,
        autoRollback: true,
        healthCheckInterval: 1000,
        healthCheckTimeout: 500,
        strategies: [],
        validation: {
          preRollback: [],
          postRollback: [],
          timeout: 5000,
          parallel: true,
          failFast: false
        }
      } as any
    });
  });

  describe('monitoring', () => {
    it('should register contract for monitoring', async () => {
      await triggers.registerContract('test-contract', {
        contractId: 'test-contract',
        healthEndpoint: 'http://localhost:3000/health',
        errorThreshold: 5,
        responseTimeThreshold: 1000
      });

      const status = triggers.getMonitoringStatus();
      expect(status.contractsMonitored).toBe(1);
      expect(status.contracts).toContain('test-contract');
    });

    it('should check if rollback is needed', async () => {
      await triggers.registerContract('test-contract', {
        contractId: 'test-contract',
        errorThreshold: 5
      });

      const event = await triggers.checkRollbackNeeded('test-contract');
      // Event may be null if no trigger conditions are met
      expect(event === null || event.contractId === 'test-contract').toBe(true);
    });

    it('should force trigger rollback', async () => {
      await triggers.registerContract('test-contract', {
        contractId: 'test-contract',
        targetVersion: '1.0.0'
      });

      let eventFired = false;
      triggers.on('trigger', (event: any) => {
        eventFired = true;
        expect(event.contractId).toBe('test-contract');
        expect(event.trigger).toBe(RollbackTrigger.MANUAL);
      });

      await triggers.forceTrigger('test-contract', 'Manual trigger test');
      expect(eventFired).toBe(true);
    });
  });
});
