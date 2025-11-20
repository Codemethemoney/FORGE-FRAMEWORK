/**
 * @fileoverview Advanced generation capabilities for AI wrappers
 */
export interface TaskDecomposition {
    tasks: Array<{
        id: string;
        description: string;
        dependencies: string[];
        priority: number;
        estimatedEffort: number;
    }>;
    suggestedOrder: string[];
    rationale: string;
}
export interface CodeGeneration {
    code: string;
    explanation: string;
    tests?: string;
    documentation?: string;
    dependencies?: Record<string, string>;
    buildSteps?: string[];
}
export interface CodeRefactoring {
    refactoredCode: string;
    changes: Array<{
        type: string;
        description: string;
        lineNumbers: number[];
    }>;
    rationale: string;
    testUpdates?: string;
}
export interface SolutionArchitecture {
    components: Array<{
        name: string;
        purpose: string;
        dependencies: string[];
        interfaces: string[];
        implementation?: string;
    }>;
    dataFlow: Array<{
        from: string;
        to: string;
        dataType: string;
        protocol?: string;
    }>;
    deploymentModel?: {
        services: Record<string, {
            scale: number;
            resources: Record<string, string>;
        }>;
        infrastructure: Record<string, unknown>;
    };
}
export interface CompletionOptions {
    temperature?: number;
    maxTokens?: number;
    frequencyPenalty?: number;
    presencePenalty?: number;
    stopSequences?: string[];
    topP?: number;
    model?: string;
}
export interface AdvancedCapabilities {
    /**
     * Break down complex tasks into smaller, manageable subtasks
     */
    decomposeTask(task: string, options?: CompletionOptions): Promise<TaskDecomposition>;
    /**
     * Generate code with comprehensive context understanding
     */
    generateCode(spec: string, language: string, options?: CompletionOptions & {
        includeTests?: boolean;
        includeDocs?: boolean;
        architecture?: 'monolith' | 'microservices' | 'serverless';
        style?: 'functional' | 'oop' | 'procedural';
    }): Promise<CodeGeneration>;
    /**
     * Refactor code with best practices and patterns
     */
    refactorCode(code: string, goals: string[], options?: CompletionOptions): Promise<CodeRefactoring>;
    /**
     * Design comprehensive solution architecture
     */
    designArchitecture(requirements: string, options?: CompletionOptions & {
        style?: 'monolith' | 'microservices' | 'serverless';
        scale?: 'startup' | 'enterprise' | 'web-scale';
        includeDeployment?: boolean;
    }): Promise<SolutionArchitecture>;
}
//# sourceMappingURL=advanced-generation.d.ts.map