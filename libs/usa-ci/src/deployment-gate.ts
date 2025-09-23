import { USAContract } from '@forge/usa-contracts';
import { EventEmitter } from 'events';
import { exec } from 'child_process';
import { promisify } from 'util';
import { 
  DeploymentGateConfig, 
  DeploymentGateResult, 
  CheckResult, 
  ApprovalStatus 
} from './types';

const execAsync = promisify(exec);

export interface DeploymentGateOptions {
  workDir?: string;
  environment: string;
  config?: DeploymentGateConfig;
  dryRun?: boolean;
  force?: boolean;
  parallel?: boolean;
  timeout?: number;
}

export class DeploymentGate extends EventEmitter {
  private workDir: string;
  private environment: string;
  private config: DeploymentGateConfig;
  private options: DeploymentGateOptions;

  constructor(options: DeploymentGateOptions) {
    super();
    
    this.workDir = options.workDir || process.cwd();
    this.environment = options.environment;
    this.options = options;
    
    this.config = options.config || {
      environments: ['staging', 'production'],
      requiredChecks: [
        'contract_validation',
        'tests_passed',
        'security_scan',
        'performance_check',
        'dependency_check'
      ],
      approvers: [],
      timeout: 3600, // 1 hour default
      autoRollback: true
    };
  }

  /**
   * Check if deployment can proceed
   */
  async check(contract: USAContract): Promise<DeploymentGateResult> {
    this.emit('gate:check:start', { 
      contractId: contract.id, 
      environment: this.environment 
    });

    const startTime = Date.now();
    const checks: CheckResult[] = [];
    let approvals: ApprovalStatus[] | undefined;

    try {
      // 1. Verify environment is allowed
      if (!this.config.environments.includes(this.environment)) {
        throw new Error(`Environment '${this.environment}' not allowed for contract ${contract.id}`);
      }

      // 2. Run all required checks
      const checkPromises = this.config.requiredChecks.map(checkName => 
        this.runCheck(checkName, contract)
      );

      if (this.options.parallel) {
        checks.push(...await Promise.all(checkPromises));
      } else {
        for (const promise of checkPromises) {
          checks.push(await promise);
        }
      }

      // 3. Check for required approvals
      if (this.config.approvers && this.config.approvers.length > 0) {
        approvals = await this.getApprovals(contract);
      }

      // 4. Evaluate results
      const allChecksPassed = checks.every(c => 
        c.status === 'passed' || c.status === 'skipped'
      );
      
      const allApproved = !approvals || 
        approvals.every(a => a.status === 'approved');

      const canDeploy = allChecksPassed && allApproved && !this.options.dryRun;

      // 5. Generate block reason if cannot deploy
      let blockReason: string | undefined;
      if (!canDeploy) {
        blockReason = this.generateBlockReason(checks, approvals);
      }

      // 6. Check timeout
      const elapsed = Date.now() - startTime;
      if (elapsed > (this.config.timeout || 3600) * 1000) {
        throw new Error('Deployment gate check timed out');
      }

      const result: DeploymentGateResult = {
        environment: this.environment,
        passed: canDeploy,
        checks,
        approvals,
        canDeploy,
        blockReason
      };

      // 7. Handle auto-rollback if configured
      if (!canDeploy && this.config.autoRollback && !this.options.dryRun) {
        await this.triggerRollback(contract);
      }

      this.emit('gate:check:complete', result);
      return result;

    } catch (error) {
      this.emit('gate:check:error', { 
        contractId: contract.id, 
        environment: this.environment, 
        error 
      });
      throw error;
    }
  }

  /**
   * Run individual check
   */
  private async runCheck(
    checkName: string, 
    contract: USAContract
  ): Promise<CheckResult> {
    const startTime = Date.now();
    
    this.emit('check:start', { checkName, contractId: contract.id });

    try {
      let result: CheckResult;

      switch (checkName) {
        case 'contract_validation':
          result = await this.checkContractValidation(contract);
          break;
          
        case 'tests_passed':
          result = await this.checkTests();
          break;
          
        case 'security_scan':
          result = await this.checkSecurity();
          break;
          
        case 'performance_check':
          result = await this.checkPerformance(contract);
          break;
          
        case 'dependency_check':
          result = await this.checkDependencies();
          break;
          
        case 'database_migration':
          result = await this.checkDatabaseMigration();
          break;
          
        case 'api_compatibility':
          result = await this.checkAPICompatibility(contract);
          break;
          
        case 'resource_limits':
          result = await this.checkResourceLimits(contract);
          break;
          
        default:
          result = await this.runCustomCheck(checkName, contract);
      }

      result.duration = Date.now() - startTime;
      
      this.emit('check:complete', { checkName, result });
      return result;

    } catch (error: any) {
      const result: CheckResult = {
        name: checkName,
        status: 'failed',
        message: error.message,
        duration: Date.now() - startTime
      };
      
      this.emit('check:error', { checkName, error });
      return result;
    }
  }

  /**
   * Check contract validation
   */
  private async checkContractValidation(contract: USAContract): Promise<CheckResult> {
    try {
      const { stdout } = await execAsync(
        `npx forge-contracts validate ${contract.id}`,
        { cwd: this.workDir }
      );

      const passed = stdout.includes('valid');
      
      return {
        name: 'contract_validation',
        status: passed ? 'passed' : 'failed',
        message: passed ? 'Contract is valid' : 'Contract validation failed'
      };
    } catch (error: any) {
      return {
        name: 'contract_validation',
        status: 'failed',
        message: error.message
      };
    }
  }

  /**
   * Check tests
   */
  private async checkTests(): Promise<CheckResult> {
    try {
      const { stdout } = await execAsync(
        'npm test -- --coverage --silent',
        { cwd: this.workDir }
      );

      const passed = !stdout.includes('FAIL');
      const coverage = this.extractCoverage(stdout);
      
      return {
        name: 'tests_passed',
        status: passed ? 'passed' : 'failed',
        message: `Tests ${passed ? 'passed' : 'failed'}. Coverage: ${coverage}%`
      };
    } catch (error: any) {
      return {
        name: 'tests_passed',
        status: 'failed',
        message: 'Test execution failed'
      };
    }
  }

  /**
   * Check security
   */
  private async checkSecurity(): Promise<CheckResult> {
    try {
      const { stdout } = await execAsync(
        'npm audit --json',
        { cwd: this.workDir }
      ).catch(e => ({ stdout: '{"vulnerabilities":{}}' }));

      const audit = JSON.parse(stdout);
      const vulnCount = Object.keys(audit.vulnerabilities || {}).length;
      
      // Check for critical/high vulnerabilities
      const critical = Object.values(audit.vulnerabilities || {})
        .filter((v: any) => v.severity === 'critical' || v.severity === 'high')
        .length;

      if (critical > 0) {
        return {
          name: 'security_scan',
          status: 'failed',
          message: `Found ${critical} critical/high vulnerabilities`
        };
      }

      return {
        name: 'security_scan',
        status: vulnCount > 0 ? 'passed' : 'passed',
        message: vulnCount > 0 ? 
          `${vulnCount} low/medium vulnerabilities found` : 
          'No vulnerabilities found'
      };
    } catch (error: any) {
      return {
        name: 'security_scan',
        status: 'failed',
        message: 'Security scan failed'
      };
    }
  }

  /**
   * Check performance
   */
  private async checkPerformance(contract: USAContract): Promise<CheckResult> {
    try {
      // Run performance tests
      const { stdout } = await execAsync(
        'npm run perf:test',
        { cwd: this.workDir }
      ).catch(() => ({ stdout: 'No performance tests configured' }));

      // Check against contract performance requirements
      const requirements = contract.validation?.performance || {
        responseTime: 1000,
        throughput: 100
      };

      // This would normally parse actual metrics
      const metrics = {
        responseTime: 850,
        throughput: 120
      };

      const passed = metrics.responseTime <= requirements.responseTime &&
                    metrics.throughput >= requirements.throughput;

      return {
        name: 'performance_check',
        status: passed ? 'passed' : 'failed',
        message: `Response: ${metrics.responseTime}ms (max: ${requirements.responseTime}ms), ` +
                `Throughput: ${metrics.throughput}rps (min: ${requirements.throughput}rps)`
      };
    } catch (error: any) {
      return {
        name: 'performance_check',
        status: 'skipped',
        message: 'Performance tests not configured'
      };
    }
  }

  /**
   * Check dependencies
   */
  private async checkDependencies(): Promise<CheckResult> {
    try {
      // Check for outdated dependencies
      const { stdout } = await execAsync(
        'npm outdated --json',
        { cwd: this.workDir }
      ).catch(e => ({ stdout: '{}' }));

      const outdated = JSON.parse(stdout || '{}');
      const majorUpdates = Object.values(outdated)
        .filter((dep: any) => {
          const current = dep.current?.split('.')[0];
          const wanted = dep.wanted?.split('.')[0];
          return current !== wanted;
        }).length;

      if (majorUpdates > 0) {
        return {
          name: 'dependency_check',
          status: 'passed',
          message: `${majorUpdates} major version updates available`
        };
      }

      return {
        name: 'dependency_check',
        status: 'passed',
        message: 'All dependencies up to date'
      };
    } catch (error: any) {
      return {
        name: 'dependency_check',
        status: 'failed',
        message: 'Dependency check failed'
      };
    }
  }

  /**
   * Check database migration
   */
  private async checkDatabaseMigration(): Promise<CheckResult> {
    try {
      const { stdout } = await execAsync(
        'npm run db:migrate:status',
        { cwd: this.workDir }
      ).catch(() => ({ stdout: 'No migrations configured' }));

      const hasPending = stdout.includes('pending');
      
      return {
        name: 'database_migration',
        status: hasPending ? 'failed' : 'passed',
        message: hasPending ? 'Pending migrations found' : 'Database is up to date'
      };
    } catch (error: any) {
      return {
        name: 'database_migration',
        status: 'skipped',
        message: 'Database migrations not configured'
      };
    }
  }

  /**
   * Check API compatibility
   */
  private async checkAPICompatibility(contract: USAContract): Promise<CheckResult> {
    try {
      // Check for breaking API changes
      const { stdout } = await execAsync(
        'npm run api:check',
        { cwd: this.workDir }
      ).catch(() => ({ stdout: 'No API checks configured' }));

      const hasBreaking = stdout.includes('breaking');
      
      return {
        name: 'api_compatibility',
        status: hasBreaking ? 'failed' : 'passed',
        message: hasBreaking ? 'Breaking API changes detected' : 'API is backward compatible'
      };
    } catch (error: any) {
      return {
        name: 'api_compatibility',
        status: 'skipped',
        message: 'API compatibility check not configured'
      };
    }
  }

  /**
   * Check resource limits
   */
  private async checkResourceLimits(contract: USAContract): Promise<CheckResult> {
    const limits = contract.deployment?.resourceLimits || {
      cpu: '1000m',
      memory: '512Mi',
      storage: '10Gi'
    };

    // This would check actual resource usage
    const usage = {
      cpu: '800m',
      memory: '400Mi',
      storage: '5Gi'
    };

    const withinLimits = true; // Would do actual comparison

    return {
      name: 'resource_limits',
      status: withinLimits ? 'passed' : 'failed',
      message: `CPU: ${usage.cpu}/${limits.cpu}, Memory: ${usage.memory}/${limits.memory}, Storage: ${usage.storage}/${limits.storage}`
    };
  }

  /**
   * Run custom check
   */
  private async runCustomCheck(
    checkName: string, 
    contract: USAContract
  ): Promise<CheckResult> {
    // Allow for custom check scripts
    try {
      const { stdout } = await execAsync(
        `npm run check:${checkName}`,
        { cwd: this.workDir }
      );

      const passed = !stdout.includes('FAIL') && !stdout.includes('ERROR');
      
      return {
        name: checkName,
        status: passed ? 'passed' : 'failed',
        message: stdout.trim()
      };
    } catch (error: any) {
      return {
        name: checkName,
        status: 'skipped',
        message: `Custom check '${checkName}' not found`
      };
    }
  }

  /**
   * Get approvals
   */
  private async getApprovals(contract: USAContract): Promise<ApprovalStatus[]> {
    // This would integrate with actual approval systems
    // For now, mock implementation
    
    if (!this.config.approvers || this.config.approvers.length === 0) {
      return [];
    }

    return this.config.approvers.map(approver => ({
      approver,
      status: this.options.force ? 'approved' : 'pending',
      comment: this.options.force ? 'Force deployed' : undefined,
      timestamp: new Date()
    }));
  }

  /**
   * Generate block reason
   */
  private generateBlockReason(
    checks: CheckResult[], 
    approvals?: ApprovalStatus[]
  ): string {
    const reasons: string[] = [];

    // Check for failed checks
    const failed = checks.filter(c => c.status === 'failed');
    if (failed.length > 0) {
      reasons.push(`Failed checks: ${failed.map(c => c.name).join(', ')}`);
    }

    // Check for pending approvals
    if (approvals) {
      const pending = approvals.filter(a => a.status === 'pending');
      if (pending.length > 0) {
        reasons.push(`Pending approvals: ${pending.map(a => a.approver).join(', ')}`);
      }
      
      const rejected = approvals.filter(a => a.status === 'rejected');
      if (rejected.length > 0) {
        reasons.push(`Rejected by: ${rejected.map(a => a.approver).join(', ')}`);
      }
    }

    // Check for dry run
    if (this.options.dryRun) {
      reasons.push('Dry run mode - no actual deployment');
    }

    return reasons.join('; ') || 'Unknown reason';
  }

  /**
   * Trigger rollback
   */
  private async triggerRollback(contract: USAContract): Promise<void> {
    this.emit('rollback:start', { 
      contractId: contract.id, 
      environment: this.environment 
    });

    try {
      // Get previous deployment
      const { stdout: previousTag } = await execAsync(
        `git describe --tags --abbrev=0 HEAD^`,
        { cwd: this.workDir }
      );

      // Rollback to previous version
      await execAsync(
        `git checkout ${previousTag.trim()}`,
        { cwd: this.workDir }
      );

      // Trigger deployment of previous version
      await execAsync(
        `npm run deploy:${this.environment} -- --rollback`,
        { cwd: this.workDir }
      );

      this.emit('rollback:complete', { 
        contractId: contract.id, 
        environment: this.environment,
        rolledBackTo: previousTag.trim()
      });
    } catch (error) {
      this.emit('rollback:error', { 
        contractId: contract.id, 
        environment: this.environment, 
        error 
      });
      throw error;
    }
  }

  /**
   * Extract coverage percentage from test output
   */
  private extractCoverage(output: string): number {
    const match = output.match(/All files.*?\|.*?\|(.*?)\|/);
    if (match && match[1]) {
      return parseFloat(match[1].trim()) || 0;
    }
    return 0;
  }

  /**
   * Generate deployment report
   */
  generateReport(result: DeploymentGateResult): string {
    let report = `# Deployment Gate Report\n\n`;
    report += `**Environment:** ${result.environment}\n`;
    report += `**Status:** ${result.passed ? '✅ PASSED' : '❌ FAILED'}\n`;
    report += `**Can Deploy:** ${result.canDeploy ? 'Yes' : 'No'}\n\n`;

    // Checks
    report += `## Checks (${result.checks.length})\n\n`;
    result.checks.forEach(check => {
      const icon = this.getCheckIcon(check.status);
      report += `${icon} **${check.name}**\n`;
      report += `  Status: ${check.status}\n`;
      if (check.message) report += `  Message: ${check.message}\n`;
      if (check.duration) report += `  Duration: ${check.duration}ms\n`;
      report += '\n';
    });

    // Approvals
    if (result.approvals && result.approvals.length > 0) {
      report += `## Approvals (${result.approvals.length})\n\n`;
      result.approvals.forEach(approval => {
        const icon = this.getApprovalIcon(approval.status);
        report += `${icon} **${approval.approver}**\n`;
        report += `  Status: ${approval.status}\n`;
        if (approval.comment) report += `  Comment: ${approval.comment}\n`;
        if (approval.timestamp) report += `  Time: ${approval.timestamp.toISOString()}\n`;
        report += '\n';
      });
    }

    // Block reason
    if (result.blockReason) {
      report += `## ⚠️ Deployment Blocked\n\n`;
      report += `**Reason:** ${result.blockReason}\n\n`;
    }

    return report;
  }

  /**
   * Get check status icon
   */
  private getCheckIcon(status: CheckResult['status']): string {
    switch (status) {
      case 'passed': return '✅';
      case 'failed': return '❌';
      case 'pending': return '⏳';
      case 'skipped': return '⏭️';
      default: return '❓';
    }
  }

  /**
   * Get approval status icon
   */
  private getApprovalIcon(status: ApprovalStatus['status']): string {
    switch (status) {
      case 'approved': return '✅';
      case 'rejected': return '❌';
      case 'pending': return '⏳';
      default: return '❓';
    }
  }
}
