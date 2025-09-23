# USA-Compliance Library

**Comprehensive Compliance Validation for US-A Contracts**

The USA-Compliance library provides automated compliance validation and enforcement for US-A contracts, ensuring code quality, testing coverage, security, and documentation standards.

## Features

- 🔍 **Linting Validation** - ESLint integration with auto-fix capability
- 🧪 **Testing Compliance** - Coverage thresholds and test existence validation
- 📝 **TypeScript Validation** - Strict type checking and configuration enforcement
- 📜 **License Compliance** - Dependency license scanning and validation
- 📚 **Documentation Validation** - README, JSDoc, and documentation coverage
- 🔒 **Security Scanning** - Vulnerability detection and audit
- 🔧 **Auto-Fix** - Automatic resolution of fixable issues
- 📊 **Multiple Report Formats** - JSON, HTML, Markdown, JUnit, SARIF

## Installation

```bash
npm install @forge/usa-compliance
```

## Basic Usage

```typescript
import { ComplianceValidator } from '@forge/usa-compliance';
import { USAContract } from '@forge/usa-contracts';

// Initialize validator
const validator = new ComplianceValidator({
  parallel: true,
  fix: false,
  reporters: ['console', 'html']
});

// Define contract with compliance requirements
const contract: USAContract = {
  // ... contract details
  compliance: {
    linting: {
      required: true,
      rules: [],
      maxErrors: 0,
      maxWarnings: 50
    },
    testing: {
      required: true,
      minCoverage: {
        statements: 80,
        branches: 70,
        functions: 80,
        lines: 80
      }
    },
    typing: {
      required: true,
      strict: true
    },
    security: {
      required: true,
      auditLevel: 'moderate'
    }
  }
};

// Run validation
const result = await validator.validate(contract, './my-project');

// Check results
if (result.passed) {
  console.log(`✅ Compliance passed! Score: ${result.score}/100`);
} else {
  console.log(`❌ Compliance failed. Violations: ${result.violations.length}`);
  
  // Apply auto-fixes if available
  if (result.fixable) {
    console.log('Applying automatic fixes...');
    const fixedResult = await validator.validate(contract, './my-project', { fix: true });
  }
}
```

## Compliance Categories

### 1. Linting Compliance

```typescript
import { LintingValidator } from '@forge/usa-compliance';

const linter = new LintingValidator();
const result = await linter.validate('./my-project', {
  enabled: true,
  configFile: '.eslintrc.js',
  rules: {
    'no-console': 'error',
    'no-debugger': 'error'
  },
  maxErrors: 0,
  maxWarnings: 10,
  fix: true
});
```

### 2. Testing Compliance

```typescript
import { TestingValidator } from '@forge/usa-compliance';

const tester = new TestingValidator();
const result = await tester.validate('./my-project', {
  enabled: true,
  framework: 'jest',
  coverageThresholds: {
    statements: 90,
    branches: 85,
    functions: 90,
    lines: 90
  },
  requireTests: true,
  minTestFiles: 5
});
```

### 3. TypeScript Compliance

```typescript
import { TypingValidator } from '@forge/usa-compliance';

const typing = new TypingValidator();
const result = await typing.validate('./my-project', {
  enabled: true,
  strict: true,
  noImplicitAny: true,
  strictNullChecks: true,
  noUnusedLocals: true,
  noUnusedParameters: true
});
```

### 4. License Compliance

```typescript
import { LicenseValidator } from '@forge/usa-compliance';

const licenses = new LicenseValidator();
const result = await licenses.validate('./my-project', {
  enabled: true,
  allowedLicenses: ['MIT', 'Apache-2.0', 'BSD-3-Clause'],
  prohibitedLicenses: ['GPL-3.0', 'AGPL-3.0'],
  requireLicense: true,
  checkDependencies: true
});
```

### 5. Documentation Compliance

```typescript
import { DocumentationValidator } from '@forge/usa-compliance';

const docs = new DocumentationValidator();
const result = await docs.validate('./my-project', {
  enabled: true,
  requireReadme: true,
  requireChangelog: true,
  requireContributing: true,
  requireJsdoc: true,
  minCommentCoverage: 75
});
```

### 6. Security Compliance

```typescript
import { SecurityValidator } from '@forge/usa-compliance';

const security = new SecurityValidator();
const result = await security.validate('./my-project', {
  enabled: true,
  auditLevel: 'high', // 'low' | 'moderate' | 'high' | 'critical'
  checkDependencies: true,
  scanPatterns: ['**/*.js', '**/*.ts'],
  excludePatterns: ['**/test/**']
});
```

## Configuration Options

```typescript
interface ComplianceOptions {
  parallel?: boolean;          // Run validators in parallel (default: true)
  timeout?: number;            // Timeout in milliseconds (default: 60000)
  fix?: boolean;              // Apply automatic fixes (default: false)
  cache?: boolean;            // Cache results (default: true)
  quiet?: boolean;            // Suppress output (default: false)
  verbose?: boolean;          // Verbose output (default: false)
  reporters?: string[];       // Report formats (default: ['console'])
  outputDir?: string;         // Report output directory
  categories?: string[];      // Categories to run
  skipCategories?: string[];  // Categories to skip
}
```

## Report Formats

### Console Report
Default human-readable format with colored output.

### JSON Report
```json
{
  "summary": {
    "overallScore": 85,
    "totalViolations": 5,
    "totalWarnings": 12
  },
  "categories": [...],
  "violations": [...],
  "warnings": [...]
}
```

### HTML Report
Interactive HTML report with charts and detailed breakdowns.

### Markdown Report
GitHub-friendly markdown format for PR comments.

### JUnit Report
XML format compatible with CI/CD systems.

### SARIF Report
Static Analysis Results Interchange Format for IDE integration.

## Auto-Fix Capabilities

The following issues can be automatically fixed:

- **Linting**: Code style issues (indentation, quotes, semicolons)
- **TypeScript**: Configuration updates (strict mode, compiler options)
- **Documentation**: Generate missing README, LICENSE, CONTRIBUTING files
- **Security**: Run `npm audit fix` for vulnerability patches

```typescript
// Run with auto-fix
const validator = new ComplianceValidator({ fix: true });
const result = await validator.validate(contract, projectPath);

if (result.fixable) {
  console.log(`Fixed ${result.issuesFixed} issues automatically`);
  console.log(`${result.remaining} issues require manual intervention`);
}
```

## CI/CD Integration

### GitHub Actions

```yaml
- name: Run Compliance Validation
  run: |
    npx @forge/usa-compliance validate \
      --contract ./contracts/current.yaml \
      --reporters junit,sarif \
      --output-dir ./compliance-reports
    
- name: Upload Reports
  uses: actions/upload-artifact@v3
  with:
    name: compliance-reports
    path: ./compliance-reports/
```

### Pre-commit Hook

```json
{
  "husky": {
    "hooks": {
      "pre-commit": "forge-compliance validate --fix"
    }
  }
}
```

## CLI Usage

```bash
# Validate with default settings
npx forge-compliance validate

# Validate specific project
npx forge-compliance validate --project ./my-project

# Auto-fix issues
npx forge-compliance validate --fix

# Generate HTML report
npx forge-compliance validate --reporters html --output-dir ./reports

# Skip certain categories
npx forge-compliance validate --skip-categories documentation,licensing

# Verbose output
npx forge-compliance validate --verbose
```

## API Reference

### ComplianceValidator

- `validate(contract, projectPath, options?)` - Run full compliance validation
- `clearCache()` - Clear cached results
- `getVersion()` - Get validator version

### ComplianceResult

```typescript
interface ComplianceResult {
  contractId: string;
  timestamp: number;
  passed: boolean;
  score: number;
  categories: ComplianceCategory[];
  violations: ComplianceViolation[];
  warnings: ComplianceWarning[];
  suggestions: string[];
  fixable: boolean;
  report?: ComplianceReport;
}
```

## Error Handling

```typescript
try {
  const result = await validator.validate(contract, projectPath);
  // Process results
} catch (error) {
  if (error.code === 'TIMEOUT') {
    console.error('Validation timed out');
  } else if (error.code === 'INVALID_CONTRACT') {
    console.error('Invalid contract configuration');
  } else {
    console.error('Validation failed:', error);
  }
}
```

## Best Practices

1. **Start with baseline compliance** - Enable core categories first
2. **Gradually increase thresholds** - Start with 70% coverage, increase over time
3. **Use auto-fix in development** - But review changes before committing
4. **Cache in CI/CD** - Speed up repeated validations
5. **Generate reports for PRs** - Add compliance reports to pull requests
6. **Monitor trends** - Track compliance scores over time
7. **Customize per project** - Different projects may need different rules

## Performance Considerations

- **Parallel execution** - Enable for faster validation
- **Caching** - Cache results for unchanged files
- **Selective categories** - Only run needed validators
- **Timeout configuration** - Adjust for large projects
- **Incremental validation** - Validate only changed files in CI

## Troubleshooting

### Common Issues

1. **ESLint not found** - Install ESLint in your project
2. **No test coverage** - Run tests first to generate coverage
3. **TypeScript errors** - Ensure tsconfig.json exists
4. **License check fails** - Review and update dependencies
5. **Security vulnerabilities** - Run `npm audit fix`

### Debug Mode

```typescript
const validator = new ComplianceValidator({
  verbose: true,
  quiet: false
});
```

## License

MIT

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for contribution guidelines.
