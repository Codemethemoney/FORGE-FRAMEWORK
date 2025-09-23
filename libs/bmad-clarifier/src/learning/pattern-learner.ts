/**
 * @file pattern-learner.ts
 * @description Learns from successful clarification patterns
 * @version 1.0.0
 * @license MIT
 */

import { v4 as uuidv4 } from 'uuid';
import { EventEmitter } from 'eventemitter3';
import * as fs from 'fs/promises';
import * as path from 'path';
import {
  LearningPattern,
  DomainType,
  ConversationSession,
  Question,
  Answer,
  ClarificationResult,
  QuestionCategory
} from '../types/clarification.types';
import { ClarificationEventType, LearningEventPayload } from '../types/events';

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
 * Default configuration
 */
const DEFAULT_CONFIG: PatternLearnerConfig = {
  minSessionsForPattern: 5,
  minSuccessRate: 0.7,
  maxPatternsPerDomain: 50,
  enableAutoLearning: true,
  persistencePath: './learned-patterns',
  learningRate: 0.1,
  decayRate: 0.05
};

/**
 * Session outcome for learning
 */
interface SessionOutcome {
  sessionId: string;
  domain: DomainType;
  promptPattern: string;
  questionsUsed: string[];
  questionsAnswered: string[];
  confidence: number;
  success: boolean;
  timeToComplete: number;
  userSatisfaction?: number;
}

/**
 * Pattern similarity result
 */
interface PatternSimilarity {
  pattern: LearningPattern;
  similarity: number;
}

/**
 * Pattern Learner - Learns from successful clarification sessions
 */
export class PatternLearner extends EventEmitter {
  private config: PatternLearnerConfig;
  private patterns: Map<string, LearningPattern> = new Map();
  private sessionOutcomes: Map<string, SessionOutcome> = new Map();
  private domainPatternCounts: Map<DomainType, number> = new Map();
  
  constructor(config?: Partial<PatternLearnerConfig>) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
    
    // Initialize domain counts
    for (const domain of Object.values(DomainType)) {
      this.domainPatternCounts.set(domain as DomainType, 0);
    }
    
    // Load existing patterns
    if (this.config.persistencePath) {
      this.loadPatterns().catch(console.error);
    }
  }
  
  /**
   * Learn from a completed session
   */
  async learnFromSession(
    session: ConversationSession,
    result: ClarificationResult
  ): Promise<void> {
    if (!this.config.enableAutoLearning) return;
    
    // Create session outcome
    const outcome: SessionOutcome = {
      sessionId: session.id,
      domain: session.detectedDomain,
      promptPattern: this.extractPromptPattern(session.originalPrompt),
      questionsUsed: session.questions.map(q => q.id),
      questionsAnswered: session.answers.map(a => a.questionId),
      confidence: result.confidence,
      success: result.confidence >= this.config.minSuccessRate,
      timeToComplete: result.metrics.totalTime,
      userSatisfaction: result.metrics.userSatisfaction
    };
    
    this.sessionOutcomes.set(session.id, outcome);
    
    // Find or create pattern
    const existingPattern = this.findSimilarPattern(outcome);
    
    if (existingPattern) {
      await this.updatePattern(existingPattern, outcome);
    } else {
      await this.createPattern(outcome);
    }
    
    // Emit learning event
    this.emit(ClarificationEventType.PATTERN_LEARNED, {
      timestamp: new Date(),
      sessionId: session.id,
      pattern: outcome.promptPattern,
      domain: session.detectedDomain,
      success: outcome.success
    } as LearningEventPayload);
    
    // Cleanup old patterns
    await this.prunePatterns();
  }
  
  /**
   * Get patterns for a prompt
   */
  async getPatternsForPrompt(
    prompt: string,
    domain: DomainType
  ): Promise<LearningPattern[]> {
    const promptPattern = this.extractPromptPattern(prompt);
    const similarities: PatternSimilarity[] = [];
    
    // Calculate similarity with existing patterns
    this.patterns.forEach(pattern => {
      if (pattern.domain === domain || domain === DomainType.GENERAL) {
        const similarity = this.calculatePatternSimilarity(
          promptPattern,
          pattern.promptPattern
        );
        
        if (similarity > 0.6) {
          similarities.push({ pattern, similarity });
        }
      }
    });
    
    // Sort by similarity and success rate
    similarities.sort((a, b) => {
      const scoreA = a.similarity * a.pattern.successRate;
      const scoreB = b.similarity * b.pattern.successRate;
      return scoreB - scoreA;
    });
    
    // Apply pattern if found
    const topPatterns = similarities.slice(0, 3).map(s => s.pattern);
    
    if (topPatterns.length > 0) {
      this.emit(ClarificationEventType.PATTERN_APPLIED, {
        timestamp: new Date(),
        pattern: topPatterns[0].promptPattern,
        domain,
        success: true
      } as LearningEventPayload);
    }
    
    return topPatterns;
  }
  
  /**
   * Get successful question sequences
   */
  async getSuccessfulQuestionSequences(
    domain: DomainType
  ): Promise<Array<{ questions: string[]; successRate: number }>> {
    const sequences: Map<string, { count: number; successes: number }> = new Map();
    
    // Analyze outcomes for the domain
    this.sessionOutcomes.forEach(outcome => {
      if (outcome.domain === domain && outcome.success) {
        const sequenceKey = outcome.questionsAnswered.slice(0, 5).join(',');
        const existing = sequences.get(sequenceKey) || { count: 0, successes: 0 };
        existing.count++;
        if (outcome.success) existing.successes++;
        sequences.set(sequenceKey, existing);
      }
    });
    
    // Convert to array and calculate success rates
    const results = Array.from(sequences.entries())
      .map(([questions, stats]) => ({
        questions: questions.split(','),
        successRate: stats.successes / stats.count
      }))
      .filter(seq => seq.successRate >= this.config.minSuccessRate)
      .sort((a, b) => b.successRate - a.successRate);
    
    return results;
  }
  
  /**
   * Suggest improvements
   */
  async suggestImprovements(
    session: ConversationSession
  ): Promise<string[]> {
    const improvements: string[] = [];
    const domain = session.detectedDomain;
    
    // Analyze question answer rates
    const answerRate = session.answers.length / session.questions.length;
    if (answerRate < 0.5) {
      improvements.push('Consider asking fewer questions or making them more relevant');
    }
    
    // Check for successful patterns
    const successfulPatterns = Array.from(this.patterns.values())
      .filter(p => p.domain === domain && p.successRate > 0.8);
    
    if (successfulPatterns.length > 0) {
      const avgQuestions = successfulPatterns.reduce(
        (sum, p) => sum + p.averageQuestionsNeeded, 0
      ) / successfulPatterns.length;
      
      if (session.questions.length > avgQuestions * 1.5) {
        improvements.push(`Successful sessions typically need only ${Math.round(avgQuestions)} questions`);
      }
    }
    
    // Analyze question categories
    const categoryDistribution = this.analyzeQuestionCategories(session.questions);
    const missingCategories = this.identifyMissingCategories(categoryDistribution, domain);
    
    if (missingCategories.length > 0) {
      improvements.push(`Consider adding questions about: ${missingCategories.join(', ')}`);
    }
    
    // Check question priority distribution
    const criticalQuestions = session.questions.filter(q => q.priority === 'critical').length;
    if (criticalQuestions === 0) {
      improvements.push('Include at least one critical priority question');
    }
    
    // Emit improvement suggestion
    if (improvements.length > 0) {
      this.emit(ClarificationEventType.IMPROVEMENT_SUGGESTED, {
        timestamp: new Date(),
        sessionId: session.id,
        improvement: improvements[0]
      } as LearningEventPayload);
    }
    
    return improvements;
  }
  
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
  } {
    const patterns = Array.from(this.patterns.values());
    
    const totalPatterns = patterns.length;
    const totalSessionsAnalyzed = this.sessionOutcomes.size;
    
    const patternsPerDomain = new Map<DomainType, number>();
    patterns.forEach(p => {
      const count = patternsPerDomain.get(p.domain) || 0;
      patternsPerDomain.set(p.domain, count + 1);
    });
    
    const averageSuccessRate = patterns.length > 0
      ? patterns.reduce((sum, p) => sum + p.successRate, 0) / patterns.length
      : 0;
    
    const bestPatterns = [...patterns]
      .filter(p => p.useCount > this.config.minSessionsForPattern)
      .sort((a, b) => b.successRate - a.successRate)
      .slice(0, 5);
    
    const worstPatterns = [...patterns]
      .filter(p => p.useCount > this.config.minSessionsForPattern)
      .sort((a, b) => a.successRate - b.successRate)
      .slice(0, 5);
    
    return {
      totalPatterns,
      patternsPerDomain,
      averageSuccessRate,
      totalSessionsAnalyzed,
      bestPatterns,
      worstPatterns
    };
  }
  
  // Private methods
  
  private extractPromptPattern(prompt: string): string {
    // Extract pattern from prompt (simplified - could use NLP)
    const words = prompt.toLowerCase().split(/\s+/);
    
    // Remove common words
    const stopWords = new Set([
      'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been',
      'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
      'could', 'should', 'may', 'might', 'must', 'can', 'need', 'want'
    ]);
    
    const significantWords = words
      .filter(w => !stopWords.has(w) && w.length > 2)
      .slice(0, 10); // Take first 10 significant words
    
    // Create pattern
    return significantWords.join(' ');
  }
  
  private findSimilarPattern(outcome: SessionOutcome): LearningPattern | undefined {
    let bestMatch: LearningPattern | undefined;
    let bestSimilarity = 0;
    
    this.patterns.forEach(pattern => {
      if (pattern.domain === outcome.domain) {
        const similarity = this.calculatePatternSimilarity(
          outcome.promptPattern,
          pattern.promptPattern
        );
        
        if (similarity > 0.7 && similarity > bestSimilarity) {
          bestMatch = pattern;
          bestSimilarity = similarity;
        }
      }
    });
    
    return bestMatch;
  }
  
  private calculatePatternSimilarity(pattern1: string, pattern2: string): number {
    const words1 = new Set(pattern1.split(' '));
    const words2 = new Set(pattern2.split(' '));
    
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    
    // Jaccard similarity
    return union.size > 0 ? intersection.size / union.size : 0;
  }
  
  private async updatePattern(
    pattern: LearningPattern,
    outcome: SessionOutcome
  ): Promise<void> {
    pattern.useCount++;
    pattern.lastUsed = new Date();
    
    // Update success rate with exponential moving average
    const alpha = this.config.learningRate;
    const successValue = outcome.success ? 1 : 0;
    pattern.successRate = (1 - alpha) * pattern.successRate + alpha * successValue;
    
    // Update average questions needed
    pattern.averageQuestionsNeeded = 
      (pattern.averageQuestionsNeeded * (pattern.useCount - 1) + outcome.questionsAnswered.length) / 
      pattern.useCount;
    
    // Update successful questions list
    if (outcome.success) {
      // Merge successful questions, keeping most frequently used
      const questionFrequency = new Map<string, number>();
      
      [...pattern.successfulQuestions, ...outcome.questionsAnswered].forEach(q => {
        questionFrequency.set(q, (questionFrequency.get(q) || 0) + 1);
      });
      
      pattern.successfulQuestions = Array.from(questionFrequency.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([q]) => q);
    }
    
    // Save pattern
    if (this.config.persistencePath) {
      await this.savePattern(pattern);
    }
  }
  
  private async createPattern(outcome: SessionOutcome): Promise<void> {
    const domainCount = this.domainPatternCounts.get(outcome.domain) || 0;
    
    // Check if we've reached max patterns for domain
    if (domainCount >= this.config.maxPatternsPerDomain) {
      // Replace worst performing pattern
      const worstPattern = this.findWorstPattern(outcome.domain);
      if (worstPattern && worstPattern.successRate < outcome.confidence) {
        this.patterns.delete(worstPattern.id);
        this.domainPatternCounts.set(outcome.domain, domainCount - 1);
      } else {
        return; // Don't create new pattern
      }
    }
    
    const pattern: LearningPattern = {
      id: uuidv4(),
      domain: outcome.domain,
      promptPattern: outcome.promptPattern,
      successfulQuestions: outcome.questionsAnswered,
      averageQuestionsNeeded: outcome.questionsAnswered.length,
      successRate: outcome.success ? 1 : 0,
      lastUsed: new Date(),
      useCount: 1
    };
    
    this.patterns.set(pattern.id, pattern);
    this.domainPatternCounts.set(
      outcome.domain,
      (this.domainPatternCounts.get(outcome.domain) || 0) + 1
    );
    
    // Save pattern
    if (this.config.persistencePath) {
      await this.savePattern(pattern);
    }
  }
  
  private findWorstPattern(domain: DomainType): LearningPattern | undefined {
    let worstPattern: LearningPattern | undefined;
    let worstScore = Infinity;
    
    this.patterns.forEach(pattern => {
      if (pattern.domain === domain) {
        const score = pattern.successRate * Math.log(pattern.useCount + 1);
        if (score < worstScore) {
          worstPattern = pattern;
          worstScore = score;
        }
      }
    });
    
    return worstPattern;
  }
  
  private async prunePatterns(): Promise<void> {
    const patternsToDelete: string[] = [];
    const now = Date.now();
    const maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
    
    this.patterns.forEach(pattern => {
      // Remove old, unsuccessful patterns
      if (pattern.successRate < this.config.minSuccessRate && 
          pattern.useCount > this.config.minSessionsForPattern) {
        patternsToDelete.push(pattern.id);
      }
      
      // Remove unused patterns
      if (now - pattern.lastUsed.getTime() > maxAge && pattern.useCount < 5) {
        patternsToDelete.push(pattern.id);
      }
      
      // Apply decay to old patterns
      if (now - pattern.lastUsed.getTime() > 7 * 24 * 60 * 60 * 1000) {
        pattern.successRate = Math.max(0, pattern.successRate - this.config.decayRate);
      }
    });
    
    // Delete patterns
    for (const id of patternsToDelete) {
      const pattern = this.patterns.get(id);
      if (pattern) {
        this.patterns.delete(id);
        const count = this.domainPatternCounts.get(pattern.domain) || 0;
        this.domainPatternCounts.set(pattern.domain, Math.max(0, count - 1));
        
        if (this.config.persistencePath) {
          await this.deletePattern(id);
        }
      }
    }
  }
  
  private analyzeQuestionCategories(
    questions: Question[]
  ): Map<QuestionCategory, number> {
    const distribution = new Map<QuestionCategory, number>();
    
    questions.forEach(q => {
      const count = distribution.get(q.category) || 0;
      distribution.set(q.category, count + 1);
    });
    
    return distribution;
  }
  
  private identifyMissingCategories(
    distribution: Map<QuestionCategory, number>,
    domain: DomainType
  ): string[] {
    const missing: string[] = [];
    
    // Define required categories per domain
    const requiredCategories: Partial<Record<DomainType, QuestionCategory[]>> = {
      [DomainType.WEB_APP]: [
        QuestionCategory.FUNCTIONAL,
        QuestionCategory.UI_UX,
        QuestionCategory.USER_CONTEXT
      ],
      [DomainType.API_SERVICE]: [
        QuestionCategory.FUNCTIONAL,
        QuestionCategory.INTEGRATION,
        QuestionCategory.SCALE_PERFORMANCE
      ],
      [DomainType.DATA_PIPELINE]: [
        QuestionCategory.DATA_FLOW,
        QuestionCategory.SCALE_PERFORMANCE,
        QuestionCategory.INTEGRATION
      ]
    };
    
    const required = requiredCategories[domain] || [
      QuestionCategory.FUNCTIONAL,
      QuestionCategory.USER_CONTEXT
    ];
    
    required.forEach(category => {
      if (!distribution.has(category)) {
        missing.push(category);
      }
    });
    
    return missing;
  }
  
  // Persistence methods
  
  private async loadPatterns(): Promise<void> {
    if (!this.config.persistencePath) return;
    
    try {
      const files = await fs.readdir(this.config.persistencePath);
      
      for (const file of files) {
        if (file.endsWith('.json')) {
          const filePath = path.join(this.config.persistencePath, file);
          const content = await fs.readFile(filePath, 'utf-8');
          const pattern = JSON.parse(content) as LearningPattern;
          pattern.lastUsed = new Date(pattern.lastUsed);
          
          this.patterns.set(pattern.id, pattern);
          
          const count = this.domainPatternCounts.get(pattern.domain) || 0;
          this.domainPatternCounts.set(pattern.domain, count + 1);
        }
      }
    } catch (error) {
      console.error('Failed to load patterns:', error);
    }
  }
  
  private async savePattern(pattern: LearningPattern): Promise<void> {
    if (!this.config.persistencePath) return;
    
    try {
      await fs.mkdir(this.config.persistencePath, { recursive: true });
      const filePath = path.join(this.config.persistencePath, `${pattern.id}.json`);
      await fs.writeFile(filePath, JSON.stringify(pattern, null, 2));
    } catch (error) {
      console.error(`Failed to save pattern ${pattern.id}:`, error);
    }
  }
  
  private async deletePattern(patternId: string): Promise<void> {
    if (!this.config.persistencePath) return;
    
    try {
      const filePath = path.join(this.config.persistencePath, `${patternId}.json`);
      await fs.unlink(filePath);
    } catch (error) {
      console.error(`Failed to delete pattern ${patternId}:`, error);
    }
  }
}
