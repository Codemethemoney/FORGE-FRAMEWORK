import { BaseAgent, AgentStatus, AgentType } from '@forge/agent-core';
import { TestGenerationEngine } from './generation/test-generator';
import { TestExecutor } from './execution/test-executor';
import { CoverageAnalyzer } from './coverage/coverage-analyzer';
import { ResultAggregator } from './aggregation/result-aggregator';
import { CodeAnalyzer } from './analysis/code-analyzer';
import { TestType, TestStrategy, TestFramework, AssertionLibrary, TestAgentEvent } from './types';
import { TestAgentError } from './errors';
export * from './types';
export * from './errors';
export { TestGenerationEngine } from './generation/test-generator';
export { MockGenerator } from './generation/mock-generator';
export { AssertionGenerator } from './generation/assertion-generator';
export { EdgeCaseGenerator } from './generation/edge-case-generator';
export { TestTemplateEngine } from './templates/template-engine';
export { defaultTemplates } from './templates/default-templates';
export { CodeAnalyzer } from './analysis/code-analyzer';
export { TestExecutor } from './execution/test-executor';
export { CoverageAnalyzer } from './coverage/coverage-analyzer';
export { ResultAggregator } from './aggregation/result-aggregator';
export class TestAgent extends BaseAgent {
    generationEngine;
    executor;
    coverageAnalyzer;
    resultAggregator;
    codeAnalyzer;
    metrics;
    constructor(config) {
        super(config);
        this.generationEngine = new TestGenerationEngine();
        this.executor = new TestExecutor();
        this.coverageAnalyzer = new CoverageAnalyzer();
        this.resultAggregator = new ResultAggregator();
        this.codeAnalyzer = new CodeAnalyzer();
        this.metrics = this.initializeMetrics();
    }
    async initialize() {
        await super.initialize();
        this.logger.info('Test Agent initialized');
    }
    async processTask(task) {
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
        }
        catch (error) {
            this.handleError(error);
            throw error;
        }
    }
    async generateTests(task) {
        const startTime = Date.now();
        try {
            this.emit(TestAgentEvent.GENERATION_STARTED, { task });
            const context = this.createGenerationContext(task);
            const analysis = await this.codeAnalyzer.analyze(context.sourceCode, context.language);
            const result = await this.generationEngine.generateTests(context);
            this.metrics.testsGenerated += result.totalTestCases;
            this.metrics.generationTime += Date.now() - startTime;
            await this.storeGenerationResult(task.id, result);
            this.emit(TestAgentEvent.GENERATION_COMPLETED, { task, result });
            return result;
        }
        catch (error) {
            this.emit(TestAgentEvent.GENERATION_FAILED, { task, error });
            throw error;
        }
    }
    async executeTests(task) {
        const startTime = Date.now();
        try {
            this.emit(TestAgentEvent.EXECUTION_STARTED, { task });
            const suites = await this.getTestSuites(task);
            const options = this.createExecutionOptions(task);
            const results = [];
            for (const suite of suites) {
                const suiteResults = await this.executor.executeSuite(suite, options);
                results.push(...suiteResults);
            }
            this.metrics.testsExecuted += results.length;
            this.metrics.testsPassed += results.filter(r => r.status === 'passed').length;
            this.metrics.testsFailed += results.filter(r => r.status === 'failed').length;
            this.metrics.executionTime += Date.now() - startTime;
            await this.storeExecutionResults(task.id, results);
            this.emit(TestAgentEvent.EXECUTION_COMPLETED, { task, results });
            return results;
        }
        catch (error) {
            this.emit(TestAgentEvent.EXECUTION_FAILED, { task, error });
            throw error;
        }
    }
    async analyzeCoverage(task) {
        try {
            this.emit(TestAgentEvent.COVERAGE_CALCULATED, { task });
            const results = await this.getExecutionResults(task);
            const suite = await this.getTestSuite(task);
            const sourcePath = task.data.sourcePath || './src';
            const coverage = await this.coverageAnalyzer.analyzeCoverage(suite, results, sourcePath);
            if (task.data.coverageCriteria && task.data.targetCoverage) {
                this.coverageAnalyzer.checkThresholds(coverage.summary, task.data.coverageCriteria, task.data.targetCoverage);
            }
            this.metrics.averageCoverage = coverage.summary.lines;
            await this.storeCoverageReport(task.id, coverage);
            return coverage;
        }
        catch (error) {
            throw new TestAgentError(`Coverage analysis failed: ${error.message}`, { task, error });
        }
    }
    async analyzeCode(task) {
        try {
            const sourceCode = task.data.sourceCode;
            const language = task.data.language || 'typescript';
            const analysis = await this.codeAnalyzer.analyze(sourceCode, language);
            this.emit(TestAgentEvent.ANALYSIS_COMPLETED, { task, analysis });
            if (analysis.testabilityScore < 70) {
                this.emit(TestAgentEvent.OPTIMIZATION_SUGGESTED, {
                    task,
                    suggestions: this.generateOptimizationSuggestions(analysis)
                });
            }
            return analysis;
        }
        catch (error) {
            throw new TestAgentError(`Code analysis failed: ${error.message}`, { task, error });
        }
    }
    createGenerationContext(task) {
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
    createExecutionOptions(task) {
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
    async getTestSuites(task) {
        return task.data.suites || [];
    }
    async getTestSuite(task) {
        return task.data.suite || {};
    }
    async getExecutionResults(task) {
        return task.data.results || [];
    }
    async storeGenerationResult(taskId, result) {
        this.logger.debug(`Stored generation result for task ${taskId}`);
    }
    async storeExecutionResults(taskId, results) {
        this.logger.debug(`Stored ${results.length} execution results for task ${taskId}`);
    }
    async storeCoverageReport(taskId, report) {
        this.logger.debug(`Stored coverage report for task ${taskId}`);
    }
    generateOptimizationSuggestions(analysis) {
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
    initializeMetrics() {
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
    getMetrics() {
        return {
            ...this.metrics,
            memoryUsage: process.memoryUsage(),
            cpuUsage: process.cpuUsage()
        };
    }
    async generateReport(format = 'text') {
        const suites = [];
        const results = [];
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
    getType() {
        return AgentType.TEST;
    }
    getCapabilities() {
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
export function createTestAgent(config) {
    return new TestAgent(config);
}
export const VERSION = '1.0.0';
