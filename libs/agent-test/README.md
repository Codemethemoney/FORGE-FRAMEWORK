# @forge/agent-test

## Overview

The Test Agent is a comprehensive testing automation component of the FORGE Framework that provides intelligent test generation, execution, coverage analysis, and reporting capabilities. It supports multiple testing frameworks, strategies, and types to ensure thorough code quality assurance.

## Features

### Test Generation
- **Automatic Test Creation**: Generates tests from source code analysis
- **Multiple Strategies**: Support for TDD, BDD, property-based, and example-based testing
- **Framework Agnostic**: Works with Vitest, Jest, Mocha, and more
- **Intelligent Mocking**: Automatic mock generation for dependencies
- **Edge Case Detection**: Identifies and generates tests for edge cases
- **Assertion Generation**: Creates appropriate assertions based on code analysis

### Test Execution
- **Parallel Execution**: Run tests in parallel with configurable workers
- **Retry Mechanism**: Automatic retry for flaky tests
- **Timeout Management**: Configurable timeouts with proper cleanup
- **Memory/CPU Tracking**: Monitor resource usage during test execution
- **Console Capture**: Capture and report console output
- **Hook Support**: Full support for setup/teardown hooks

### Coverage Analysis
- **Multiple Metrics**: Statement, branch, function, and line coverage
- **Source Map Support**: Accurate coverage for transpiled code
- **Uncovered Code Detection**: Identifies specific uncovered lines, branches, and functions
- **Coverage Trends**: Track coverage changes over time
- **Threshold Enforcement**: Fail builds when coverage drops below thresholds
- **Multiple Report Formats**: HTML, JSON, LCOV, and text reports

### Test Types Supported
- Unit Testing
- Integration Testing
- End-to-End (E2E) Testing
- Performance Testing
- Security Testing
- Contract Testing
- Property-Based Testing
- Snapshot Testing
- Accessibility Testing
- Mutation Testing

## Installation

```bash
npm install @forge/agent-test
```

## Usage

### Basic Test Generation

```typescript
import { TestAgent, TestGenerationContext, TestType, TestFramework } from '@forge/agent-test';

// Create agent instance
const testAgent = new TestAgent({
  id: 'test-agent-1',
  name: 'Test Agent',
  type: 'test'
});

// Define generation context
const context: TestGenerationContext = {
  sourceCode: `
    export function calculateTotal(items: number[]): number {
      return items.reduce((sum, item) => sum + item, 0);
    }
  `,
  filePath: 'calculator.ts',
  language: 'typescript',
  testType: TestType.UNIT,
  framework: TestFramework.VITEST,
  assertionLibrary: 'vitest',
  targetCoverage: 90
};

// Generate tests
const result = await testAgent.generateTests({
  id: 'task-1',
  type: 'generate-tests',
  data: context
});

console.log(`Generated ${result.totalTestCases} test cases`);
```

### Test Execution

```typescript
import { TestExecutor, TestSuite } from '@forge/agent-test';

const executor = new TestExecutor();

// Execute test suite
const results = await executor.executeSuite(testSuite, {
  parallel: true,
  workers: 4,
  timeout: 5000,
  retry: true,
  maxRetries: 3,
  coverage: true
});

// Check results
results.forEach(result => {
  console.log(`Test ${result.testCaseId}: ${result.status}`);
  if (result.error) {
    console.error(`Error: ${result.error.message}`);
  }
});
```

### Coverage Analysis

```typescript
import { CoverageAnalyzer } from '@forge/agent-test';

const analyzer = new CoverageAnalyzer();

// Analyze coverage
const coverage = await analyzer.analyzeCoverage(
  testSuite,
  executionResults,
  './src'
);

// Check thresholds
analyzer.checkThresholds(
  coverage.summary,
  ['statement', 'branch', 'function', 'line'],
  80 // 80% minimum coverage
);

// Generate reports
const htmlReport = analyzer.generateHtmlReport(coverage.coverageMap);
const lcovReport = analyzer.generateLcovReport(coverage.coverageMap);
```

### Advanced Test Generation with Edge Cases

```typescript
import { TestGenerationEngine, EdgeCaseGenerator } from '@forge/agent-test';

const engine = new TestGenerationEngine();
const edgeCaseGen = new EdgeCaseGenerator();

// Generate comprehensive tests with edge cases
const context = {
  sourceCode: yourSourceCode,
  filePath: 'complex-logic.ts',
  language: 'typescript',
  testType: TestType.UNIT,
  framework: TestFramework.VITEST,
  config: {
    edgeCases: true,
    parameterized: true,
    happyPath: true,
    errorHandling: true,
    performanceTests: true,
    maxTestCasesPerFunction: 20
  }
};

const result = await engine.generateTests(context);

// Generate additional boundary value tests
const boundaryTests = edgeCaseGen.generateBoundaryTests(
  'calculateDiscount',
  'percentage',
  0,  // min
  100 // max
);
```

### Mock Generation

```typescript
import { MockGenerator } from '@forge/agent-test';

const mockGen = new MockGenerator();

// Generate mocks for a function
const mocks = await mockGen.generateForFunction(functionDeclaration, {
  mockExternals: true,
  mockModules: ['axios', 'fs'],
  spyOn: ['console.log'],
  stubs: new Map([
    ['config', { apiUrl: 'http://test.api' }]
  ])
});

// Use mocks in tests
mocks.forEach(mock => {
  console.log(`Mock for ${mock.target}: ${mock.implementation}`);
});
```

### Template-Based Test Generation

```typescript
import { TestTemplateEngine } from '@forge/agent-test';

const templateEngine = new TestTemplateEngine();

// Register custom template
templateEngine.registerTemplate({
  id: 'custom-api-test',
  name: 'API Test Template',
  testType: TestType.INTEGRATION,
  template: `
    describe('{{apiName}} API', () => {
      it('should {{action}}', async () => {
        const response = await fetch('{{endpoint}}');
        expect(response.status).toBe({{expectedStatus}});
      });
    });
  `,
  variables: [
    { name: 'apiName', type: 'string', required: true },
    { name: 'action', type: 'string', required: true },
    { name: 'endpoint', type: 'string', required: true },
    { name: 'expectedStatus', type: 'number', defaultValue: 200 }
  ]
});

// Generate from template
const testCode = templateEngine.generateFromTemplate('custom-api-test', {
  apiName: 'User',
  action: 'fetch user data',
  endpoint: '/api/users/123',
  expectedStatus: 200
});
```

### Result Aggregation and Reporting

```typescript
import { ResultAggregator } from '@forge/agent-test';

const aggregator = new ResultAggregator();

// Aggregate test results
const aggregation = aggregator.aggregate(testSuites, executionResults, coverage);

// Generate reports in different formats
const textReport = aggregator.generateSummaryReport(aggregation);
const jsonReport = aggregator.generateJsonReport(aggregation);
const htmlReport = aggregator.generateHtmlReport(aggregation);
const junitReport = aggregator.generateJUnitReport(testSuites, executionResults);

// Analyze trends
const trends = aggregator.analyzeTrends(historicalResults);
console.log(`Pass rate trend: ${trends.passRate.trend}`);
```

## Configuration

### Test Generation Configuration

```typescript
interface TestGenerationConfig {
  testFirst?: boolean;           // Use TDD approach
  parameterized?: boolean;        // Generate parameterized tests
  edgeCases?: boolean;           // Include edge case tests
  happyPath?: boolean;           // Include happy path tests
  errorHandling?: boolean;       // Include error handling tests
  performanceTests?: boolean;    // Generate performance tests
  securityTests?: boolean;       // Generate security tests
  accessibilityTests?: boolean;  // Generate accessibility tests
  maxTestCasesPerFunction?: number; // Limit tests per function
  timeout?: number;              // Default timeout for tests
  parallel?: boolean;            // Enable parallel generation
  workers?: number;              // Number of worker threads
  mockConfig?: MockConfig;       // Mock generation settings
}
```

### Coverage Configuration

```typescript
interface CoverageConfig {
  enabled: boolean;
  thresholds: {
    statements: number;
    branches: number;
    functions: number;
    lines: number;
  };
  reporters: ('html' | 'json' | 'lcov' | 'text')[];
  excludePatterns: string[];
  includePatterns: string[];
}
```

## API Reference

### TestAgent

Main agent class for test automation.

```typescript
class TestAgent extends BaseAgent {
  generateTests(task: Task): Promise<TestGenerationResult>
  executeTests(task: Task): Promise<TestExecutionResult[]>
  analyzeCoverage(task: Task): Promise<CoverageReport>
  analyzeCode(task: Task): Promise<TestAnalysisResult>
  generateReport(format: 'json' | 'html' | 'text'): Promise<string>
  getMetrics(): TestAgentMetrics
}
```

### TestGenerationEngine

Core engine for generating tests from source code.

```typescript
class TestGenerationEngine {
  generateTests(context: TestGenerationContext): Promise<TestGenerationResult>
  generateTypeScriptTests(context: TestGenerationContext, analysis: any): Promise<TestSuite[]>
  generatePythonTests(context: TestGenerationContext, analysis: any): Promise<TestSuite[]>
  generateJavaTests(context: TestGenerationContext, analysis: any): Promise<TestSuite[]>
}
```

### TestExecutor

Executes test suites with various options.

```typescript
class TestExecutor {
  executeSuite(suite: TestSuite, options?: TestExecutionOptions): Promise<TestExecutionResult[]>
  executeTestCase(testCase: TestCase, suite: TestSuite, options?: TestExecutionOptions): Promise<TestExecutionResult>
  getResults(suiteId: string): TestExecutionResult[] | undefined
  clearResults(): void
}
```

### CoverageAnalyzer

Analyzes test coverage and generates reports.

```typescript
class CoverageAnalyzer {
  analyzeCoverage(suite: TestSuite, results: TestExecutionResult[], sourcePath: string): Promise<CoverageReport>
  checkThresholds(summary: CoverageSummary, criteria: CoverageCriteria[], target: number): void
  generateHtmlReport(coverageMap: CoverageMap): string
  generateJsonReport(coverageMap: CoverageMap): string
  generateLcovReport(coverageMap: CoverageMap): string
  mergeCoverageReports(reports: CoverageReport[]): CoverageReport
  calculateDelta(before: CoverageReport, after: CoverageReport): any
}
```

## Best Practices

1. **Start with Unit Tests**: Generate unit tests first for individual functions and methods
2. **Use Edge Cases**: Always include edge case testing for robust code
3. **Set Coverage Thresholds**: Enforce minimum coverage requirements
4. **Parallelize Execution**: Use parallel execution for faster test runs
5. **Monitor Trends**: Track coverage and pass rate trends over time
6. **Custom Templates**: Create custom templates for repetitive test patterns
7. **Mock External Dependencies**: Always mock external services and APIs
8. **Use Appropriate Assertions**: Choose assertions that provide clear failure messages
9. **Handle Async Properly**: Ensure proper handling of promises and async operations
10. **Clean Up Resources**: Always clean up resources in afterEach/afterAll hooks

## Framework Support

| Framework | Unit | Integration | E2E | Support Level |
|-----------|------|-------------|-----|---------------|
| Vitest    | ✅   | ✅          | ✅  | Full          |
| Jest      | ✅   | ✅          | ✅  | Full          |
| Mocha     | ✅   | ✅          | ⚠️  | Partial       |
| Playwright| ❌   | ⚠️          | ✅  | E2E Only      |
| Cypress   | ❌   | ⚠️          | ✅  | E2E Only      |

## Performance Considerations

- **Parallel Execution**: Can reduce test time by up to 75%
- **Smart Test Selection**: Run only affected tests based on code changes
- **Coverage Caching**: Cache coverage data to speed up subsequent runs
- **Mock Reuse**: Reuse mock definitions across similar tests
- **Template Compilation**: Pre-compile templates for faster generation

## Troubleshooting

### Common Issues

1. **Out of Memory**: Increase Node.js heap size with `--max-old-space-size`
2. **Timeout Errors**: Adjust timeout settings in test configuration
3. **Mock Conflicts**: Ensure mocks are properly cleaned up between tests
4. **Coverage Gaps**: Check exclude patterns and source maps
5. **Flaky Tests**: Use retry mechanism and investigate timing issues

### Debug Mode

Enable debug logging for detailed information:

```typescript
const testAgent = new TestAgent({
  id: 'test-agent',
  name: 'Test Agent',
  logLevel: 'debug'
});
```

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for development guidelines.

## License

MIT - See [LICENSE](../../LICENSE) for details.
