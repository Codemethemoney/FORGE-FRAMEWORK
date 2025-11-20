/**
 * @fileoverview Anthropic-specific implementations of AI capabilities
 */
import type { AdvancedCapabilities, ReasoningCapabilities, SpecializedCapabilities, TaskDecomposition, CodeGeneration, CodeRefactoring, SolutionArchitecture, CompletionOptions, ReasoningChain, ChainOfThoughtPrompt, ReasoningOptions, CodeReview, TestGeneration, DocumentationGeneration, BugAnalysis } from '../../capabilities';
type AnthropicClient = any;
export declare class AnthropicAdvancedCapabilities implements AdvancedCapabilities {
    private client;
    constructor(client: AnthropicClient);
    decomposeTask(task: string, options?: CompletionOptions): Promise<TaskDecomposition>;
    generateCode(spec: string, language: string, options?: CompletionOptions & {
        includeTests?: boolean;
        includeDocs?: boolean;
        architecture?: 'monolith' | 'microservices' | 'serverless';
        style?: 'functional' | 'oop' | 'procedural';
    }): Promise<CodeGeneration>;
    refactorCode(code: string, goals: string[], options?: CompletionOptions): Promise<CodeRefactoring>;
    designArchitecture(requirements: string, options?: CompletionOptions & {
        style?: 'monolith' | 'microservices' | 'serverless';
        scale?: 'startup' | 'enterprise' | 'web-scale';
        includeDeployment?: boolean;
    }): Promise<SolutionArchitecture>;
}
export declare class AnthropicReasoningCapabilities implements ReasoningCapabilities {
    private client;
    constructor(client: AnthropicClient);
    generateReasoningChain(prompt: ChainOfThoughtPrompt, options?: ReasoningOptions): Promise<ReasoningChain>;
    validateReasoning(chain: ReasoningChain, criteria: string[]): Promise<{
        valid: boolean;
        issues: string[];
        suggestions: string[];
    }>;
    extendReasoningChain(chain: ReasoningChain, newContext: string, options?: ReasoningOptions): Promise<ReasoningChain>;
    compareReasoningChains(chains: ReasoningChain[], criteria?: string[]): Promise<{
        bestChain: ReasoningChain;
        comparison: Array<{
            chainId: string;
            strengths: string[];
            weaknesses: string[];
            score: number;
        }>;
    }>;
}
export declare class AnthropicSpecializedCapabilities implements SpecializedCapabilities {
    private client;
    constructor(client: AnthropicClient);
    reviewCode(code: string, options?: {
        focusAreas?: string[];
        minSeverity?: 'low' | 'medium' | 'high' | 'critical';
        includeStyleIssues?: boolean;
    }): Promise<CodeReview>;
    generateTests(code: string, options?: {
        framework?: string;
        coverageTarget?: number;
        includePerformanceTests?: boolean;
        mockStrategy?: 'minimal' | 'comprehensive';
    }): Promise<TestGeneration>;
    generateDocumentation(code: string, options?: {
        format?: 'markdown' | 'html' | 'docusaurus';
        includeExamples?: boolean;
        includeArchitecture?: boolean;
        apiStyle?: 'jsdoc' | 'openapi' | 'graphql';
    }): Promise<DocumentationGeneration>;
    analyzeBug(code: string, errorMessage: string, stackTrace?: string, options?: {
        maxAnalysisTime?: number;
        includePreventionAdvice?: boolean;
        requireTestCases?: boolean;
    }): Promise<BugAnalysis>;
}
export {};
//# sourceMappingURL=capabilities.d.ts.map