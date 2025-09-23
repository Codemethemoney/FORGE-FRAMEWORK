/**
 * @file conversation-manager.ts
 * @description Manages clarification conversations and sessions
 * @version 1.0.0
 * @license MIT
 */

import { v4 as uuidv4 } from 'uuid';
import { EventEmitter } from 'eventemitter3';
import * as fs from 'fs/promises';
import * as path from 'path';
import {
  ConversationSession,
  ConversationState,
  Question,
  Answer,
  RequirementContext,
  ClarificationResult,
  AmbiguityAnalysis,
  DomainType,
  FunctionalRequirement,
  NonFunctionalRequirement,
  Constraint,
  SuccessCriterion,
  UserContext,
  TechnicalContext,
  BusinessContext
} from '../types/clarification.types';
import { ClarificationEventType, SessionEventPayload, ClarificationEventPayload } from '../types/events';
import { SessionError, SessionExpiredError, SessionNotFoundError, InvalidAnswerError } from '../types/errors';
import { AmbiguityAnalyzer } from '../analyzer/ambiguity-analyzer';
import { QuestionGenerator } from '../generator/question-generator';
import { validateAnswer } from '../utils/validation-utils';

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
  sessionTTL: number; // Time to live for inactive sessions
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: ConversationManagerConfig = {
  maxRounds: 5,
  sessionTimeout: 3600000, // 1 hour
  minConfidence: 0.85,
  autoSave: true,
  savePath: './sessions',
  saveInterval: 60000, // 1 minute
  enableResume: true,
  sessionTTL: 86400000 // 24 hours
};

/**
 * Conversation Manager - Orchestrates the clarification flow
 */
export class ConversationManager extends EventEmitter {
  private config: ConversationManagerConfig;
  private sessions: Map<string, ConversationSession> = new Map();
  private analyzer: AmbiguityAnalyzer;
  private generator: QuestionGenerator;
  private saveTimer?: NodeJS.Timeout;
  
  constructor(
    config?: Partial<ConversationManagerConfig>,
    analyzer?: AmbiguityAnalyzer,
    generator?: QuestionGenerator
  ) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.analyzer = analyzer || new AmbiguityAnalyzer();
    this.generator = generator || new QuestionGenerator();
    
    // Start auto-save if enabled
    if (this.config.autoSave) {
      this.startAutoSave();
    }
    
    // Load existing sessions if resume is enabled
    if (this.config.enableResume) {
      this.loadSessions().catch(console.error);
    }
  }
  
  /**
   * Start a new clarification session
   */
  async startSession(prompt: string): Promise<ConversationSession> {
    const sessionId = uuidv4();
    const promptId = uuidv4();
    
    // Analyze the prompt
    const analysis = await this.analyzer.analyze(prompt);
    
    // Create session
    const session: ConversationSession = {
      id: sessionId,
      promptId,
      originalPrompt: prompt,
      state: ConversationState.INITIALIZED,
      startTime: new Date(),
      lastUpdateTime: new Date(),
      ambiguityAnalysis: analysis,
      detectedDomain: analysis.domainHints[0] || DomainType.GENERAL,
      questions: [],
      answers: [],
      skippedQuestions: [],
      requirements: this.initializeRequirements(),
      metrics: {
        totalQuestions: 0,
        answeredQuestions: 0,
        clarificationRounds: 0,
        confidenceProgression: [analysis.confidence]
      },
      isActive: true,
      isPaused: false,
      canResume: true,
      expiresAt: new Date(Date.now() + this.config.sessionTTL)
    };
    
    this.sessions.set(sessionId, session);
    
    // Emit session started event
    this.emit(ClarificationEventType.SESSION_STARTED, {
      timestamp: new Date(),
      sessionId,
      state: session.state,
      prompt
    } as SessionEventPayload);
    
    // Start clarification if needed
    if (analysis.clarificationNeeded) {
      await this.startClarificationRound(session);
    } else {
      // If no clarification needed, finalize immediately
      await this.finalizeSession(session);
    }
    
    return session;
  }
  
  /**
   * Start a clarification round
   */
  private async startClarificationRound(session: ConversationSession): Promise<void> {
    if (session.metrics.clarificationRounds >= this.config.maxRounds) {
      await this.finalizeSession(session);
      return;
    }
    
    session.state = ConversationState.QUESTIONING;
    session.metrics.clarificationRounds++;
    
    // Generate questions
    const previousAnswers = new Map(
      session.answers.map(a => [a.questionId, a.value])
    );
    
    const questions = await this.generator.generateQuestions(
      session.originalPrompt,
      session.ambiguityAnalysis,
      previousAnswers
    );
    
    session.questions.push(...questions);
    session.metrics.totalQuestions = session.questions.length;
    session.lastUpdateTime = new Date();
    
    // Emit round started event
    this.emit(ClarificationEventType.CLARIFICATION_ROUND_STARTED, {
      timestamp: new Date(),
      sessionId: session.id,
      round: session.metrics.clarificationRounds,
      confidence: this.calculateConfidence(session),
      completeness: this.calculateCompleteness(session),
      questionsAsked: questions.length,
      questionsAnswered: 0
    } as ClarificationEventPayload);
    
    // Ask questions (in real implementation, this would be interactive)
    for (const question of questions) {
      this.emit(ClarificationEventType.QUESTION_ASKED, {
        timestamp: new Date(),
        sessionId: session.id,
        question,
        questionCount: session.metrics.totalQuestions,
        remainingQuestions: session.metrics.totalQuestions - session.metrics.answeredQuestions
      });
    }
  }
  
  /**
   * Process an answer
   */
  async processAnswer(
    sessionId: string,
    questionId: string,
    value: any,
    confidence?: number
  ): Promise<void> {
    const session = this.getSession(sessionId);
    
    if (!session.isActive) {
      throw new SessionError('Session is not active');
    }
    
    const question = session.questions.find(q => q.id === questionId);
    if (!question) {
      throw new InvalidAnswerError(questionId, 'Question not found');
    }
    
    // Validate answer
    const validationResult = validateAnswer(value, question);
    if (!validationResult.isValid) {
      throw new InvalidAnswerError(questionId, validationResult.errors.join(', '));
    }
    
    // Create answer
    const answer: Answer = {
      questionId,
      value,
      timestamp: new Date(),
      confidence
    };
    
    session.answers.push(answer);
    session.metrics.answeredQuestions++;
    session.lastUpdateTime = new Date();
    
    // Update requirements based on answer
    this.updateRequirements(session, question, answer);
    
    // Emit answer event
    this.emit(ClarificationEventType.QUESTION_ANSWERED, {
      timestamp: new Date(),
      sessionId,
      answer,
      questionCount: session.metrics.totalQuestions,
      remainingQuestions: session.metrics.totalQuestions - session.metrics.answeredQuestions
    });
    
    // Generate follow-up questions if needed
    const followUps = await this.generator.generateFollowUpQuestions(
      questionId,
      value,
      session.requirements
    );
    
    if (followUps.length > 0) {
      session.questions.push(...followUps);
      session.metrics.totalQuestions += followUps.length;
    }
    
    // Check if round is complete
    const unansweredRequired = session.questions
      .filter(q => q.required && !session.answers.find(a => a.questionId === q.id))
      .length;
    
    if (unansweredRequired === 0) {
      await this.completeRound(session);
    }
  }
  
  /**
   * Skip a question
   */
  async skipQuestion(sessionId: string, questionId: string): Promise<void> {
    const session = this.getSession(sessionId);
    
    const question = session.questions.find(q => q.id === questionId);
    if (!question) {
      throw new InvalidAnswerError(questionId, 'Question not found');
    }
    
    if (question.required) {
      throw new InvalidAnswerError(questionId, 'Cannot skip required question');
    }
    
    session.skippedQuestions.push(questionId);
    session.lastUpdateTime = new Date();
    
    this.emit(ClarificationEventType.QUESTION_SKIPPED, {
      timestamp: new Date(),
      sessionId,
      question,
      questionCount: session.metrics.totalQuestions,
      remainingQuestions: session.metrics.totalQuestions - session.metrics.answeredQuestions
    });
  }
  
  /**
   * Complete a clarification round
   */
  private async completeRound(session: ConversationSession): Promise<void> {
    session.state = ConversationState.PROCESSING;
    
    const confidence = this.calculateConfidence(session);
    const completeness = this.calculateCompleteness(session);
    
    session.metrics.confidenceProgression.push(confidence);
    
    // Emit round completed event
    this.emit(ClarificationEventType.CLARIFICATION_ROUND_COMPLETED, {
      timestamp: new Date(),
      sessionId: session.id,
      round: session.metrics.clarificationRounds,
      confidence,
      completeness,
      questionsAsked: session.metrics.totalQuestions,
      questionsAnswered: session.metrics.answeredQuestions
    } as ClarificationEventPayload);
    
    // Check if we need more clarification
    if (confidence >= this.config.minConfidence || 
        session.metrics.clarificationRounds >= this.config.maxRounds) {
      await this.finalizeSession(session);
    } else {
      // Start another round
      await this.startClarificationRound(session);
    }
  }
  
  /**
   * Finalize a session
   */
  private async finalizeSession(session: ConversationSession): Promise<ClarificationResult> {
    session.state = ConversationState.FINALIZING;
    
    // Build clarified prompt
    const clarifiedPrompt = this.buildClarifiedPrompt(session);
    session.clarifiedPrompt = clarifiedPrompt;
    
    // Calculate final metrics
    const confidence = this.calculateConfidence(session);
    const completeness = this.calculateCompleteness(session);
    
    session.requirements.confidence = confidence;
    session.requirements.completeness = completeness;
    
    // Create result
    const result: ClarificationResult = {
      sessionId: session.id,
      originalPrompt: session.originalPrompt,
      clarifiedPrompt,
      requirements: session.requirements,
      confidence,
      completeness,
      metrics: {
        questionsAsked: session.metrics.totalQuestions,
        questionsAnswered: session.metrics.answeredQuestions,
        clarificationRounds: session.metrics.clarificationRounds,
        totalTime: Date.now() - session.startTime.getTime(),
        userSatisfaction: session.metrics.userSatisfactionScore
      }
    };
    
    session.state = ConversationState.COMPLETED;
    session.completionTime = new Date();
    session.isActive = false;
    
    // Emit completion event
    this.emit(ClarificationEventType.SESSION_COMPLETED, {
      timestamp: new Date(),
      sessionId: session.id,
      state: session.state
    } as SessionEventPayload);
    
    // Save session if auto-save is enabled
    if (this.config.autoSave) {
      await this.saveSession(session);
    }
    
    return result;
  }
  
  /**
   * Pause a session
   */
  async pauseSession(sessionId: string): Promise<void> {
    const session = this.getSession(sessionId);
    
    if (!session.isActive) {
      throw new SessionError('Session is not active');
    }
    
    session.isPaused = true;
    session.lastUpdateTime = new Date();
    
    this.emit(ClarificationEventType.SESSION_PAUSED, {
      timestamp: new Date(),
      sessionId,
      state: session.state
    } as SessionEventPayload);
    
    if (this.config.autoSave) {
      await this.saveSession(session);
    }
  }
  
  /**
   * Resume a session
   */
  async resumeSession(sessionId: string): Promise<ConversationSession> {
    const session = this.getSession(sessionId);
    
    if (!session.canResume) {
      throw new SessionError('Session cannot be resumed');
    }
    
    if (session.expiresAt && session.expiresAt < new Date()) {
      throw new SessionExpiredError(sessionId);
    }
    
    session.isPaused = false;
    session.isActive = true;
    session.lastUpdateTime = new Date();
    
    this.emit(ClarificationEventType.SESSION_RESUMED, {
      timestamp: new Date(),
      sessionId,
      state: session.state
    } as SessionEventPayload);
    
    return session;
  }
  
  /**
   * Cancel a session
   */
  async cancelSession(sessionId: string, reason?: string): Promise<void> {
    const session = this.getSession(sessionId);
    
    session.state = ConversationState.CANCELLED;
    session.isActive = false;
    session.canResume = false;
    session.lastUpdateTime = new Date();
    
    this.emit(ClarificationEventType.SESSION_CANCELLED, {
      timestamp: new Date(),
      sessionId,
      state: session.state,
      reason
    } as SessionEventPayload);
    
    if (this.config.autoSave) {
      await this.saveSession(session);
    }
  }
  
  /**
   * Get a session
   */
  getSession(sessionId: string): ConversationSession {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new SessionNotFoundError(sessionId);
    }
    return session;
  }
  
  /**
   * Get all active sessions
   */
  getActiveSessions(): ConversationSession[] {
    return Array.from(this.sessions.values())
      .filter(s => s.isActive);
  }
  
  // Helper methods
  
  private initializeRequirements(): RequirementContext {
    return {
      functional: [],
      nonFunctional: [],
      constraints: [],
      successCriteria: [],
      userContext: {
        targetUsers: [],
        userExpertise: 'intermediate'
      },
      technicalContext: {},
      businessContext: {},
      confidence: 0,
      completeness: 0
    };
  }
  
  private updateRequirements(
    session: ConversationSession,
    question: Question,
    answer: Answer
  ): void {
    const requirements = session.requirements;
    
    switch (question.category) {
      case 'functional':
        requirements.functional.push({
          id: uuidv4(),
          title: question.text,
          description: String(answer.value),
          priority: 'should',
          acceptance: []
        });
        break;
        
      case 'non_functional':
        requirements.nonFunctional.push({
          id: uuidv4(),
          category: question.category,
          requirement: question.text,
          metric: String(answer.value),
          target: answer.value,
          priority: 'medium'
        });
        break;
        
      case 'constraints':
        requirements.constraints.push({
          id: uuidv4(),
          type: 'technical',
          description: String(answer.value),
          impact: 'major'
        });
        break;
        
      case 'success_criteria':
        requirements.successCriteria.push({
          id: uuidv4(),
          description: String(answer.value),
          metric: question.text,
          target: answer.value,
          verificationMethod: 'manual'
        });
        break;
        
      case 'user_context':
        if (question.text.includes('user')) {
          requirements.userContext.targetUsers.push(String(answer.value));
        }
        break;
        
      case 'scale_performance':
        if (!requirements.technicalContext.performanceTargets) {
          requirements.technicalContext.performanceTargets = {};
        }
        requirements.technicalContext.performanceTargets[question.text] = answer.value;
        break;
        
      case 'technical_stack':
        if (!requirements.technicalContext.stack) {
          requirements.technicalContext.stack = [];
        }
        requirements.technicalContext.stack.push(String(answer.value));
        break;
        
      case 'timeline':
        if (!requirements.businessContext.timeline) {
          requirements.businessContext.timeline = {};
        }
        // Parse timeline from answer
        break;
        
      case 'budget':
        if (!requirements.businessContext.budget) {
          requirements.businessContext.budget = {};
        }
        // Parse budget from answer
        break;
    }
    
    // Emit requirements updated event
    this.emit(ClarificationEventType.REQUIREMENTS_UPDATED, {
      timestamp: new Date(),
      sessionId: session.id,
      confidence: this.calculateConfidence(session),
      completeness: this.calculateCompleteness(session)
    } as any);
  }
  
  private calculateConfidence(session: ConversationSession): number {
    const baseConfidence = session.ambiguityAnalysis.confidence;
    const answerRate = session.metrics.answeredQuestions / Math.max(1, session.metrics.totalQuestions);
    const requiredAnswerRate = this.calculateRequiredAnswerRate(session);
    
    // Weighted calculation
    const confidence = (baseConfidence * 0.3) + 
                      (answerRate * 0.4) + 
                      (requiredAnswerRate * 0.3);
    
    return Math.min(confidence, 1);
  }
  
  private calculateRequiredAnswerRate(session: ConversationSession): number {
    const requiredQuestions = session.questions.filter(q => q.required);
    if (requiredQuestions.length === 0) return 1;
    
    const answeredRequired = requiredQuestions.filter(q => 
      session.answers.find(a => a.questionId === q.id)
    );
    
    return answeredRequired.length / requiredQuestions.length;
  }
  
  private calculateCompleteness(session: ConversationSession): number {
    const requirements = session.requirements;
    let completeness = 0;
    let weights = 0;
    
    // Check functional requirements
    if (requirements.functional.length > 0) {
      completeness += 0.3;
    }
    weights += 0.3;
    
    // Check non-functional requirements
    if (requirements.nonFunctional.length > 0) {
      completeness += 0.2;
    }
    weights += 0.2;
    
    // Check constraints
    if (requirements.constraints.length > 0) {
      completeness += 0.1;
    }
    weights += 0.1;
    
    // Check success criteria
    if (requirements.successCriteria.length > 0) {
      completeness += 0.1;
    }
    weights += 0.1;
    
    // Check user context
    if (requirements.userContext.targetUsers.length > 0) {
      completeness += 0.1;
    }
    weights += 0.1;
    
    // Check technical context
    if (requirements.technicalContext.stack && requirements.technicalContext.stack.length > 0) {
      completeness += 0.1;
    }
    weights += 0.1;
    
    // Check business context
    if (requirements.businessContext.objectives && requirements.businessContext.objectives.length > 0) {
      completeness += 0.1;
    }
    weights += 0.1;
    
    return weights > 0 ? completeness / weights : 0;
  }
  
  private buildClarifiedPrompt(session: ConversationSession): string {
    const parts: string[] = [session.originalPrompt];
    
    // Add clarifications from answers
    session.questions.forEach(question => {
      const answer = session.answers.find(a => a.questionId === question.id);
      if (answer) {
        parts.push(`\n${question.text}: ${answer.value}`);
      }
    });
    
    // Add requirements summary
    const requirements = session.requirements;
    
    if (requirements.functional.length > 0) {
      parts.push('\nFunctional Requirements:');
      requirements.functional.forEach(req => {
        parts.push(`- ${req.title}: ${req.description}`);
      });
    }
    
    if (requirements.nonFunctional.length > 0) {
      parts.push('\nNon-Functional Requirements:');
      requirements.nonFunctional.forEach(req => {
        parts.push(`- ${req.requirement}: ${req.metric}`);
      });
    }
    
    if (requirements.constraints.length > 0) {
      parts.push('\nConstraints:');
      requirements.constraints.forEach(constraint => {
        parts.push(`- ${constraint.description}`);
      });
    }
    
    return parts.join('\n');
  }
  
  // Persistence methods
  
  private startAutoSave(): void {
    this.saveTimer = setInterval(() => {
      this.saveAllSessions().catch(console.error);
    }, this.config.saveInterval);
  }
  
  private async saveSession(session: ConversationSession): Promise<void> {
    if (!this.config.savePath) return;
    
    try {
      const filePath = path.join(this.config.savePath, `${session.id}.json`);
      await fs.mkdir(this.config.savePath, { recursive: true });
      await fs.writeFile(filePath, JSON.stringify(session, null, 2));
    } catch (error) {
      console.error(`Failed to save session ${session.id}:`, error);
    }
  }
  
  private async saveAllSessions(): Promise<void> {
    const activeSessions = this.getActiveSessions();
    await Promise.all(activeSessions.map(s => this.saveSession(s)));
  }
  
  private async loadSessions(): Promise<void> {
    if (!this.config.savePath) return;
    
    try {
      const files = await fs.readdir(this.config.savePath);
      const jsonFiles = files.filter(f => f.endsWith('.json'));
      
      for (const file of jsonFiles) {
        try {
          const filePath = path.join(this.config.savePath, file);
          const content = await fs.readFile(filePath, 'utf-8');
          const session = JSON.parse(content) as ConversationSession;
          
          // Convert date strings back to Date objects
          session.startTime = new Date(session.startTime);
          session.lastUpdateTime = new Date(session.lastUpdateTime);
          if (session.completionTime) {
            session.completionTime = new Date(session.completionTime);
          }
          if (session.expiresAt) {
            session.expiresAt = new Date(session.expiresAt);
          }
          
          // Check if session is still valid
          if (!session.expiresAt || session.expiresAt > new Date()) {
            this.sessions.set(session.id, session);
          }
        } catch (error) {
          console.error(`Failed to load session from ${file}:`, error);
        }
      }
    } catch (error) {
      console.error('Failed to load sessions:', error);
    }
  }
  
  /**
   * Cleanup
   */
  destroy(): void {
    if (this.saveTimer) {
      clearInterval(this.saveTimer);
    }
    
    // Save all sessions before destroying
    if (this.config.autoSave) {
      this.saveAllSessions().catch(console.error);
    }
    
    this.removeAllListeners();
    this.sessions.clear();
  }
}
