// Main exports for USA CI library
export * from './types';
export * from './ci-gate';
export * from './pr-validator';
export * from './deployment-gate';
export * from './webhook-notifier';

// Platform integrations
export * from './platforms/github';
export * from './platforms/gitlab';

// Re-export common utilities
export { CIScopeGate } from './ci-gate';
export { PRValidator } from './pr-validator';
export { DeploymentGate } from './deployment-gate';
export { WebhookNotifier } from './webhook-notifier';
export { GitHubIntegration } from './platforms/github';
export { GitLabIntegration } from './platforms/gitlab';

// Default configuration
export const defaultCIConfig = {
  platform: 'github' as const,
  blockOnWarnings: false,
  autoFix: false,
  requireApproval: true,
  gates: {
    environments: ['staging', 'production'],
    requiredChecks: [
      'contract_validation',
      'tests_passed',
      'security_scan',
      'compliance_check'
    ],
    timeout: 3600,
    autoRollback: true
  },
  notifications: {
    slack: process.env.SLACK_WEBHOOK ? {
      webhookUrl: process.env.SLACK_WEBHOOK,
      channel: '#deployments'
    } : undefined,
    teams: process.env.TEAMS_WEBHOOK ? {
      webhookUrl: process.env.TEAMS_WEBHOOK
    } : undefined
  }
};
