/**
 * @file clarification-engine.ts
 * @description Main Clarification Engine that orchestrates all components
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'eventemitter3';
import { ClarificationConfig, ConversationSession, ClarificationResult, ClarificationStats, AmbiguityAnalysis } from '../types/clarification.types';
import { ClarificationEventMap } from '../types/events';
/**
 * Main Clarification Engine
 */
export declare class ClarificationEngine extends EventEmitter<ClarificationEventMap> {
    private config;
    private analyzer;
    private generator;
    private conversationManager;
    private questionBank;
    private patternLearner;
    private llmIntegration?;
    private logger;
    private cache;
    private stats;
    private isInitialized;
    constructor(config?: Partial<ClarificationConfig>);
    /**
     * Initialize the engine
     */
    initialize(): Promise<void>;
    /**
     * Start a clarification session
     */
    clarify(prompt: string): Promise<ClarificationResult>;
    /**
     * Analyze a prompt without starting a session
     */
    analyzePrompt(prompt: string): Promise<AmbiguityAnalysis>;
    /**
     * Process an answer for an active session
     */
    answerQuestion(sessionId: string, questionId: string, answer: any, confidence?: number): Promise<void>;
    /**
     * Skip a question
     */
    skipQuestion(sessionId: string, questionId: string): Promise<void>;
    /**
     * Get active session
     */
    getSession(sessionId: string): ConversationSession;
    /**
     * Get all active sessions
     */
    getActiveSessions(): ConversationSession[];
    /**
     * Pause a session
     */
    pauseSession(sessionId: string): Promise<void>;
    /**
     * Resume a session
     */
    resumeSession(sessionId: string): Promise<ConversationSession>;
    /**
     * Cancel a session
     */
    cancelSession(sessionId: string, reason?: string): Promise<void>;
    /**
     * Get statistics
     */
    getStatistics(): ClarificationStats & {
        questionBankStats: any;
        patternLearnerStats: any;
    };
    /**
     * Suggest improvements for a session
     */
    suggestImprovements(sessionId: string): Promise<string[]>;
    /**
     * Export session data
     */
    exportSession(sessionId: string): Promise<any>;
    /**
     * Clear cache
     */
    clearCache(): void;
    /**
     * Shutdown the engine
     */
    shutdown(): Promise<void>;
    private validateAndMergeConfig;
    private createLogger;
    private initializeStats;
    private setupEventHandlers;
    private setupLLMEventHandlers;
    private warmUpCache;
    private checkCache;
    private cacheResult;
    private createResult;
    private waitForCompletion;
    private updateStats;
}
export declare function getClarificationEngine(config?: Partial<ClarificationConfig>): ClarificationEngine;
//# sourceMappingURL=clarification-engine.d.ts.map