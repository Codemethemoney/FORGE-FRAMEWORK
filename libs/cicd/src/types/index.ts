/**
 * @fileoverview Comprehensive type definitions for CI/CD system
 * @module @forge/cicd/types
 * @version 1.0.0
 */

import { z } from 'zod';

// ============================================================================
// Pipeline Types
// ============================================================================

/**
 * Pipeline execution stages
 */
export enum PipelineStage {
  CHECKOUT = 'checkout',
  INSTALL = 'install',
  BUILD = 'build',
  LINT = 'lint',
  TEST = 'test',
  SECURITY = 'security',
  PERFORMANCE = 'performance',
  DEPLOY = 'deploy',
  VERIFY = 'verify',
  ROLLBACK = 'rollback',
  NOTIFY = 'notify'
}

/**
 * Pipeline status
 */
export enum PipelineStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  SUCCESS = 'success',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  SKIPPED = 'skipped',
  RETRYING = 'retrying'
}

/**
 * Pipeline trigger types
 */
export enum TriggerType {
  PUSH = 'push',
  PULL_REQUEST = 'pull_request',
  TAG = 'tag',
  SCHEDULE = 'schedule',
  MANUAL = 'manual',
  WEBHOOK = 'webhook',
  API = 'api'
}

/**
 * Pipeline configuration
 */
export interface PipelineConfig {
  id: string;
  name: string;
  description?: string;
  trigger: TriggerType;
  stages: PipelineStage[];
  environment: EnvironmentConfig;
  notifications: NotificationConfig;
  retryPolicy?: RetryPolicy;
  timeoutMs?: number;
  parallelism?: number;
  cachePaths?: string[];
  artifacts?: ArtifactConfig[];
  metadata?: Record<string, unknown>;
}

/**
 * Pipeline execution context
 */
export interface PipelineContext {
  pipelineId: string;
  executionId: string;
  triggeredBy: string;
  trigger: TriggerType;
  branch?: string;
  commit?: string;
  tag?: string;
  pullRequest?: number;
  environment: string;
  startTime: Date;
  endTime?: Date;
  status: PipelineStatus;
  stages: StageExecution[];
  artifacts: Artifact[];
  logs: LogEntry[];
  metrics: PipelineMetrics;
  errors?: PipelineError[];
}

/**
 * Stage execution details
 */
export interface StageExecution {
  stage: PipelineStage;
  status: PipelineStatus;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  retries?: number;
  output?: unknown;
  error?: Error;
  metrics?: StageMetrics;
}

// ============================================================================
// Deployment Types
// ============================================================================

/**
 * Deployment strategies
 */
export enum DeploymentStrategy {
  BLUE_GREEN = 'blue-green',
  CANARY = 'canary',
  ROLLING = 'rolling',
  RECREATE = 'recreate',
  A_B_TESTING = 'a-b-testing',
  FEATURE_FLAG = 'feature-flag'
}

/**
 * Deployment environments
 */
export enum Environment {
  DEVELOPMENT = 'development',
  STAGING = 'staging',
  PRODUCTION = 'production',
  QA = 'qa',
  UAT = 'uat',
  PREVIEW = 'preview',
  HOTFIX = 'hotfix'
}

/**
 * Deployment configuration
 */
export interface DeploymentConfig {
  id: string;
  name: string;
  strategy: DeploymentStrategy;
  environment: Environment;
  target: DeploymentTarget;
  version: string;
  replicas?: number;
  healthCheck?: HealthCheckConfig;
  rollback?: RollbackConfig;
  monitoring?: MonitoringConfig;
  scaling?: AutoScalingConfig;
  secrets?: SecretConfig[];
  configMaps?: ConfigMapConfig[];
  resources?: ResourceRequirements;
  metadata?: Record<string, unknown>;
}

/**
 * Deployment target
 */
export interface DeploymentTarget {
  type: 'kubernetes' | 'docker' | 'lambda' | 'ecs' | 'cloud-run' | 'vm';
  cluster?: string;
  namespace?: string;
  region?: string;
  zone?: string;
  credentials?: CredentialConfig;
}

/**
 * Deployment status
 */
export interface DeploymentStatus {
  deploymentId: string;
  status: 'pending' | 'in-progress' | 'success' | 'failed' | 'rolled-back';
  environment: Environment;
  version: string;
  startTime: Date;
  endTime?: Date;
  healthStatus?: HealthStatus;
  instances?: InstanceStatus[];
  metrics?: DeploymentMetrics;
  errors?: DeploymentError[];
}

// ============================================================================
// Security Types
// ============================================================================

/**
 * Security scan types
 */
export enum SecurityScanType {
  SAST = 'sast',           // Static Application Security Testing
  DAST = 'dast',           // Dynamic Application Security Testing
  SCA = 'sca',             // Software Composition Analysis
  CONTAINER = 'container',  // Container scanning
  IaC = 'iac',             // Infrastructure as Code scanning
  SECRET = 'secret',       // Secret detection
  LICENSE = 'license'      // License compliance
}

/**
 * Security severity levels
 */
export enum SecuritySeverity {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  INFO = 'info'
}

/**
 * Security scan configuration
 */
export interface SecurityScanConfig {
  type: SecurityScanType;
  enabled: boolean;
  tool?: string;
  threshold?: SecurityThreshold;
  ignorePaths?: string[];
  ignoreRules?: string[];
  customRules?: SecurityRule[];
}

/**
 * Security threshold configuration
 */
export interface SecurityThreshold {
  critical: number;
  high: number;
  medium: number;
  low: number;
  failOnViolation: boolean;
}

/**
 * Security vulnerability
 */
export interface SecurityVulnerability {
  id: string;
  type: SecurityScanType;
  severity: SecuritySeverity;
  title: string;
  description: string;
  cve?: string;
  cwe?: string;
  owasp?: string;
  file?: string;
  line?: number;
  column?: number;
  fixAvailable?: boolean;
  fixVersion?: string;
  references?: string[];
  exploitability?: number;
  impact?: number;
}

/**
 * Security scan result
 */
export interface SecurityScanResult {
  scanId: string;
  timestamp: Date;
  type: SecurityScanType;
  tool: string;
  duration: number;
  vulnerabilities: SecurityVulnerability[];
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  passed: boolean;
}

// ============================================================================
// Monitoring Types
// ============================================================================

/**
 * Metric types
 */
export enum MetricType {
  COUNTER = 'counter',
  GAUGE = 'gauge',
  HISTOGRAM = 'histogram',
  SUMMARY = 'summary'
}

/**
 * Monitoring configuration
 */
export interface MonitoringConfig {
  enabled: boolean;
  provider: 'prometheus' | 'datadog' | 'newrelic' | 'cloudwatch' | 'stackdriver';
  endpoint?: string;
  interval?: number;
  metrics?: MetricConfig[];
  alerts?: AlertConfig[];
  dashboards?: DashboardConfig[];
}

/**
 * Metric configuration
 */
export interface MetricConfig {
  name: string;
  type: MetricType;
  description?: string;
  labels?: string[];
  unit?: string;
  buckets?: number[];
  percentiles?: number[];
}

/**
 * Alert configuration
 */
export interface AlertConfig {
  name: string;
  condition: string;
  threshold: number;
  duration?: string;
  severity: 'critical' | 'warning' | 'info';
  channels: string[];
  message?: string;
}

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
  responseTime: number;
  throughput: number;
  errorRate: number;
  cpu: number;
  memory: number;
  latency: {
    p50: number;
    p90: number;
    p95: number;
    p99: number;
  };
  availability: number;
}

// ============================================================================
// Rollback Types
// ============================================================================

/**
 * Rollback strategies
 */
export enum RollbackStrategy {
  IMMEDIATE = 'immediate',
  GRADUAL = 'gradual',
  MANUAL = 'manual',
  AUTO = 'auto'
}

/**
 * Rollback configuration
 */
export interface RollbackConfig {
  strategy: RollbackStrategy;
  maxRevisions?: number;
  autoRollback?: boolean;
  triggers?: RollbackTrigger[];
  verification?: VerificationConfig;
  notifyChannels?: string[];
}

/**
 * Rollback trigger
 */
export interface RollbackTrigger {
  type: 'error-rate' | 'latency' | 'health-check' | 'manual' | 'alert';
  threshold?: number;
  duration?: string;
  condition?: string;
}

/**
 * Rollback status
 */
export interface RollbackStatus {
  rollbackId: string;
  deploymentId: string;
  targetVersion: string;
  status: 'initiated' | 'in-progress' | 'completed' | 'failed';
  reason: string;
  startTime: Date;
  endTime?: Date;
  verification?: VerificationResult;
}

// ============================================================================
// Health Check Types
// ============================================================================

/**
 * Health check types
 */
export enum HealthCheckType {
  HTTP = 'http',
  TCP = 'tcp',
  GRPC = 'grpc',
  EXEC = 'exec',
  CUSTOM = 'custom'
}

/**
 * Health check configuration
 */
export interface HealthCheckConfig {
  type: HealthCheckType;
  endpoint?: string;
  port?: number;
  path?: string;
  command?: string[];
  interval: number;
  timeout: number;
  retries: number;
  successThreshold?: number;
  failureThreshold?: number;
  headers?: Record<string, string>;
}

/**
 * Health status
 */
export interface HealthStatus {
  healthy: boolean;
  checks: HealthCheckResult[];
  timestamp: Date;
  details?: Record<string, unknown>;
}

/**
 * Health check result
 */
export interface HealthCheckResult {
  name: string;
  type: HealthCheckType;
  status: 'healthy' | 'unhealthy' | 'degraded';
  responseTime?: number;
  message?: string;
  error?: string;
}

// ============================================================================
// Notification Types
// ============================================================================

/**
 * Notification channels
 */
export enum NotificationChannel {
  EMAIL = 'email',
  SLACK = 'slack',
  TEAMS = 'teams',
  WEBHOOK = 'webhook',
  PAGERDUTY = 'pagerduty',
  SMS = 'sms'
}

/**
 * Notification configuration
 */
export interface NotificationConfig {
  enabled: boolean;
  channels: NotificationChannelConfig[];
  events: NotificationEvent[];
  templates?: NotificationTemplate[];
}

/**
 * Notification channel configuration
 */
export interface NotificationChannelConfig {
  type: NotificationChannel;
  name: string;
  config: Record<string, unknown>;
  filters?: NotificationFilter[];
}

/**
 * Notification events
 */
export interface NotificationEvent {
  type: 'pipeline' | 'deployment' | 'rollback' | 'alert' | 'security';
  statuses?: string[];
  environments?: Environment[];
  severity?: string[];
}

// ============================================================================
// Testing Types
// ============================================================================

/**
 * Test types
 */
export enum TestType {
  UNIT = 'unit',
  INTEGRATION = 'integration',
  E2E = 'e2e',
  PERFORMANCE = 'performance',
  LOAD = 'load',
  STRESS = 'stress',
  SECURITY = 'security',
  CHAOS = 'chaos',
  CONTRACT = 'contract',
  SMOKE = 'smoke'
}

/**
 * Test configuration
 */
export interface TestConfig {
  type: TestType;
  enabled: boolean;
  framework?: string;
  pattern?: string;
  timeout?: number;
  parallel?: boolean;
  coverage?: CoverageConfig;
  reporters?: string[];
}

/**
 * Coverage configuration
 */
export interface CoverageConfig {
  enabled: boolean;
  threshold: {
    branches?: number;
    functions?: number;
    lines?: number;
    statements?: number;
  };
  reporters?: string[];
  exclude?: string[];
}

/**
 * Test result
 */
export interface TestResult {
  type: TestType;
  passed: boolean;
  total: number;
  passed_count: number;
  failed_count: number;
  skipped_count: number;
  duration: number;
  coverage?: CoverageResult;
  failures?: TestFailure[];
}

/**
 * Coverage result
 */
export interface CoverageResult {
  branches: number;
  functions: number;
  lines: number;
  statements: number;
}

// ============================================================================
// Artifact Types
// ============================================================================

/**
 * Artifact types
 */
export enum ArtifactType {
  BUILD = 'build',
  TEST = 'test',
  COVERAGE = 'coverage',
  SECURITY = 'security',
  PERFORMANCE = 'performance',
  DOCUMENTATION = 'documentation',
  LOG = 'log',
  REPORT = 'report'
}

/**
 * Artifact configuration
 */
export interface ArtifactConfig {
  name: string;
  type: ArtifactType;
  path: string;
  retention?: number;
  compress?: boolean;
  encrypt?: boolean;
}

/**
 * Artifact metadata
 */
export interface Artifact {
  id: string;
  name: string;
  type: ArtifactType;
  path: string;
  size: number;
  checksum: string;
  created: Date;
  expires?: Date;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * Pipeline error
 */
export class PipelineError extends Error {
  constructor(
    message: string,
    public stage?: PipelineStage,
    public code?: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'PipelineError';
  }
}

/**
 * Deployment error
 */
export class DeploymentError extends Error {
  constructor(
    message: string,
    public environment?: Environment,
    public code?: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'DeploymentError';
  }
}

/**
 * Security error
 */
export class SecurityError extends Error {
  constructor(
    message: string,
    public vulnerabilities?: SecurityVulnerability[],
    public code?: string
  ) {
    super(message);
    this.name = 'SecurityError';
  }
}

// ============================================================================
// Validation Schemas
// ============================================================================

/**
 * Pipeline configuration schema
 */
export const PipelineConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  trigger: z.nativeEnum(TriggerType),
  stages: z.array(z.nativeEnum(PipelineStage)),
  environment: z.record(z.unknown()),
  notifications: z.record(z.unknown()),
  retryPolicy: z.object({
    maxRetries: z.number(),
    backoff: z.string()
  }).optional(),
  timeoutMs: z.number().optional(),
  parallelism: z.number().optional()
});

/**
 * Deployment configuration schema
 */
export const DeploymentConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  strategy: z.nativeEnum(DeploymentStrategy),
  environment: z.nativeEnum(Environment),
  version: z.string(),
  replicas: z.number().optional(),
  healthCheck: z.record(z.unknown()).optional(),
  rollback: z.record(z.unknown()).optional(),
  monitoring: z.record(z.unknown()).optional()
});

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Environment configuration
 */
export interface EnvironmentConfig {
  variables?: Record<string, string>;
  secrets?: string[];
  configMaps?: string[];
}

/**
 * Credential configuration
 */
export interface CredentialConfig {
  type: 'basic' | 'bearer' | 'oauth2' | 'aws' | 'gcp' | 'azure';
  data: Record<string, string>;
}

/**
 * Retry policy
 */
export interface RetryPolicy {
  maxRetries: number;
  backoff: 'exponential' | 'linear' | 'constant';
  initialDelayMs?: number;
  maxDelayMs?: number;
}

/**
 * Resource requirements
 */
export interface ResourceRequirements {
  cpu?: {
    request?: string;
    limit?: string;
  };
  memory?: {
    request?: string;
    limit?: string;
  };
  storage?: {
    size?: string;
    class?: string;
  };
}

/**
 * Log entry
 */
export interface LogEntry {
  timestamp: Date;
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  stage?: PipelineStage;
  metadata?: Record<string, unknown>;
}

/**
 * Pipeline metrics
 */
export interface PipelineMetrics {
  duration: number;
  queueTime?: number;
  executionTime: number;
  stages: Record<string, StageMetrics>;
}

/**
 * Stage metrics
 */
export interface StageMetrics {
  duration: number;
  cpu?: number;
  memory?: number;
  io?: number;
}

/**
 * Deployment metrics
 */
export interface DeploymentMetrics {
  deploymentTime: number;
  instancesDeployed: number;
  healthCheckTime?: number;
  rollbackTime?: number;
  downtime?: number;
}

/**
 * Instance status
 */
export interface InstanceStatus {
  id: string;
  status: 'running' | 'pending' | 'failed' | 'terminated';
  health?: 'healthy' | 'unhealthy' | 'unknown';
  version: string;
  startTime: Date;
  metrics?: PerformanceMetrics;
}

/**
 * Verification configuration
 */
export interface VerificationConfig {
  type: 'smoke' | 'functional' | 'performance';
  tests?: string[];
  timeout?: number;
  successCriteria?: Record<string, unknown>;
}

/**
 * Verification result
 */
export interface VerificationResult {
  passed: boolean;
  tests: Array<{
    name: string;
    passed: boolean;
    duration: number;
    error?: string;
  }>;
  metrics?: Record<string, number>;
}

/**
 * Notification template
 */
export interface NotificationTemplate {
  name: string;
  subject?: string;
  body: string;
  format?: 'text' | 'html' | 'markdown';
}

/**
 * Notification filter
 */
export interface NotificationFilter {
  field: string;
  operator: 'equals' | 'contains' | 'regex' | 'in';
  value: unknown;
}

/**
 * Test failure
 */
export interface TestFailure {
  test: string;
  error: string;
  stack?: string;
  file?: string;
  line?: number;
}

/**
 * Secret configuration
 */
export interface SecretConfig {
  name: string;
  provider: 'vault' | 'aws-secrets' | 'gcp-secrets' | 'azure-keyvault' | 'k8s';
  path: string;
  key?: string;
  version?: string;
}

/**
 * ConfigMap configuration
 */
export interface ConfigMapConfig {
  name: string;
  data?: Record<string, string>;
  files?: Array<{
    key: string;
    path: string;
  }>;
}

/**
 * Security rule
 */
export interface SecurityRule {
  id: string;
  pattern: string;
  severity: SecuritySeverity;
  message: string;
  fix?: string;
}

/**
 * Dashboard configuration
 */
export interface DashboardConfig {
  name: string;
  title: string;
  panels: Array<{
    title: string;
    type: 'graph' | 'stat' | 'table' | 'heatmap';
    query: string;
    position: { x: number; y: number; w: number; h: number };
  }>;
  variables?: Array<{
    name: string;
    query: string;
    default?: string;
  }>;
  refresh?: string;
}

/**
 * Auto-scaling configuration
 */
export interface AutoScalingConfig {
  enabled: boolean;
  minReplicas: number;
  maxReplicas: number;
  metrics: Array<{
    type: 'cpu' | 'memory' | 'custom';
    target: number;
    name?: string;
  }>;
  behavior?: {
    scaleUp?: {
      stabilization?: number;
      policies?: ScalingPolicy[];
    };
    scaleDown?: {
      stabilization?: number;
      policies?: ScalingPolicy[];
    };
  };
}

/**
 * Scaling policy
 */
export interface ScalingPolicy {
  type: 'pods' | 'percent';
  value: number;
  period: number;
}

// Removed self-reference circular dependency
