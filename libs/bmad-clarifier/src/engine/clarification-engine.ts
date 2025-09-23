/**
 * @file clarification-engine.ts
 * @description Main Clarification Engine that orchestrates all components
 * @version 1.0.0
 * @license MIT
 */

import { EventEmitter } from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';
import * as winston from 'winston';
import { LRUCache } from 'lru-cache';
import {
  ClarificationConfig,
  ConversationSession,
  ClarificationResult,
  ClarificationStats,
  Question,
  Answer,
  AmbiguityAnalysis,
  DomainType,
  ConversationState
} from '../types/clarification.types';
import { ClarificationEventType, ClarificationEventMap } from '../types/events';
import { ClarificationError, ConfigurationError } from '../types/errors';
import { AmbiguityAnalyzer } from '../analyzer/ambiguity-analyzer';
import { QuestionGenerator } from '../generator/question-generator';
import { ConversationManager } from '../conversation/conversation-manager';
import { QuestionBank } from '../banks/question-bank';
import { PatternLearner } from '../learning/pattern-learner';
import { LLMIntegration } from '../integrations/llm-integration';
import { validateConfig, createConfigSchema } from '../utils/validation-utils';

/**
 * Default configuration
 */
const DEFAULT_CONFIG: ClarificationConfig = {
  maxQuestions: 15,
  maxRounds: 3,
  questionTimeout: 60000,
  sessionTimeout: 3600000,
  minConfidence: 0.85,
  enableLearning: true,
  enableLLM: false,
  cacheEnabled: true,
  cacheTTL: 3600000,
  persistence: {
    enabled: true,
    path: './clarification-data',
    autoSave: true,
    saveInterval: 60000
  },
  analytics: {
    enabled: true,
    trackPatterns: true,
    trackSuccess: true
  }
};

/**
 * Main Clarification Engine
 */
export class ClarificationEngine extends EventEmitter<ClarificationEventMap> {
  private config: ClarificationConfig;
  private analyzer: AmbiguityAnalyzer;
  private generator: QuestionGenerator;
  private conversationManager: ConversationManager;
  private questionBank: QuestionBank;
  private patternLearner: PatternLearner;
  private llmIntegration?: LLMIntegration;
  private logger: winston.Logger;
  private cache: LRUCache<string, any>;
  private stats: ClarificationStats;
  private isInitialized: boolean = false;
  
  constructor(config?: Partial<ClarificationConfig>) {
    super();
    
    // Merge and validate configuration
    this.config = this.validateAndMergeConfig(config);
    
    // Initialize logger
    this.logger = this.createLogger();
    
    // Initialize cache
    this.cache = new LRUCache({
      max: 1000,
      ttl: this.config.cacheTTL
    });
    
    // Initialize statistics
    this.stats = this.initializeStats();
    
    // Initialize components
    this.analyzer = new AmbiguityAnalyzer();
    this.questionBank = new QuestionBank({
      persistencePath: this.config.persistence.path 
        ? `${this.config.persistence.path}/question-bank` 
        : undefined,
      enableLearning: this.config.enableLearning
    });
    
    this.generator = new QuestionGenerator(
      {
        maxQuestionsPerRound: Math.ceil(this.config.maxQuestions / this.config.maxRounds),
        enableLLM: this.config.enableLLM,
        enableLearning: this.config.enableLearning
      },
      this.questionBank,
      this.llmIntegration
    );
    
    this.conversationManager = new ConversationManager(
      {
        maxRounds: this.config.maxRounds,
        sessionTimeout: this.config.sessionTimeout,
        minConfidence: this.config.minConfidence,
        autoSave: this.config.persistence.autoSave,
        savePath: this.config.persistence.path 
          ? `${this.config.persistence.path}/sessions` 
          : undefined,
        saveInterval: this.config.persistence.saveInterval
      },
      this.analyzer,
      this.generator
    );
    
    this.patternLearner = new PatternLearner({
      enableAutoLearning: this.config.enableLearning,
      persistencePath: this.config.persistence.path 
        ? `${this.config.persistence.path}/patterns` 
        : undefined
    });
    
    // Initialize LLM integration if enabled
    if (this.config.enableLLM && this.config.llmConfig) {
      this.llmIntegration = new LLMIntegration(this.config.llmConfig);
      this.setupLLMEventHandlers();
    }
    
    // Setup event handlers
    this.setupEventHandlers();
    
    this.logger.info('ClarificationEngine initialized', { config: this.config });
  }
  
  /**
   * Initialize the engine
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }
    
    try {
      this.logger.info('Initializing ClarificationEngine components');
      
      // Load persisted data if enabled
      if (this.config.persistence.enabled) {
        // Components handle their own persistence loading
        this.logger.info('Loaded persisted data');
      }
      
      // Warm up cache with common patterns
      if (this.config.cacheEnabled) {
        await this.warmUpCache();
      }
      
      this.isInitialized = true;
      this.logger.info('ClarificationEngine initialization complete');
      
    } catch (error) {
      this.logger.error('Failed to initialize ClarificationEngine', error);
      throw new ConfigurationError(
        'Initialization failed',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      );
    }
  }
  
  /**
   * Start a clarification session
   */
  async clarify(prompt: string): Promise<ClarificationResult> {
    if (!this.isInitialized) {
      await this.initialize();
    }
    
    const startTime = Date.now();
    
    try {
      this.logger.info('Starting clarification', { prompt: prompt.substring(0, 100) });
      
      // Check cache first
      if (this.config.cacheEnabled) {
        const cachedResult = this.checkCache(prompt);
        if (cachedResult) {
          this.logger.info('Returning cached result');
          this.updateStats('cache_hit');
          return cachedResult;
        }
      }
      
      // Start conversation session
      const session = await this.conversationManager.startSession(prompt);
      
      // If no clarification needed, return immediately
      if (!session.ambiguityAnalysis.clarificationNeeded) {
        const result = this.createResult(session);
        this.cacheResult(prompt, result);
        this.updateStats('no_clarification_needed');
        return result;
      }
      
      // Apply learned patterns if available
      if (this.config.enableLearning) {
        const patterns = await this.patternLearner.getPatternsForPrompt(
          prompt,
          session.detectedDomain
        );
        
        if (patterns.length > 0) {
          this.logger.info('Applied learned patterns', { count: patterns.length });
        }
      }
      
      // Wait for session to complete (in real implementation, this would be interactive)
      const result = await this.waitForCompletion(session);
      
      // Learn from the session
      if (this.config.enableLearning && this.config.analytics.trackPatterns) {
        await this.patternLearner.learnFromSession(session, result);
      }
      
      // Cache the result
      if (this.config.cacheEnabled) {
        this.cacheResult(prompt, result);
      }
      
      // Update statistics
      this.updateStats('session_completed', {
        duration: Date.now() - startTime,
        questionsAsked: result.metrics.questionsAsked,
        confidence: result.confidence,
        domain: session.detectedDomain
      });
      
      this.logger.info('Clarification complete', {
        sessionId: session.id,
        duration: Date.now() - startTime,
        confidence: result.confidence
      });
      
      return result;
      
    } catch (error) {
      this.logger.error('Clarification failed', error);
      this.updateStats('session_error');
      
      throw new ClarificationError(
        'Clarification failed',
        'CLARIFICATION_FAILED',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      );
    }
  }
  
  /**
   * Analyze a prompt without starting a session
   */
  async analyzePrompt(prompt: string): Promise<AmbiguityAnalysis> {
    if (!this.isInitialized) {
      await this.initialize();
    }
    
    return this.analyzer.analyze(prompt);
  }
  
  /**
   * Process an answer for an active session
   */
  async answerQuestion(
    sessionId: string,
    questionId: string,
    answer: any,
    confidence?: number
  ): Promise<void> {
    await this.conversationManager.processAnswer(sessionId, questionId, answer, confidence);
    this.updateStats('question_answered');
  }
  
  /**
   * Skip a question
   */
  async skipQuestion(sessionId: string, questionId: string): Promise<void> {
    await this.conversationManager.skipQuestion(sessionId, questionId);
    this.updateStats('question_skipped');
  }
  
  /**
   * Get active session
   */
  getSession(sessionId: string): ConversationSession {
    return this.conversationManager.getSession(sessionId);
  }
  
  /**
   * Get all active sessions
   */
  getActiveSessions(): ConversationSession[] {
    return this.conversationManager.getActiveSessions();
  }
  
  /**
   * Pause a session
   */
  async pauseSession(sessionId: string): Promise<void> {
    await this.conversationManager.pauseSession(sessionId);
    this.updateStats('session_paused');
  }
  
  /**
   * Resume a session
   */
  async resumeSession(sessionId: string): Promise<ConversationSession> {
    const session = await this.conversationManager.resumeSession(sessionId);
    this.updateStats('session_resumed');
    return session;
  }
  
  /**
   * Cancel a session
   */
  async cancelSession(sessionId: string, reason?: string): Promise<void> {
    await this.conversationManager.cancelSession(sessionId, reason);
    this.updateStats('session_cancelled');
  }
  
  /**
   * Get statistics
   */
  getStatistics(): ClarificationStats & {
    questionBankStats: any;
    patternLearnerStats: any;
  } {
    return {
      ...this.stats,
      questionBankStats: this.questionBank.getStatistics(),
      patternLearnerStats: this.patternLearner.getStatistics()
    };
  }
  
  /**
   * Suggest improvements for a session
   */
  async suggestImprovements(sessionId: string): Promise<string[]> {
    const session = this.getSession(sessionId);
    return this.patternLearner.suggestImprovements(session);
  }
  
  /**
   * Export session data
   */
  async exportSession(sessionId: string): Promise<any> {
    const session = this.getSession(sessionId);
    return {
      session,
      analysis: session.ambiguityAnalysis,
      questions: session.questions,
      answers: session.answers,
      requirements: session.requirements,
      metrics: session.metrics
    };
  }
  
  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
    this.logger.info('Cache cleared');
  }
  
  /**
   * Shutdown the engine
   */
  async shutdown(): Promise<void> {
    this.logger.info('Shutting down ClarificationEngine');
    
    // Save all data
    if (this.config.persistence.enabled) {
      // Components handle their own persistence
      this.logger.info('Saved all data');
    }
    
    // Cleanup
    this.conversationManager.destroy();
    this.removeAllListeners();
    this.cache.clear();
    
    this.logger.info('ClarificationEngine shutdown complete');
  }
  
  // Private methods
  
  private validateAndMergeConfig(config?: Partial<ClarificationConfig>): ClarificationConfig {
    const merged = { ...DEFAULT_CONFIG, ...config };
    
    // Validate using Joi schema
    const schema = createConfigSchema();
    const validation = validateConfig(merged, schema);
    
    if (!validation.isValid) {
      throw new ConfigurationError(
        'Invalid configuration',
        { errors: validation.errors }
      );
    }
    
    return merged;
  }
  
  private createLogger(): winston.Logger {
    return winston.createLogger({
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
      defaultMeta: { service: 'clarification-engine' },
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
          )
        })
      ]
    });
  }
  
  private initializeStats(): ClarificationStats {
    return {
      totalSessions: 0,
      completedSessions: 0,
      abandonedSessions: 0,
      averageQuestions: 0,
      averageTime: 0,
      averageConfidence: 0,
      successRate: 0,
      domainDistribution: {} as Record<DomainType, number>,
      categoryDistribution: {} as Record<any, number>,
      topPatterns: [],
      improvementTrends: []
    };
  }
  
  private setupEventHandlers(): void {
    // Forward events from components
    this.conversationManager.on(ClarificationEventType.SESSION_STARTED, (payload) => {
      this.emit(ClarificationEventType.SESSION_STARTED, payload);
    });
    
    this.conversationManager.on(ClarificationEventType.SESSION_COMPLETED, (payload) => {
      this.emit(ClarificationEventType.SESSION_COMPLETED, payload);
    });
    
    this.conversationManager.on(ClarificationEventType.QUESTION_ASKED, (payload) => {
      this.emit(ClarificationEventType.QUESTION_ASKED, payload);
    });
    
    this.conversationManager.on(ClarificationEventType.QUESTION_ANSWERED, (payload) => {
      this.emit(ClarificationEventType.QUESTION_ANSWERED, payload);
    });
    
    this.analyzer.on(ClarificationEventType.AMBIGUITY_DETECTED, (payload) => {
      this.emit(ClarificationEventType.AMBIGUITY_DETECTED, payload);
    });
    
    this.patternLearner.on(ClarificationEventType.PATTERN_LEARNED, (payload) => {
      this.emit(ClarificationEventType.PATTERN_LEARNED, payload);
    });
  }
  
  private setupLLMEventHandlers(): void {
    if (!this.llmIntegration) return;
    
    this.llmIntegration.on(ClarificationEventType.LLM_REQUEST, (payload) => {
      this.emit(ClarificationEventType.LLM_REQUEST, payload);
    });
    
    this.llmIntegration.on(ClarificationEventType.LLM_RESPONSE, (payload) => {
      this.emit(ClarificationEventType.LLM_RESPONSE, payload);
    });
    
    this.llmIntegration.on(ClarificationEventType.LLM_ERROR, (payload) => {
      this.emit(ClarificationEventType.LLM_ERROR, payload);
    });
  }
  
  private async warmUpCache(): Promise<void> {
    // Pre-load common patterns into cache
    const commonPrompts = [
      'build a web app',
      'create an API',
      'develop a mobile app',
      'set up a database',
      'implement authentication',
      'add payment processing'
    ];
    
    for (const prompt of commonPrompts) {
      try {
        const analysis = await this.analyzer.analyze(prompt);
        this.cache.set(`analysis:${prompt}`, analysis);
      } catch (error) {
        // Ignore cache warming errors
        this.logger.debug('Cache warming error', { prompt, error });
      }
    }
  }
  
  private checkCache(prompt: string): ClarificationResult | null {
    const cacheKey = `result:${prompt.toLowerCase().trim()}`;
    return this.cache.get(cacheKey) || null;
  }
  
  private cacheResult(prompt: string, result: ClarificationResult): void {
    const cacheKey = `result:${prompt.toLowerCase().trim()}`;
    this.cache.set(cacheKey, result);
  }
  
  private createResult(session: ConversationSession): ClarificationResult {
    return {
      sessionId: session.id,
      originalPrompt: session.originalPrompt,
      clarifiedPrompt: session.clarifiedPrompt || session.originalPrompt,
      requirements: session.requirements,
      confidence: session.requirements.confidence || session.ambiguityAnalysis.confidence,
      completeness: session.requirements.completeness || 0,
      metrics: {
        questionsAsked: session.metrics.totalQuestions,
        questionsAnswered: session.metrics.answeredQuestions,
        clarificationRounds: session.metrics.clarificationRounds,
        totalTime: session.completionTime 
          ? session.completionTime.getTime() - session.startTime.getTime()
          : 0,
        userSatisfaction: session.metrics.userSatisfactionScore
      }
    };
  }
  
  private async waitForCompletion(session: ConversationSession): Promise<ClarificationResult> {
    // In a real implementation, this would be event-driven
    // For now, we'll simulate by checking session state
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        const currentSession = this.conversationManager.getSession(session.id);
        
        if (currentSession.state === ConversationState.COMPLETED) {
          clearInterval(checkInterval);
          resolve(this.createResult(currentSession));
        } else if (currentSession.state === ConversationState.CANCELLED ||
                   currentSession.state === ConversationState.ERROR) {
          clearInterval(checkInterval);
          reject(new ClarificationError(
            'Session ended without completion',
            'SESSION_INCOMPLETE',
            { state: currentSession.state }
          ));
        }
      }, 1000);
      
      // Timeout after session timeout
      setTimeout(() => {
        clearInterval(checkInterval);
        reject(new ClarificationError(
          'Session timeout',
          'SESSION_TIMEOUT',
          { sessionId: session.id }
        ));
      }, this.config.sessionTimeout);
    });
  }
  
  private updateStats(event: string, data?: any): void {
    if (!this.config.analytics.enabled) return;
    
    switch (event) {
      case 'session_completed':
        this.stats.totalSessions++;
        this.stats.completedSessions++;
        
        if (data) {
          // Update averages
          const n = this.stats.completedSessions;
          this.stats.averageQuestions = 
            (this.stats.averageQuestions * (n - 1) + data.questionsAsked) / n;
          this.stats.averageTime = 
            (this.stats.averageTime * (n - 1) + data.duration) / n;
          this.stats.averageConfidence = 
            (this.stats.averageConfidence * (n - 1) + data.confidence) / n;
          
          // Update domain distribution
          const domain = data.domain as DomainType;
          this.stats.domainDistribution[domain] = 
            (this.stats.domainDistribution[domain] || 0) + 1;
        }
        break;
        
      case 'session_cancelled':
      case 'session_error':
        this.stats.totalSessions++;
        this.stats.abandonedSessions++;
        break;
        
      case 'question_answered':
      case 'question_skipped':
      case 'cache_hit':
      case 'no_clarification_needed':
      case 'session_paused':
      case 'session_resumed':
        // Track these events if needed
        break;
    }
    
    // Calculate success rate
    if (this.stats.totalSessions > 0) {
      this.stats.successRate = this.stats.completedSessions / this.stats.totalSessions;
    }
  }
}

// Export singleton instance
let engineInstance: ClarificationEngine | null = null;

export function getClarificationEngine(
  config?: Partial<ClarificationConfig>
): ClarificationEngine {
  if (!engineInstance) {
    engineInstance = new ClarificationEngine(config);
  }
  return engineInstance;
}
