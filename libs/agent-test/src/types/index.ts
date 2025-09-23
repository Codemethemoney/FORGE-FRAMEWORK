/**
 * @fileoverview Core type definitions for the Test Agent
 * @module @forge/agent-test/types
 * @version 1.0.0
 */

import { AgentType, TCodeSpan } from '@forge/agent-core';
import { Task } from '@forge/agent-tasks';
import { USAContract } from '@forge/usa-contracts';
import { CoverageMap, CoverageMapData } from 'istanbul-lib-coverage';
import { SourceMapStore } from 'istanbul-lib-source-maps';

/**
 * Test types that can be generated
 */
export enum TestType {
  UNIT = 'unit',
  INTEGRATION = 'integration',
  E2E = 'e2e',
  PERFORMANCE = 'performance',
  SECURITY = 'security',
  ACCESSIBILITY = 'accessibility',
  SNAPSHOT = 'snapshot',
  PROPERTY = 'property',
  MUTATION = 'mutation',
  CONTRACT = 'contract'
}

/**
 * Test generation strategy
 */
export enum TestStrategy {
  TEST_FIRST = 'test-first',
  TEST_AFTER = 'test-after',
  BEHAVIOR_DRIVEN = 'behavior-driven',
  DATA_DRIVEN = 'data-driven',
  PROPERTY_BASED = 'property-based',
  MUTATION_BASED = 'mutation-based',
  EXAMPLE_BASED = 'example-based',
  SPECIFICATION_BASED = 'specification-based'
}

/**
 * Test framework types
 */
export enum TestFramework {
  VITEST = 'vitest',
  JEST = 'jest',
  MOCHA = 'mocha',
  JASMINE = 'jasmine',
  PLAYWRIGHT = 'playwright',
  CYPRESS = 'cypress',
  PUPPETEER = 'puppeteer',
  TAP = 'tap',
  AVA = 'ava',
  UTEST = 'utest'
}

/**
 * Assertion library types
 */
export enum AssertionLibrary {
  VITEST = 'vitest',
  CHAI = 'chai',
  EXPECT = 'expect',
  ASSERT = 'assert',
  SHOULD = 'should',
  JEST_EXPECT = 'jest-expect',
  NODE_ASSERT = 'node-assert'
}

/**
 * Coverage criteria types
 */
export enum CoverageCriteria {
  STATEMENT = 'statement',
  BRANCH = 'branch',
  FUNCTION = 'function',
  LINE = 'line',
  PATH = 'path',
  MUTATION = 'mutation',
  CONDITION = 'condition',
  DECISION = 'decision'
}

/**
 * Test priority levels
 */
export enum TestPriority {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  TRIVIAL = 'trivial'
}

/**
 * Test execution status
 */
export enum TestStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  PASSED = 'passed',
  FAILED = 'failed',
  SKIPPED = 'skipped',
  TIMEOUT = 'timeout',
  ERROR = 'error',
  FLAKY = 'flaky'
}

/**
 * Test generation context
 */
export interface TestGenerationContext {
  /**
   * Source code to generate tests for
   */
  sourceCode: string;
  
  /**
   * File path of the source code
   */
  filePath: string;
  
  /**
   * Programming language
   */
  language: string;
  
  /**
   * T-Code span for tracking
   */
  tcodeSpan?: TCodeSpan;
  
  /**
   * USA contract for compliance
   */
  contract?: USAContract;
  
  /**
   * Test type to generate
   */
  testType: TestType;
  
  /**
   * Test strategy to use
   */
  strategy: TestStrategy;
  
  /**
   * Test framework to use
   */
  framework: TestFramework;
  
  /**
   * Assertion library to use
   */
  assertionLibrary: AssertionLibrary;
  
  /**
   * Coverage criteria to meet
   */
  coverageCriteria: CoverageCriteria[];
  
  /**
   * Target coverage percentage
   */
  targetCoverage: number;
  
  /**
   * Additional configuration
   */
  config?: TestGenerationConfig;
}

/**
 * Test generation configuration
 */
export interface TestGenerationConfig {
  /**
   * Enable test-first development
   */
  testFirst: boolean;
  
  /**
   * Generate parameterized tests
   */
  parameterized: boolean;
  
  /**
   * Generate edge case tests
   */
  edgeCases: boolean;
  
  /**
   * Generate happy path tests
   */
  happyPath: boolean;
  
  /**
   * Generate error handling tests
   */
  errorHandling: boolean;
  
  /**
   * Generate performance tests
   */
  performanceTests: boolean;
  
  /**
   * Generate security tests
   */
  securityTests: boolean;
  
  /**
   * Generate accessibility tests
   */
  accessibilityTests: boolean;
  
  /**
   * Maximum test cases per function
   */
  maxTestCasesPerFunction: number;
  
  /**
   * Timeout for test execution (ms)
   */
  timeout: number;
  
  /**
   * Enable parallel test execution
   */
  parallel: boolean;
  
  /**
   * Number of parallel workers
   */
  workers: number;
  
  /**
   * Retry failed tests
   */
  retryFailed: boolean;
  
  /**
   * Number of retries
   */
  maxRetries: number;
  
  /**
   * Custom test templates
   */
  templates?: TestTemplate[];
  
  /**
   * Mock configuration
   */
  mockConfig?: MockConfig;
}

/**
 * Test template definition
 */
export interface TestTemplate {
  /**
   * Template ID
   */
  id: string;
  
  /**
   * Template name
   */
  name: string;
  
  /**
   * Template description
   */
  description: string;
  
  /**
   * Test type this template applies to
   */
  testType: TestType;
  
  /**
   * Template content
   */
  template: string;
  
  /**
   * Template variables
   */
  variables: TemplateVariable[];
  
  /**
   * Template metadata
   */
  metadata?: Record<string, any>;
}

/**
 * Template variable definition
 */
export interface TemplateVariable {
  /**
   * Variable name
   */
  name: string;
  
  /**
   * Variable type
   */
  type: string;
  
  /**
   * Variable description
   */
  description: string;
  
  /**
   * Default value
   */
  defaultValue?: any;
  
  /**
   * Required flag
   */
  required: boolean;
  
  /**
   * Validation pattern
   */
  pattern?: string;
}

/**
 * Mock configuration
 */
export interface MockConfig {
  /**
   * Enable automatic mocking
   */
  autoMock: boolean;
  
  /**
   * Mock external dependencies
   */
  mockExternals: boolean;
  
  /**
   * Mock modules
   */
  mockModules: string[];
  
  /**
   * Mock implementations
   */
  mockImplementations: Map<string, any>;
  
  /**
   * Spy on function calls
   */
  spyOn: string[];
  
  /**
   * Stub function returns
   */
  stubs: Map<string, any>;
}

/**
 * Test case definition
 */
export interface TestCase {
  /**
   * Test case ID
   */
  id: string;
  
  /**
   * Test case name
   */
  name: string;
  
  /**
   * Test case description
   */
  description: string;
  
  /**
   * Test type
   */
  type: TestType;
  
  /**
   * Test priority
   */
  priority: TestPriority;
  
  /**
   * Test code
   */
  code: string;
  
  /**
   * Test inputs
   */
  inputs: TestInput[];
  
  /**
   * Expected outputs
   */
  expectedOutputs: TestOutput[];
  
  /**
   * Assertions
   */
  assertions: TestAssertion[];
  
  /**
   * Setup code
   */
  setup?: string;
  
  /**
   * Teardown code
   */
  teardown?: string;
  
  /**
   * Mocks required
   */
  mocks?: MockDefinition[];
  
  /**
   * Test metadata
   */
  metadata?: TestMetadata;
  
  /**
   * Tags for categorization
   */
  tags?: string[];
  
  /**
   * Skip condition
   */
  skipCondition?: string;
  
  /**
   * Timeout override
   */
  timeout?: number;
}

/**
 * Test input definition
 */
export interface TestInput {
  /**
   * Input name
   */
  name: string;
  
  /**
   * Input type
   */
  type: string;
  
  /**
   * Input value
   */
  value: any;
  
  /**
   * Input description
   */
  description?: string;
}

/**
 * Test output definition
 */
export interface TestOutput {
  /**
   * Output name
   */
  name: string;
  
  /**
   * Output type
   */
  type: string;
  
  /**
   * Expected value
   */
  value: any;
  
  /**
   * Output description
   */
  description?: string;
  
  /**
   * Comparison method
   */
  comparison?: 'equals' | 'contains' | 'matches' | 'greater' | 'less' | 'between';
}

/**
 * Test assertion definition
 */
export interface TestAssertion {
  /**
   * Assertion type
   */
  type: string;
  
  /**
   * Actual value expression
   */
  actual: string;
  
  /**
   * Expected value expression
   */
  expected: string;
  
  /**
   * Assertion message
   */
  message?: string;
  
  /**
   * Negated assertion
   */
  negated?: boolean;
}

/**
 * Mock definition
 */
export interface MockDefinition {
  /**
   * Mock target
   */
  target: string;
  
  /**
   * Mock type
   */
  type: 'function' | 'module' | 'class' | 'object';
  
  /**
   * Mock implementation
   */
  implementation?: any;
  
  /**
   * Return value
   */
  returnValue?: any;
  
  /**
   * Throw error
   */
  throwError?: Error;
  
  /**
   * Call through to original
   */
  callThrough?: boolean;
}

/**
 * Test metadata
 */
export interface TestMetadata {
  /**
   * Author
   */
  author?: string;
  
  /**
   * Creation date
   */
  createdAt?: Date;
  
  /**
   * Last modified date
   */
  modifiedAt?: Date;
  
  /**
   * Version
   */
  version?: string;
  
  /**
   * Requirements covered
   */
  requirements?: string[];
  
  /**
   * Issues related
   */
  issues?: string[];
  
  /**
   * Documentation links
   */
  documentation?: string[];
}

/**
 * Test suite definition
 */
export interface TestSuite {
  /**
   * Suite ID
   */
  id: string;
  
  /**
   * Suite name
   */
  name: string;
  
  /**
   * Suite description
   */
  description: string;
  
  /**
   * File path
   */
  filePath: string;
  
  /**
   * Test cases in suite
   */
  testCases: TestCase[];
  
  /**
   * Suite setup
   */
  beforeAll?: string;
  
  /**
   * Suite teardown
   */
  afterAll?: string;
  
  /**
   * Test setup
   */
  beforeEach?: string;
  
  /**
   * Test teardown
   */
  afterEach?: string;
  
  /**
   * Suite configuration
   */
  config?: TestSuiteConfig;
  
  /**
   * Suite metadata
   */
  metadata?: TestMetadata;
}

/**
 * Test suite configuration
 */
export interface TestSuiteConfig {
  /**
   * Test framework
   */
  framework: TestFramework;
  
  /**
   * Assertion library
   */
  assertionLibrary: AssertionLibrary;
  
  /**
   * Timeout for suite
   */
  timeout?: number;
  
  /**
   * Run in parallel
   */
  parallel?: boolean;
  
  /**
   * Skip suite condition
   */
  skipCondition?: string;
  
  /**
   * Environment variables
   */
  env?: Record<string, string>;
}

/**
 * Test execution result
 */
export interface TestExecutionResult {
  /**
   * Execution ID
   */
  id: string;
  
  /**
   * Test suite ID
   */
  suiteId: string;
  
  /**
   * Test case ID
   */
  testCaseId: string;
  
  /**
   * Execution status
   */
  status: TestStatus;
  
  /**
   * Start time
   */
  startTime: Date;
  
  /**
   * End time
   */
  endTime: Date;
  
  /**
   * Duration in milliseconds
   */
  duration: number;
  
  /**
   * Error if failed
   */
  error?: Error;
  
  /**
   * Assertion results
   */
  assertions: AssertionResult[];
  
  /**
   * Console output
   */
  consoleOutput?: string[];
  
  /**
   * Screenshots if applicable
   */
  screenshots?: string[];
  
  /**
   * Video recording if applicable
   */
  video?: string;
  
  /**
   * Memory usage
   */
  memoryUsage?: MemoryUsage;
  
  /**
   * CPU usage
   */
  cpuUsage?: CPUUsage;
}

/**
 * Assertion result
 */
export interface AssertionResult {
  /**
   * Assertion passed
   */
  passed: boolean;
  
  /**
   * Actual value
   */
  actual: any;
  
  /**
   * Expected value
   */
  expected: any;
  
  /**
   * Assertion message
   */
  message?: string;
  
  /**
   * Stack trace if failed
   */
  stack?: string;
}

/**
 * Memory usage metrics
 */
export interface MemoryUsage {
  /**
   * Resident set size
   */
  rss: number;
  
  /**
   * Heap total
   */
  heapTotal: number;
  
  /**
   * Heap used
   */
  heapUsed: number;
  
  /**
   * External memory
   */
  external: number;
  
  /**
   * Array buffers
   */
  arrayBuffers: number;
}

/**
 * CPU usage metrics
 */
export interface CPUUsage {
  /**
   * User CPU time
   */
  user: number;
  
  /**
   * System CPU time
   */
  system: number;
}

/**
 * Coverage report
 */
export interface CoverageReport {
  /**
   * Report ID
   */
  id: string;
  
  /**
   * Test suite ID
   */
  suiteId: string;
  
  /**
   * Coverage map data
   */
  coverageMap: CoverageMapData;
  
  /**
   * Coverage summary
   */
  summary: CoverageSummary;
  
  /**
   * Uncovered lines
   */
  uncoveredLines: UncoveredLine[];
  
  /**
   * Uncovered branches
   */
  uncoveredBranches: UncoveredBranch[];
  
  /**
   * Uncovered functions
   */
  uncoveredFunctions: UncoveredFunction[];
  
  /**
   * Coverage trends
   */
  trends?: CoverageTrend[];
  
  /**
   * Generated at timestamp
   */
  generatedAt: Date;
}

/**
 * Coverage summary
 */
export interface CoverageSummary {
  /**
   * Statement coverage percentage
   */
  statements: number;
  
  /**
   * Branch coverage percentage
   */
  branches: number;
  
  /**
   * Function coverage percentage
   */
  functions: number;
  
  /**
   * Line coverage percentage
   */
  lines: number;
  
  /**
   * Total files
   */
  totalFiles: number;
  
  /**
   * Covered files
   */
  coveredFiles: number;
  
  /**
   * Skipped files
   */
  skippedFiles: number;
}

/**
 * Uncovered line information
 */
export interface UncoveredLine {
  /**
   * File path
   */
  file: string;
  
  /**
   * Line number
   */
  line: number;
  
  /**
   * Line content
   */
  content: string;
  
  /**
   * Reason not covered
   */
  reason?: string;
}

/**
 * Uncovered branch information
 */
export interface UncoveredBranch {
  /**
   * File path
   */
  file: string;
  
  /**
   * Line number
   */
  line: number;
  
  /**
   * Branch type
   */
  type: 'if' | 'switch' | 'ternary' | 'logical';
  
  /**
   * Branch not taken
   */
  notTaken: 'true' | 'false' | 'both';
}

/**
 * Uncovered function information
 */
export interface UncoveredFunction {
  /**
   * File path
   */
  file: string;
  
  /**
   * Function name
   */
  name: string;
  
  /**
   * Line number
   */
  line: number;
  
  /**
   * Function type
   */
  type: 'function' | 'method' | 'constructor' | 'getter' | 'setter';
}

/**
 * Coverage trend information
 */
export interface CoverageTrend {
  /**
   * Timestamp
   */
  timestamp: Date;
  
  /**
   * Coverage summary at this point
   */
  summary: CoverageSummary;
  
  /**
   * Change from previous
   */
  change?: {
    statements: number;
    branches: number;
    functions: number;
    lines: number;
  };
}

/**
 * Test aggregation result
 */
export interface TestAggregationResult {
  /**
   * Total test suites
   */
  totalSuites: number;
  
  /**
   * Total test cases
   */
  totalTests: number;
  
  /**
   * Passed tests
   */
  passedTests: number;
  
  /**
   * Failed tests
   */
  failedTests: number;
  
  /**
   * Skipped tests
   */
  skippedTests: number;
  
  /**
   * Flaky tests
   */
  flakyTests: number;
  
  /**
   * Total duration
   */
  totalDuration: number;
  
  /**
   * Average duration
   */
  averageDuration: number;
  
  /**
   * Slowest tests
   */
  slowestTests: TestExecutionResult[];
  
  /**
   * Most failed tests
   */
  mostFailedTests: TestExecutionResult[];
  
  /**
   * Coverage report
   */
  coverage?: CoverageReport;
  
  /**
   * Test distribution
   */
  distribution: TestDistribution;
}

/**
 * Test distribution information
 */
export interface TestDistribution {
  /**
   * By test type
   */
  byType: Record<TestType, number>;
  
  /**
   * By priority
   */
  byPriority: Record<TestPriority, number>;
  
  /**
   * By status
   */
  byStatus: Record<TestStatus, number>;
  
  /**
   * By file
   */
  byFile: Record<string, number>;
  
  /**
   * By tag
   */
  byTag?: Record<string, number>;
}

/**
 * Test generation result
 */
export interface TestGenerationResult {
  /**
   * Generated test suites
   */
  suites: TestSuite[];
  
  /**
   * Total test cases generated
   */
  totalTestCases: number;
  
  /**
   * Coverage estimate
   */
  estimatedCoverage: CoverageSummary;
  
  /**
   * Generation time
   */
  generationTime: number;
  
  /**
   * Warnings
   */
  warnings?: string[];
  
  /**
   * Errors
   */
  errors?: Error[];
}

/**
 * Test analysis result
 */
export interface TestAnalysisResult {
  /**
   * Code complexity
   */
  complexity: ComplexityMetrics;
  
  /**
   * Testability score
   */
  testabilityScore: number;
  
  /**
   * Recommended test types
   */
  recommendedTestTypes: TestType[];
  
  /**
   * Recommended test strategies
   */
  recommendedStrategies: TestStrategy[];
  
  /**
   * Risk areas
   */
  riskAreas: RiskArea[];
  
  /**
   * Test effort estimate
   */
  effortEstimate: EffortEstimate;
}

/**
 * Complexity metrics
 */
export interface ComplexityMetrics {
  /**
   * Cyclomatic complexity
   */
  cyclomatic: number;
  
  /**
   * Cognitive complexity
   */
  cognitive: number;
  
  /**
   * Halstead complexity
   */
  halstead: HalsteadMetrics;
  
  /**
   * Lines of code
   */
  loc: number;
  
  /**
   * Number of functions
   */
  functions: number;
  
  /**
   * Number of classes
   */
  classes: number;
}

/**
 * Halstead metrics
 */
export interface HalsteadMetrics {
  /**
   * Program length
   */
  length: number;
  
  /**
   * Vocabulary size
   */
  vocabulary: number;
  
  /**
   * Volume
   */
  volume: number;
  
  /**
   * Difficulty
   */
  difficulty: number;
  
  /**
   * Effort
   */
  effort: number;
  
  /**
   * Time to program
   */
  time: number;
  
  /**
   * Estimated bugs
   */
  bugs: number;
}

/**
 * Risk area identification
 */
export interface RiskArea {
  /**
   * File path
   */
  file: string;
  
  /**
   * Function or class name
   */
  name: string;
  
  /**
   * Risk level
   */
  level: 'low' | 'medium' | 'high' | 'critical';
  
  /**
   * Risk reasons
   */
  reasons: string[];
  
  /**
   * Recommended actions
   */
  recommendations: string[];
}

/**
 * Effort estimate for testing
 */
export interface EffortEstimate {
  /**
   * Estimated hours
   */
  hours: number;
  
  /**
   * Confidence level
   */
  confidence: 'low' | 'medium' | 'high';
  
  /**
   * Breakdown by test type
   */
  breakdown: Record<TestType, number>;
}

/**
 * Test optimization suggestions
 */
export interface TestOptimizationSuggestion {
  /**
   * Suggestion type
   */
  type: 'performance' | 'coverage' | 'maintainability' | 'reliability';
  
  /**
   * Suggestion description
   */
  description: string;
  
  /**
   * Impact level
   */
  impact: 'low' | 'medium' | 'high';
  
  /**
   * Implementation effort
   */
  effort: 'low' | 'medium' | 'high';
  
  /**
   * Specific recommendations
   */
  recommendations: string[];
  
  /**
   * Example code
   */
  exampleCode?: string;
}

/**
 * Test execution options
 */
export interface TestExecutionOptions {
  /**
   * Run in parallel
   */
  parallel?: boolean;
  
  /**
   * Number of workers
   */
  workers?: number;
  
  /**
   * Timeout per test
   */
  timeout?: number;
  
  /**
   * Retry failed tests
   */
  retry?: boolean;
  
  /**
   * Max retries
   */
  maxRetries?: number;
  
  /**
   * Bail on first failure
   */
  bail?: boolean;
  
  /**
   * Verbose output
   */
  verbose?: boolean;
  
  /**
   * Coverage collection
   */
  coverage?: boolean;
  
  /**
   * Watch mode
   */
  watch?: boolean;
  
  /**
   * Update snapshots
   */
  updateSnapshots?: boolean;
  
  /**
   * Filter pattern
   */
  filter?: string;
  
  /**
   * Grep pattern
   */
  grep?: string;
  
  /**
   * Reporter types
   */
  reporters?: string[];
  
  /**
   * Output directory
   */
  outputDir?: string;
}

/**
 * Test agent event types
 */
export enum TestAgentEvent {
  GENERATION_STARTED = 'generation:started',
  GENERATION_COMPLETED = 'generation:completed',
  GENERATION_FAILED = 'generation:failed',
  EXECUTION_STARTED = 'execution:started',
  EXECUTION_COMPLETED = 'execution:completed',
  EXECUTION_FAILED = 'execution:failed',
  COVERAGE_CALCULATED = 'coverage:calculated',
  ANALYSIS_COMPLETED = 'analysis:completed',
  OPTIMIZATION_SUGGESTED = 'optimization:suggested'
}

/**
 * Test agent metrics
 */
export interface TestAgentMetrics {
  /**
   * Tests generated
   */
  testsGenerated: number;
  
  /**
   * Tests executed
   */
  testsExecuted: number;
  
  /**
   * Tests passed
   */
  testsPassed: number;
  
  /**
   * Tests failed
   */
  testsFailed: number;
  
  /**
   * Average coverage
   */
  averageCoverage: number;
  
  /**
   * Generation time
   */
  generationTime: number;
  
  /**
   * Execution time
   */
  executionTime: number;
  
  /**
   * Memory usage
   */
  memoryUsage: MemoryUsage;
  
  /**
   * CPU usage
   */
  cpuUsage: CPUUsage;
}
