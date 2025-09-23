/**
 * Launch Core Types
 * Defines types for production launch orchestration
 */

export enum LaunchPhase {
  PRE_FLIGHT = 'pre-flight',
  DEPLOYMENT = 'deployment',
  VALIDATION = 'validation',
  CUTOVER = 'cutover',
  POST_LAUNCH = 'post-launch',
  MONITORING = 'monitoring',
}

export enum DeploymentStrategy {
  BLUE_GREEN = 'blue-green',
  CANARY = 'canary',
  ROLLING = 'rolling',
  FEATURE_FLAG = 'feature-flag',
}

export enum LaunchStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in-progress',
  VALIDATING = 'validating',
  COMPLETED = 'completed',
  ROLLED_BACK = 'rolled-back',
  FAILED = 'failed',
}

export interface LaunchConfig {
  projectId: string;
  version: string;
  strategy: DeploymentStrategy;
  environment: 'production' | 'staging' | 'canary';
  regions: string[];
  features: FeatureFlag[];
  healthChecks: HealthCheck[];
  rollbackThresholds: RollbackThreshold[];
  monitoring: MonitoringConfig;
  notifications: NotificationConfig;
}

export interface FeatureFlag {
  id: string;
  name: string;
  enabled: boolean;
  percentage: number;
  userSegments?: string[];
  metadata?: Record<string, any>;
}

export interface HealthCheck {
  name: string;
  endpoint: string;
  interval: number;
  timeout: number;
  successThreshold: number;
  failureThreshold: number;
  expectedStatus?: number;
  expectedBody?: string;
}

export interface RollbackThreshold {
  metric: string;
  threshold: number;
  duration: number;
  action: 'alert' | 'rollback' | 'scale-down';
}

export interface MonitoringConfig {
  dashboardUrl: string;
  alertChannels: string[];
  metricsEndpoint: string;
  logAggregator: string;
  tracingEnabled: boolean;
}

export interface NotificationConfig {
  slack?: {
    webhook: string;
    channel: string;
  };
  email?: {
    recipients: string[];
    smtp: string;
  };
  pagerduty?: {
    serviceKey: string;
  };
}

export interface LaunchResult {
  launchId: string;
  status: LaunchStatus;
  phase: LaunchPhase;
  startTime: Date;
  endTime?: Date;
  version: string;
  deploymentStrategy: DeploymentStrategy;
  metrics: LaunchMetrics;
  errors: LaunchError[];
  rollbackInfo?: RollbackInfo;
}

export interface LaunchMetrics {
  deploymentDuration: number;
  validationDuration: number;
  totalDuration: number;
  successRate: number;
  errorRate: number;
  rollbackRate: number;
  affectedUsers: number;
  regionMetrics: Map<string, RegionMetrics>;
}

export interface RegionMetrics {
  region: string;
  status: LaunchStatus;
  latency: number;
  errorRate: number;
  trafficPercentage: number;
}

export interface LaunchError {
  phase: LaunchPhase;
  timestamp: Date;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  component: string;
  stackTrace?: string;
  metadata?: Record<string, any>;
}

export interface RollbackInfo {
  triggeredAt: Date;
  reason: string;
  previousVersion: string;
  duration: number;
  success: boolean;
}

export interface PreFlightCheck {
  name: string;
  description: string;
  validator: () => Promise<boolean>;
  required: boolean;
  timeout: number;
}

export interface ValidationResult {
  check: string;
  passed: boolean;
  message?: string;
  duration: number;
  metadata?: Record<string, any>;
}

export interface TrafficSplitConfig {
  version: string;
  percentage: number;
  userSegments?: string[];
  regions?: string[];
  startTime?: Date;
  endTime?: Date;
}

export interface DeploymentManifest {
  apiVersion: string;
  kind: 'Deployment' | 'Service' | 'ConfigMap' | 'Secret';
  metadata: {
    name: string;
    namespace: string;
    labels: Record<string, string>;
    annotations?: Record<string, string>;
  };
  spec: Record<string, any>;
}
