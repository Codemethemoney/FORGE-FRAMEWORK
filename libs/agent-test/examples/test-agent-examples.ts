/**
 * @fileoverview Example usage of the Test Agent
 * @module @forge/agent-test/examples
 */

import {
  TestAgent,
  TestGenerationEngine,
  TestExecutor,
  CoverageAnalyzer,
  ResultAggregator,
  TestType,
  TestFramework,
  AssertionLibrary,
  TestStrategy
} from '@forge/agent-test';

/**
 * Example 1: Generate tests for a simple function
 */
async function generateSimpleTests() {
  console.log('=== Example 1: Simple Test Generation ===\n');
  
  const engine = new TestGenerationEngine();
  
  const sourceCode = `
    export function fibonacci(n: number): number {
      if (n <= 1) return n;
      return fibonacci(n - 1) + fibonacci(n - 2);
    }
  `;
  
  const result = await engine.generateTests({
    sourceCode,
    filePath: 'fibonacci.ts',
    language: 'typescript',
    testType: TestType.UNIT,
    framework: TestFramework.VITEST,
    assertionLibrary: AssertionLibrary.VITEST,
    strategy: TestStrategy.EXAMPLE_BASED,
    coverageCriteria: ['statement', 'branch', 'function', 'line'],
    targetCoverage: 100
  });
  
  console.log(`Generated ${result.totalTestCases} test cases`);
  console.log(`Estimated coverage: ${result.estimatedCoverage.lines}%`);
  console.log('\nGenerated test code:');
  console.log(result.suites[0]?.testCases[0]?.code);
}

/**
 * Example 2: Generate and execute tests with coverage
 */
async function generateAndExecuteWithCoverage() {
  console.log('\n=== Example 2: Test Generation, Execution, and Coverage ===\n');
  
  const testAgent = new TestAgent({
    id: 'test-agent-example',
    name: 'Example Test Agent',
    type: 'test' as any
  });
  
  // Generate tests
  const generationResult = await testAgent.generateTests({
    id: 'task-1',
    type: 'generate-tests',
    status: 'pending' as any,
    priority: 1,
    createdAt: new Date(),
    data: {
      sourceCode: `
        export class Calculator {
          add(a: number, b: number): number {
            return a + b;
          }
          
          subtract(a: number, b: number): number {
            return a - b;
          }
          
          multiply(a: number, b: number): number {
            return a * b;
          }
          
          divide(a: number, b: number): number {
            if (b === 0) throw new Error('Division by zero');
            return a / b;
          }
        }
      `,
      filePath: 'calculator.ts',
      language: 'typescript',
      testType: TestType.UNIT,
      framework: TestFramework.VITEST,
      config: {
        edgeCases: true,
        errorHandling: true,
        happyPath: true
      }
    }
  });
  
  console.log(`Generated ${generationResult.totalTestCases} tests for Calculator class`);
  
  // Execute tests
  const executor = new TestExecutor();
  const executionResults = [];
  
  for (const suite of generationResult.suites) {
    const results = await executor.executeSuite(suite, {
      parallel: false,
      timeout: 5000,
      coverage: true
    });
    executionResults.push(...results);
  }
  
  console.log(`\nExecuted ${executionResults.length} tests`);
  console.log(`Passed: ${executionResults.filter(r => r.status === 'passed').length}`);
  console.log(`Failed: ${executionResults.filter(r => r.status === 'failed').length}`);
  
  // Analyze coverage
  const coverageAnalyzer = new CoverageAnalyzer();
  const coverage = await coverageAnalyzer.analyzeCoverage(
    generationResult.suites[0],
    executionResults,
    './src'
  );
  
  console.log('\nCoverage Summary:');
  console.log(`- Statements: ${coverage.summary.statements}%`);
  console.log(`- Branches: ${coverage.summary.branches}%`);
  console.log(`- Functions: ${coverage.summary.functions}%`);
  console.log(`- Lines: ${coverage.summary.lines}%`);
}

/**
 * Example 3: Generate edge cases and property-based tests
 */
async function generateAdvancedTests() {
  console.log('\n=== Example 3: Edge Cases and Property-Based Tests ===\n');
  
  const engine = new TestGenerationEngine();
  
  const sourceCode = `
    export function validateEmail(email: string): boolean {
      const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return regex.test(email);
    }
    
    export function clamp(value: number, min: number, max: number): number {
      return Math.min(Math.max(value, min), max);
    }
  `;
  
  // Generate with edge cases
  const result = await engine.generateTests({
    sourceCode,
    filePath: 'validators.ts',
    language: 'typescript',
    testType: TestType.UNIT,
    strategy: TestStrategy.PROPERTY_BASED,
    framework: TestFramework.VITEST,
    assertionLibrary: AssertionLibrary.VITEST,
    config: {
      edgeCases: true,
      parameterized: true,
      maxTestCasesPerFunction: 20
    },
    coverageCriteria: ['statement', 'branch', 'function', 'line'],
    targetCoverage: 100
  });
  
  console.log(`Generated ${result.totalTestCases} test cases`);
  
  // Show edge cases
  const edgeCaseTests = result.suites[0]?.testCases.filter(
    test => test.tags?.includes('edge-case')
  );
  
  console.log(`\nEdge case tests generated: ${edgeCaseTests?.length || 0}`);
  edgeCaseTests?.forEach(test => {
    console.log(`- ${test.name}`);
  });
}

/**
 * Example 4: Test result aggregation and reporting
 */
async function aggregateAndReport() {
  console.log('\n=== Example 4: Result Aggregation and Reporting ===\n');
  
  const aggregator = new ResultAggregator();
  
  // Simulate test results
  const mockSuites = [
    {
      id: 'suite-1',
      name: 'Component Tests',
      filePath: 'component.test.ts',
      testCases: Array(20).fill(null).map((_, i) => ({
        id: `test-${i}`,
        name: `Test ${i}`,
        type: TestType.UNIT,
        priority: 'medium' as any
      }))
    }
  ];
  
  const mockResults = Array(20).fill(null).map((_, i) => ({
    id: `result-${i}`,
    suiteId: 'suite-1',
    testCaseId: `test-${i}`,
    status: i < 18 ? 'passed' as any : 'failed' as any,
    startTime: new Date(),
    endTime: new Date(),
    duration: Math.random() * 1000,
    assertions: []
  }));
  
  // Create mock coverage
  const mockCoverage = {
    id: 'coverage-1',
    suiteId: 'suite-1',
    summary: {
      statements: 85,
      branches: 75,
      functions: 90,
      lines: 85,
      totalFiles: 5,
      coveredFiles: 5,
      skippedFiles: 0
    },
    coverageMap: {},
    uncoveredLines: [],
    uncoveredBranches: [],
    uncoveredFunctions: [],
    generatedAt: new Date()
  };
  
  const aggregation = aggregator.aggregate(mockSuites, mockResults, mockCoverage);
  
  console.log('Test Execution Summary:');
  console.log(aggregator.generateSummaryReport(aggregation));
  
  // Generate HTML report
  const htmlReport = aggregator.generateHtmlReport(aggregation);
  console.log('\nHTML report generated (preview):');
  console.log(htmlReport.substring(0, 500) + '...');
}

/**
 * Main function to run all examples
 */
async function main() {
  try {
    await generateSimpleTests();
    await generateAndExecuteWithCoverage();
    await generateAdvancedTests();
    await aggregateAndReport();
    
    console.log('\n=== All Examples Completed Successfully ===');
  } catch (error) {
    console.error('Error running examples:', error);
  }
}

// Run examples if this file is executed directly
if (require.main === module) {
  main();
}

export {
  generateSimpleTests,
  generateAndExecuteWithCoverage,
  generateAdvancedTests,
  aggregateAndReport
};
