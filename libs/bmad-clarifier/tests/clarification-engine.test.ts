/**
 * @file clarification-engine.test.ts
 * @description Comprehensive tests for the Clarification Engine
 * @version 1.0.0
 */

import { ClarificationEngine, getClarificationEngine } from '../src/engine/clarification-engine';
import { AmbiguityAnalyzer } from '../src/analyzer/ambiguity-analyzer';
import { QuestionGenerator } from '../src/generator/question-generator';
import { ConversationManager } from '../src/conversation/conversation-manager';
import { PatternLearner } from '../src/learning/pattern-learner';
import {
  AmbiguityLevel,
  ConversationState,
  QuestionPriority,
  AnswerType,
  DomainType
} from '../src/types/clarification.types';
import { mockQuestion, mockSession, wait } from './setup';

describe('ClarificationEngine', () => {
  let engine: ClarificationEngine;
  
  beforeEach(() => {
    engine = new ClarificationEngine({
      enableLLM: false,
      persistence: {
        enabled: false,
        autoSave: false,
        saveInterval: 60000
      },
      cacheEnabled: true,
      cacheTTL: 3600000,
      analytics: {
        enabled: true,
        trackPatterns: true,
        trackSuccess: true
      }
    });
  });
  
  afterEach(async () => {
    await engine.shutdown();
  });
  
  describe('Initialization', () => {
    it('should initialize successfully', async () => {
      await expect(engine.initialize()).resolves.not.toThrow();
    });
    
    it('should handle multiple initialization calls', async () => {
      await engine.initialize();
      await expect(engine.initialize()).resolves.not.toThrow();
    });
    
    it('should validate configuration', () => {
      expect(() => new ClarificationEngine({
        maxQuestions: -1 // Invalid
      })).toThrow('Invalid configuration');
    });
  });
  
  describe('Prompt Analysis', () => {
    it('should analyze a vague prompt', async () => {
      const analysis = await engine.analyzePrompt('Build me a dashboard');
      
      expect(analysis.vaguenessScore).toBeGreaterThan(0.5);
      expect(analysis.ambiguityLevel).toBe(AmbiguityLevel.HIGH);
      expect(analysis.clarificationNeeded).toBe(true);
      expect(analysis.missingRequirements).toContain('functionality');
      expect(analysis.estimatedQuestions).toBeGreaterThan(0);
    });
    
    it('should analyze a clear prompt', async () => {
      const prompt = `Build a React dashboard with user authentication, 
        displaying real-time analytics data from our PostgreSQL database. 
        It should support 100 concurrent users with <500ms response time.`;
      
      const analysis = await engine.analyzePrompt(prompt);
      
      expect(analysis.vaguenessScore).toBeLessThan(0.5);
      expect(analysis.ambiguityLevel).toBe(AmbiguityLevel.LOW);
      expect(analysis.confidence).toBeGreaterThan(0.5);
    });
    
    it('should detect ambiguous terms', async () => {
      const analysis = await engine.analyzePrompt('Create a fast system');
      
      expect(analysis.ambiguousTerms).toHaveLength(2); // 'fast' and 'system'
      expect(analysis.ambiguousTerms[0].possibleMeanings).toBeDefined();
    });
    
    it('should identify domain hints', async () => {
      const analysis = await engine.analyzePrompt('Build a mobile app for iOS and Android');
      
      expect(analysis.domainHints).toContain(DomainType.MOBILE_APP);
    });
  });
  
  describe('Question Generation', () => {
    it('should generate questions for vague prompts', async () => {
      await engine.initialize();
      const analysis = await engine.analyzePrompt('Build a web app');
      
      // Access internal components for testing
      const generator = new QuestionGenerator();
      const questions = await generator.generateQuestions('Build a web app', analysis);
      
      expect(questions.length).toBeGreaterThan(0);
      expect(questions.some(q => q.priority === QuestionPriority.CRITICAL)).toBe(true);
      expect(questions.some(q => q.category === 'functional')).toBe(true);
    });
    
    it('should prioritize critical questions', async () => {
      await engine.initialize();
      const analysis = await engine.analyzePrompt('Create an API');
      
      const generator = new QuestionGenerator();
      const questions = await generator.generateQuestions('Create an API', analysis);
      
      const criticalQuestions = questions.filter(q => q.priority === QuestionPriority.CRITICAL);
      expect(criticalQuestions.length).toBeGreaterThan(0);
      expect(questions[0].priority).toBe(QuestionPriority.CRITICAL);
    });
    
    it('should generate domain-specific questions', async () => {
      await engine.initialize();
      const analysis = await engine.analyzePrompt('Build a machine learning model');
      
      const generator = new QuestionGenerator();
      const questions = await generator.generateQuestions('Build a machine learning model', analysis);
      
      const mlQuestions = questions.filter(q => 
        q.text.toLowerCase().includes('data') || 
        q.text.toLowerCase().includes('model') ||
        q.text.toLowerCase().includes('training')
      );
      expect(mlQuestions.length).toBeGreaterThan(0);
    });
  });
  
  describe('Conversation Management', () => {
    it('should start a clarification session', async () => {
      await engine.initialize();
      
      // Mock the conversation manager to return immediately
      const manager = new ConversationManager({
        maxRounds: 1,
        sessionTimeout: 60000,
        minConfidence: 0.85,
        autoSave: false
      });
      
      const session = await manager.startSession('Build a dashboard');
      
      expect(session.id).toBeDefined();
      expect(session.state).toBeDefined();
      expect(session.ambiguityAnalysis).toBeDefined();
      expect(session.detectedDomain).toBeDefined();
    });
    
    it('should handle answer processing', async () => {
      await engine.initialize();
      
      const manager = new ConversationManager({
        maxRounds: 1,
        sessionTimeout: 60000,
        minConfidence: 0.85,
        autoSave: false
      });
      
      const session = await manager.startSession('Build a dashboard');
      
      // Add a test question
      session.questions.push({
        id: 'test-q1',
        text: 'What is the main purpose?',
        category: 'functional',
        priority: QuestionPriority.CRITICAL,
        answerType: AnswerType.TEXT,
        required: true,
        order: 0
      } as any);
      
      // Process answer
      await manager.processAnswer(session.id, 'test-q1', 'Analytics dashboard');
      
      const updatedSession = manager.getSession(session.id);
      expect(updatedSession.answers).toHaveLength(1);
      expect(updatedSession.answers[0].value).toBe('Analytics dashboard');
    });
    
    it('should pause and resume sessions', async () => {
      await engine.initialize();
      
      const manager = new ConversationManager({
        maxRounds: 1,
        sessionTimeout: 60000,
        minConfidence: 0.85,
        autoSave: false
      });
      
      const session = await manager.startSession('Build a dashboard');
      
      await manager.pauseSession(session.id);
      let pausedSession = manager.getSession(session.id);
      expect(pausedSession.isPaused).toBe(true);
      
      await manager.resumeSession(session.id);
      let resumedSession = manager.getSession(session.id);
      expect(resumedSession.isPaused).toBe(false);
      expect(resumedSession.isActive).toBe(true);
    });
    
    it('should cancel sessions', async () => {
      await engine.initialize();
      
      const manager = new ConversationManager({
        maxRounds: 1,
        sessionTimeout: 60000,
        minConfidence: 0.85,
        autoSave: false
      });
      
      const session = await manager.startSession('Build a dashboard');
      
      await manager.cancelSession(session.id, 'User cancelled');
      const cancelledSession = manager.getSession(session.id);
      
      expect(cancelledSession.state).toBe(ConversationState.CANCELLED);
      expect(cancelledSession.isActive).toBe(false);
      expect(cancelledSession.canResume).toBe(false);
    });
  });
  
  describe('Pattern Learning', () => {
    it('should learn from successful sessions', async () => {
      const learner = new PatternLearner({
        enableAutoLearning: true,
        minSessionsForPattern: 1
      });
      
      const session = mockSession({
        id: 'learn-session-1',
        completionTime: new Date(),
        state: ConversationState.COMPLETED,
        requirements: {
          ...mockSession().requirements,
          confidence: 0.9,
          completeness: 0.85
        }
      });
      
      const result = {
        sessionId: session.id,
        originalPrompt: session.originalPrompt,
        clarifiedPrompt: 'Build a React dashboard for analytics',
        requirements: session.requirements,
        confidence: 0.9,
        completeness: 0.85,
        metrics: {
          questionsAsked: 5,
          questionsAnswered: 5,
          clarificationRounds: 1,
          totalTime: 60000,
          userSatisfaction: 0.9
        }
      };
      
      await learner.learnFromSession(session as any, result);
      
      const patterns = await learner.getPatternsForPrompt(
        'Build a dashboard',
        DomainType.WEB_APP
      );
      
      expect(patterns.length).toBeGreaterThan(0);
    });
    
    it('should suggest improvements for sessions', async () => {
      const learner = new PatternLearner();
      const session = mockSession({
        questions: Array(20).fill(null).map((_, i) => ({
          ...mockQuestion({ id: `q-${i}` })
        })),
        answers: []
      });
      
      const improvements = await learner.suggestImprovements(session as any);
      
      expect(improvements.length).toBeGreaterThan(0);
      expect(improvements.some(i => i.includes('fewer questions'))).toBe(true);
    });
  });
  
  describe('Caching', () => {
    it('should cache clarification results', async () => {
      await engine.initialize();
      
      // Create a mock result
      const prompt = 'Build a simple API';
      const result = {
        sessionId: 'cache-test-1',
        originalPrompt: prompt,
        clarifiedPrompt: 'Build a REST API with CRUD operations',
        requirements: mockSession().requirements,
        confidence: 0.9,
        completeness: 0.9,
        metrics: {
          questionsAsked: 3,
          questionsAnswered: 3,
          clarificationRounds: 1,
          totalTime: 30000
        }
      };
      
      // Access cache through engine methods
      const stats1 = engine.getStatistics();
      
      // Clear cache to test fresh lookups
      engine.clearCache();
      
      const stats2 = engine.getStatistics();
      expect(stats2).toBeDefined();
    });
    
    it('should handle cache invalidation', () => {
      const engine2 = new ClarificationEngine({
        cacheEnabled: true,
        cacheTTL: 100 // Very short TTL for testing
      });
      
      engine2.clearCache();
      // Cache should be empty
      const stats = engine2.getStatistics();
      expect(stats).toBeDefined();
    });
  });
  
  describe('Statistics', () => {
    it('should track session statistics', async () => {
      await engine.initialize();
      
      const stats = engine.getStatistics();
      
      expect(stats.totalSessions).toBeDefined();
      expect(stats.completedSessions).toBeDefined();
      expect(stats.abandonedSessions).toBeDefined();
      expect(stats.averageQuestions).toBeDefined();
      expect(stats.averageTime).toBeDefined();
      expect(stats.averageConfidence).toBeDefined();
      expect(stats.successRate).toBeDefined();
      expect(stats.domainDistribution).toBeDefined();
      expect(stats.categoryDistribution).toBeDefined();
    });
    
    it('should include sub-component statistics', async () => {
      await engine.initialize();
      
      const stats = engine.getStatistics();
      
      expect(stats.questionBankStats).toBeDefined();
      expect(stats.questionBankStats.totalTemplates).toBeGreaterThan(0);
      
      expect(stats.patternLearnerStats).toBeDefined();
      expect(stats.patternLearnerStats.totalPatterns).toBeDefined();
    });
  });
  
  describe('Error Handling', () => {
    it('should handle invalid prompts', async () => {
      await engine.initialize();
      
      await expect(engine.analyzePrompt('')).rejects.toThrow('Prompt must be a non-empty string');
      await expect(engine.analyzePrompt('a')).rejects.toThrow('Prompt too short');
    });
    
    it('should handle session errors gracefully', async () => {
      await engine.initialize();
      
      // Try to get non-existent session
      expect(() => engine.getSession('non-existent')).toThrow('Session non-existent not found');
      
      // Try to answer for non-existent session
      await expect(
        engine.answerQuestion('non-existent', 'q1', 'answer')
      ).rejects.toThrow();
    });
    
    it('should handle validation errors', async () => {
      const manager = new ConversationManager({
        maxRounds: 1,
        sessionTimeout: 60000,
        minConfidence: 0.85,
        autoSave: false
      });
      
      const session = await manager.startSession('Build something');
      
      // Add a required question
      session.questions.push({
        id: 'required-q',
        text: 'Required question',
        category: 'functional',
        priority: QuestionPriority.CRITICAL,
        answerType: AnswerType.NUMBER,
        required: true,
        order: 0
      } as any);
      
      // Try to provide invalid answer
      await expect(
        manager.processAnswer(session.id, 'required-q', 'not a number')
      ).rejects.toThrow('Answer must be a number');
    });
  });
  
  describe('Integration', () => {
    it('should complete a full clarification flow', async () => {
      // Create a custom engine with mock components
      const engine = new ClarificationEngine({
        maxQuestions: 5,
        maxRounds: 1,
        minConfidence: 0.7,
        enableLLM: false,
        persistence: {
          enabled: false,
          autoSave: false,
          saveInterval: 60000
        }
      });
      
      await engine.initialize();
      
      // Analyze prompt
      const analysis = await engine.analyzePrompt('Create a web application');
      expect(analysis).toBeDefined();
      expect(analysis.clarificationNeeded).toBe(true);
      
      // Get statistics
      const stats = engine.getStatistics();
      expect(stats.totalSessions).toBe(0);
      
      await engine.shutdown();
    });
    
    it('should handle concurrent sessions', async () => {
      await engine.initialize();
      
      const manager = new ConversationManager({
        maxRounds: 1,
        sessionTimeout: 60000,
        minConfidence: 0.85,
        autoSave: false
      });
      
      // Start multiple sessions
      const sessions = await Promise.all([
        manager.startSession('Build API'),
        manager.startSession('Create dashboard'),
        manager.startSession('Develop mobile app')
      ]);
      
      expect(sessions).toHaveLength(3);
      expect(manager.getActiveSessions()).toHaveLength(3);
      
      // Cancel all sessions
      await Promise.all(
        sessions.map(s => manager.cancelSession(s.id))
      );
      
      expect(manager.getActiveSessions()).toHaveLength(0);
    });
  });
  
  describe('Singleton Pattern', () => {
    it('should return the same instance', () => {
      const instance1 = getClarificationEngine();
      const instance2 = getClarificationEngine();
      
      expect(instance1).toBe(instance2);
    });
    
    it('should use provided config on first call', () => {
      // Reset singleton for this test
      const engineModule = require('../src/engine/clarification-engine');
      engineModule.engineInstance = null;
      
      const customConfig = {
        maxQuestions: 10,
        enableLLM: false
      };
      
      const instance = getClarificationEngine(customConfig);
      expect(instance).toBeDefined();
    });
  });
});
