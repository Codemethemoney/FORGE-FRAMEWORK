/**
 * @file question-bank.ts
 * @description Manages question templates and learned patterns
 * @version 1.0.0
 * @license MIT
 */
import { QuestionTemplate, QuestionBankEntry, LearningPattern, DomainType, QuestionCategory } from '../types/clarification.types';
/**
 * Question bank configuration
 */
export interface QuestionBankConfig {
    persistencePath?: string;
    cacheSize: number;
    enableLearning: boolean;
    minSuccessRate: number;
    autoUpdate: boolean;
}
/**
 * Question Bank - Stores and manages question templates and patterns
 */
export declare class QuestionBank {
    private config;
    private templates;
    private entries;
    private patterns;
    private domainIndex;
    private categoryIndex;
    private cache;
    constructor(config?: Partial<QuestionBankConfig>);
    /**
     * Load default question templates
     */
    private loadDefaultTemplates;
    /**
     * Add a question template
     */
    addTemplate(template: QuestionTemplate): void;
    /**
     * Get question template by ID
     */
    getQuestionTemplate(id: string): Promise<QuestionTemplate | undefined>;
    /**
     * Get questions for a specific domain
     */
    getQuestionsForDomain(domain: DomainType): Promise<QuestionBankEntry[]>;
    /**
     * Get questions for a category
     */
    getQuestionsForCategory(category: QuestionCategory): Promise<QuestionBankEntry[]>;
    /**
     * Record question usage and feedback
     */
    recordQuestionUsage(questionId: string, wasAnswered: boolean, answerValue?: number): Promise<void>;
    /**
     * Add a learning pattern
     */
    addLearningPattern(pattern: LearningPattern): Promise<void>;
    /**
     * Get learned patterns for a domain
     */
    getLearnedPatterns(domain: DomainType): Promise<LearningPattern[]>;
    /**
     * Update pattern with usage
     */
    updatePattern(patternId: string, success: boolean, questionsNeeded: number): Promise<void>;
    /**
     * Search templates by text
     */
    searchTemplates(query: string): QuestionTemplate[];
    /**
     * Get statistics
     */
    getStatistics(): {
        totalTemplates: number;
        totalPatterns: number;
        averageSuccessRate: number;
        mostUsedQuestions: QuestionBankEntry[];
        bestPerformingQuestions: QuestionBankEntry[];
    };
    private loadPersistedData;
    private readDirectory;
    private saveEntry;
    private savePattern;
    private deletePattern;
}
//# sourceMappingURL=question-bank.d.ts.map