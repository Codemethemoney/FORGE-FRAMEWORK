/**
 * @fileoverview Main entry point for the Test Agent library
 * @module @forge/agent-test
 * @version 1.0.0
 */

// Export types
export * from './types';
export * from './errors';

// Export generation components
export { TestGenerationEngine } from './generation/test-generator';
export { MockGenerator } from './generation/mock-generator';
export { AssertionGenerator } from './generation/assertion-generator';
export { EdgeCaseGenerator } from './generation/edge-case-generator';

// Export template components  
export { TestTemplateEngine } from './templates/template-engine';
export { defaultTemplates } from './templates/default-templates';

// Export analysis components
export { CodeAnalyzer } from './analysis/code-analyzer';

// Export execution components
export { TestExecutor } from './execution/test-executor';

// Export coverage components
export { CoverageAnalyzer } from './coverage/coverage-analyzer';

// Export aggregation components
export { ResultAggregator } from './aggregation/result-aggregator';

// Import core dependencies
import { BaseAgent, AgentConfig, AgentStatus, AgentType } from '@forge/agent-core';
import { Task, TaskStatus } from '@forge/agent-tasks';
import { TCodeSpan } from '@forge/tcode-core';
import { USAContract } from '@forge/usa-contracts';

import { TestGenerationEngine } from './generation/test-generator';
import { TestExecutor } from './execution/test-executor';
import { CoverageAnalyzer } from './coverage/coverage-analyzer';
import { ResultAggregator } from './aggregation/result-aggregator';
import { CodeAnalyzer } from './analysis/code-analyzer';
import {
  TestGenerationContext,
  TestSuite,
  TestCase,
  TestType,
  TestStrategy,
  TestFramework,
  AssertionLibrary,
  TestExecutionOptions,
  TestAgentMetrics,
  TestAgentEvent,
  TestGenerationResult,
  TestExecutionResult,
  CoverageReport,
  TestAggregationResult,
  TestAnalysisResult
} from './types';
import { TestAgentError } from './errors';

/**
 * Test Agent implementation
 */
export class TestAgent extends BaseAgent {
  private readonly generationEngine: TestGenerationEngine;
  private readonly executor: TestExecutor;
  private readonly coverageAnalyzer: CoverageAnalyzer;
  private readonly resultAggregator: ResultAggregator;
  private readonly codeAnalyzer: CodeAnalyzer;
  private metrics: TestAgentMetrics;

  constructor(config: AgentConfig) {
    super(config);
    this.generationEngine = new TestGenerationEngine();
    this.executor = new TestExecutor();
    this.coverageAnalyzer = new CoverageAnalyzer();
    this.resultAggregator = new ResultAggregator();
    this.codeAnalyzer = new CodeAnalyzer();
    this.metrics = this.initializeMetrics();
  }

  /**
   * Initialize agent
   */
  public async initialize(): Promise<void> {
    await super.initialize();
    this.logger.info('Test Agent initialized');
  }

  /**
   * Process a task
   */
  public async processTask(task: Task): Promise<void> {
    try {
      this.updateStatus(AgentStatus.EXECUTING);
      
      switch (task.type) {
        case 'generate-tests':
          await this.generateTests(task);
          break;
        case 'execute-tests':
          await this.executeTests(task);
          break;
        case 'analyze-coverage':
          await this.analyzeCoverage(task);
          break;
        case 'analyze-code':
          await this.analyzeCode(task);
          break;
        default:
          throw new TestAgentError(`Unknown task type: ${task.type}`);
      }
      
      this.updateStatus(AgentStatus.IDLE);
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  /**
   * Generate tests for source code
   */
  public async generateTests(task: Task): Promise<TestGenerationResult> {
    const startTime = Date.now();
    
    try {
      this.emit(TestAgentEvent.GENERATION_STARTED, { task });
      
      // Extract context from task
      const context = this.createGenerationContext(task);
      
      // Analyze code first
      const analysis = await this.codeAnalyzer.analyze(
        context.sourceCode,
        context.language
      );
      
      // Generate tests
      const result = await this.generationEngine.generateTests(context);
      
      // Update metrics
      this.metrics.testsGenerated += result.totalTestCases;
      this.metrics.generationTime += Date.now() - startTime;
      
      // Store result
      await this.storeGenerationResult(task.id, result);
      
      this.emit(TestAgentEvent.GENERATION_COMPLETED, { task, result });
      
      return result;
    } catch (error) {
      this.emit(TestAgentEvent.GENERATION_FAILED, { task, error });
      throw error;
    }
  }

  /**
   * Execute tests
   */
  public async executeTests(task: Task): Promise<TestExecutionResult[]> {
    const startTime = Date.now();
    
    try {
      this.emit(TestAgentEvent.EXECUTION_STARTED, { task });
      
      // Get test suites
      const suites = await this.getTestSuites(task);
      const options = this.createExecutionOptions(task);
      const results: TestExecutionResult[] = [];
      
      // Execute each suite
      for (const suite of suites) {
        const suiteResults = await this.executor.executeSuite(suite, options);
        results.push(...suiteResults);
      }
      
      // Update metrics
      this.metrics.testsExecuted += results.length;
      this.metrics.testsPassed += results.filter(r => r.status === 'passed').length;
      this.metrics.testsFailed += results.filter(r => r.status === 'failed').length;
      this.metrics.executionTime += Date.now() - startTime;
      
      // Store results
      await this.storeExecutionResults(task.id, results);
      
      this.emit(TestAgentEvent.EXECUTION_COMPLETED, { task, results });
      
      return results;
    } catch (error) {
      this.emit(TestAgentEvent.EXECUTION_FAILED, { task, error });
      throw error;
    }
  }

  /**
   * Analyze test coverage
   */
  public async analyzeCoverage(task: Task): Promise<CoverageReport> {
    try {
      this.emit(TestAgentEvent.COVERAGE_CALCULATED, { task });
      
      // Get test results
      const results = await this.getExecutionResults(task);
      const suite = await this.getTestSuite(task);
      const sourcePath = task.data.sourcePath || './src';
      
      // Analyze coverage
      const coverage = await this.coverageAnalyzer.analyzeCoverage(
        suite,
        results,
        sourcePath
      );
      
      // Check thresholds if specified
      if (task.data.coverageCriteria && task.data.targetCoverage) {
        this.coverageAnalyzer.checkThresholds(
          coverage.summary,
          task.data.coverageCriteria,
          task.data.targetCoverage
        );
      }
      
      // Update metrics
      this.metrics.averageCoverage = coverage.summary.lines;
      
      // Store coverage report
      await this.storeCoverageReport(task.id, coverage);
      
      return coverage;
    } catch (error) {
      throw new TestAgentError(`Coverage analysis failed: ${error.message}`, { task, error });
    }
  }

  /**
   * Analyze code for testability
   */
  public async analyzeCode(task: Task): Promise<TestAnalysisResult> {
    try {
      const sourceCode = task.data.sourceCode;
      const language = task.data.language || 'typescript';
      
      const analysis = await this.codeAnalyzer.analyze(sourceCode, language);
      
      this.emit(TestAgentEvent.ANALYSIS_COMPLETED, { task, analysis });
      
      // Generate optimization suggestions
      if (analysis.testabilityScore < 70) {
        this.emit(TestAgentEvent.OPTIMIZATION_SUGGESTED, {
          task,
          suggestions: this.generateOptimizationSuggestions(analysis)
        });
      }
      
      return analysis;
    } catch (error) {
      throw new TestAgentError(`Code analysis failed: ${error.message}`, { task, error });
    }
  }

  /**
   * Create generation context from task
   */
  private createGenerationContext(task: Task): TestGenerationContext {
    return {
      sourceCode: task.data.sourceCode,
      filePath: task.data.filePath,
      language: task.data.language || 'typescript',
      testType: task.data.testType || TestType.UNIT,
      strategy: task.data.strategy || TestStrategy.EXAMPLE_BASED,
      framework: task.data.framework || TestFramework.VITEST,
      assertionLibrary: task.data.assertionLibrary || AssertionLibrary.VITEST,
      coverageCriteria: task.data.coverageCriteria || ['statement', 'branch', 'function', 'line'],
      targetCoverage: task.data.targetCoverage || 80,
      tcodeSpan: task.data.tcodeSpan,
      contract: task.data.contract,
      config: task.data.config || {
        testFirst: false,
        parameterized: true,
        edgeCases: true,
        happyPath: true,
        errorHandling: true,
        performanceTests: false,
        securityTests: false,
        accessibilityTests: false,
        maxTestCasesPerFunction: 10,
        timeout: 5000,
        parallel: true,
        workers: 4,
        retryFailed: true,
        maxRetries: 3
      }
    };
  }

  /**
   * Create execution options from task
   */
  private createExecutionOptions(task: Task): TestExecutionOptions {
    return {
      parallel: task.data.parallel !== false,
      workers: task.data.workers || 4,
      timeout: task.data.timeout || 5000,
      retry: task.data.retry !== false,
      maxRetries: task.data.maxRetries || 3,
      bail: task.data.bail || false,
      verbose: task.data.verbose || false,
      coverage: task.data.coverage !== false,
      watch: task.data.watch || false,
      updateSnapshots: task.data.updateSnapshots || false,
      filter: task.data.filter,
      grep: task.data.grep,
      reporters: task.data.reporters || ['default'],
      outputDir: task.data.outputDir || './test-results'
    };
  }

  /**
   * Get test suites for task
   */
  private async getTestSuites(task: Task): Promise<TestSuite[]> {
    // Implementation would retrieve test suites from storage
    return task.data.suites || [];
  }

  /**
   * Get test suite for task
   */
  private async getTestSuite(task: Task): Promise<TestSuite> {
    // Implementation would retrieve test suite from storage
    return task.data.suite || {} as TestSuite;
  }

  /**
   * Get execution results for task
   */
  private async getExecutionResults(task: Task): Promise<TestExecutionResult[]> {
    // Implementation would retrieve results from storage
    return task.data.results || [];
  }

  /**
   * Store generation result
   */
  private async storeGenerationResult(taskId: string, result: TestGenerationResult): Promise<void> {
    // Implementation would store result in database/storage
    this.logger.debug(`Stored generation result for task ${taskId}`);
  }

  /**
   * Store execution results
   */
  private async storeExecutionResults(taskId: string, results: TestExecutionResult[]): Promise<void> {
    // Implementation would store results in database/storage
    this.logger.debug(`Stored ${results.length} execution results for task ${taskId}`);
  }

  /**
   * Store coverage report
   */
  private async storeCoverageReport(taskId: string, report: CoverageReport): Promise<void> {
    // Implementation would store report in database/storage
    this.logger.debug(`Stored coverage report for task ${taskId}`);
  }

  /**
   * Generate optimization suggestions
   */
  private generateOptimizationSuggestions(analysis: TestAnalysisResult): any[] {
    const suggestions = [];
    
    if (analysis.complexity.cyclomatic > 10) {
      suggestions.push({
        type: 'complexity',
        description: 'High cyclomatic complexity detected',
        recommendation: 'Consider breaking down complex functions into smaller, testable units'
      });
    }
    
    if (analysis.testabilityScore < 50) {
      suggestions.push({
        type: 'testability',
        description: 'Low testability score',
        recommendation: 'Refactor code to improve separation of concerns and dependency injection'
      });
    }
    
    for (const risk of analysis.riskAreas) {
      if (risk.level === 'high' || risk.level === 'critical') {
        suggestions.push({
          type: 'risk',
          description: `High risk area: ${risk.name}`,
          recommendations: risk.recommendations
        });
      }
    }
    
    return suggestions;
  }

  /**
   * Initialize metrics
   */
  private initializeMetrics(): TestAgentMetrics {
    return {
      testsGenerated: 0,
      testsExecuted: 0,
      testsPassed: 0,
      testsFailed: 0,
      averageCoverage: 0,
      generationTime: 0,
      executionTime: 0,
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage()
    };
  }

  /**
   * Get agent metrics
   */
  public getMetrics(): TestAgentMetrics {
    return {
      ...this.metrics,
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage()
    };
  }

  /**
   * Generate report
   */
  public async generateReport(format: 'json' | 'html' | 'text' = 'text'): Promise<string> {
    const suites = []; // Would retrieve all suites
    const results = []; // Would retrieve all results
    
    const aggregation = this.resultAggregator.aggregate(suites, results);
    
    switch (format) {
      case 'json':
        return this.resultAggregator.generateJsonReport(aggregation);
      case 'html':
        return this.resultAggregator.generateHtmlReport(aggregation);
      case 'text':
      default:
        return this.resultAggregator.generateSummaryReport(aggregation);
    }
  }

  /**
   * Get agent type
   */
  public getType(): AgentType {
    return AgentType.TEST;
  }

  /**
   * Get agent capabilities
   */
  public getCapabilities(): string[] {
    return [
      'test-generation',
      'test-execution',
      'coverage-analysis',
      'code-analysis',
      'unit-testing',
      'integration-testing',
      'e2e-testing',
      'performance-testing',
      'security-testing',
      'mutation-testing',
      'property-testing',
      'snapshot-testing',
      'contract-testing',
      'accessibility-testing',
      'mock-generation',
      'assertion-generation',
      'edge-case-generation',
      'test-reporting'
    ];
  }
}

// Export convenient factory function
export function createTestAgent(config: AgentConfig): TestAgent {
  return new TestAgent(config);
}

// Export version
export const VERSION = '1.0.0';
