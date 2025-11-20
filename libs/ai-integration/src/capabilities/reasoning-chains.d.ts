/**
 * @fileoverview Reasoning chain capabilities for AI wrappers
 */
export interface ReasoningStep {
    type: 'observation' | 'analysis' | 'hypothesis' | 'verification' | 'conclusion';
    content: string;
    confidence: number;
    sources?: string[];
    nextSteps?: string[];
}
export interface ReasoningChain {
    steps: ReasoningStep[];
    finalConclusion: string;
    confidence: number;
    alternatives: Array<{
        conclusion: string;
        probability: number;
        rationale: string;
    }>;
    metadata: {
        startTime: number;
        endTime: number;
        modelUsed: string;
        tokensUsed: number;
    };
}
export interface ChainOfThoughtPrompt {
    initialQuestion: string;
    context?: string;
    constraints?: string[];
    requiredSteps?: string[];
    validationCriteria?: string[];
}
export interface ReasoningOptions {
    minConfidence?: number;
    maxSteps?: number;
    requireSources?: boolean;
    allowHypothetical?: boolean;
    temperature?: number;
    maxTokens?: number;
    model?: string;
}
export interface ReasoningCapabilities {
    /**
     * Generate a chain of thought reasoning process
     */
    generateReasoningChain(prompt: ChainOfThoughtPrompt, options?: ReasoningOptions): Promise<ReasoningChain>;
    /**
     * Validate a reasoning chain against criteria
     */
    validateReasoning(chain: ReasoningChain, criteria: string[]): Promise<{
        valid: boolean;
        issues: string[];
        suggestions: string[];
    }>;
    /**
     * Extend an existing reasoning chain with new insights
     */
    extendReasoningChain(chain: ReasoningChain, newContext: string, options?: ReasoningOptions): Promise<ReasoningChain>;
    /**
     * Compare multiple reasoning chains
     */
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
//# sourceMappingURL=reasoning-chains.d.ts.map