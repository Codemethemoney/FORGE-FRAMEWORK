/**
 * @fileoverview Test Agent for test generation and quality assurance
 * @module @forge/agent-core/agents/test
 * @version 1.0.0
 * @license MIT
 */
import { BaseAgent } from '../base/base-agent';
import { AgentConfig, AgentContext, AgentMessage, AgentResult, AgentTask } from '../types';
/**
 * Test Agent for test generation and quality assurance
 */
export declare class TestAgent extends BaseAgent {
    private readonly testFrameworks;
    private readonly mutationOperators;
    constructor(config?: Partial<AgentConfig>);
    /**
     * Initialize test frameworks
     */
    private initializeTestFrameworks;
    /**
     * Initialize mutation operators
     */
    private initializeMutationOperators;
    /**
     * Initialize the test agent
     */
    protected onInitialize(context: AgentContext): Promise<void>;
    /**
     * Start the test agent
     */
    protected onStart(): Promise<void>;
    /**
     * Pause the test agent
     */
    protected onPause(): Promise<void>;
    /**
     * Resume the test agent
     */
    protected onResume(): Promise<void>;
    /**
     * Shutdown the test agent
     */
    protected onShutdown(): Promise<void>;
    /**
     * Check if test agent can handle a task
     */
    protected onCanHandle(task: AgentTask): boolean;
    /**
     * Plan test generation tasks
     */
    protected onPlan(task: AgentTask): Promise<AgentTask[]>;
    /**
     * Execute test generation task
     */
    protected onExecute(task: AgentTask): Promise<AgentResult>;
    /**
     * Validate test results
     */
    protected onValidate(result: AgentResult): Promise<boolean>;
    /**
     * Send a message
     */
    protected onSend(message: AgentMessage): Promise<void>;
    /**
     * Receive a message
     */
    protected onReceive(message: AgentMessage): Promise<void>;
    /**
     * Generate unit tests
     */
    private generateUnitTests;
    /**
     * Create unit tests
     */
    private createUnitTests;
    /**
     * Create Jest tests
     */
    private createJestTests;
    /**
     * Create Pytest tests
     */
    private createPytestTests;
    /**
     * Create JUnit tests
     */
    private createJUnitTests;
    /**
     * Generate integration tests
     */
    private generateIntegrationTests;
    /**
     * Create integration tests
     */
    private createIntegrationTests;
    /**
     * Perform mutation testing
     */
    private performMutationTesting;
    /**
     * Generate mutants
     */
    private generateMutants;
    /**
     * Run tests against mutants
     */
    private runTestsAgainstMutants;
    /**
     * Generate mutation tests
     */
    private generateMutationTests;
    /**
     * Analyze coverage
     */
    private analyzeCoverage;
    /**
     * Generate property-based tests
     */
    private generatePropertyTests;
    /**
     * Create property-based tests
     */
    private createPropertyTests;
    /**
     * Extract functions from code
     */
    private extractFunctions;
    /**
     * Extract classes from code
     */
    private extractClasses;
    /**
     * Identify components for integration testing
     */
    private identifyComponents;
    /**
     * Calculate test coverage
     */
    private calculateCoverage;
    /**
     * Count tests in generated code
     */
    private countTests;
    /**
     * Count assertions in tests
     */
    private countAssertions;
    /**
     * Count test suites
     */
    private countTestSuites;
}
//# sourceMappingURL=test-agent.d.ts.map