/**
 * @file question-generator.ts
 * @description Generates intelligent questions based on ambiguity analysis
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'eventemitter3';
import { Question, AmbiguityAnalysis } from '../types/clarification.types';
import { QuestionBank } from '../banks/question-bank';
import { LLMIntegration } from '../integrations/llm-integration';
/**
 * Question generator configuration
 */
export interface QuestionGeneratorConfig {
    maxQuestionsPerRound: number;
    priorityWeights: {
        critical: number;
        high: number;
        medium: number;
        low: number;
        optional: number;
    };
    enableLLM: boolean;
    enableLearning: boolean;
    enableFollowUps: boolean;
    questionTimeout: number;
}
/**
 * Question Generator - Creates intelligent questions for clarification
 */
export declare class QuestionGenerator extends EventEmitter {
    private config;
    private questionBank;
    private llmIntegration?;
    private generatedQuestions;
    private questionDependencies;
    constructor(config?: Partial<QuestionGeneratorConfig>, questionBank?: QuestionBank, llmIntegration?: LLMIntegration);
    /**
     * Generate questions based on ambiguity analysis
     */
    generateQuestions(prompt: string, analysis: AmbiguityAnalysis, previousAnswers?: Map<string, any>): Promise<Question[]>;
    /**
     * Generate questions for ambiguous terms
     */
    private generateAmbiguityQuestions;
    /**
     * Generate questions for missing requirements
     */
    private generateRequirementQuestions;
    /**
     * Generate questions for assumptions
     */
    private generateAssumptionQuestions;
    /**
     * Generate domain-specific questions
     */
    private generateDomainSpecificQuestions;
    /**
     * Generate questions using LLM
     */
    private generateLLMQuestions;
    /**
     * Apply learned patterns
     */
    private applyLearnedPatterns;
    /**
     * Filter questions based on previous answers
     */
    private filterBasedOnAnswers;
    /**
     * Prioritize questions
     */
    private prioritizeQuestions;
    /**
     * Optimize question flow
     */
    private optimizeQuestionFlow;
    /**
     * Generate follow-up questions
     */
    generateFollowUpQuestions(questionId: string, answer: any, context: any): Promise<Question[]>;
    private mapAssumptionToCategory;
    private mapImpactToPriority;
    private inferAnswerType;
    private isQuestionRelevant;
    private matchesPattern;
    private needsDeepening;
}
//# sourceMappingURL=question-generator.d.ts.map