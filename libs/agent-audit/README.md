# @forge/agent-audit

## 🔍 Comprehensive Audit Agent for FORGE Framework

The Audit Agent provides enterprise-grade code review, security scanning, compliance checking, and quality assurance capabilities for the FORGE Framework.

### ✨ Features

- **🔐 Security Scanning**: OWASP Top 10, CWE detection, vulnerability assessment
- **📊 Static Analysis**: TypeScript/JavaScript code analysis with ESLint integration
- **✅ Compliance Checking**: SOC2, GDPR, HIPAA, PCI-DSS, ISO27001 standards
- **⚡ Performance Analysis**: Bundle size, runtime metrics, memory profiling
- **📝 Documentation Validation**: API documentation coverage and quality
- **🔧 Auto-Fix**: Automatic remediation for common issues
- **📈 Trend Analysis**: Track quality improvements over time
- **🎯 Threshold Enforcement**: Configurable quality gates

### 📦 Installation

```bash
npm install @forge/agent-audit
```

### 🚀 Quick Start

```typescript
import { AuditAgent } from '@forge/agent-audit';

// Create audit agent
const agent = new AuditAgent({
  name: 'My Audit Agent',
  metadata: {
    auditConfig: {
      types: ['security', 'static-analysis', 'compliance'],
      severity: ['critical', 'high', 'medium'],
      autoFix: true,
      reporters: ['console', 'html', 'json'],
    },
  },
});

// Initialize agent
await agent.initialize();

// Perform audit
const report = await agent.audit({
  target: './src',
  config: {
    thresholds: {
      maxCritical: 0,
      maxHigh: 10,
      minCoverage: 80,
    },
  },
});

console.log(`Audit Score: ${report.score}/100`);
console.log(`Status: ${report.passed ? 'PASSED' : 'FAILED'}`);
```

### 🔧 Configuration

#### Audit Types

- `static-analysis`: Code quality and maintainability
- `security`: Vulnerability detection
- `compliance`: Standards compliance
- `performance`: Performance bottlenecks
- `documentation`: Documentation coverage
- `dependency`: Dependency vulnerabilities
- `licensing`: License compatibility

#### Severity Levels

- `critical`: Must fix immediately
- `high`: Should fix soon
- `medium`: Consider fixing
- `low`: Minor issues
- `info`: Informational

#### Reporters

- `console`: Terminal output with colors
- `json`: Structured JSON report
- `html`: Interactive HTML report
- `markdown`: Markdown documentation
- `sarif`: IDE integration format
- `junit`: CI/CD integration
- `sonarqube`: SonarQube integration

### 📋 Compliance Standards

Built-in support for:

- **SOC 2 Type II**: Security and availability controls
- **GDPR**: Data protection and privacy
- **HIPAA**: Healthcare data security
- **PCI-DSS**: Payment card security
- **ISO 27001**: Information security management

### 🛡️ Security Scanning

#### OWASP Top 10 Coverage

- A01: Broken Access Control
- A02: Cryptographic Failures  
- A03: Injection
- A04: Insecure Design
- A05: Security Misconfiguration
- A06: Vulnerable Components
- A07: Authentication Failures
- A08: Software Integrity Failures
- A09: Security Logging Failures
- A10: Server-Side Request Forgery

#### Vulnerability Detection

```typescript
// Security-focused audit
const securityReport = await agent.audit({
  target: './src',
  config: {
    types: ['security'],
    integrations: {
      snyk: true,
      codeql: true,
      semgrep: true,
    },
  },
});

// Check for critical vulnerabilities
const criticalVulns = securityReport.findings.filter(
  f => f.severity === 'critical' && f.type === 'security'
);
```

### 🔄 Auto-Fix Capabilities

```typescript
// Enable auto-fix for supported issues
const report = await agent.audit({
  target: './src',
  config: {
    autoFix: true,
    fix: true, // Apply fixes immediately
    backup: true, // Create backups before fixing
  },
});

// Check what was fixed
console.log(`Fixed ${report.summary.autoFixAvailable} issues automatically`);
```

### 📊 Performance Analysis

```typescript
// Performance-focused audit
const perfReport = await agent.audit({
  target: './dist',
  config: {
    types: ['performance'],
    thresholds: {
      performanceBudget: {
        bundleSize: 5 * 1024 * 1024, // 5MB
        buildTime: 30000, // 30 seconds
        memoryUsage: 512 * 1024 * 1024, // 512MB
      },
    },
  },
});

// Get performance metrics
const metrics = perfReport.metrics;
console.log(`Bundle Size: ${metrics.bundleSize / 1024 / 1024}MB`);
console.log(`Build Time: ${metrics.buildTime}ms`);
```

### 📈 Trend Analysis

```typescript
// Compare with baseline
const comparison = agent.compareReports(previousReport, currentReport);

console.log(`Score Change: ${comparison.scoreDifference > 0 ? '+' : ''}${comparison.scoreDifference}`);
console.log(`New Issues: ${comparison.newFindings.length}`);
console.log(`Fixed Issues: ${comparison.fixedFindings.length}`);
console.log(`Trend: ${comparison.trend}`);
```

### 🎯 Custom Rules

```typescript
// Add custom audit rules
const customRule = {
  id: 'no-todo-comments',
  name: 'No TODO Comments',
  severity: 'low',
  category: 'maintainability',
  validator: async (context) => {
    const findings = [];
    for (const file of context.files) {
      const content = await fs.readFile(file, 'utf-8');
      const lines = content.split('\n');
      
      lines.forEach((line, index) => {
        if (line.includes('TODO')) {
          findings.push({
            id: `todo-${file}-${index}`,
            type: 'static-analysis',
            severity: 'low',
            rule: 'no-todo-comments',
            message: 'TODO comment found',
            location: {
              file,
              line: index + 1,
              column: line.indexOf('TODO') + 1,
            },
          });
        }
      });
    }
    return findings;
  },
};

// Use custom rule
const report = await agent.audit({
  config: {
    customRules: [customRule],
  },
});
```

### 🔌 CI/CD Integration

#### GitHub Actions

```yaml
- name: Run FORGE Audit
  run: |
    npx @forge/agent-audit audit \
      --target ./src \
      --format sarif \
      --output audit-report.sarif
      
- name: Upload results
  uses: github/codeql-action/upload-sarif@v2
  with:
    sarif_file: audit-report.sarif
```

#### GitLab CI

```yaml
audit:
  script:
    - npx @forge/agent-audit audit --format junit --output report.xml
  artifacts:
    reports:
      junit: report.xml
```

### 📖 API Reference

#### AuditAgent Class

```typescript
class AuditAgent extends BaseAgent {
  // Initialize agent
  async initialize(): Promise<void>;
  
  // Perform audit
  async audit(options: AuditOptions): Promise<AuditReport>;
  
  // Execute audit task
  async execute(task: AuditTask): Promise<void>;
  
  // Export report
  async exportReport(
    report: AuditReport,
    format: ReporterType,
    outputPath: string
  ): Promise<void>;
  
  // Compare reports
  compareReports(
    report1: AuditReport,
    report2: AuditReport
  ): AuditComparison;
  
  // Get history
  getAuditHistory(): AuditReport[];
  
  // Clear history
  clearHistory(): void;
}
```

#### AuditReport Interface

```typescript
interface AuditReport {
  id: string;
  timestamp: number;
  duration: number;
  config: AuditConfig;
  findings: AuditFinding[];
  metrics: CodeQualityMetrics;
  summary: AuditSummary;
  recommendations: string[];
  passed: boolean;
  score: number;
  trend?: AuditTrend;
}
```

### 🏆 Best Practices

1. **Regular Audits**: Run audits on every commit
2. **Progressive Thresholds**: Gradually increase quality standards
3. **Auto-Fix in CI**: Enable auto-fix for style issues
4. **Security First**: Prioritize security findings
5. **Documentation**: Maintain high documentation coverage
6. **Trend Tracking**: Monitor quality trends over time
7. **Custom Rules**: Add project-specific rules

### 📊 Metrics & KPIs

- **Code Quality Score**: 0-100 overall quality metric
- **Security Score**: Based on vulnerability severity
- **Compliance Rate**: Percentage of requirements met
- **Coverage Percentage**: Test and documentation coverage
- **Technical Debt**: Estimated remediation effort
- **Complexity Metrics**: Cyclomatic and cognitive complexity

### 🤝 Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for development guidelines.

### 📄 License

MIT © FORGE Framework

### 🔗 Related Packages

- [@forge/agent-core](../agent-core): Base agent functionality
- [@forge/agent-test](../agent-test): Test generation and execution
- [@forge/agent-tasks](../agent-tasks): Task management
- [@forge/usa-contracts](../usa-contracts): Contract validation

### 📚 Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [CWE Database](https://cwe.mitre.org/)
- [ESLint Rules](https://eslint.org/docs/rules/)
- [TypeScript Compiler API](https://github.com/Microsoft/TypeScript/wiki/Using-the-Compiler-API)
