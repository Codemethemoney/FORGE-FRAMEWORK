/**
 * @file conversation-manager.ts
 * @description Manages clarification conversations and sessions
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'eventemitter3';
import { ConversationSession } from '../types/clarification.types';
import { AmbiguityAnalyzer } from '../analyzer/ambiguity-analyzer';
import { QuestionGenerator } from '../generator/question-generator';
/**
 * Conversation manager configuration
 */
export interface ConversationManagerConfig {
    maxRounds: number;
    sessionTimeout: number;
    minConfidence: number;
    autoSave: boolean;
    savePath?: string;
    saveInterval: number;
    enableResume: boolean;
    sessionTTL: number;
}
/**
 * Conversation Manager - Orchestrates the clarification flow
 */
export declare class ConversationManager extends EventEmitter {
    private config;
    private sessions;
    private analyzer;
    private generator;
    private saveTimer?;
    constructor(config?: Partial<ConversationManagerConfig>, analyzer?: AmbiguityAnalyzer, generator?: QuestionGenerator);
    /**
     * Start a new clarification session
     */
    startSession(prompt: string): Promise<ConversationSession>;
    /**
     * Start a clarification round
     */
    private startClarificationRound;
    /**
     * Process an answer
     */
    processAnswer(sessionId: string, questionId: string, value: any, confidence?: number): Promise<void>;
    /**
     * Skip a question
     */
    skipQuestion(sessionId: string, questionId: string): Promise<void>;
    /**
     * Complete a clarification round
     */
    private completeRound;
    /**
     * Finalize a session
     */
    private finalizeSession;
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
     * Get a session
     */
    getSession(sessionId: string): ConversationSession;
    /**
     * Get all active sessions
     */
    getActiveSessions(): ConversationSession[];
    private initializeRequirements;
    private updateRequirements;
    private calculateConfidence;
    private calculateRequiredAnswerRate;
    private calculateCompleteness;
    private buildClarifiedPrompt;
    private startAutoSave;
    private saveSession;
    private saveAllSessions;
    private loadSessions;
    /**
     * Cleanup
     */
    destroy(): void;
}
//# sourceMappingURL=conversation-manager.d.ts.map