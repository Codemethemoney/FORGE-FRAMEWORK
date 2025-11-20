/**
 * @fileoverview Specialized task capabilities for AI wrappers
 */
export interface CodeReview {
    issues: Array<{
        type: 'security' | 'performance' | 'maintainability' | 'reliability' | 'style';
        severity: 'critical' | 'high' | 'medium' | 'low';
        description: string;
        lineNumbers?: number[];
        suggestedFix?: string;
        impact: string;
    }>;
    suggestions: Array<{
        category: string;
        description: string;
        benefit: string;
        effort: 'trivial' | 'medium' | 'significant';
    }>;
    summary: {
        codeQuality: number;
        mainRisks: string[];
        positiveAspects: string[];
    };
}
export interface TestGeneration {
    testSuite: string;
    coverage: {
        statements: number;
        branches: number;
        functions: number;
        lines: number;
    };
    testCases: Array<{
        description: string;
        type: 'unit' | 'integration' | 'edge-case' | 'performance';
        inputs: unknown;
        expectedOutput: unknown;
        setup?: string;
        cleanup?: string;
    }>;
    mocks: Array<{
        target: string;
        implementation: string;
        purpose: string;
    }>;
}
export interface DocumentationGeneration {
    overview: string;
    apis: Array<{
        name: string;
        description: string;
        parameters: Array<{
            name: string;
            type: string;
            description: string;
            required: boolean;
            defaultValue?: string;
        }>;
        returns: {
            type: string;
            description: string;
        };
        examples: Array<{
            description: string;
            code: string;
            output?: string;
        }>;
    }>;
    architecture: {
        components: string[];
        dependencies: Record<string, string[]>;
        dataFlow: string;
    };
    setup: {
        requirements: string[];
        steps: string[];
        configuration: Record<string, unknown>;
    };
}
export interface BugAnalysis {
    rootCause: {
        description: string;
        evidence: string[];
        impactedComponents: string[];
    };
    fix: {
        description: string;
        changes: Array<{
            file: string;
            lineNumbers: number[];
            before: string;
            after: string;
        }>;
        sideEffects: string[];
        testCases: string[];
    };
    prevention: {
        lessons: string[];
        recommendations: string[];
        monitoring: string[];
    };
}
export interface SpecializedCapabilities {
    /**
     * Comprehensive code review
     */
    reviewCode(code: string, options?: {
        focusAreas?: string[];
        minSeverity?: 'low' | 'medium' | 'high' | 'critical';
        includeStyleIssues?: boolean;
    }): Promise<CodeReview>;
    /**
     * Generate comprehensive test suite
     */
    generateTests(code: string, options?: {
        framework?: string;
        coverageTarget?: number;
        includePerformanceTests?: boolean;
        mockStrategy?: 'minimal' | 'comprehensive';
    }): Promise<TestGeneration>;
    /**
     * Generate comprehensive documentation
     */
    generateDocumentation(code: string, options?: {
        format?: 'markdown' | 'html' | 'docusaurus';
        includeExamples?: boolean;
        includeArchitecture?: boolean;
        apiStyle?: 'jsdoc' | 'openapi' | 'graphql';
    }): Promise<DocumentationGeneration>;
    /**
     * Analyze and fix bugs
     */
    analyzeBug(code: string, errorMessage: string, stackTrace?: string, options?: {
        maxAnalysisTime?: number;
        includePreventionAdvice?: boolean;
        requireTestCases?: boolean;
    }): Promise<BugAnalysis>;
}
//# sourceMappingURL=specialized-tasks.d.ts.map