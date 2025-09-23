import { USAContract } from '@forge/usa-contracts';
import { CIScopeGate } from '../ci-gate';
import { PRValidator } from '../pr-validator';
import { DeploymentGate } from '../deployment-gate';
import { WebhookNotifier } from '../webhook-notifier';
import { CIConfig, PRValidationResult, DeploymentGateResult } from '../types';

export class GitHubIntegration {
  private ciGate: CIScopeGate;
  private prValidator: PRValidator;
  private deploymentGate: DeploymentGate;
  private notifier: WebhookNotifier;

  constructor(private config: CIConfig) {
    this.ciGate = new CIScopeGate({ config });
    this.prValidator = new PRValidator({
      autoComment: true,
      blockOnWarnings: config.blockOnWarnings
    });
    this.deploymentGate = new DeploymentGate({
      environment: 'production',
      config: config.gates
    });
    
    if (config.notifications) {
      this.notifier = new WebhookNotifier({
        config: config.notifications,
        webhooks: config.webhooks
      });
    }
  }

  /**
   * Generate GitHub Actions workflow
   */
  generateWorkflow(contract: USAContract): string {
    return `name: US-A Contract Validation - ${contract.id}

on:
  pull_request:
    types: [opened, synchronize, reopened]
  push:
    branches:
      - main
      - develop
  workflow_dispatch:
    inputs:
      contract_id:
        description: 'Contract ID to validate'
        required: true
        default: '${contract.id}'

env:
  CONTRACT_ID: \${{ inputs.contract_id || '${contract.id}' }}

jobs:
  validate-contract:
    name: Validate Contract
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pull-requests: write
      issues: write
      checks: write
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
          ref: \${{ github.event.pull_request.head.sha || github.sha }}
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Load contract
        id: contract
        run: |
          echo "Loading contract \${CONTRACT_ID}"
          CONTRACT_DATA=\$(npx forge-contracts get \${CONTRACT_ID})
          echo "contract_data=\${CONTRACT_DATA}" >> \$GITHUB_OUTPUT
      
      - name: Validate contract structure
        run: |
          npx forge-ci validate \\
            --contract \${CONTRACT_ID} \\
            --format json > validation-report.json
      
      - name: Check scope boundaries
        id: scope
        run: |
          npx forge-ci scope \\
            --contract \${CONTRACT_ID} \\
            --branch \${{ github.head_ref || github.ref_name }} \\
            --format json > scope-report.json
      
      - name: Run compliance checks
        id: compliance
        run: |
          npx forge-ci compliance \\
            --contract \${CONTRACT_ID} \\
            --files \$(git diff --name-only origin/main...HEAD) \\
            --format json > compliance-report.json
      
      - name: Security scan
        id: security
        run: |
          npm audit --json > security-report.json || true
          npx forge-ci security \\
            --contract \${CONTRACT_ID} \\
            --report security-report.json
      
      - name: Test coverage check
        id: coverage
        run: |
          npm test -- --coverage --coverageReporters=json
          npx forge-ci coverage \\
            --contract \${CONTRACT_ID} \\
            --report coverage/coverage-final.json
      
      - name: Generate validation report
        id: report
        if: always()
        run: |
          npx forge-ci report \\
            --validation validation-report.json \\
            --scope scope-report.json \\
            --compliance compliance-report.json \\
            --security security-report.json \\
            --coverage coverage/coverage-final.json \\
            --format markdown > validation-report.md
          
          echo "report<<EOF" >> \$GITHUB_OUTPUT
          cat validation-report.md >> \$GITHUB_OUTPUT
          echo "EOF" >> \$GITHUB_OUTPUT
      
      - name: Comment on PR
        if: github.event_name == 'pull_request'
        uses: actions/github-script@v7
        with:
          github-token: \${{ secrets.GITHUB_TOKEN }}
          script: |
            const report = \`\${{ steps.report.outputs.report }}\`;
            
            // Find existing comment
            const { data: comments } = await github.rest.issues.listComments({
              owner: context.repo.owner,
              repo: context.repo.repo,
              issue_number: context.issue.number
            });
            
            const botComment = comments.find(comment => 
              comment.user.type === 'Bot' && 
              comment.body.includes('US-A Contract Validation Report')
            );
            
            if (botComment) {
              // Update existing comment
              await github.rest.issues.updateComment({
                owner: context.repo.owner,
                repo: context.repo.repo,
                comment_id: botComment.id,
                body: report
              });
            } else {
              // Create new comment
              await github.rest.issues.createComment({
                owner: context.repo.owner,
                repo: context.repo.repo,
                issue_number: context.issue.number,
                body: report
              });
            }
      
      - name: Set check status
        if: always()
        uses: actions/github-script@v7
        with:
          github-token: \${{ secrets.GITHUB_TOKEN }}
          script: |
            const validationPassed = \${{ steps.contract.outcome == 'success' && 
                                      steps.scope.outcome == 'success' && 
                                      steps.compliance.outcome == 'success' }};
            
            await github.rest.checks.create({
              owner: context.repo.owner,
              repo: context.repo.repo,
              name: 'US-A Contract Validation',
              head_sha: context.sha,
              status: 'completed',
              conclusion: validationPassed ? 'success' : 'failure',
              output: {
                title: validationPassed ? 'Contract validation passed' : 'Contract validation failed',
                summary: \`Contract \${process.env.CONTRACT_ID} validation \${validationPassed ? 'passed' : 'failed'}\`
              }
            });
      
      - name: Upload artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: validation-reports
          path: |
            validation-report.json
            scope-report.json
            compliance-report.json
            security-report.json
            coverage/
            validation-report.md

  deployment-gate:
    name: Deployment Gate Check
    needs: validate-contract
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    runs-on: ubuntu-latest
    environment:
      name: production
      url: https://app.example.com
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run deployment checks
        id: gate
        run: |
          npx forge-ci gate \\
            --contract \${CONTRACT_ID} \\
            --environment production \\
            --checks "contract_validation,tests_passed,security_scan,performance_check" \\
            --format json > gate-report.json
      
      - name: Check gate status
        run: |
          GATE_PASSED=\$(jq -r '.passed' gate-report.json)
          if [ "\$GATE_PASSED" != "true" ]; then
            echo "::error::Deployment gate check failed"
            jq -r '.blockReason' gate-report.json
            exit 1
          fi
      
      - name: Deploy to production
        if: success()
        run: |
          echo "Deploying to production..."
          # Add actual deployment commands here
      
      - name: Notify deployment status
        if: always()
        uses: actions/github-script@v7
        with:
          github-token: \${{ secrets.GITHUB_TOKEN }}
          script: |
            const success = \${{ job.status == 'success' }};
            const environment = 'production';
            
            await github.rest.repos.createDeploymentStatus({
              owner: context.repo.owner,
              repo: context.repo.repo,
              deployment_id: context.payload.deployment?.id || 0,
              state: success ? 'success' : 'failure',
              environment_url: 'https://app.example.com',
              description: success ? 'Deployed successfully' : 'Deployment failed'
            });

  auto-fix:
    name: Auto-fix Issues
    runs-on: ubuntu-latest
    if: |
      github.event_name == 'pull_request' && 
      contains(github.event.comment.body, '/forge-fix')
    permissions:
      contents: write
      pull-requests: write
    
    steps:
      - name: Checkout PR
        uses: actions/checkout@v4
        with:
          token: \${{ secrets.GITHUB_TOKEN }}
          ref: \${{ github.event.pull_request.head.ref }}
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run auto-fix
        run: |
          npx forge-ci fix \\
            --contract \${CONTRACT_ID} \\
            --auto-commit
      
      - name: Commit fixes
        run: |
          git config --local user.email "forge-bot@example.com"
          git config --local user.name "FORGE Bot"
          git add -A
          git diff --staged --quiet || git commit -m "fix: Auto-fix contract violations"
          git push
`;
  }

  /**
   * Handle webhook from GitHub
   */
  async handleWebhook(event: string, payload: any): Promise<void> {
    switch (event) {
      case 'pull_request':
        await this.handlePullRequest(payload);
        break;
      
      case 'push':
        await this.handlePush(payload);
        break;
      
      case 'deployment':
        await this.handleDeployment(payload);
        break;
      
      case 'issue_comment':
        await this.handleIssueComment(payload);
        break;
    }
  }

  /**
   * Handle pull request event
   */
  private async handlePullRequest(payload: any): Promise<void> {
    if (!['opened', 'synchronize', 'reopened'].includes(payload.action)) {
      return;
    }

    // Get contract for this PR
    const contract = await this.getContractForPR(payload.pull_request);
    
    // Validate PR
    const result = await this.prValidator.validate(contract, {
      number: payload.pull_request.number,
      title: payload.pull_request.title,
      description: payload.pull_request.body,
      branch: payload.pull_request.head.ref,
      baseBranch: payload.pull_request.base.ref,
      files: await this.getPRFiles(payload.pull_request),
      author: payload.pull_request.user.login
    });

    // Post comment
    if (this.config.notifications) {
      await this.postPRComment(payload.pull_request, result);
    }

    // Set check status
    await this.setCheckStatus(payload.pull_request, result);

    // Send notifications
    if (this.notifier) {
      await this.notifier.notifyPRValidation(result);
    }
  }

  /**
   * Handle push event
   */
  private async handlePush(payload: any): Promise<void> {
    if (payload.ref !== 'refs/heads/main') {
      return;
    }

    // Get contract for this push
    const contract = await this.getContractForCommit(payload.after);
    
    // Check deployment gate
    const result = await this.deploymentGate.check(contract);

    // Create deployment if passed
    if (result.passed) {
      await this.createDeployment(payload, contract);
    }

    // Send notifications
    if (this.notifier) {
      await this.notifier.notifyDeploymentGate(result);
    }
  }

  /**
   * Handle deployment event
   */
  private async handleDeployment(payload: any): Promise<void> {
    // Implementation for deployment events
    console.log('Deployment event:', payload.deployment);
  }

  /**
   * Handle issue comment event
   */
  private async handleIssueComment(payload: any): Promise<void> {
    if (!payload.issue.pull_request) {
      return; // Not a PR comment
    }

    const comment = payload.comment.body;
    
    // Check for commands
    if (comment.includes('/forge-fix')) {
      await this.runAutoFix(payload.issue);
    } else if (comment.includes('/forge-validate')) {
      await this.runValidation(payload.issue);
    } else if (comment.includes('/forge-deploy')) {
      await this.runDeployment(payload.issue);
    }
  }

  /**
   * Get contract for PR
   */
  private async getContractForPR(pr: any): Promise<USAContract> {
    // This would determine the appropriate contract
    // based on PR labels, branch, or other criteria
    return {} as USAContract; // Mock
  }

  /**
   * Get contract for commit
   */
  private async getContractForCommit(sha: string): Promise<USAContract> {
    // This would determine the appropriate contract
    // based on commit message or changed files
    return {} as USAContract; // Mock
  }

  /**
   * Get PR files
   */
  private async getPRFiles(pr: any): Promise<any[]> {
    // This would fetch files from GitHub API
    return []; // Mock
  }

  /**
   * Post PR comment
   */
  private async postPRComment(pr: any, result: PRValidationResult): Promise<void> {
    const comment = this.prValidator.generatePRComment(result);
    // This would post to GitHub API
    console.log('Posting PR comment:', comment);
  }

  /**
   * Set check status
   */
  private async setCheckStatus(pr: any, result: PRValidationResult): Promise<void> {
    // This would update GitHub check status
    console.log('Setting check status:', result.passed ? 'success' : 'failure');
  }

  /**
   * Create deployment
   */
  private async createDeployment(push: any, contract: USAContract): Promise<void> {
    // This would create GitHub deployment
    console.log('Creating deployment for:', contract.id);
  }

  /**
   * Run auto-fix
   */
  private async runAutoFix(issue: any): Promise<void> {
    console.log('Running auto-fix for PR:', issue.number);
  }

  /**
   * Run validation
   */
  private async runValidation(issue: any): Promise<void> {
    console.log('Running validation for PR:', issue.number);
  }

  /**
   * Run deployment
   */
  private async runDeployment(issue: any): Promise<void> {
    console.log('Running deployment for PR:', issue.number);
  }
}
