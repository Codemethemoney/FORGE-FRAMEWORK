/**
 * @fileoverview Type definitions for US-A Contract rollback mechanisms
 * @module @forge/usa-rollback/types
 * @version 1.0.0
 */

import { USAContract } from '@forge/usa-contracts';
import { TCode } from '@forge/tcode-core';

/**
 * Rollback status enumeration
 */
export enum RollbackStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  PARTIAL = 'PARTIAL',
  VERIFIED = 'VERIFIED',
  ROLLED_FORWARD = 'ROLLED_FORWARD'
}

/**
 * Rollback trigger enumeration
 */
export enum RollbackTrigger {
  MANUAL = 'MANUAL',
  AUTOMATED = 'AUTOMATED',
  CI_FAILURE = 'CI_FAILURE',
  HEALTH_CHECK = 'HEALTH_CHECK',
  PERFORMANCE_DEGRADATION = 'PERFORMANCE_DEGRADATION',
  SECURITY_ALERT = 'SECURITY_ALERT',
  CONTRACT_VIOLATION = 'CONTRACT_VIOLATION',
  EMERGENCY = 'EMERGENCY'
}

/**
 * Rollback strategy enumeration
 */
export enum RollbackStrategy {
  IMMEDIATE = 'IMMEDIATE',
  GRADUAL = 'GRADUAL',
  CANARY = 'CANARY',
  BLUE_GREEN = 'BLUE_GREEN',
  FEATURE_FLAG = 'FEATURE_FLAG',
  DATABASE_MIGRATION = 'DATABASE_MIGRATION'
}

/**
 * Snapshot type enumeration
 */
export enum SnapshotType {
  FULL = 'FULL',
  INCREMENTAL = 'INCREMENTAL',
  DIFFERENTIAL = 'DIFFERENTIAL',
  SYNTHETIC = 'SYNTHETIC'
}

/**
 * Recovery point objective interface
 */
export interface RecoveryPoint {
  id: string;
  contractId: string;
  version: string;
  timestamp: number;
  hash: string;
  tcode: TCode;
  metadata: Record<string, any>;
  dependencies: string[];
  verified: boolean;
}

/**
 * Snapshot interface for state backup
 */
export interface Snapshot {
  id: string;
  type: SnapshotType;
  contractId: string;
  version: string;
  timestamp: number;
  hash: string;
  size: number;
  compressed: boolean;
  encrypted: boolean;
  location: string;
  metadata: SnapshotMetadata;
  retention: RetentionPolicy;
}

/**
 * Snapshot metadata interface
 */
export interface SnapshotMetadata {
  author: string;
  reason: string;
  tags: string[];
  environment: string;
  gitCommit?: string;
  gitBranch?: string;
  parentSnapshot?: string;
  checksum: string;
  compressionRatio?: number;
}

/**
 * Retention policy interface
 */
export interface RetentionPolicy {
  days: number;
  count: number;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  autoDelete: boolean;
  archiveAfter?: number;
}

/**
 * Rollback request interface
 */
export interface RollbackRequest {
  contractId: string;
  targetVersion: string;
  trigger: RollbackTrigger;
  strategy: RollbackStrategy;
  reason: string;
  requestedBy: string;
  force?: boolean;
  dryRun?: boolean;
  skipValidation?: boolean;
  notifyChannels?: NotificationChannel[];
  timeout?: number;
  maxRetries?: number;
}

/**
 * Rollback operation interface
 */
export interface RollbackOperation {
  id: string;
  request: RollbackRequest;
  status: RollbackStatus;
  startTime: number;
  endTime?: number;
  duration?: number;
  snapshot: Snapshot;
  recoveryPoint: RecoveryPoint;
  steps: RollbackStep[];
  metrics: RollbackMetrics;
  errors?: RollbackError[];
  rollbackUrl?: string;
}

/**
 * Rollback step interface
 */
export interface RollbackStep {
  id: string;
  name: string;
  description: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'SKIPPED';
  startTime?: number;
  endTime?: number;
  duration?: number;
  output?: string;
  error?: string;
  retryCount: number;
  canSkip: boolean;
  critical: boolean;
}

/**
 * Rollback metrics interface
 */
export interface RollbackMetrics {
  totalSteps: number;
  completedSteps: number;
  failedSteps: number;
  skippedSteps: number;
  dataRestored: number;
  filesModified: number;
  servicesRestarted: number;
  downtime: number;
  performanceImpact: number;
  successRate: number;
}

/**
 * Rollback error interface
 */
export interface RollbackError {
  code: string;
  message: string;
  step?: string;
  timestamp: number;
  severity: 'WARNING' | 'ERROR' | 'CRITICAL';
  stack?: string;
  context?: Record<string, any>;
  recoverable: boolean;
}

/**
 * Notification channel interface
 */
export interface NotificationChannel {
  type: 'EMAIL' | 'SLACK' | 'TEAMS' | 'WEBHOOK' | 'PAGERDUTY';
  config: Record<string, any>;
  events: RollbackEvent[];
}

/**
 * Rollback event enumeration
 */
export enum RollbackEvent {
  STARTED = 'STARTED',
  PROGRESS = 'PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  STEP_COMPLETED = 'STEP_COMPLETED',
  STEP_FAILED = 'STEP_FAILED',
  VALIDATION_FAILED = 'VALIDATION_FAILED',
  RECOVERY_VERIFIED = 'RECOVERY_VERIFIED'
}

/**
 * Rollback configuration interface
 */
export interface RollbackConfig {
  enabled: boolean;
  autoRollback: boolean;
  maxSnapshots: number;
  snapshotInterval: number;
  retentionDays: number;
  compressionEnabled: boolean;
  encryptionEnabled: boolean;
  storageLocation: string;
  gitIntegration: boolean;
  healthCheckInterval: number;
  healthCheckTimeout: number;
  notificationChannels: NotificationChannel[];
  strategies: RollbackStrategyConfig[];
  validation: ValidationConfig;
}

/**
 * Rollback strategy configuration
 */
export interface RollbackStrategyConfig {
  type: RollbackStrategy;
  enabled: boolean;
  priority: number;
  conditions: StrategyCondition[];
  parameters: Record<string, any>;
}

/**
 * Strategy condition interface
 */
export interface StrategyCondition {
  metric: string;
  operator: 'GT' | 'GTE' | 'LT' | 'LTE' | 'EQ' | 'NEQ' | 'IN' | 'NOT_IN';
  threshold: any;
  window?: number;
  aggregation?: 'AVG' | 'SUM' | 'MIN' | 'MAX' | 'COUNT';
}

/**
 * Validation configuration interface
 */
export interface ValidationConfig {
  preRollback: ValidationRule[];
  postRollback: ValidationRule[];
  timeout: number;
  parallel: boolean;
  failFast: boolean;
}

/**
 * Validation rule interface
 */
export interface ValidationRule {
  name: string;
  type: 'HEALTH_CHECK' | 'SMOKE_TEST' | 'CONTRACT_VALIDATION' | 'DEPENDENCY_CHECK';
  critical: boolean;
  timeout: number;
  retries: number;
  script?: string;
  endpoint?: string;
  expectedStatus?: number;
  expectedResponse?: any;
}

/**
 * Rollback history interface
 */
export interface RollbackHistory {
  operations: RollbackOperation[];
  totalRollbacks: number;
  successfulRollbacks: number;
  failedRollbacks: number;
  averageDuration: number;
  lastRollback?: RollbackOperation;
  mostCommonTrigger: RollbackTrigger;
  mostUsedStrategy: RollbackStrategy;
}

/**
 * State comparison interface
 */
export interface StateComparison {
  before: ContractState;
  after: ContractState;
  differences: StateDifference[];
  compatibility: boolean;
  migrationRequired: boolean;
  risks: RollbackRisk[];
}

/**
 * Contract state interface
 */
export interface ContractState {
  contract: USAContract;
  version: string;
  hash: string;
  timestamp: number;
  dependencies: Record<string, string>;
  configuration: Record<string, any>;
  metrics: Record<string, number>;
  status: string;
}

/**
 * State difference interface
 */
export interface StateDifference {
  path: string;
  type: 'ADDED' | 'REMOVED' | 'MODIFIED' | 'RENAMED';
  before: any;
  after: any;
  impact: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
}

/**
 * Rollback risk interface
 */
export interface RollbackRisk {
  type: 'DATA_LOSS' | 'COMPATIBILITY' | 'DEPENDENCY' | 'PERFORMANCE' | 'SECURITY';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  mitigation?: string;
  likelihood: number;
  impact: number;
  score: number;
}

/**
 * Recovery verification interface
 */
export interface RecoveryVerification {
  contractId: string;
  version: string;
  timestamp: number;
  checks: VerificationCheck[];
  passed: boolean;
  score: number;
  report: string;
}

/**
 * Verification check interface
 */
export interface VerificationCheck {
  name: string;
  type: string;
  passed: boolean;
  message: string;
  duration: number;
  details?: Record<string, any>;
}

/**
 * Rollback orchestrator options
 */
export interface RollbackOrchestratorOptions {
  config: RollbackConfig;
  logger?: any;
  telemetry?: any;
  storage?: any;
  git?: any;
  notifier?: any;
  validator?: any;
}

/**
 * Snapshot manager options
 */
export interface SnapshotManagerOptions {
  storageLocation: string;
  maxSnapshots: number;
  compressionEnabled: boolean;
  encryptionEnabled: boolean;
  retentionDays: number;
  logger?: any;
}

/**
 * Recovery verifier options
 */
export interface RecoveryVerifierOptions {
  timeout: number;
  parallel: boolean;
  failFast: boolean;
  retries: number;
  logger?: any;
}
