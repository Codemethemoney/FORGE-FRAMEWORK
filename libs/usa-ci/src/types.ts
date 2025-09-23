import { USAContract, ValidationResult } from '@forge/usa-contracts';
import { ComplianceReport } from '@forge/usa-compliance';
import { ScopeAnalysis } from '@forge/usa-scope';

export interface CIConfig {
  platform: 'github' | 'gitlab' | 'jenkins' | 'azure' | 'circleci' | 'bitbucket';
  workflowFile?: string;
  webhooks?: WebhookConfig[];
  notifications?: NotificationConfig;
  gates?: DeploymentGateConfig;
  autoFix?: boolean;
  blockOnWarnings?: boolean;
  requireApproval?: boolean;
}

export interface WebhookConfig {
  url: string;
  events: ('pr_opened' | 'pr_updated' | 'merge' | 'deploy' | 'failure')[];
  secret?: string;
  headers?: Record<string, string>;
}

export interface NotificationConfig {
  slack?: SlackConfig;
  teams?: TeamsConfig;
  email?: EmailConfig;
  discord?: DiscordConfig;
}

export interface SlackConfig {
  webhookUrl: string;
  channel?: string;
  mentions?: string[];
}

export interface TeamsConfig {
  webhookUrl: string;
}

export interface EmailConfig {
  smtp: {
    host: string;
    port: number;
    secure?: boolean;
    auth?: {
      user: string;
      pass: string;
    };
  };
  recipients: string[];
}

export interface DiscordConfig {
  webhookUrl: string;
  roleIds?: string[];
}

export interface DeploymentGateConfig {
  environments: string[];
  requiredChecks: string[];
  approvers?: string[];
  timeout?: number;
  autoRollback?: boolean;
}

export interface PRValidationResult {
  id: string;
  prNumber: number;
  branch: string;
  contractId: string;
  passed: boolean;
  validation: ValidationResult;
  compliance: ComplianceReport;
  scopeAnalysis: ScopeAnalysis;
  filesChanged: FileChange[];
  violations: Violation[];
  suggestions: string[];
  canMerge: boolean;
  timestamp: Date;
}

export interface FileChange {
  path: string;
  status: 'added' | 'modified' | 'deleted' | 'renamed';
  additions: number;
  deletions: number;
  patch?: string;
}

export interface Violation {
  type: 'scope' | 'contract' | 'compliance' | 'security';
  severity: 'critical' | 'high' | 'medium' | 'low';
  message: string;
  file?: string;
  line?: number;
  fixable: boolean;
  suggestion?: string;
}

export interface DeploymentGateResult {
  environment: string;
  passed: boolean;
  checks: CheckResult[];
  approvals?: ApprovalStatus[];
  canDeploy: boolean;
  blockReason?: string;
}

export interface CheckResult {
  name: string;
  status: 'passed' | 'failed' | 'pending' | 'skipped';
  message?: string;
  duration?: number;
}

export interface ApprovalStatus {
  approver: string;
  status: 'approved' | 'rejected' | 'pending';
  comment?: string;
  timestamp?: Date;
}

export interface CIScopeGateOptions {
  workDir?: string;
  config?: CIConfig;
  strict?: boolean;
  verbose?: boolean;
  dryRun?: boolean;
  parallel?: boolean;
  cacheDir?: string;
}

export interface WorkflowTemplate {
  name: string;
  platform: CIConfig['platform'];
  trigger: WorkflowTrigger;
  jobs: WorkflowJob[];
  env?: Record<string, string>;
}

export interface WorkflowTrigger {
  push?: { branches: string[] };
  pull_request?: { branches: string[]; types?: string[] };
  schedule?: { cron: string };
  workflow_dispatch?: boolean;
}

export interface WorkflowJob {
  name: string;
  steps: WorkflowStep[];
  needs?: string[];
  if?: string;
  strategy?: {
    matrix?: Record<string, any[]>;
    fail-fast?: boolean;
  };
}

export interface WorkflowStep {
  name: string;
  uses?: string;
  run?: string;
  with?: Record<string, any>;
  env?: Record<string, string>;
  if?: string;
  continue_on_error?: boolean;
}
