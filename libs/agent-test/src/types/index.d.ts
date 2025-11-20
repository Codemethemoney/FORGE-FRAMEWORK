import { TCodeSpan } from '@forge/agent-core';
import { USAContract } from '@forge/usa-contracts';
import { CoverageMapData } from 'istanbul-lib-coverage';
export declare enum TestType {
    UNIT = "unit",
    INTEGRATION = "integration",
    E2E = "e2e",
    PERFORMANCE = "performance",
    SECURITY = "security",
    ACCESSIBILITY = "accessibility",
    SNAPSHOT = "snapshot",
    PROPERTY = "property",
    MUTATION = "mutation",
    CONTRACT = "contract"
}
export declare enum TestStrategy {
    TEST_FIRST = "test-first",
    TEST_AFTER = "test-after",
    BEHAVIOR_DRIVEN = "behavior-driven",
    DATA_DRIVEN = "data-driven",
    PROPERTY_BASED = "property-based",
    MUTATION_BASED = "mutation-based",
    EXAMPLE_BASED = "example-based",
    SPECIFICATION_BASED = "specification-based"
}
export declare enum TestFramework {
    VITEST = "vitest",
    JEST = "jest",
    MOCHA = "mocha",
    JASMINE = "jasmine",
    PLAYWRIGHT = "playwright",
    CYPRESS = "cypress",
    PUPPETEER = "puppeteer",
    TAP = "tap",
    AVA = "ava",
    UTEST = "utest"
}
export declare enum AssertionLibrary {
    VITEST = "vitest",
    CHAI = "chai",
    EXPECT = "expect",
    ASSERT = "assert",
    SHOULD = "should",
    JEST_EXPECT = "jest-expect",
    NODE_ASSERT = "node-assert"
}
export declare enum CoverageCriteria {
    STATEMENT = "statement",
    BRANCH = "branch",
    FUNCTION = "function",
    LINE = "line",
    PATH = "path",
    MUTATION = "mutation",
    CONDITION = "condition",
    DECISION = "decision"
}
export declare enum TestPriority {
    CRITICAL = "critical",
    HIGH = "high",
    MEDIUM = "medium",
    LOW = "low",
    TRIVIAL = "trivial"
}
export declare enum TestStatus {
    PENDING = "pending",
    RUNNING = "running",
    PASSED = "passed",
    FAILED = "failed",
    SKIPPED = "skipped",
    TIMEOUT = "timeout",
    ERROR = "error",
    FLAKY = "flaky"
}
export interface TestGenerationContext {
    sourceCode: string;
    filePath: string;
    language: string;
    tcodeSpan?: TCodeSpan;
    contract?: USAContract;
    testType: TestType;
    strategy: TestStrategy;
    framework: TestFramework;
    assertionLibrary: AssertionLibrary;
    coverageCriteria: CoverageCriteria[];
    targetCoverage: number;
    config?: TestGenerationConfig;
}
export interface TestGenerationConfig {
    testFirst: boolean;
    parameterized: boolean;
    edgeCases: boolean;
    happyPath: boolean;
    errorHandling: boolean;
    performanceTests: boolean;
    securityTests: boolean;
    accessibilityTests: boolean;
    maxTestCasesPerFunction: number;
    timeout: number;
    parallel: boolean;
    workers: number;
    retryFailed: boolean;
    maxRetries: number;
    templates?: TestTemplate[];
    mockConfig?: MockConfig;
}
export interface TestTemplate {
    id: string;
    name: string;
    description: string;
    testType: TestType;
    template: string;
    variables: TemplateVariable[];
    metadata?: Record<string, any>;
}
export interface TemplateVariable {
    name: string;
    type: string;
    description: string;
    defaultValue?: any;
    required: boolean;
    pattern?: string;
}
export interface MockConfig {
    autoMock: boolean;
    mockExternals: boolean;
    mockModules: string[];
    mockImplementations: Map<string, any>;
    spyOn: string[];
    stubs: Map<string, any>;
}
export interface TestCase {
    id: string;
    name: string;
    description: string;
    type: TestType;
    priority: TestPriority;
    code: string;
    inputs: TestInput[];
    expectedOutputs: TestOutput[];
    assertions: TestAssertion[];
    setup?: string;
    teardown?: string;
    mocks?: MockDefinition[];
    metadata?: TestMetadata;
    tags?: string[];
    skipCondition?: string;
    timeout?: number;
}
export interface TestInput {
    name: string;
    type: string;
    value: any;
    description?: string;
}
export interface TestOutput {
    name: string;
    type: string;
    value: any;
    description?: string;
    comparison?: 'equals' | 'contains' | 'matches' | 'greater' | 'less' | 'between';
}
export interface TestAssertion {
    type: string;
    actual: string;
    expected: string;
    message?: string;
    negated?: boolean;
}
export interface MockDefinition {
    target: string;
    type: 'function' | 'module' | 'class' | 'object';
    implementation?: any;
    returnValue?: any;
    throwError?: Error;
    callThrough?: boolean;
}
export interface TestMetadata {
    author?: string;
    createdAt?: Date;
    modifiedAt?: Date;
    version?: string;
    requirements?: string[];
    issues?: string[];
    documentation?: string[];
}
export interface TestSuite {
    id: string;
    name: string;
    description: string;
    filePath: string;
    testCases: TestCase[];
    beforeAll?: string;
    afterAll?: string;
    beforeEach?: string;
    afterEach?: string;
    config?: TestSuiteConfig;
    metadata?: TestMetadata;
}
export interface TestSuiteConfig {
    framework: TestFramework;
    assertionLibrary: AssertionLibrary;
    timeout?: number;
    parallel?: boolean;
    skipCondition?: string;
    env?: Record<string, string>;
}
export interface TestExecutionResult {
    id: string;
    suiteId: string;
    testCaseId: string;
    status: TestStatus;
    startTime: Date;
    endTime: Date;
    duration: number;
    error?: Error;
    assertions: AssertionResult[];
    consoleOutput?: string[];
    screenshots?: string[];
    video?: string;
    memoryUsage?: MemoryUsage;
    cpuUsage?: CPUUsage;
}
export interface AssertionResult {
    passed: boolean;
    actual: any;
    expected: any;
    message?: string;
    stack?: string;
}
export interface MemoryUsage {
    rss: number;
    heapTotal: number;
    heapUsed: number;
    external: number;
    arrayBuffers: number;
}
export interface CPUUsage {
    user: number;
    system: number;
}
export interface CoverageReport {
    id: string;
    suiteId: string;
    coverageMap: CoverageMapData;
    summary: CoverageSummary;
    uncoveredLines: UncoveredLine[];
    uncoveredBranches: UncoveredBranch[];
    uncoveredFunctions: UncoveredFunction[];
    trends?: CoverageTrend[];
    generatedAt: Date;
}
export interface CoverageSummary {
    statements: number;
    branches: number;
    functions: number;
    lines: number;
    totalFiles: number;
    coveredFiles: number;
    skippedFiles: number;
}
export interface UncoveredLine {
    file: string;
    line: number;
    content: string;
    reason?: string;
}
export interface UncoveredBranch {
    file: string;
    line: number;
    type: 'if' | 'switch' | 'ternary' | 'logical';
    notTaken: 'true' | 'false' | 'both';
}
export interface UncoveredFunction {
    file: string;
    name: string;
    line: number;
    type: 'function' | 'method' | 'constructor' | 'getter' | 'setter';
}
export interface CoverageTrend {
    timestamp: Date;
    summary: CoverageSummary;
    change?: {
        statements: number;
        branches: number;
        functions: number;
        lines: number;
    };
}
export interface TestAggregationResult {
    totalSuites: number;
    totalTests: number;
    passedTests: number;
    failedTests: number;
    skippedTests: number;
    flakyTests: number;
    totalDuration: number;
    averageDuration: number;
    slowestTests: TestExecutionResult[];
    mostFailedTests: TestExecutionResult[];
    coverage?: CoverageReport;
    distribution: TestDistribution;
}
export interface TestDistribution {
    byType: Record<TestType, number>;
    byPriority: Record<TestPriority, number>;
    byStatus: Record<TestStatus, number>;
    byFile: Record<string, number>;
    byTag?: Record<string, number>;
}
export interface TestGenerationResult {
    suites: TestSuite[];
    totalTestCases: number;
    estimatedCoverage: CoverageSummary;
    generationTime: number;
    warnings?: string[];
    errors?: Error[];
}
export interface TestAnalysisResult {
    complexity: ComplexityMetrics;
    testabilityScore: number;
    recommendedTestTypes: TestType[];
    recommendedStrategies: TestStrategy[];
    riskAreas: RiskArea[];
    effortEstimate: EffortEstimate;
}
export interface ComplexityMetrics {
    cyclomatic: number;
    cognitive: number;
    halstead: HalsteadMetrics;
    loc: number;
    functions: number;
    classes: number;
}
export interface HalsteadMetrics {
    length: number;
    vocabulary: number;
    volume: number;
    difficulty: number;
    effort: number;
    time: number;
    bugs: number;
}
export interface RiskArea {
    file: string;
    name: string;
    level: 'low' | 'medium' | 'high' | 'critical';
    reasons: string[];
    recommendations: string[];
}
export interface EffortEstimate {
    hours: number;
    confidence: 'low' | 'medium' | 'high';
    breakdown: Record<TestType, number>;
}
export interface TestOptimizationSuggestion {
    type: 'performance' | 'coverage' | 'maintainability' | 'reliability';
    description: string;
    impact: 'low' | 'medium' | 'high';
    effort: 'low' | 'medium' | 'high';
    recommendations: string[];
    exampleCode?: string;
}
export interface TestExecutionOptions {
    parallel?: boolean;
    workers?: number;
    timeout?: number;
    retry?: boolean;
    maxRetries?: number;
    bail?: boolean;
    verbose?: boolean;
    coverage?: boolean;
    watch?: boolean;
    updateSnapshots?: boolean;
    filter?: string;
    grep?: string;
    reporters?: string[];
    outputDir?: string;
}
export declare enum TestAgentEvent {
    GENERATION_STARTED = "generation:started",
    GENERATION_COMPLETED = "generation:completed",
    GENERATION_FAILED = "generation:failed",
    EXECUTION_STARTED = "execution:started",
    EXECUTION_COMPLETED = "execution:completed",
    EXECUTION_FAILED = "execution:failed",
    COVERAGE_CALCULATED = "coverage:calculated",
    ANALYSIS_COMPLETED = "analysis:completed",
    OPTIMIZATION_SUGGESTED = "optimization:suggested"
}
export interface TestAgentMetrics {
    testsGenerated: number;
    testsExecuted: number;
    testsPassed: number;
    testsFailed: number;
    averageCoverage: number;
    generationTime: number;
    executionTime: number;
    memoryUsage: MemoryUsage;
    cpuUsage: CPUUsage;
}
//# sourceMappingURL=index.d.ts.map