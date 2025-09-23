/**
 * Iteration Engine Types
 * Defines types for continuous improvement and iteration
 */

export enum IterationPhase {
  ANALYSIS = 'analysis',
  PLANNING = 'planning',
  IMPLEMENTATION = 'implementation',
  VALIDATION = 'validation',
  DEPLOYMENT = 'deployment',
  MONITORING = 'monitoring',
}

export enum IterationType {
  PERFORMANCE = 'performance',
  FEATURE = 'feature',
  BUG_FIX = 'bug-fix',
  SECURITY = 'security',
  OPTIMIZATION = 'optimization',
  EXPERIMENT = 'experiment',
}

export enum IterationPriority {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
}

export interface IterationConfig {
  projectId: string;
  environment: string;
  metricsEndpoint: string;
  feedbackEndpoint: string;
  mlModelEndpoint?: string;
  experimentConfig?: ExperimentConfig;
  automationLevel: 'full' | 'semi' | 'manual';
  approvalRequired: boolean;
  rollbackThreshold: number;
}

export interface IterationPlan {
  id: string;
  type: IterationType;
  priority: IterationPriority;
  title: string;
  description: string;
  hypothesis?: string;
  successCriteria: SuccessCriteria[];
  changes: ProposedChange[];
  estimatedImpact: ImpactEstimate;
  riskAssessment: RiskAssessment;
  rollbackPlan: RollbackPlan;
  schedule: IterationSchedule;
  approvals: Approval[];
  status: 'draft' | 'approved' | 'in-progress' | 'completed' | 'rolled-back';
}

export interface ProposedChange {
  component: string;
  type: 'code' | 'config' | 'infrastructure' | 'feature-flag';
  description: string;
  diff?: string;
  testCoverage: number;
  dependencies: string[];
}

export interface SuccessCriteria {
  metric: string;
  target: number;
  comparison: 'greater' | 'less' | 'equal';
  timeframe: number; // in milliseconds
  confidence: number; // statistical confidence level
}

export interface ImpactEstimate {
  performance: {
    latency: number; // percentage change
    throughput: number;
    errorRate: number;
  };
  business: {
    revenue: number;
    userSatisfaction: number;
    engagement: number;
  };
  technical: {
    complexity: number; // 1-10 scale
    maintainability: number;
    scalability: number;
  };
}

export interface RiskAssessment {
  level: 'low' | 'medium' | 'high';
  factors: RiskFactor[];
  mitigations: Mitigation[];
  acceptanceThreshold: number;
}

export interface RiskFactor {
  name: string;
  probability: number; // 0-1
  impact: number; // 1-10
  description: string;
}

export interface Mitigation {
  riskFactor: string;
  strategy: string;
  effectiveness: number; // 0-1
}

export interface RollbackPlan {
  automatic: boolean;
  triggers: RollbackTrigger[];
  steps: string[];
  estimatedTime: number; // in milliseconds
}

export interface RollbackTrigger {
  metric: string;
  threshold: number;
  duration: number;
  action: 'alert' | 'rollback' | 'pause';
}

export interface IterationSchedule {
  startTime: Date;
  endTime?: Date;
  phases: PhaseSchedule[];
  maintenanceWindow?: MaintenanceWindow;
}

export interface PhaseSchedule {
  phase: IterationPhase;
  startTime: Date;
  duration: number;
  checkpoints: Checkpoint[];
}

export interface Checkpoint {
  name: string;
  time: Date;
  criteria: string[];
  required: boolean;
}

export interface MaintenanceWindow {
  start: Date;
  duration: number;
  affectedServices: string[];
  notificationsSent: boolean;
}

export interface Approval {
  approver: string;
  role: string;
  status: 'pending' | 'approved' | 'rejected';
  timestamp?: Date;
  comments?: string;
}

export interface FeedbackData {
  source: 'user' | 'monitoring' | 'ml' | 'manual';
  type: 'bug' | 'performance' | 'feature-request' | 'improvement';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  affectedUsers?: number;
  frequency?: number;
  metadata?: Record<string, any>;
}

export interface MetricsSnapshot {
  timestamp: Date;
  performance: {
    p50Latency: number;
    p95Latency: number;
    p99Latency: number;
    throughput: number;
    errorRate: number;
    successRate: number;
  };
  resource: {
    cpuUsage: number;
    memoryUsage: number;
    diskIO: number;
    networkIO: number;
  };
  business: {
    activeUsers: number;
    conversionRate: number;
    revenue: number;
    churnRate: number;
  };
  custom: Record<string, number>;
}

export interface ExperimentConfig {
  enabled: boolean;
  type: 'ab-test' | 'multivariate' | 'canary';
  variants: ExperimentVariant[];
  allocation: AllocationStrategy;
  duration: number;
  minimumSampleSize: number;
  statisticalSignificance: number;
}

export interface ExperimentVariant {
  id: string;
  name: string;
  description: string;
  changes: ProposedChange[];
  allocation: number; // percentage
  enabled: boolean;
}

export interface AllocationStrategy {
  type: 'random' | 'weighted' | 'user-segment';
  segments?: UserSegment[];
  weights?: Map<string, number>;
}

export interface UserSegment {
  id: string;
  name: string;
  criteria: Record<string, any>;
  size: number;
}

export interface OptimizationSuggestion {
  id: string;
  type: 'performance' | 'cost' | 'reliability' | 'security';
  title: string;
  description: string;
  expectedImprovement: number; // percentage
  implementation: ProposedChange[];
  confidence: number; // 0-1
  source: 'ml' | 'rule-based' | 'manual';
  priority: IterationPriority;
}

export interface IterationResult {
  iterationId: string;
  status: 'success' | 'partial' | 'failure' | 'rolled-back';
  startTime: Date;
  endTime: Date;
  metricsBefore: MetricsSnapshot;
  metricsAfter: MetricsSnapshot;
  improvements: PerformanceImprovement[];
  issues: Issue[];
  learnings: Learning[];
  nextSteps: string[];
}

export interface PerformanceImprovement {
  metric: string;
  before: number;
  after: number;
  improvement: number; // percentage
  significant: boolean;
}

export interface Issue {
  type: 'bug' | 'regression' | 'instability';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  resolution?: string;
  timestamp: Date;
}

export interface Learning {
  category: 'performance' | 'reliability' | 'user-experience' | 'process';
  insight: string;
  recommendation: string;
  confidence: number;
}