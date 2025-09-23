import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { CIScopeGate } from '../src/ci-gate';
import { PRValidator } from '../src/pr-validator';
import { DeploymentGate } from '../src/deployment-gate';
import { WebhookNotifier } from '../src/webhook-notifier';
import { USAContract } from '@forge/usa-contracts';

// Mock modules
vi.mock('child_process', () => ({
  exec: vi.fn((cmd, opts, cb) => {
    if (cb) {
      cb(null, { stdout: 'mocked output', stderr: '' });
    }
  }),
  promisify: vi.fn(() => vi.fn().mockResolvedValue({ stdout: 'mocked output', stderr: '' }))
}));

vi.mock('@forge/usa-contracts', () => ({
  ContractValidator: vi.fn().mockImplementation(() => ({
    validate: vi.fn().mockResolvedValue({ valid: true, errors: [] })
  }))
}));

vi.mock('@forge/usa-scope', () => ({
  ScopeCalculator: vi.fn().mockImplementation(() => ({
    analyze: vi.fn().mockResolvedValue({ violations: [] })
  }))
}));

vi.mock('@forge/usa-compliance', () => ({
  ComplianceValidator: vi.fn().mockImplementation(() => ({
    validate: vi.fn().mockResolvedValue({ 
      passed: true, 
      issues: [],
      summary: 'All checks passed'
    })
  }))
}));

describe('CI Scope Gate', () => {
  let ciGate: CIScopeGate;
  const mockContract: USAContract = {
    id: 'test-contract',
    version: '1.0.0',
    metadata: {
      title: 'Test Contract',
      description: 'Test contract for CI validation',
      author: 'test@example.com',
      tags: ['test'],
      priority: 'medium'
    },
    scope: {
      included: ['src/**/*.ts'],
      excluded: ['**/*.test.ts'],
      boundary: {
        maxFiles: 50,
        maxComplexity: 20,
        allowedDependencies: []
      }
    },
    validation: {
      rules: [],
      coverage: {
        threshold: 80,
        branches: true,
        functions: true,
        lines: true,
        statements: true
      }
    }
  };

  beforeEach(() => {
    ciGate = new CIScopeGate({
      config: {
        platform: 'github',
        blockOnWarnings: false,
        autoFix: false
      }
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('validatePR', () => {
    it('should validate a PR successfully', async () => {
      const result = await ciGate.validatePR(mockContract, 123, 'feature/test');

      expect(result).toBeDefined();
      expect(result.passed).toBe(true);
      expect(result.prNumber).toBe(123);
      expect(result.branch).toBe('feature/test');
      expect(result.contractId).toBe('test-contract');
      expect(result.violations).toHaveLength(0);
      expect(result.canMerge).toBe(true);
    });

    it('should handle validation failures', async () => {
      const scopeCalculator = (ciGate as any).scopeCalculator;
      vi.spyOn(scopeCalculator, 'analyze').mockResolvedValue({
        violations: [{
          message: 'File outside scope',
          file: 'outside.ts',
          suggestion: 'Update contract scope'
        }]
      });

      const result = await ciGate.validatePR(mockContract, 124, 'feature/fail');

      expect(result.passed).toBe(false);
      expect(result.violations).toHaveLength(1);
      expect(result.violations[0].type).toBe('scope');
      expect(result.canMerge).toBe(false);
    });

    it('should emit events during validation', async () => {
      const startSpy = vi.fn();
      const completeSpy = vi.fn();
      
      ciGate.on('pr:validation:start', startSpy);
      ciGate.on('pr:validation:complete', completeSpy);

      await ciGate.validatePR(mockContract, 125, 'feature/events');

      expect(startSpy).toHaveBeenCalledWith({
        prNumber: 125,
        branch: 'feature/events',
        contractId: 'test-contract'
      });
      expect(completeSpy).toHaveBeenCalled();
    });
  });

  describe('checkDeploymentGate', () => {
    it('should check deployment gate successfully', async () => {
      const result = await ciGate.checkDeploymentGate(mockContract, 'production');

      expect(result).toBeDefined();
      expect(result.environment).toBe('production');
      expect(result.passed).toBe(true);
      expect(result.checks).toBeDefined();
      expect(result.checks.length).toBeGreaterThan(0);
      expect(result.canDeploy).toBe(true);
    });

    it('should block deployment on failed checks', async () => {
      const execAsync = vi.fn().mockRejectedValue(new Error('Check failed'));
      (ciGate as any).execAsync = execAsync;

      const result = await ciGate.checkDeploymentGate(mockContract, 'production');

      expect(result.passed).toBe(false);
      expect(result.canDeploy).toBe(false);
      expect(result.blockReason).toBeDefined();
    });

    it('should respect environment restrictions', async () => {
      ciGate = new CIScopeGate({
        config: {
          platform: 'github',
          gates: {
            environments: ['staging'],
            requiredChecks: [],
            autoRollback: false
          }
        }
      });

      await expect(ciGate.checkDeploymentGate(mockContract, 'production'))
        .rejects
        .toThrow("Environment 'production' not allowed");
    });
  });

  describe('generateWorkflow', () => {
    it('should generate GitHub workflow', async () => {
      const workflow = await ciGate.generateWorkflow(mockContract);

      expect(workflow).toContain('name: US-A Contract Validation');
      expect(workflow).toContain('test-contract');
      expect(workflow).toContain('on:');
      expect(workflow).toContain('pull_request:');
      expect(workflow).toContain('jobs:');
      expect(workflow).toContain('validate-contract:');
    });

    it('should generate GitLab CI configuration', async () => {
      ciGate = new CIScopeGate({
        config: {
          platform: 'gitlab'
        }
      });

      const workflow = await ciGate.generateWorkflow(mockContract);

      expect(workflow).toContain('stages:');
      expect(workflow).toContain('validate');
      expect(workflow).toContain('compliance');
      expect(workflow).toContain('CONTRACT_ID: "test-contract"');
    });

    it('should generate Jenkinsfile', async () => {
      ciGate = new CIScopeGate({
        config: {
          platform: 'jenkins'
        }
      });

      const workflow = await ciGate.generateWorkflow(mockContract);

      expect(workflow).toContain('pipeline {');
      expect(workflow).toContain('agent any');
      expect(workflow).toContain('stages {');
      expect(workflow).toContain('CONTRACT_ID = \'test-contract\'');
    });

    it('should throw error for unsupported platform', async () => {
      ciGate = new CIScopeGate({
        config: {
          platform: 'unsupported' as any
        }
      });

      await expect(ciGate.generateWorkflow(mockContract))
        .rejects
        .toThrow('Unsupported CI platform: unsupported');
    });
  });
});

describe('PR Validator', () => {
  let prValidator: PRValidator;
  const mockContract: USAContract = {
    id: 'test-contract',
    version: '1.0.0',
    metadata: {
      title: 'Test Contract'
    },
    scope: {
      included: ['src/**/*.ts'],
      excluded: ['**/*.test.ts']
    },
    validation: {
      rules: []
    }
  } as USAContract;

  beforeEach(() => {
    prValidator = new PRValidator({
      requireTests: true,
      requireDocs: true,
      blockOnWarnings: false
    });
  });

  describe('validate', () => {
    it('should validate PR data', async () => {
      const prData = {
        number: 100,
        title: 'feat: Add new feature',
        description: 'This PR adds a new feature with comprehensive testing and documentation',
        branch: 'feature/new',
        baseBranch: 'main',
        files: [
          { path: 'src/feature.ts', status: 'added' as const, additions: 50, deletions: 0 },
          { path: 'src/feature.test.ts', status: 'added' as const, additions: 100, deletions: 0 },
          { path: 'README.md', status: 'modified' as const, additions: 10, deletions: 2 }
        ],
        author: 'developer'
      };

      const result = await prValidator.validate(mockContract, prData);

      expect(result.passed).toBe(true);
      expect(result.prNumber).toBe(100);
      expect(result.violations).toHaveLength(0);
      expect(result.canMerge).toBe(true);
    });

    it('should detect missing tests', async () => {
      const prData = {
        number: 101,
        title: 'feat: Add feature without tests',
        description: 'Adding feature',
        branch: 'feature/no-tests',
        baseBranch: 'main',
        files: [
          { path: 'src/feature.ts', status: 'added' as const, additions: 50, deletions: 0 }
        ],
        author: 'developer'
      };

      const result = await prValidator.validate(mockContract, prData);

      expect(result.passed).toBe(false);
      expect(result.violations.some(v => 
        v.message.includes('No test files found')
      )).toBe(true);
    });

    it('should detect missing documentation', async () => {
      const prData = {
        number: 102,
        title: 'feat: Add feature',
        description: 'Adding feature',
        branch: 'feature/no-docs',
        baseBranch: 'main',
        files: [
          { path: 'libs/new-lib/src/index.ts', status: 'added' as const, additions: 100, deletions: 0 },
          { path: 'libs/new-lib/src/index.test.ts', status: 'added' as const, additions: 50, deletions: 0 }
        ],
        author: 'developer'
      };

      const result = await prValidator.validate(mockContract, prData);

      const docViolation = result.violations.find(v => 
        v.message.includes('Documentation not updated')
      );
      expect(docViolation).toBeDefined();
      expect(docViolation?.severity).toBe('low');
    });

    it('should detect sensitive files', async () => {
      const prData = {
        number: 103,
        title: 'fix: Update config',
        description: 'Updating configuration',
        branch: 'fix/config',
        baseBranch: 'main',
        files: [
          { path: '.env', status: 'modified' as const, additions: 5, deletions: 1 },
          { path: 'private.key', status: 'added' as const, additions: 30, deletions: 0 }
        ],
        author: 'developer'
      };

      const result = await prValidator.validate(mockContract, prData);

      expect(result.passed).toBe(false);
      const securityViolations = result.violations.filter(v => v.type === 'security');
      expect(securityViolations).toHaveLength(2);
      expect(securityViolations[0].severity).toBe('critical');
    });
  });

  describe('generatePRComment', () => {
    it('should generate markdown comment for passed validation', () => {
      const result = {
        passed: true,
        prNumber: 100,
        branch: 'feature/test',
        contractId: 'test-contract',
        filesChanged: [],
        violations: [],
        suggestions: [],
        canMerge: true,
        timestamp: new Date()
      } as any;

      const comment = prValidator.generatePRComment(result);

      expect(comment).toContain('✅ **PASSED**');
      expect(comment).toContain('Can Merge: Yes ✅');
      expect(comment).not.toContain('Violations');
    });

    it('should generate markdown comment for failed validation', () => {
      const result = {
        passed: false,
        prNumber: 101,
        branch: 'feature/fail',
        contractId: 'test-contract',
        filesChanged: [],
        violations: [
          {
            type: 'scope' as const,
            severity: 'critical' as const,
            message: 'File outside scope boundary',
            file: 'outside.ts',
            fixable: false
          }
        ],
        suggestions: ['Update contract scope'],
        canMerge: false,
        timestamp: new Date()
      } as any;

      const comment = prValidator.generatePRComment(result);

      expect(comment).toContain('❌ **FAILED**');
      expect(comment).toContain('Can Merge: No ❌');
      expect(comment).toContain('Violations');
      expect(comment).toContain('File outside scope boundary');
      expect(comment).toContain('Update contract scope');
    });
  });
});

describe('Deployment Gate', () => {
  let deploymentGate: DeploymentGate;
  const mockContract: USAContract = {
    id: 'test-contract',
    version: '1.0.0',
    metadata: {},
    scope: {},
    validation: {}
  } as USAContract;

  beforeEach(() => {
    deploymentGate = new DeploymentGate({
      environment: 'production',
      config: {
        environments: ['staging', 'production'],
        requiredChecks: ['contract_validation', 'tests_passed'],
        autoRollback: false
      }
    });
  });

  describe('check', () => {
    it('should pass all checks', async () => {
      const result = await deploymentGate.check(mockContract);

      expect(result.environment).toBe('production');
      expect(result.passed).toBe(true);
      expect(result.checks).toBeDefined();
      expect(result.checks.length).toBeGreaterThan(0);
      expect(result.canDeploy).toBe(true);
    });

    it('should block deployment on failed checks', async () => {
      const runCheck = vi.spyOn(deploymentGate as any, 'runCheck');
      runCheck.mockResolvedValueOnce({
        name: 'contract_validation',
        status: 'failed',
        message: 'Contract validation failed'
      });

      const result = await deploymentGate.check(mockContract);

      expect(result.passed).toBe(false);
      expect(result.canDeploy).toBe(false);
      expect(result.blockReason).toContain('Failed checks');
    });

    it('should require approvals when configured', async () => {
      deploymentGate = new DeploymentGate({
        environment: 'production',
        config: {
          environments: ['production'],
          requiredChecks: [],
          approvers: ['team-lead', 'security-team'],
          autoRollback: false
        }
      });

      const result = await deploymentGate.check(mockContract);

      expect(result.approvals).toBeDefined();
      expect(result.approvals).toHaveLength(2);
      expect(result.passed).toBe(false);
      expect(result.blockReason).toContain('Pending approvals');
    });
  });

  describe('generateReport', () => {
    it('should generate deployment report', () => {
      const result = {
        environment: 'production',
        passed: true,
        checks: [
          { name: 'contract_validation', status: 'passed' as const, message: 'Valid' },
          { name: 'tests_passed', status: 'passed' as const, message: 'All tests passed' }
        ],
        canDeploy: true
      } as any;

      const report = deploymentGate.generateReport(result);

      expect(report).toContain('Deployment Gate Report');
      expect(report).toContain('Environment: production');
      expect(report).toContain('Status: ✅ PASSED');
      expect(report).toContain('contract_validation');
      expect(report).toContain('tests_passed');
    });
  });
});

describe('Webhook Notifier', () => {
  let notifier: WebhookNotifier;

  beforeEach(() => {
    notifier = new WebhookNotifier({
      config: {
        slack: {
          webhookUrl: 'https://hooks.slack.com/test',
          channel: '#test'
        }
      },
      webhooks: [{
        url: 'https://example.com/webhook',
        events: ['pr_opened', 'pr_updated'],
        secret: 'test-secret'
      }]
    });

    // Mock fetch
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      statusText: 'OK'
    } as any);
  });

  describe('notifyPRValidation', () => {
    it('should send PR validation notification', async () => {
      const result = {
        passed: true,
        prNumber: 100,
        branch: 'feature/test',
        contractId: 'test-contract',
        filesChanged: [],
        violations: [],
        suggestions: [],
        canMerge: true,
        timestamp: new Date()
      } as any;

      await notifier.notifyPRValidation(result);

      expect(global.fetch).toHaveBeenCalled();
      const calls = (global.fetch as any).mock.calls;
      expect(calls.some((call: any[]) => 
        call[0].includes('slack.com')
      )).toBe(true);
    });
  });

  describe('notifyDeploymentGate', () => {
    it('should send deployment gate notification', async () => {
      const result = {
        environment: 'production',
        passed: true,
        checks: [],
        canDeploy: true
      } as any;

      await notifier.notifyDeploymentGate(result);

      expect(global.fetch).toHaveBeenCalled();
    });
  });
});
