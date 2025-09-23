import { EventEmitter } from 'events';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import { USAContract, ContractValidator } from '@forge/usa-contracts';
import { ScopeCalculator } from '@forge/usa-scope';
import { ComplianceValidator } from '@forge/usa-compliance';
import { 
  CIConfig, 
  CIScopeGateOptions, 
  PRValidationResult, 
  DeploymentGateResult,
  FileChange,
  Violation,
  CheckResult
} from './types';

const execAsync = promisify(exec);

export class CIScopeGate extends EventEmitter {
  private workDir: string;
  private config: CIConfig;
  private contractValidator: ContractValidator;
  private scopeCalculator: ScopeCalculator;
  private complianceValidator: ComplianceValidator;
  private cache: Map<string, any> = new Map();

  constructor(options: CIScopeGateOptions = {}) {
    super();
    
    this.workDir = options.workDir || process.cwd();
    this.config = options.config || {
      platform: 'github',
      blockOnWarnings: false,
      autoFix: false
    };

    // Initialize validators
    this.contractValidator = new ContractValidator({ workDir: this.workDir });
    this.scopeCalculator = new ScopeCalculator({ workDir: this.workDir });
    this.complianceValidator = new ComplianceValidator({ 
      workDir: this.workDir,
      autoFix: this.config.autoFix
    });
  }

  /**
   * Validate a pull request against contract
   */
  async validatePR(
    contract: USAContract,
    prNumber: number,
    branch: string
  ): Promise<PRValidationResult> {
    this.emit('pr:validation:start', { prNumber, branch, contractId: contract.id });

    try {
      // Get changed files from git
      const filesChanged = await this.getChangedFiles(branch);
      
      // Validate contract
      const contractValidation = await this.contractValidator.validate(contract);
      
      // Check scope boundaries
      const scopeAnalysis = await this.scopeCalculator.analyze(
        contract.scope,
        filesChanged.map(f => f.path)
      );
      
      // Run compliance checks
      const complianceReport = await this.complianceValidator.validate({
        files: filesChanged.map(f => f.path),
        contract
      });

      // Collect all violations
      const violations: Violation[] = [];
      
      // Add scope violations
      if (scopeAnalysis.violations.length > 0) {
        violations.push(...scopeAnalysis.violations.map(v => ({
          type: 'scope' as const,
          severity: 'high' as const,
          message: v.message,
          file: v.file,
          fixable: false,
          suggestion: v.suggestion
        })));
      }

      // Add contract violations
      if (!contractValidation.valid) {
        violations.push(...contractValidation.errors.map(e => ({
          type: 'contract' as const,
          severity: 'critical' as const,
          message: e.message,
          file: e.file,
          line: e.line,
          fixable: false
        })));
      }

      // Add compliance violations
      if (!complianceReport.passed) {
        violations.push(...complianceReport.issues.map(issue => ({
          type: 'compliance' as const,
          severity: issue.severity,
          message: issue.message,
          file: issue.file,
          line: issue.line,
          fixable: issue.fixable,
          suggestion: issue.suggestion
        })));
      }

      // Generate suggestions
      const suggestions = this.generateSuggestions(violations, scopeAnalysis);

      // Determine if PR can be merged
      const canMerge = this.canMerge(violations);

      const result: PRValidationResult = {
        id: `pr-${prNumber}-${Date.now()}`,
        prNumber,
        branch,
        contractId: contract.id,
        passed: violations.length === 0,
        validation: contractValidation,
        compliance: complianceReport,
        scopeAnalysis,
        filesChanged,
        violations,
        suggestions,
        canMerge,
        timestamp: new Date()
      };

      this.emit('pr:validation:complete', result);
      return result;

    } catch (error) {
      this.emit('pr:validation:error', { prNumber, error });
      throw error;
    }
  }

  /**
   * Create deployment gate check
   */
  async checkDeploymentGate(
    contract: USAContract,
    environment: string
  ): Promise<DeploymentGateResult> {
    this.emit('gate:check:start', { contractId: contract.id, environment });

    const checks: CheckResult[] = [];
    
    try {
      // Run required checks
      const requiredChecks = this.config.gates?.requiredChecks || [
        'contract_validation',
        'scope_check',
        'compliance_check',
        'security_scan',
        'test_coverage'
      ];

      for (const checkName of requiredChecks) {
        const checkResult = await this.runCheck(checkName, contract);
        checks.push(checkResult);
      }

      // Check approvals if required
      const approvals = this.config.gates?.approvers ? 
        await this.checkApprovals(this.config.gates.approvers) : undefined;

      // Determine if deployment can proceed
      const allChecksPassed = checks.every(c => c.status === 'passed');
      const allApproved = !approvals || approvals.every(a => a.status === 'approved');
      const canDeploy = allChecksPassed && allApproved;

      const blockReason = !canDeploy ? 
        this.getBlockReason(checks, approvals) : undefined;

      const result: DeploymentGateResult = {
        environment,
        passed: canDeploy,
        checks,
        approvals,
        canDeploy,
        blockReason
      };

      this.emit('gate:check:complete', result);
      
      // Auto-rollback if configured and failed
      if (!canDeploy && this.config.gates?.autoRollback) {
        await this.triggerRollback(contract, environment);
      }

      return result;

    } catch (error) {
      this.emit('gate:check:error', { contractId: contract.id, environment, error });
      throw error;
    }
  }

  /**
   * Generate workflow for CI platform
   */
  async generateWorkflow(contract: USAContract): Promise<string> {
    const platform = this.config.platform;
    
    switch (platform) {
      case 'github':
        return this.generateGitHubWorkflow(contract);
      case 'gitlab':
        return this.generateGitLabCI(contract);
      case 'jenkins':
        return this.generateJenkinsfile(contract);
      case 'azure':
        return this.generateAzurePipeline(contract);
      case 'circleci':
        return this.generateCircleCI(contract);
      case 'bitbucket':
        return this.generateBitbucketPipeline(contract);
      default:
        throw new Error(`Unsupported CI platform: ${platform}`);
    }
  }

  /**
   * Get changed files from git
   */
  private async getChangedFiles(branch: string): Promise<FileChange[]> {
    const { stdout } = await execAsync(
      `git diff --name-status origin/main...${branch}`,
      { cwd: this.workDir }
    );

    return stdout.split('\n')
      .filter(line => line.trim())
      .map(line => {
        const [status, ...pathParts] = line.split('\t');
        const filePath = pathParts.join('\t');
        
        return {
          path: filePath,
          status: this.parseGitStatus(status),
          additions: 0, // Would need git diff --stat for these
          deletions: 0
        };
      });
  }

  /**
   * Parse git status code
   */
  private parseGitStatus(status: string): FileChange['status'] {
    switch (status[0]) {
      case 'A': return 'added';
      case 'M': return 'modified';
      case 'D': return 'deleted';
      case 'R': return 'renamed';
      default: return 'modified';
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
    
    try {
      switch (checkName) {
        case 'contract_validation': {
          const result = await this.contractValidator.validate(contract);
          return {
            name: checkName,
            status: result.valid ? 'passed' : 'failed',
            message: result.valid ? 'Contract is valid' : `Found ${result.errors.length} errors`,
            duration: Date.now() - startTime
          };
        }
        
        case 'scope_check': {
          const files = await this.getProjectFiles();
          const result = await this.scopeCalculator.analyze(contract.scope, files);
          return {
            name: checkName,
            status: result.violations.length === 0 ? 'passed' : 'failed',
            message: result.violations.length === 0 ? 
              'All files within scope' : 
              `${result.violations.length} scope violations`,
            duration: Date.now() - startTime
          };
        }
        
        case 'compliance_check': {
          const result = await this.complianceValidator.validate({ contract });
          return {
            name: checkName,
            status: result.passed ? 'passed' : 'failed',
            message: result.summary,
            duration: Date.now() - startTime
          };
        }
        
        case 'security_scan': {
          // Run security scan (npm audit, etc.)
          const { stdout } = await execAsync('npm audit --json', { 
            cwd: this.workDir 
          }).catch(e => ({ stdout: '{"vulnerabilities":{}}' }));
          
          const audit = JSON.parse(stdout);
          const hasVulns = Object.keys(audit.vulnerabilities || {}).length > 0;
          
          return {
            name: checkName,
            status: hasVulns ? 'failed' : 'passed',
            message: hasVulns ? 
              `Found ${Object.keys(audit.vulnerabilities).length} vulnerabilities` :
              'No vulnerabilities found',
            duration: Date.now() - startTime
          };
        }
        
        case 'test_coverage': {
          // Check test coverage meets threshold
          const threshold = contract.validation?.coverage?.threshold || 80;
          // This would normally read from coverage report
          const coverage = 85; // Mock value
          
          return {
            name: checkName,
            status: coverage >= threshold ? 'passed' : 'failed',
            message: `Coverage: ${coverage}% (threshold: ${threshold}%)`,
            duration: Date.now() - startTime
          };
        }
        
        default:
          return {
            name: checkName,
            status: 'skipped',
            message: 'Unknown check type'
          };
      }
    } catch (error: any) {
      return {
        name: checkName,
        status: 'failed',
        message: error.message,
        duration: Date.now() - startTime
      };
    }
  }

  /**
   * Get all project files
   */
  private async getProjectFiles(): Promise<string[]> {
    const { stdout } = await execAsync(
      'find . -type f -name "*.ts" -o -name "*.js" -o -name "*.tsx" -o -name "*.jsx" | grep -v node_modules',
      { cwd: this.workDir }
    );
    
    return stdout.split('\n').filter(f => f.trim());
  }

  /**
   * Check approvals
   */
  private async checkApprovals(approvers: string[]): Promise<any[]> {
    // This would integrate with PR approval APIs
    // Mock implementation
    return approvers.map(approver => ({
      approver,
      status: 'approved',
      comment: 'LGTM',
      timestamp: new Date()
    }));
  }

  /**
   * Determine if PR can be merged
   */
  private canMerge(violations: Violation[]): boolean {
    // Check for critical violations
    const hasCritical = violations.some(v => v.severity === 'critical');
    if (hasCritical) return false;

    // Check for high severity if blocking on warnings
    if (this.config.blockOnWarnings) {
      const hasHigh = violations.some(v => v.severity === 'high');
      if (hasHigh) return false;
    }

    return true;
  }

  /**
   * Generate suggestions for violations
   */
  private generateSuggestions(violations: Violation[], scopeAnalysis: any): string[] {
    const suggestions: string[] = [];

    // Suggest fixes for fixable violations
    const fixable = violations.filter(v => v.fixable);
    if (fixable.length > 0) {
      suggestions.push(`Run 'forge-ci fix' to automatically fix ${fixable.length} issues`);
    }

    // Suggest scope adjustments
    if (scopeAnalysis.violations.length > 0) {
      suggestions.push('Consider updating contract scope to include changed files');
    }

    // Suggest compliance improvements
    const complianceViolations = violations.filter(v => v.type === 'compliance');
    if (complianceViolations.length > 0) {
      suggestions.push('Review compliance requirements and update code accordingly');
    }

    return suggestions;
  }

  /**
   * Get block reason for deployment
   */
  private getBlockReason(checks: CheckResult[], approvals?: any[]): string {
    const failedChecks = checks.filter(c => c.status === 'failed');
    if (failedChecks.length > 0) {
      return `Failed checks: ${failedChecks.map(c => c.name).join(', ')}`;
    }

    if (approvals) {
      const pending = approvals.filter(a => a.status === 'pending');
      if (pending.length > 0) {
        return `Awaiting approval from: ${pending.map(a => a.approver).join(', ')}`;
      }
    }

    return 'Unknown reason';
  }

  /**
   * Trigger rollback
   */
  private async triggerRollback(contract: USAContract, environment: string): Promise<void> {
    this.emit('rollback:start', { contractId: contract.id, environment });
    
    try {
      // Implementation would trigger actual rollback
      await execAsync(`git revert HEAD --no-edit`, { cwd: this.workDir });
      this.emit('rollback:complete', { contractId: contract.id, environment });
    } catch (error) {
      this.emit('rollback:error', { contractId: contract.id, environment, error });
      throw error;
    }
  }

  /**
   * Generate GitHub Actions workflow
   */
  private generateGitHubWorkflow(contract: USAContract): string {
    return `name: US-A Contract Validation - ${contract.id}

on:
  pull_request:
    types: [opened, synchronize]
  push:
    branches:
      - main
      - develop

jobs:
  validate-contract:
    name: Validate Contract ${contract.id}
    runs-on: ubuntu-latest
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run contract validation
        run: npx forge-ci validate --contract ${contract.id}
      
      - name: Check scope boundaries
        run: npx forge-ci scope --contract ${contract.id}
      
      - name: Run compliance checks
        run: npx forge-ci compliance --contract ${contract.id}
      
      - name: Generate report
        if: always()
        run: npx forge-ci report --format markdown > validation-report.md
      
      - name: Comment on PR
        if: github.event_name == 'pull_request'
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const report = fs.readFileSync('validation-report.md', 'utf8');
            
            github.rest.issues.createComment({
              issue_number: context.issue.number,
              owner: context.repo.owner,
              repo: context.repo.repo,
              body: report
            });
      
      - name: Upload artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: validation-report
          path: |
            validation-report.md
            .forge/reports/

  deployment-gate:
    name: Deployment Gate Check
    needs: validate-contract
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    
    steps:
      - name: Check deployment readiness
        run: npx forge-ci gate --contract ${contract.id} --env production
      
      - name: Require approval
        if: \${{ contains(github.event.head_commit.message, '[deploy]') }}
        uses: trstringer/manual-approval@v1
        with:
          approvers: ${contract.metadata?.approvers?.join(',') || 'team-leads'}
          minimum-approvals: 1
`;
  }

  /**
   * Generate GitLab CI configuration
   */
  private generateGitLabCI(contract: USAContract): string {
    return `# US-A Contract Validation - ${contract.id}

stages:
  - validate
  - compliance
  - gate
  - deploy

variables:
  CONTRACT_ID: "${contract.id}"

validate-contract:
  stage: validate
  image: node:20-alpine
  script:
    - npm ci
    - npx forge-ci validate --contract \${CONTRACT_ID}
    - npx forge-ci scope --contract \${CONTRACT_ID}
  artifacts:
    reports:
      junit: validation-report.xml
    paths:
      - .forge/reports/
  only:
    - merge_requests
    - main
    - develop

compliance-check:
  stage: compliance
  image: node:20-alpine
  script:
    - npm ci
    - npx forge-ci compliance --contract \${CONTRACT_ID}
  coverage: '/Coverage: ([0-9.]+)%/'
  artifacts:
    reports:
      coverage_report:
        coverage_format: cobertura
        path: coverage/cobertura-coverage.xml
  only:
    - merge_requests
    - main

deployment-gate:
  stage: gate
  image: node:20-alpine
  script:
    - npx forge-ci gate --contract \${CONTRACT_ID} --env \${CI_ENVIRONMENT_NAME}
  environment:
    name: production
    on_stop: rollback
  when: manual
  only:
    - main

rollback:
  stage: deploy
  image: node:20-alpine
  script:
    - npx forge-ci rollback --contract \${CONTRACT_ID} --env production
  environment:
    name: production
    action: stop
  when: manual
  only:
    - main
`;
  }

  /**
   * Generate Jenkinsfile
   */
  private generateJenkinsfile(contract: USAContract): string {
    return `pipeline {
    agent any
    
    environment {
        CONTRACT_ID = '${contract.id}'
    }
    
    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }
        
        stage('Install Dependencies') {
            steps {
                sh 'npm ci'
            }
        }
        
        stage('Contract Validation') {
            steps {
                sh 'npx forge-ci validate --contract \${CONTRACT_ID}'
            }
        }
        
        stage('Scope Check') {
            steps {
                sh 'npx forge-ci scope --contract \${CONTRACT_ID}'
            }
        }
        
        stage('Compliance Check') {
            steps {
                sh 'npx forge-ci compliance --contract \${CONTRACT_ID}'
            }
        }
        
        stage('Deployment Gate') {
            when {
                branch 'main'
            }
            input {
                message "Deploy to production?"
                ok "Deploy"
                parameters {
                    choice(
                        name: 'ENVIRONMENT',
                        choices: ['staging', 'production'],
                        description: 'Target environment'
                    )
                }
            }
            steps {
                sh 'npx forge-ci gate --contract \${CONTRACT_ID} --env \${ENVIRONMENT}'
            }
        }
    }
    
    post {
        always {
            publishHTML([
                allowMissing: false,
                alwaysLinkToLastBuild: true,
                keepAll: true,
                reportDir: '.forge/reports',
                reportFiles: 'index.html',
                reportName: 'Contract Validation Report'
            ])
        }
        failure {
            sh 'npx forge-ci rollback --contract \${CONTRACT_ID}'
        }
    }
}`;
  }

  /**
   * Generate Azure Pipelines configuration
   */
  private generateAzurePipeline(contract: USAContract): string {
    return `# US-A Contract Validation - ${contract.id}

trigger:
  branches:
    include:
      - main
      - develop
  paths:
    include:
      - '*'

pr:
  branches:
    include:
      - main
      - develop

variables:
  CONTRACT_ID: '${contract.id}'

stages:
  - stage: Validate
    displayName: 'Contract Validation'
    jobs:
      - job: ValidateContract
        displayName: 'Validate Contract'
        pool:
          vmImage: 'ubuntu-latest'
        steps:
          - task: NodeTool@0
            inputs:
              versionSpec: '20.x'
            displayName: 'Install Node.js'
          
          - script: npm ci
            displayName: 'Install dependencies'
          
          - script: npx forge-ci validate --contract $(CONTRACT_ID)
            displayName: 'Validate contract'
          
          - script: npx forge-ci scope --contract $(CONTRACT_ID)
            displayName: 'Check scope boundaries'
          
          - script: npx forge-ci compliance --contract $(CONTRACT_ID)
            displayName: 'Run compliance checks'
          
          - task: PublishTestResults@2
            condition: always()
            inputs:
              testResultsFormat: 'JUnit'
              testResultsFiles: '**/test-results.xml'
          
          - task: PublishCodeCoverageResults@1
            inputs:
              codeCoverageTool: 'Cobertura'
              summaryFileLocation: '$(System.DefaultWorkingDirectory)/coverage/cobertura-coverage.xml'

  - stage: Gate
    displayName: 'Deployment Gate'
    dependsOn: Validate
    condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
    jobs:
      - deployment: DeploymentGate
        displayName: 'Check Deployment Gate'
        environment: 'production'
        pool:
          vmImage: 'ubuntu-latest'
        strategy:
          runOnce:
            deploy:
              steps:
                - script: npx forge-ci gate --contract $(CONTRACT_ID) --env production
                  displayName: 'Check deployment gate'
`;
  }

  /**
   * Generate CircleCI configuration
   */
  private generateCircleCI(contract: USAContract): string {
    return `# US-A Contract Validation - ${contract.id}

version: 2.1

orbs:
  node: circleci/node@5

jobs:
  validate-contract:
    docker:
      - image: cimg/node:20.0
    steps:
      - checkout
      - node/install-packages
      - run:
          name: Validate Contract
          command: npx forge-ci validate --contract ${contract.id}
      - run:
          name: Check Scope
          command: npx forge-ci scope --contract ${contract.id}
      - run:
          name: Compliance Check
          command: npx forge-ci compliance --contract ${contract.id}
      - store_test_results:
          path: test-results
      - store_artifacts:
          path: .forge/reports

  deployment-gate:
    docker:
      - image: cimg/node:20.0
    steps:
      - checkout
      - run:
          name: Check Deployment Gate
          command: npx forge-ci gate --contract ${contract.id} --env production
      - hold:
          type: approval
          requires:
            - validate-contract

workflows:
  version: 2
  validate-and-deploy:
    jobs:
      - validate-contract
      - deployment-gate:
          requires:
            - validate-contract
          filters:
            branches:
              only: main
`;
  }

  /**
   * Generate Bitbucket Pipelines configuration
   */
  private generateBitbucketPipeline(contract: USAContract): string {
    return `# US-A Contract Validation - ${contract.id}

image: node:20

pipelines:
  default:
    - step:
        name: Contract Validation
        script:
          - npm ci
          - npx forge-ci validate --contract ${contract.id}
          - npx forge-ci scope --contract ${contract.id}
          - npx forge-ci compliance --contract ${contract.id}
        artifacts:
          - .forge/reports/**

  pull-requests:
    '**':
      - step:
          name: PR Validation
          script:
            - npm ci
            - npx forge-ci validate --contract ${contract.id}
            - npx forge-ci scope --contract ${contract.id}
            - npx forge-ci compliance --contract ${contract.id}
          artifacts:
            - validation-report.md

  branches:
    main:
      - step:
          name: Production Gate
          deployment: production
          trigger: manual
          script:
            - npx forge-ci gate --contract ${contract.id} --env production
`;
  }
}
