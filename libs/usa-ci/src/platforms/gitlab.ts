import { USAContract } from '@forge/usa-contracts';
import { CIScopeGate } from '../ci-gate';
import { PRValidator } from '../pr-validator';
import { DeploymentGate } from '../deployment-gate';
import { WebhookNotifier } from '../webhook-notifier';
import { CIConfig } from '../types';

export class GitLabIntegration {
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
   * Generate GitLab CI configuration
   */
  generateCI(contract: USAContract): string {
    return `# US-A Contract Validation - ${contract.id}

stages:
  - validate
  - test
  - compliance
  - security
  - gate
  - deploy

variables:
  CONTRACT_ID: "${contract.id}"
  GIT_DEPTH: "0"
  FF_USE_FASTZIP: "true"
  ARTIFACT_COMPRESSION_LEVEL: "fast"

before_script:
  - echo "Loading contract \${CONTRACT_ID}"
  - npm ci --cache .npm --prefer-offline

cache:
  key: "\${CI_COMMIT_REF_SLUG}"
  paths:
    - .npm/
    - node_modules/

# Contract Validation
validate-contract:
  stage: validate
  image: node:20-alpine
  script:
    - echo "Validating contract structure"
    - npx forge-ci validate --contract \${CONTRACT_ID} --format junit > validation-report.xml
    - npx forge-ci validate --contract \${CONTRACT_ID} --format json > validation-report.json
  artifacts:
    reports:
      junit: validation-report.xml
    paths:
      - validation-report.json
    expire_in: 1 week
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH == "main"'
    - if: '$CI_COMMIT_BRANCH == "develop"'

# Scope Check
scope-check:
  stage: validate
  image: node:20-alpine
  script:
    - echo "Checking scope boundaries"
    - |
      npx forge-ci scope \\
        --contract \${CONTRACT_ID} \\
        --branch \${CI_MERGE_REQUEST_SOURCE_BRANCH_NAME:-\${CI_COMMIT_BRANCH}} \\
        --format json > scope-report.json
    - |
      if [ -f scope-report.json ]; then
        VIOLATIONS=\$(jq '.violations | length' scope-report.json)
        if [ "\$VIOLATIONS" -gt 0 ]; then
          echo "❌ Scope violations detected:"
          jq -r '.violations[] | "  - \\(.message)"' scope-report.json
          exit 1
        fi
      fi
  artifacts:
    paths:
      - scope-report.json
    expire_in: 1 week
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH == "main"'

# Test Execution
test-coverage:
  stage: test
  image: node:20-alpine
  coverage: '/Coverage: ([0-9.]+)%/'
  script:
    - echo "Running tests with coverage"
    - npm test -- --coverage --coverageReporters=text --coverageReporters=cobertura
    - npx forge-ci coverage --contract \${CONTRACT_ID} --report coverage/cobertura-coverage.xml
  artifacts:
    reports:
      coverage_report:
        coverage_format: cobertura
        path: coverage/cobertura-coverage.xml
    paths:
      - coverage/
    expire_in: 1 week
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH == "main"'
    - if: '$CI_COMMIT_BRANCH == "develop"'

# Compliance Checks
compliance-check:
  stage: compliance
  image: node:20-alpine
  script:
    - echo "Running compliance checks"
    - |
      FILES=\$(git diff --name-only origin/main...HEAD 2>/dev/null || git ls-files)
      npx forge-ci compliance \\
        --contract \${CONTRACT_ID} \\
        --files "\$FILES" \\
        --format json > compliance-report.json
    - |
      PASSED=\$(jq -r '.passed' compliance-report.json)
      if [ "\$PASSED" != "true" ]; then
        echo "❌ Compliance checks failed:"
        jq -r '.issues[] | "  [\\(.severity)] \\(.message)"' compliance-report.json
        exit 1
      fi
  artifacts:
    paths:
      - compliance-report.json
    expire_in: 1 week
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH == "main"'

# Security Scan
security-scan:
  stage: security
  image: node:20-alpine
  script:
    - echo "Running security scan"
    - npm audit --json > security-report.json || true
    - npx forge-ci security --contract \${CONTRACT_ID} --report security-report.json
    - |
      CRITICAL=\$(jq '.metadata.vulnerabilities.critical // 0' security-report.json)
      HIGH=\$(jq '.metadata.vulnerabilities.high // 0' security-report.json)
      if [ "\$CRITICAL" -gt 0 ] || [ "\$HIGH" -gt 0 ]; then
        echo "❌ Security vulnerabilities detected:"
        echo "  Critical: \$CRITICAL"
        echo "  High: \$HIGH"
        exit 1
      fi
  artifacts:
    paths:
      - security-report.json
    expire_in: 1 week
  allow_failure: false
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH == "main"'

# SAST (Static Application Security Testing)
sast:
  stage: security
  include:
    - template: Security/SAST.gitlab-ci.yml
  variables:
    SAST_EXCLUDED_PATHS: "node_modules/,dist/,coverage/"

# Dependency Scanning
dependency_scanning:
  stage: security
  include:
    - template: Security/Dependency-Scanning.gitlab-ci.yml

# License Scanning
license_scanning:
  stage: compliance
  include:
    - template: Security/License-Scanning.gitlab-ci.yml

# Container Scanning (if using Docker)
container_scanning:
  stage: security
  include:
    - template: Security/Container-Scanning.gitlab-ci.yml
  rules:
    - exists:
      - Dockerfile

# Generate MR Report
mr-report:
  stage: compliance
  image: node:20-alpine
  script:
    - echo "Generating merge request report"
    - |
      npx forge-ci report \\
        --validation validation-report.json \\
        --scope scope-report.json \\
        --compliance compliance-report.json \\
        --security security-report.json \\
        --coverage coverage/coverage-final.json \\
        --format markdown > mr-report.md
    - |
      echo "## 📋 US-A Contract Validation Report" > comment.md
      echo "" >> comment.md
      cat mr-report.md >> comment.md
    - |
      if [ -n "\${CI_MERGE_REQUEST_IID}" ]; then
        curl -X POST \\
          -H "PRIVATE-TOKEN: \${CI_JOB_TOKEN}" \\
          "\${CI_API_V4_URL}/projects/\${CI_PROJECT_ID}/merge_requests/\${CI_MERGE_REQUEST_IID}/notes" \\
          -d "body=\$(cat comment.md | jq -Rs .)"
      fi
  artifacts:
    paths:
      - mr-report.md
    expire_in: 1 week
  needs:
    - validate-contract
    - scope-check
    - test-coverage
    - compliance-check
    - security-scan
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'

# Deployment Gate Check
deployment-gate:
  stage: gate
  image: node:20-alpine
  script:
    - echo "Checking deployment gate for \${CI_ENVIRONMENT_NAME}"
    - |
      npx forge-ci gate \\
        --contract \${CONTRACT_ID} \\
        --environment \${CI_ENVIRONMENT_NAME} \\
        --checks "contract_validation,tests_passed,security_scan,performance_check" \\
        --format json > gate-report.json
    - |
      GATE_PASSED=\$(jq -r '.passed' gate-report.json)
      if [ "\$GATE_PASSED" != "true" ]; then
        echo "❌ Deployment gate check failed:"
        jq -r '.blockReason' gate-report.json
        exit 1
      fi
  artifacts:
    paths:
      - gate-report.json
    expire_in: 1 week
  environment:
    name: \${CI_ENVIRONMENT_NAME}
    on_stop: rollback
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
      when: manual
      variables:
        CI_ENVIRONMENT_NAME: production
    - if: '$CI_COMMIT_BRANCH == "develop"'
      when: manual
      variables:
        CI_ENVIRONMENT_NAME: staging

# Deploy to Environment
deploy:
  stage: deploy
  image: node:20-alpine
  script:
    - echo "Deploying to \${CI_ENVIRONMENT_NAME}"
    - npm run deploy:\${CI_ENVIRONMENT_NAME}
    - |
      curl -X POST \\
        -H "Content-Type: application/json" \\
        -d '{
          "environment": "'\${CI_ENVIRONMENT_NAME}'",
          "version": "'\${CI_COMMIT_SHA}'",
          "contract": "'\${CONTRACT_ID}'",
          "status": "deployed"
        }' \\
        \${DEPLOYMENT_WEBHOOK_URL}
  environment:
    name: \${CI_ENVIRONMENT_NAME}
    url: https://\${CI_ENVIRONMENT_SLUG}.example.com
    on_stop: rollback
  needs:
    - deployment-gate
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
      when: on_success
      variables:
        CI_ENVIRONMENT_NAME: production
    - if: '$CI_COMMIT_BRANCH == "develop"'
      when: on_success
      variables:
        CI_ENVIRONMENT_NAME: staging

# Rollback Deployment
rollback:
  stage: deploy
  image: node:20-alpine
  script:
    - echo "Rolling back \${CI_ENVIRONMENT_NAME}"
    - |
      PREVIOUS_VERSION=\$(git describe --tags --abbrev=0 HEAD^)
      git checkout \${PREVIOUS_VERSION}
      npm run deploy:\${CI_ENVIRONMENT_NAME} -- --rollback
  environment:
    name: \${CI_ENVIRONMENT_NAME}
    action: stop
  when: manual
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
      variables:
        CI_ENVIRONMENT_NAME: production
    - if: '$CI_COMMIT_BRANCH == "develop"'
      variables:
        CI_ENVIRONMENT_NAME: staging

# Performance Test
performance:
  stage: test
  image: node:20-alpine
  script:
    - echo "Running performance tests"
    - npm run perf:test
    - npx forge-ci performance --contract \${CONTRACT_ID} --report perf-report.json
  artifacts:
    reports:
      performance: perf-report.json
    paths:
      - perf-report.json
    expire_in: 1 week
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
    - if: '$CI_COMMIT_BRANCH == "develop"'

# API Compatibility Check
api-check:
  stage: gate
  image: node:20-alpine
  script:
    - echo "Checking API compatibility"
    - npm run api:check
    - npx forge-ci api --contract \${CONTRACT_ID} --check breaking
  allow_failure: false
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
      when: always

# Database Migration Check
db-check:
  stage: gate
  image: node:20-alpine
  script:
    - echo "Checking database migrations"
    - npm run db:migrate:status
    - npx forge-ci database --contract \${CONTRACT_ID} --check pending
  allow_failure: false
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
      when: always

# Auto-fix Issues
auto-fix:
  stage: compliance
  image: node:20-alpine
  script:
    - echo "Running auto-fix"
    - |
      npx forge-ci fix \\
        --contract \${CONTRACT_ID} \\
        --auto-commit
    - |
      if [ -n "\$(git status --porcelain)" ]; then
        git config --global user.email "forge-bot@example.com"
        git config --global user.name "FORGE Bot"
        git add -A
        git commit -m "fix: Auto-fix contract violations [skip ci]"
        git push origin HEAD:\${CI_COMMIT_REF_NAME}
      fi
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
      when: manual
`;
  }

  /**
   * Handle webhook from GitLab
   */
  async handleWebhook(event: string, payload: any): Promise<void> {
    switch (event) {
      case 'Merge Request Hook':
        await this.handleMergeRequest(payload);
        break;
      
      case 'Push Hook':
        await this.handlePush(payload);
        break;
      
      case 'Pipeline Hook':
        await this.handlePipeline(payload);
        break;
      
      case 'Deployment Hook':
        await this.handleDeployment(payload);
        break;
      
      case 'Note Hook':
        await this.handleNote(payload);
        break;
    }
  }

  /**
   * Handle merge request event
   */
  private async handleMergeRequest(payload: any): Promise<void> {
    const mr = payload.object_attributes;
    
    if (!['opened', 'updated', 'reopened'].includes(mr.action)) {
      return;
    }

    // Get contract for this MR
    const contract = await this.getContractForMR(mr);
    
    // Validate MR
    const result = await this.prValidator.validate(contract, {
      number: mr.iid,
      title: mr.title,
      description: mr.description,
      branch: mr.source_branch,
      baseBranch: mr.target_branch,
      files: await this.getMRFiles(mr),
      author: payload.user.username
    });

    // Post comment
    if (this.config.notifications) {
      await this.postMRComment(mr, result);
    }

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

    // Trigger deployment if passed
    if (result.passed) {
      await this.triggerDeployment(payload, contract);
    }

    // Send notifications
    if (this.notifier) {
      await this.notifier.notifyDeploymentGate(result);
    }
  }

  /**
   * Handle pipeline event
   */
  private async handlePipeline(payload: any): Promise<void> {
    const pipeline = payload.object_attributes;
    
    console.log(`Pipeline ${pipeline.id} ${pipeline.status} for ${pipeline.ref}`);
    
    // Send notifications for failed pipelines
    if (pipeline.status === 'failed' && this.notifier) {
      await this.notifier.notifyPRValidation({
        passed: false,
        prNumber: 0,
        branch: pipeline.ref,
        contractId: this.config.platform
      } as any);
    }
  }

  /**
   * Handle deployment event
   */
  private async handleDeployment(payload: any): Promise<void> {
    console.log('Deployment event:', payload);
  }

  /**
   * Handle note event (comments)
   */
  private async handleNote(payload: any): Promise<void> {
    const note = payload.object_attributes;
    
    if (note.noteable_type !== 'MergeRequest') {
      return;
    }

    // Check for commands
    if (note.note.includes('/forge-fix')) {
      await this.runAutoFix(payload.merge_request);
    } else if (note.note.includes('/forge-validate')) {
      await this.runValidation(payload.merge_request);
    } else if (note.note.includes('/forge-deploy')) {
      await this.runDeployment(payload.merge_request);
    }
  }

  /**
   * Get contract for MR
   */
  private async getContractForMR(mr: any): Promise<USAContract> {
    // This would determine the appropriate contract
    // based on MR labels, branch, or other criteria
    return {} as USAContract; // Mock
  }

  /**
   * Get contract for commit
   */
  private async getContractForCommit(sha: string): Promise<USAContract> {
    // This would determine the appropriate contract
    return {} as USAContract; // Mock
  }

  /**
   * Get MR files
   */
  private async getMRFiles(mr: any): Promise<any[]> {
    // This would fetch files from GitLab API
    return []; // Mock
  }

  /**
   * Post MR comment
   */
  private async postMRComment(mr: any, result: any): Promise<void> {
    const comment = this.prValidator.generatePRComment(result);
    // This would post to GitLab API
    console.log('Posting MR comment:', comment);
  }

  /**
   * Trigger deployment
   */
  private async triggerDeployment(push: any, contract: USAContract): Promise<void> {
    console.log('Triggering deployment for:', contract.id);
  }

  /**
   * Run auto-fix
   */
  private async runAutoFix(mr: any): Promise<void> {
    console.log('Running auto-fix for MR:', mr.iid);
  }

  /**
   * Run validation
   */
  private async runValidation(mr: any): Promise<void> {
    console.log('Running validation for MR:', mr.iid);
  }

  /**
   * Run deployment
   */
  private async runDeployment(mr: any): Promise<void> {
    console.log('Running deployment for MR:', mr.iid);
  }
}
