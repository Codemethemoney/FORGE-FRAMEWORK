/**
 * @file ambiguity-analyzer.ts
 * @description Analyzes prompts to detect ambiguity, missing requirements, and vague terms
 * @version 1.0.0
 * @license MIT
 */

import * as natural from 'natural';
import * as sentiment from 'sentiment';
import nlp from 'compromise';
import { EventEmitter } from 'eventemitter3';
import {
  AmbiguityAnalysis,
  AmbiguityLevel,
  AmbiguousTerm,
  Assumption,
  RequirementType,
  DomainType,
  ComplexityLevel
} from '../types/clarification.types';
import { ClarificationEventType, AnalysisEventPayload } from '../types/events';
import { InvalidPromptError } from '../types/errors';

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
 * Default configuration
 */
const DEFAULT_CONFIG: AmbiguityAnalyzerConfig = {
  minPromptLength: 3,
  maxPromptLength: 10000,
  ambiguityThresholds: {
    clear: 0.2,
    low: 0.4,
    medium: 0.6,
    high: 0.8
  },
  enableNLP: true,
  enableSentiment: true
};

/**
 * Ambiguity Analyzer - Detects vagueness and missing requirements
 */
export class AmbiguityAnalyzer extends EventEmitter {
  private config: AmbiguityAnalyzerConfig;
  private tokenizer: natural.WordTokenizer;
  private sentimentAnalyzer: any;
  private tfidf: natural.TfIdf;
  
  // Common ambiguous terms database
  private readonly ambiguousTerms = new Map<string, string[]>([
    ['dashboard', ['analytics dashboard', 'admin dashboard', 'user dashboard', 'monitoring dashboard']],
    ['app', ['web application', 'mobile app', 'desktop application', 'progressive web app']],
    ['fast', ['<100ms response', '<1s load time', 'real-time updates', 'high performance']],
    ['secure', ['encryption', 'authentication', 'authorization', 'data protection']],
    ['scalable', ['horizontal scaling', 'vertical scaling', 'auto-scaling', 'distributed']],
    ['modern', ['responsive design', 'SPA', 'microservices', 'cloud-native']],
    ['simple', ['minimal UI', 'easy to use', 'basic features', 'straightforward']],
    ['integrate', ['API integration', 'database sync', 'third-party services', 'data import/export']],
    ['manage', ['CRUD operations', 'workflow management', 'resource allocation', 'administration']],
    ['system', ['software system', 'distributed system', 'management system', 'information system']]
  ]);
  
  // Domain indicators
  private readonly domainIndicators = new Map<DomainType, string[]>([
    [DomainType.WEB_APP, ['website', 'web app', 'browser', 'responsive', 'frontend', 'backend']],
    [DomainType.MOBILE_APP, ['mobile', 'ios', 'android', 'app store', 'native', 'react native']],
    [DomainType.API_SERVICE, ['api', 'rest', 'graphql', 'endpoint', 'microservice', 'webhook']],
    [DomainType.DATA_PIPELINE, ['etl', 'pipeline', 'data flow', 'transformation', 'ingestion', 'batch']],
    [DomainType.ML_MODEL, ['machine learning', 'ml', 'ai', 'model', 'training', 'prediction']],
    [DomainType.BLOCKCHAIN, ['blockchain', 'smart contract', 'dapp', 'crypto', 'web3', 'defi']],
    [DomainType.IOT_SYSTEM, ['iot', 'sensor', 'mqtt', 'embedded', 'device', 'telemetry']],
    [DomainType.GAME_DEV, ['game', 'unity', 'unreal', 'gameplay', 'multiplayer', '3d']],
    [DomainType.CLOUD_INFRA, ['aws', 'azure', 'gcp', 'kubernetes', 'docker', 'terraform']],
    [DomainType.DEVOPS, ['ci/cd', 'deployment', 'monitoring', 'automation', 'infrastructure']],
    [DomainType.ANALYTICS, ['analytics', 'metrics', 'reporting', 'visualization', 'insights']]
  ]);
  
  constructor(config?: Partial<AmbiguityAnalyzerConfig>) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.tokenizer = new natural.WordTokenizer();
    this.sentimentAnalyzer = new sentiment();
    this.tfidf = new natural.TfIdf();
  }
  
  /**
   * Analyze a prompt for ambiguity
   */
  async analyze(prompt: string): Promise<AmbiguityAnalysis> {
    const startTime = Date.now();
    
    // Validate prompt
    this.validatePrompt(prompt);
    
    // Emit analysis started event
    this.emit(ClarificationEventType.ANALYSIS_STARTED, {
      timestamp: new Date(),
      prompt
    });
    
    // Perform analysis
    const metadata = this.extractMetadata(prompt);
    const ambiguousTerms = this.detectAmbiguousTerms(prompt);
    const missingRequirements = this.detectMissingRequirements(prompt, metadata);
    const assumptions = this.detectAssumptions(prompt);
    const domainHints = this.detectDomainHints(prompt);
    const complexity = this.estimateComplexity(prompt, metadata);
    
    // Calculate vagueness score
    const vaguenessScore = this.calculateVaguenessScore({
      ambiguousTerms,
      missingRequirements,
      assumptions,
      metadata
    });
    
    // Determine ambiguity level
    const ambiguityLevel = this.determineAmbiguityLevel(vaguenessScore);
    
    // Generate suggestions
    const suggestions = this.generateSuggestions({
      ambiguousTerms,
      missingRequirements,
      assumptions
    });
    
    // Calculate confidence
    const confidence = 1 - vaguenessScore;
    
    // Estimate questions needed
    const estimatedQuestions = this.estimateQuestionsNeeded({
      ambiguousTerms,
      missingRequirements,
      assumptions,
      vaguenessScore
    });
    
    const analysis: AmbiguityAnalysis = {
      vaguenessScore,
      ambiguityLevel,
      missingRequirements,
      ambiguousTerms,
      assumptions,
      clarificationNeeded: vaguenessScore > this.config.ambiguityThresholds.low,
      estimatedQuestions,
      confidence,
      suggestions,
      domainHints,
      complexity,
      metadata
    };
    
    // Emit analysis completed event
    const eventPayload: AnalysisEventPayload = {
      timestamp: new Date(),
      prompt,
      analysis,
      duration: Date.now() - startTime
    };
    this.emit(ClarificationEventType.ANALYSIS_COMPLETED, eventPayload);
    
    if (analysis.clarificationNeeded) {
      this.emit(ClarificationEventType.AMBIGUITY_DETECTED, eventPayload);
    }
    
    if (domainHints.length > 0) {
      this.emit(ClarificationEventType.DOMAIN_DETECTED, {
        ...eventPayload,
        metadata: { domains: domainHints }
      });
    }
    
    return analysis;
  }
  
  /**
   * Validate prompt
   */
  private validatePrompt(prompt: string): void {
    if (!prompt || typeof prompt !== 'string') {
      throw new InvalidPromptError('Prompt must be a non-empty string');
    }
    
    const trimmed = prompt.trim();
    
    if (trimmed.length < this.config.minPromptLength) {
      throw new InvalidPromptError(`Prompt too short (min: ${this.config.minPromptLength} chars)`);
    }
    
    if (trimmed.length > this.config.maxPromptLength) {
      throw new InvalidPromptError(`Prompt too long (max: ${this.config.maxPromptLength} chars)`);
    }
  }
  
  /**
   * Extract metadata from prompt
   */
  private extractMetadata(prompt: string): AmbiguityAnalysis['metadata'] {
    const doc = nlp(prompt);
    const tokens = this.tokenizer.tokenize(prompt);
    const sentimentResult = this.sentimentAnalyzer.analyze(prompt);
    
    // Extract technical terms
    const technicalTerms = this.extractTechnicalTerms(prompt);
    
    // Extract entities (people, places, organizations)
    const entities = this.extractEntities(doc);
    
    return {
      wordCount: tokens?.length || 0,
      sentenceCount: doc.sentences().length,
      technicalTerms,
      entities,
      sentiment: sentimentResult.score,
      language: 'en' // Could use language detection library
    };
  }
  
  /**
   * Extract technical terms
   */
  private extractTechnicalTerms(prompt: string): string[] {
    const technicalPatterns = [
      /\b(api|rest|graphql|sql|nosql|database|backend|frontend|ui|ux|css|html|javascript|typescript|react|angular|vue|node|python|java|aws|azure|gcp|docker|kubernetes|ci\/cd|devops|ml|ai|blockchain|iot)\b/gi
    ];
    
    const terms = new Set<string>();
    
    for (const pattern of technicalPatterns) {
      const matches = prompt.match(pattern);
      if (matches) {
        matches.forEach(term => terms.add(term.toLowerCase()));
      }
    }
    
    return Array.from(terms);
  }
  
  /**
   * Extract entities
   */
  private extractEntities(doc: any): string[] {
    const entities: string[] = [];
    
    // Extract people
    doc.people().forEach((person: any) => {
      entities.push(person.text());
    });
    
    // Extract places
    doc.places().forEach((place: any) => {
      entities.push(place.text());
    });
    
    // Extract organizations
    doc.organizations().forEach((org: any) => {
      entities.push(org.text());
    });
    
    return entities;
  }
  
  /**
   * Detect ambiguous terms
   */
  private detectAmbiguousTerms(prompt: string): AmbiguousTerm[] {
    const ambiguousTermsList: AmbiguousTerm[] = [];
    const lowerPrompt = prompt.toLowerCase();
    
    // Check for known ambiguous terms
    this.ambiguousTerms.forEach((meanings, term) => {
      const regex = new RegExp(`\\b${term}\\b`, 'gi');
      let match;
      
      while ((match = regex.exec(prompt)) !== null) {
        const contextStart = Math.max(0, match.index - 30);
        const contextEnd = Math.min(prompt.length, match.index + term.length + 30);
        const context = prompt.substring(contextStart, contextEnd);
        
        ambiguousTermsList.push({
          term: match[0],
          context,
          possibleMeanings: meanings,
          recommendedClarification: `What type of ${term} do you mean? ${meanings.slice(0, 3).join(', ')}?`,
          position: {
            start: match.index,
            end: match.index + term.length
          }
        });
      }
    });
    
    // Check for vague quantifiers
    const vagueQuantifiers = [
      'many', 'few', 'some', 'several', 'lots', 'various', 'numerous',
      'fast', 'slow', 'big', 'small', 'large', 'high', 'low'
    ];
    
    vagueQuantifiers.forEach(term => {
      const regex = new RegExp(`\\b${term}\\b`, 'gi');
      let match;
      
      while ((match = regex.exec(prompt)) !== null) {
        const contextStart = Math.max(0, match.index - 20);
        const contextEnd = Math.min(prompt.length, match.index + term.length + 20);
        const context = prompt.substring(contextStart, contextEnd);
        
        ambiguousTermsList.push({
          term: match[0],
          context,
          possibleMeanings: ['specific number', 'range', 'percentage'],
          recommendedClarification: `Can you specify a number or range for "${term}"?`,
          position: {
            start: match.index,
            end: match.index + term.length
          }
        });
      }
    });
    
    return ambiguousTermsList;
  }
  
  /**
   * Detect missing requirements
   */
  private detectMissingRequirements(
    prompt: string,
    metadata: AmbiguityAnalysis['metadata']
  ): RequirementType[] {
    const missing: RequirementType[] = [];
    const lowerPrompt = prompt.toLowerCase();
    
    // Check for functional requirements
    if (!lowerPrompt.includes('feature') && 
        !lowerPrompt.includes('function') &&
        !lowerPrompt.includes('capability') &&
        !lowerPrompt.includes('should') &&
        !lowerPrompt.includes('must')) {
      missing.push('functionality');
    }
    
    // Check for performance requirements
    if (!lowerPrompt.includes('performance') &&
        !lowerPrompt.includes('speed') &&
        !lowerPrompt.includes('latency') &&
        !lowerPrompt.includes('response time') &&
        !lowerPrompt.includes('throughput')) {
      missing.push('performance');
    }
    
    // Check for security requirements
    if (!lowerPrompt.includes('security') &&
        !lowerPrompt.includes('authentication') &&
        !lowerPrompt.includes('authorization') &&
        !lowerPrompt.includes('encrypt') &&
        !lowerPrompt.includes('secure')) {
      missing.push('security');
    }
    
    // Check for scalability requirements
    if (!lowerPrompt.includes('scale') &&
        !lowerPrompt.includes('users') &&
        !lowerPrompt.includes('concurrent') &&
        !lowerPrompt.includes('load')) {
      missing.push('scalability');
    }
    
    // Check for usability requirements
    if (!lowerPrompt.includes('user') &&
        !lowerPrompt.includes('ui') &&
        !lowerPrompt.includes('ux') &&
        !lowerPrompt.includes('interface') &&
        !lowerPrompt.includes('experience')) {
      missing.push('usability');
    }
    
    // Check for data requirements
    if (metadata.technicalTerms.length > 0 &&
        !lowerPrompt.includes('data') &&
        !lowerPrompt.includes('database') &&
        !lowerPrompt.includes('storage') &&
        !lowerPrompt.includes('model')) {
      missing.push('data_requirements');
    }
    
    // Check for integration requirements
    if (!lowerPrompt.includes('integrate') &&
        !lowerPrompt.includes('api') &&
        !lowerPrompt.includes('connect') &&
        !lowerPrompt.includes('third-party')) {
      missing.push('integration_points');
    }
    
    // Check for deployment requirements
    if (!lowerPrompt.includes('deploy') &&
        !lowerPrompt.includes('host') &&
        !lowerPrompt.includes('cloud') &&
        !lowerPrompt.includes('server') &&
        !lowerPrompt.includes('environment')) {
      missing.push('deployment');
    }
    
    return missing;
  }
  
  /**
   * Detect assumptions
   */
  private detectAssumptions(prompt: string): Assumption[] {
    const assumptions: Assumption[] = [];
    const lowerPrompt = prompt.toLowerCase();
    
    // Technology stack assumptions
    if (lowerPrompt.includes('web') && !lowerPrompt.includes('framework')) {
      assumptions.push({
        id: 'tech-stack-web',
        text: 'Assuming modern web technologies (React/Vue/Angular)',
        confidence: 0.7,
        impact: 'medium',
        requiresValidation: true,
        suggestedQuestion: 'What technology stack do you prefer?'
      });
    }
    
    // User base assumptions
    if ((lowerPrompt.includes('app') || lowerPrompt.includes('system')) &&
        !lowerPrompt.includes('user')) {
      assumptions.push({
        id: 'user-base',
        text: 'Assuming general public users',
        confidence: 0.5,
        impact: 'high',
        requiresValidation: true,
        suggestedQuestion: 'Who are the target users?'
      });
    }
    
    // Platform assumptions
    if (lowerPrompt.includes('mobile') && 
        !lowerPrompt.includes('ios') && 
        !lowerPrompt.includes('android')) {
      assumptions.push({
        id: 'mobile-platform',
        text: 'Assuming both iOS and Android platforms',
        confidence: 0.8,
        impact: 'high',
        requiresValidation: true,
        suggestedQuestion: 'Which mobile platforms do you need to support?'
      });
    }
    
    // Scale assumptions
    if (!lowerPrompt.includes('users') && 
        !lowerPrompt.includes('scale') &&
        !lowerPrompt.includes('traffic')) {
      assumptions.push({
        id: 'scale',
        text: 'Assuming moderate scale (100-1000 concurrent users)',
        confidence: 0.6,
        impact: 'medium',
        requiresValidation: true,
        suggestedQuestion: 'What is the expected user load?'
      });
    }
    
    // Timeline assumptions
    if (!lowerPrompt.includes('deadline') &&
        !lowerPrompt.includes('timeline') &&
        !lowerPrompt.includes('when') &&
        !lowerPrompt.includes('date')) {
      assumptions.push({
        id: 'timeline',
        text: 'Assuming flexible timeline',
        confidence: 0.5,
        impact: 'medium',
        requiresValidation: true,
        suggestedQuestion: 'What is your target timeline or deadline?'
      });
    }
    
    return assumptions;
  }
  
  /**
   * Detect domain hints
   */
  private detectDomainHints(prompt: string): DomainType[] {
    const domains: DomainType[] = [];
    const lowerPrompt = prompt.toLowerCase();
    
    this.domainIndicators.forEach((indicators, domain) => {
      const score = indicators.reduce((acc, indicator) => {
        return acc + (lowerPrompt.includes(indicator) ? 1 : 0);
      }, 0);
      
      if (score > 0) {
        domains.push(domain);
      }
    });
    
    // Sort by relevance (could be improved with scoring)
    return domains.length > 0 ? domains : [DomainType.GENERAL];
  }
  
  /**
   * Estimate complexity
   */
  private estimateComplexity(
    prompt: string,
    metadata: AmbiguityAnalysis['metadata']
  ): ComplexityLevel {
    let complexityScore = 0;
    
    // Word count factor
    if (metadata.wordCount > 100) complexityScore += 2;
    else if (metadata.wordCount > 50) complexityScore += 1;
    
    // Technical terms factor
    if (metadata.technicalTerms.length > 5) complexityScore += 2;
    else if (metadata.technicalTerms.length > 2) complexityScore += 1;
    
    // Integration mentions
    if (prompt.toLowerCase().includes('integrate')) complexityScore += 1;
    if (prompt.toLowerCase().includes('api')) complexityScore += 1;
    
    // Scale mentions
    if (prompt.toLowerCase().includes('scale')) complexityScore += 1;
    if (prompt.toLowerCase().includes('distributed')) complexityScore += 2;
    
    // Security mentions
    if (prompt.toLowerCase().includes('secure')) complexityScore += 1;
    if (prompt.toLowerCase().includes('encrypt')) complexityScore += 1;
    
    // Map score to complexity level
    if (complexityScore >= 7) return ComplexityLevel.VERY_COMPLEX;
    if (complexityScore >= 5) return ComplexityLevel.COMPLEX;
    if (complexityScore >= 3) return ComplexityLevel.MEDIUM;
    if (complexityScore >= 1) return ComplexityLevel.SIMPLE;
    return ComplexityLevel.TRIVIAL;
  }
  
  /**
   * Calculate vagueness score
   */
  private calculateVaguenessScore(factors: {
    ambiguousTerms: AmbiguousTerm[];
    missingRequirements: RequirementType[];
    assumptions: Assumption[];
    metadata: AmbiguityAnalysis['metadata'];
  }): number {
    let score = 0;
    const weights = {
      ambiguousTerms: 0.3,
      missingRequirements: 0.4,
      assumptions: 0.2,
      brevity: 0.1
    };
    
    // Ambiguous terms factor
    const ambiguityFactor = Math.min(factors.ambiguousTerms.length / 5, 1);
    score += ambiguityFactor * weights.ambiguousTerms;
    
    // Missing requirements factor
    const missingFactor = Math.min(factors.missingRequirements.length / 8, 1);
    score += missingFactor * weights.missingRequirements;
    
    // Assumptions factor
    const assumptionsFactor = Math.min(factors.assumptions.length / 5, 1);
    score += assumptionsFactor * weights.assumptions;
    
    // Brevity factor (very short prompts are usually vague)
    if (factors.metadata.wordCount < 10) {
      score += weights.brevity;
    } else if (factors.metadata.wordCount < 20) {
      score += weights.brevity * 0.5;
    }
    
    return Math.min(score, 1);
  }
  
  /**
   * Determine ambiguity level
   */
  private determineAmbiguityLevel(vaguenessScore: number): AmbiguityLevel {
    const thresholds = this.config.ambiguityThresholds;
    
    if (vaguenessScore < thresholds.clear) return AmbiguityLevel.CLEAR;
    if (vaguenessScore < thresholds.low) return AmbiguityLevel.LOW;
    if (vaguenessScore < thresholds.medium) return AmbiguityLevel.MEDIUM;
    if (vaguenessScore < thresholds.high) return AmbiguityLevel.HIGH;
    return AmbiguityLevel.VERY_HIGH;
  }
  
  /**
   * Generate suggestions
   */
  private generateSuggestions(factors: {
    ambiguousTerms: AmbiguousTerm[];
    missingRequirements: RequirementType[];
    assumptions: Assumption[];
  }): string[] {
    const suggestions: string[] = [];
    
    // Suggestions for ambiguous terms
    if (factors.ambiguousTerms.length > 0) {
      suggestions.push('Clarify the specific meaning of ambiguous terms');
      factors.ambiguousTerms.slice(0, 3).forEach(term => {
        suggestions.push(`Specify what you mean by "${term.term}"`);
      });
    }
    
    // Suggestions for missing requirements
    if (factors.missingRequirements.length > 0) {
      const requirementMessages = {
        functionality: 'Describe the specific features and capabilities needed',
        performance: 'Specify performance requirements (response time, throughput)',
        security: 'Define security and authentication requirements',
        scalability: 'Indicate expected user load and scaling needs',
        usability: 'Describe the target users and their experience level',
        data_requirements: 'Specify data models and storage requirements',
        integration_points: 'List any third-party services or APIs to integrate',
        deployment: 'Specify deployment environment and infrastructure'
      };
      
      factors.missingRequirements.slice(0, 3).forEach(req => {
        const message = requirementMessages[req as keyof typeof requirementMessages];
        if (message) suggestions.push(message);
      });
    }
    
    // Suggestions for assumptions
    factors.assumptions.forEach(assumption => {
      if (assumption.suggestedQuestion) {
        suggestions.push(assumption.suggestedQuestion);
      }
    });
    
    return suggestions;
  }
  
  /**
   * Estimate questions needed
   */
  private estimateQuestionsNeeded(factors: {
    ambiguousTerms: AmbiguousTerm[];
    missingRequirements: RequirementType[];
    assumptions: Assumption[];
    vaguenessScore: number;
  }): number {
    let questions = 0;
    
    // Questions for ambiguous terms (1 per term, max 5)
    questions += Math.min(factors.ambiguousTerms.length, 5);
    
    // Questions for missing requirements (2 per category, max 10)
    questions += Math.min(factors.missingRequirements.length * 2, 10);
    
    // Questions for assumptions (1 per assumption, max 5)
    questions += Math.min(factors.assumptions.filter(a => a.requiresValidation).length, 5);
    
    // Additional questions based on vagueness
    if (factors.vaguenessScore > 0.7) {
      questions += 5;
    } else if (factors.vaguenessScore > 0.5) {
      questions += 3;
    } else if (factors.vaguenessScore > 0.3) {
      questions += 2;
    }
    
    return Math.min(questions, 15); // Cap at 15 questions
  }
}
