/**
 * @file llm-integration.ts
 * @description Integration with LLMs for enhanced clarification
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'eventemitter3';
import { Question, AmbiguityAnalysis, LLMConfig, DomainType } from '../types/clarification.types';
/**
 * LLM response for clarification
 */
interface LLMClarificationResponse {
    clarifiedPrompt: string;
    extractedRequirements: string[];
    suggestedQuestions: string[];
    confidence: number;
}
/**
 * LLM Integration - Enhances clarification with AI
 */
export declare class LLMIntegration extends EventEmitter {
    private config;
    private openaiClient?;
    private anthropicClient?;
    constructor(config: LLMConfig);
    /**
     * Generate questions using LLM
     */
    generateQuestions(prompt: string, analysis: AmbiguityAnalysis, existingQuestions: Question[]): Promise<Question[]>;
    /**
     * Enhance prompt with LLM
     */
    enhancePrompt(originalPrompt: string, answers: Map<string, any>): Promise<LLMClarificationResponse>;
    /**
     * Analyze domain using LLM
     */
    analyzeDomain(prompt: string): Promise<DomainType>;
    /**
     * Generate follow-up question
     */
    generateFollowUp(question: Question, answer: any, context: any): Promise<Question | null>;
    /**
     * Validate answer using LLM
     */
    validateAnswer(question: Question, answer: any): Promise<{
        isValid: boolean;
        reason?: string;
    }>;
    private buildQuestionGenerationPrompt;
    private buildEnhancementPrompt;
    private formatQuestionGenerationRequest;
    private formatEnhancementRequest;
    private callLLM;
    private callOpenAI;
    private callAnthropic;
    private parseQuestionResponse;
    private mapCategory;
    private mapPriority;
    private mapAnswerType;
}
export {};
//# sourceMappingURL=llm-integration.d.ts.map