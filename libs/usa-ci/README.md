# USA CI - CI/CD Integration Layer

**Section 6 of Phase 2: US-A Contract Engine**

CI/CD integration layer for US-A Contract validation and enforcement. Provides GitHub Actions, GitLab CI, and other platform integrations to enforce contract compliance in your deployment pipeline.

## 🎯 Features

### Core Components

- **CI Scope Gate** - Main CI orchestrator for contract validation
- **PR Validator** - Pull request validation against contracts
- **Deployment Gate** - Deployment readiness checks and gates
- **Webhook Notifier** - Multi-platform notification system

### Platform Integrations

- **GitHub Actions** - Native GitHub workflow generation
- **GitLab CI** - Complete GitLab pipeline configuration
- **Jenkins** - Jenkinsfile generation (coming soon)
- **Azure DevOps** - Azure Pipelines support (coming soon)
- **CircleCI** - CircleCI config generation (coming soon)
- **Bitbucket Pipelines** - Bitbucket support (coming soon)

### Validation Checks

- Contract structure validation
- Scope boundary enforcement
- Compliance checks (linting, testing, security)
- Performance benchmarks
- Dependency audits
- API compatibility
- Database migration status

### Notifications

- **Slack** - Real-time notifications with mentions
- **Microsoft Teams** - Adaptive cards for Teams channels
- **Discord** - Rich embeds with role mentions
- **Email** - HTML formatted email reports
- **Webhooks** - Custom webhook integrations

## 📦 Installation

```bash
npm install @forge/usa-ci
```

## 🚀 Quick Start

### Basic Usage

```typescript
import { CIScopeGate, PRValidator, DeploymentGate } from '@forge/usa-ci';
import { USAContract } from '@forge/usa-contracts';

// Initialize CI Gate
const ciGate = new CIScopeGate({
  config: {
    platform: 'github',
    blockOnWarnings: true,
    autoFix: true
  }
});

// Validate a PR
const prValidator = new PRValidator({
  requireTests: true,
  requireDocs: true
});

const contract = await loadContract('feature-auth');
const prResult = await prValidator.validate(contract, {
  number: 123,
  title: 'feat: Add authentication',
  branch: 'feature/auth',
  files: changedFiles
});

// Check deployment gate
const deploymentGate = new DeploymentGate({
  environment: 'production',
  config: {
    requiredChecks: ['tests', 'security', 'performance'],
    approvers: ['team-lead', 'security-team']
  }
});

const gateResult = await deploymentGate.check(contract);
if (gateResult.passed) {
  // Proceed with deployment
}
```

### CLI Usage

```bash
# Validate contract
forge-ci validate --contract feature-auth

# Check scope boundaries
forge-ci scope --contract feature-auth --branch feature/auth

# Run compliance checks
forge-ci compliance --contract feature-auth

# Check deployment gate
forge-ci gate --contract feature-auth --env production

# Generate CI workflow
forge-ci generate --platform github --contract feature-auth

# Auto-fix issues
forge-ci fix --contract feature-auth --auto-commit
```

## 🔧 Configuration

### Environment Variables

```bash
# Platform tokens
GITHUB_TOKEN=ghp_xxxxxxxxxxxx
GITLAB_TOKEN=glpat-xxxxxxxxxxxx

# Notifications
SLACK_WEBHOOK=https://hooks.slack.com/services/xxx
TEAMS_WEBHOOK=https://outlook.office.com/webhook/xxx
DISCORD_WEBHOOK=https://discord.com/api/webhooks/xxx

# Email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=forge-bot@example.com
SMTP_PASS=xxxxx
```

### Configuration File

Create `.forge-ci.yml`:

```yaml
platform: github
workDir: .

config:
  blockOnWarnings: true
  autoFix: true
  requireApproval: true

gates:
  environments:
    - staging
    - production
  requiredChecks:
    - contract_validation
    - tests_passed
    - security_scan
    - compliance_check
    - performance_check
  approvers:
    - team-lead
    - security-team
  timeout: 3600
  autoRollback: true

notifications:
  slack:
    webhookUrl: ${SLACK_WEBHOOK}
    channel: '#deployments'
    mentions:
      - U123456  # User ID for critical failures
  teams:
    webhookUrl: ${TEAMS_WEBHOOK}
  discord:
    webhookUrl: ${DISCORD_WEBHOOK}
    roleIds:
      - '123456789'  # DevOps role
  email:
    smtp:
      host: smtp.gmail.com
      port: 587
      secure: false
      auth:
        user: ${SMTP_USER}
        pass: ${SMTP_PASS}
    recipients:
      - devops@example.com
      - security@example.com

webhooks:
  - url: https://api.example.com/webhooks/ci
    events:
      - pr_opened
      - pr_updated
      - deployment_ready
      - deployment_blocked
    secret: ${WEBHOOK_SECRET}
```

## 🔄 GitHub Actions Integration

### Auto-Generated Workflow

```yaml
# .github/workflows/usa-contract.yml
name: US-A Contract Validation

on:
  pull_request:
    types: [opened, synchronize]
  push:
    branches: [main, develop]

jobs:
  validate-contract:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm ci
      - run: npx forge-ci validate --contract $CONTRACT_ID
      - run: npx forge-ci scope --contract $CONTRACT_ID
      - run: npx forge-ci compliance --contract $CONTRACT_ID
      
  deployment-gate:
    needs: validate-contract
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - run: npx forge-ci gate --contract $CONTRACT_ID --env production
```

### Manual Workflow Trigger

```typescript
const github = new GitHubIntegration(config);
const workflow = github.generateWorkflow(contract);

// Save to .github/workflows/
fs.writeFileSync('.github/workflows/contract.yml', workflow);
```

## 🔄 GitLab CI Integration

### Auto-Generated Pipeline

```yaml
# .gitlab-ci.yml
stages:
  - validate
  - test
  - compliance
  - gate
  - deploy

validate-contract:
  stage: validate
  script:
    - npx forge-ci validate --contract $CONTRACT_ID
    
deployment-gate:
  stage: gate
  script:
    - npx forge-ci gate --contract $CONTRACT_ID --env production
  when: manual
  only:
    - main
```

## 📊 PR Validation Report

The PR validator generates comprehensive markdown reports:

```markdown
## 🎉 US-A Contract Validation Report

**Status:** ✅ PASSED
**Contract:** feature-auth
**Timestamp:** 2024-01-15T10:30:00Z

### 📊 Summary
- Files Changed: 15
- Violations: 0
- Can Merge: Yes ✅

### ✅ Checks Passed
- Contract structure valid
- All files within scope
- Test coverage: 92%
- No security vulnerabilities
- Documentation updated

### 💡 Suggestions
- Consider adding integration tests
- Update API documentation
```

## 🚪 Deployment Gates

### Gate Checks

1. **Contract Validation** - Ensures contract is valid
2. **Tests Passed** - All tests must pass
3. **Security Scan** - No critical vulnerabilities
4. **Performance Check** - Meets performance requirements
5. **Dependency Check** - No outdated dependencies
6. **API Compatibility** - No breaking changes
7. **Database Migration** - All migrations applied
8. **Resource Limits** - Within CPU/memory limits

### Gate Results

```typescript
interface DeploymentGateResult {
  environment: string;
  passed: boolean;
  checks: CheckResult[];
  approvals?: ApprovalStatus[];
  canDeploy: boolean;
  blockReason?: string;
}
```

## 🔔 Notifications

### Slack Notification Example

```typescript
const notifier = new WebhookNotifier({
  config: {
    slack: {
      webhookUrl: process.env.SLACK_WEBHOOK,
      channel: '#deployments',
      mentions: ['U123456'] // User IDs
    }
  }
});

await notifier.notifyPRValidation(prResult);
await notifier.notifyDeploymentGate(gateResult);
```

### Custom Webhooks

```typescript
const webhooks: WebhookConfig[] = [{
  url: 'https://api.example.com/webhooks/ci',
  events: ['pr_opened', 'pr_updated', 'deployment_ready'],
  secret: 'webhook-secret',
  headers: {
    'X-Custom-Header': 'value'
  }
}];
```

## 🛠️ Advanced Features

### Auto-Fix

Automatically fix common issues:

```bash
# Fix and commit
forge-ci fix --contract feature-auth --auto-commit

# Fix specific categories
forge-ci fix --only linting,formatting
```

### Parallel Checks

Run checks in parallel for faster validation:

```typescript
const ciGate = new CIScopeGate({
  config: {
    platform: 'github',
    parallel: true
  }
});
```

### Custom Checks

Add custom validation checks:

```typescript
// package.json
{
  "scripts": {
    "check:custom": "node scripts/custom-check.js"
  }
}

// In contract
validation:
  customChecks:
    - name: custom_validation
      script: check:custom
      required: true
```

### Caching

Enable caching for faster repeated validations:

```typescript
const ciGate = new CIScopeGate({
  cacheDir: '.forge-cache',
  config: {
    platform: 'github'
  }
});
```

### Dry Run Mode

Test deployment gates without actual deployment:

```bash
forge-ci gate --contract feature-auth --env production --dry-run
```

## 📊 Metrics and Reporting

### Performance Metrics

Track CI performance over time:

```typescript
ciGate.on('check:complete', (result) => {
  console.log(`Check ${result.checkName} took ${result.duration}ms`);
});
```

### Report Formats

Generate reports in multiple formats:

- **JSON** - Structured data for parsing
- **Markdown** - Human-readable for PR comments
- **HTML** - Interactive web reports
- **JUnit XML** - CI/CD integration
- **SARIF** - IDE integration

```bash
# Generate different report formats
forge-ci report --format json > report.json
forge-ci report --format markdown > report.md
forge-ci report --format html > report.html
forge-ci report --format junit > report.xml
forge-ci report --format sarif > report.sarif
```

## 🔒 Security

### Webhook Signatures

All webhooks are signed with HMAC-SHA256:

```typescript
const signature = crypto
  .createHmac('sha256', secret)
  .update(payload)
  .digest('hex');

// Verify in your webhook handler
if (receivedSignature !== expectedSignature) {
  throw new Error('Invalid webhook signature');
}
```

### Token Management

Store tokens securely:

- Never commit tokens to version control
- Use environment variables or secrets management
- Rotate tokens regularly
- Use least-privilege principle

## 🧪 Testing

### Unit Tests

```bash
npm test
```

### Integration Tests

```bash
npm run test:integration
```

### Coverage Report

```bash
npm run test:coverage
```

## 📝 API Reference

### CIScopeGate

```typescript
class CIScopeGate extends EventEmitter {
  constructor(options?: CIScopeGateOptions);
  
  async validatePR(contract: USAContract, prNumber: number, branch: string): Promise<PRValidationResult>;
  async checkDeploymentGate(contract: USAContract, environment: string): Promise<DeploymentGateResult>;
  async generateWorkflow(contract: USAContract): Promise<string>;
}
```

### PRValidator

```typescript
class PRValidator extends EventEmitter {
  constructor(options?: PRValidatorOptions);
  
  async validate(contract: USAContract, prData: PRData): Promise<PRValidationResult>;
  generatePRComment(result: PRValidationResult): string;
}
```

### DeploymentGate

```typescript
class DeploymentGate extends EventEmitter {
  constructor(options: DeploymentGateOptions);
  
  async check(contract: USAContract): Promise<DeploymentGateResult>;
  generateReport(result: DeploymentGateResult): string;
}
```

### WebhookNotifier

```typescript
class WebhookNotifier extends EventEmitter {
  constructor(options: WebhookNotifierOptions);
  
  async notifyPRValidation(result: PRValidationResult): Promise<void>;
  async notifyDeploymentGate(result: DeploymentGateResult): Promise<void>;
}
```

## 🤝 Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](../../CONTRIBUTING.md) for guidelines.

## 📄 License

MIT License - see [LICENSE](../../LICENSE) for details.

## 🔗 Related

- [@forge/usa-contracts](../usa-contracts) - Contract definitions
- [@forge/usa-compliance](../usa-compliance) - Compliance validation
- [@forge/usa-scope](../usa-scope) - Scope boundary calculation
- [@forge/usa-validator](../usa-validator) - Contract validation

## 📞 Support

- Documentation: https://forge-framework.dev/docs/ci
- Issues: https://github.com/forge-framework/usa-ci/issues
- Discord: https://discord.gg/forge-framework
