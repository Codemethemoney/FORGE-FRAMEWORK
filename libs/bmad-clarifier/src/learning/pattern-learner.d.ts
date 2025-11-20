/**
 * @file pattern-learner.ts
 * @description Learns from successful clarification patterns
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'eventemitter3';
import { LearningPattern, DomainType, ConversationSession, ClarificationResult } from '../types/clarification.types';
/**
 * Pattern learner configuration
 */
export interface PatternLearnerConfig {
    minSessionsForPattern: number;
    minSuccessRate: number;
    maxPatternsPerDomain: number;
    enableAutoLearning: boolean;
    persistencePath?: string;
    learningRate: number;
    decayRate: number;
}
/**
 * Pattern Learner - Learns from successful clarification sessions
 */
export declare class PatternLearner extends EventEmitter {
    private config;
    private patterns;
    private sessionOutcomes;
    private domainPatternCounts;
    constructor(config?: Partial<PatternLearnerConfig>);
    /**
     * Learn from a completed session
     */
    learnFromSession(session: ConversationSession, result: ClarificationResult): Promise<void>;
    /**
     * Get patterns for a prompt
     */
    getPatternsForPrompt(prompt: string, domain: DomainType): Promise<LearningPattern[]>;
    /**
     * Get successful question sequences
     */
    getSuccessfulQuestionSequences(domain: DomainType): Promise<Array<{
        questions: string[];
        successRate: number;
    }>>;
    /**
     * Suggest improvements
     */
    suggestImprovements(session: ConversationSession): Promise<string[]>;
    /**
     * Get learning statistics
     */
    getStatistics(): {
        totalPatterns: number;
        patternsPerDomain: Map<DomainType, number>;
        averageSuccessRate: number;
        totalSessionsAnalyzed: number;
        bestPatterns: LearningPattern[];
        worstPatterns: LearningPattern[];
    };
    private extractPromptPattern;
    private findSimilarPattern;
    private calculatePatternSimilarity;
    private updatePattern;
    private createPattern;
    private findWorstPattern;
    private prunePatterns;
    private analyzeQuestionCategories;
    private identifyMissingCategories;
    private loadPatterns;
    private savePattern;
    private deletePattern;
}
//# sourceMappingURL=pattern-learner.d.ts.map