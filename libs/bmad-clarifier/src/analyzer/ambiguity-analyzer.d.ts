/**
 * @file ambiguity-analyzer.ts
 * @description Analyzes prompts to detect ambiguity, missing requirements, and vague terms
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'eventemitter3';
import { AmbiguityAnalysis } from '../types/clarification.types';
/**
 * Configuration for the ambiguity analyzer
 */
export interface AmbiguityAnalyzerConfig {
    minPromptLength: number;
    maxPromptLength: number;
    ambiguityThresholds: {
        clear: number;
        low: number;
        medium: number;
        high: number;
    };
    enableNLP: boolean;
    enableSentiment: boolean;
    customPatterns?: RegExp[];
}
/**
 * Ambiguity Analyzer - Detects vagueness and missing requirements
 */
export declare class AmbiguityAnalyzer extends EventEmitter {
    private config;
    private tokenizer;
    private sentimentAnalyzer;
    private tfidf;
    private readonly ambiguousTerms;
    private readonly domainIndicators;
    constructor(config?: Partial<AmbiguityAnalyzerConfig>);
    /**
     * Analyze a prompt for ambiguity
     */
    analyze(prompt: string): Promise<AmbiguityAnalysis>;
    /**
     * Validate prompt
     */
    private validatePrompt;
    /**
     * Extract metadata from prompt
     */
    private extractMetadata;
    /**
     * Extract technical terms
     */
    private extractTechnicalTerms;
    /**
     * Extract entities
     */
    private extractEntities;
    /**
     * Detect ambiguous terms
     */
    private detectAmbiguousTerms;
    /**
     * Detect missing requirements
     */
    private detectMissingRequirements;
    /**
     * Detect assumptions
     */
    private detectAssumptions;
    /**
     * Detect domain hints
     */
    private detectDomainHints;
    /**
     * Estimate complexity
     */
    private estimateComplexity;
    /**
     * Calculate vagueness score
     */
    private calculateVaguenessScore;
    /**
     * Determine ambiguity level
     */
    private determineAmbiguityLevel;
    /**
     * Generate suggestions
     */
    private generateSuggestions;
    /**
     * Estimate questions needed
     */
    private estimateQuestionsNeeded;
}
//# sourceMappingURL=ambiguity-analyzer.d.ts.map