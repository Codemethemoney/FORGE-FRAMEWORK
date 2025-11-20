/**
 * @fileoverview Developer Agent for code generation and synthesis
 * @module @forge/agent-core/agents/developer
 * @version 1.0.0
 * @license MIT
 */
import { BaseAgent } from '../base/base-agent';
import { AgentConfig, AgentContext, AgentMessage, AgentResult, AgentTask } from '../types';
/**
 * Code generation context window sizes
 */
export declare enum ContextWindowSize {
    SMALL = 4096,
    MEDIUM = 8192,
    LARGE = 16384,
    XLARGE = 32768
}
/**
 * Developer Agent for code generation and synthesis
 */
export declare class DeveloperAgent extends BaseAgent {
    private readonly codeTemplates;
    private readonly contextManager;
    private currentContextSize;
    private readonly maxContextSize;
    constructor(config?: Partial<AgentConfig>);
    /**
     * Initialize code templates
     */
    private initializeTemplates;
    /**
     * Initialize the developer agent
     */
    protected onInitialize(context: AgentContext): Promise<void>;
    /**
     * Start the developer agent
     */
    protected onStart(): Promise<void>;
    /**
     * Pause the developer agent
     */
    protected onPause(): Promise<void>;
    /**
     * Resume the developer agent
     */
    protected onResume(): Promise<void>;
    /**
     * Shutdown the developer agent
     */
    protected onShutdown(): Promise<void>;
    /**
     * Check if developer can handle a task
     */
    protected onCanHandle(task: AgentTask): boolean;
    /**
     * Plan code generation tasks
     */
    protected onPlan(task: AgentTask): Promise<AgentTask[]>;
    /**
     * Execute code generation task
     */
    protected onExecute(task: AgentTask): Promise<AgentResult>;
    /**
     * Validate generated code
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
     * Generate code from specification
     */
    private generateCode;
    /**
     * Synthesize code from specification
     */
    private synthesizeCode;
    /**
     * Generate basic code structure
     */
    private generateBasicCode;
    /**
     * Parse specification to extract requirements
     */
    private parseSpecification;
    /**
     * Generate TypeScript code
     */
    private generateTypeScriptCode;
    /**
     * Generate Python code
     */
    private generatePythonCode;
    /**
     * Generate Java code
     */
    private generateJavaCode;
    /**
     * Fill template with values
     */
    private fillTemplate;
    /**
     * Generate tests for code
     */
    private generateTests;
    /**
     * Generate Jest tests
     */
    private generateJestTests;
    /**
     * Generate Pytest tests
     */
    private generatePytestTests;
    /**
     * Generate documentation
     */
    private generateDocumentation;
    /**
     * Calculate code metrics
     */
    private calculateCodeMetrics;
    /**
     * Calculate cyclomatic complexity
     */
    private calculateCyclomaticComplexity;
    /**
     * Refactor code
     */
    private refactorCode;
    /**
     * Apply refactoring patterns
     */
    private applyRefactoringPatterns;
    /**
     * Review code
     */
    private reviewCode;
    /**
     * Perform code review
     */
    private performCodeReview;
    /**
     * Validate syntax
     */
    private validateSyntax;
    /**
     * Check if task requires incremental generation
     */
    private requiresIncrementalGeneration;
    /**
     * Estimate generated code size
     */
    private estimateGeneratedCodeSize;
    /**
     * Split task into chunks for incremental generation
     */
    private splitIntoChunks;
    /**
     * Manage context window
     */
    private manageContextWindow;
    /**
     * Evict old context
     */
    private evictOldContext;
}
//# sourceMappingURL=developer-agent.d.ts.map