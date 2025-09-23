/**
 * Pattern Matcher for Template Selection
 * @module @forge/bmad-templates/patterns
 * @version 1.0.0
 */

import { EventEmitter } from 'eventemitter3';
import * as natural from 'natural';
import { Matrix } from 'ml-matrix';
import {
  TemplatePattern,
  BMadTemplate,
  TemplateDomain
} from '../types';
import { createLogger } from '../utils/logger';

/**
 * Pattern matching configuration
 */
export interface PatternMatcherConfig {
  similarityThreshold?: number;
  maxPatterns?: number;
  enableML?: boolean;
  cacheResults?: boolean;
}

/**
 * Pattern match result
 */
export interface PatternMatchResult {
  pattern: TemplatePattern;
  score: number;
  confidence: number;
  features: Map<string, number>;
  reasoning: string[];
}

/**
 * Pattern feature vector
 */
interface FeatureVector {
  keywords: number[];
  structure: number[];
  complexity: number;
  domain: number[];
  intent: number[];
}

/**
 * Pattern matcher for template selection
 */
export class PatternMatcher extends EventEmitter {
  private config: Required<PatternMatcherConfig>;
  private logger: ReturnType<typeof createLogger>;
  private tokenizer: any;
  private tfidf: any;
  private patternFeatures: Map<TemplatePattern, FeatureVector>;
  private featureWeights: Map<string, number>;
  private cache: Map<string, PatternMatchResult>;

  constructor(config: PatternMatcherConfig = {}) {
    super();
    
    this.config = {
      similarityThreshold: config.similarityThreshold || 0.6,
      maxPatterns: config.maxPatterns || 5,
      enableML: config.enableML ?? true,
      cacheResults: config.cacheResults ?? true
    };
    
    this.logger = createLogger('PatternMatcher');
    this.tokenizer = new natural.WordTokenizer();
    this.tfidf = new natural.TfIdf();
    this.patternFeatures = new Map();
    this.featureWeights = new Map();
    this.cache = new Map();
    
    this.initializePatternFeatures();
    this.initializeFeatureWeights();
  }

  /**
   * Match pattern based on analysis
   */
  async matchPattern(
    pattern: TemplatePattern,
    analysis: any
  ): Promise<number> {
    const startTime = Date.now();
    
    try {
      // Extract features from analysis
      const features = this.extractFeatures(analysis);
      
      // Get pattern features
      const patternFeatures = this.patternFeatures.get(pattern);
      if (!patternFeatures) {
        this.logger.warn('Pattern features not found', { pattern });
        return 0;
      }
      
      // Calculate similarity
      const similarity = this.calculateSimilarity(features, patternFeatures);
      
      // Apply ML-based adjustments if enabled
      let score = similarity;
      if (this.config.enableML) {
        score = await this.applyMLAdjustments(score, pattern, analysis);
      }
      
      const duration = Date.now() - startTime;
      this.logger.debug('Pattern matched', {
        pattern,
        score,
        duration
      });
      
      return score;
      
    } catch (error) {
      this.logger.error('Error matching pattern', error as Error);
      return 0;
    }
  }

  /**
   * Find best matching patterns
   */
  async findBestPatterns(
    prompt: string,
    domain?: TemplateDomain
  ): Promise<PatternMatchResult[]> {
    const cacheKey = `${domain || 'any'}:${prompt}`;
    
    // Check cache
    if (this.config.cacheResults && this.cache.has(cacheKey)) {
      return [this.cache.get(cacheKey)!];
    }
    
    const analysis = await this.analyzePrompt(prompt);
    const results: PatternMatchResult[] = [];
    
    // Score each pattern
    for (const pattern of Object.values(TemplatePattern)) {
      const score = await this.matchPattern(pattern, analysis);
      
      if (score >= this.config.similarityThreshold) {
        const features = this.extractPatternFeatures(pattern, analysis);
        const confidence = this.calculateConfidence(score, features);
        const reasoning = this.generateReasoning(pattern, features);
        
        results.push({
          pattern: pattern as TemplatePattern,
          score,
          confidence,
          features,
          reasoning
        });
      }
    }
    
    // Sort by score
    results.sort((a, b) => b.score - a.score);
    
    // Limit results
    const topResults = results.slice(0, this.config.maxPatterns);
    
    // Cache best result
    if (this.config.cacheResults && topResults.length > 0) {
      this.cache.set(cacheKey, topResults[0]);
    }
    
    return topResults;
  }

  /**
   * Match template to patterns
   */
  matchTemplatePattern(
    template: BMadTemplate,
    prompt: string
  ): number {
    // Simple keyword matching for template pattern
    const promptLower = prompt.toLowerCase();
    let score = 0;
    
    // Check pattern-specific keywords
    const patternKeywords = this.getPatternKeywords(template.pattern);
    for (const keyword of patternKeywords) {
      if (promptLower.includes(keyword)) {
        score += 0.2;
      }
    }
    
    // Check domain alignment
    const domainKeywords = this.getDomainKeywords(template.domain);
    for (const keyword of domainKeywords) {
      if (promptLower.includes(keyword)) {
        score += 0.15;
      }
    }
    
    // Check template-specific tags
    for (const tag of template.tags) {
      if (promptLower.includes(tag.toLowerCase())) {
        score += 0.1;
      }
    }
    
    return Math.min(score, 1.0);
  }

  /**
   * Initialize pattern features
   */
  private initializePatternFeatures(): void {
    // MVC Pattern
    this.patternFeatures.set(TemplatePattern.MVC, {
      keywords: [1, 0.8, 0.6, 0.4, 0.2], // model, view, controller weights
      structure: [0.8, 0.7, 0.9], // separation, layers, components
      complexity: 0.6,
      domain: [0.9, 0.7, 0.5, 0.3], // web, mobile, desktop, api
      intent: [0.8, 0.6, 0.4] // crud, ui, business logic
    });
    
    // Microservices Pattern
    this.patternFeatures.set(TemplatePattern.MICROSERVICES, {
      keywords: [0.9, 0.8, 0.7, 0.6, 0.5],
      structure: [0.9, 0.8, 0.7],
      complexity: 0.8,
      domain: [0.5, 0.9, 0.7, 0.8],
      intent: [0.7, 0.8, 0.9]
    });
    
    // Serverless Pattern
    this.patternFeatures.set(TemplatePattern.SERVERLESS, {
      keywords: [0.9, 0.8, 0.6, 0.7, 0.5],
      structure: [0.7, 0.8, 0.6],
      complexity: 0.5,
      domain: [0.6, 0.9, 0.8, 0.7],
      intent: [0.8, 0.7, 0.6]
    });
    
    // Event-Driven Pattern
    this.patternFeatures.set(TemplatePattern.EVENT_DRIVEN, {
      keywords: [0.9, 0.8, 0.7, 0.6, 0.5],
      structure: [0.8, 0.9, 0.7],
      complexity: 0.7,
      domain: [0.6, 0.8, 0.9, 0.7],
      intent: [0.9, 0.8, 0.7]
    });
    
    // Pipeline Pattern
    this.patternFeatures.set(TemplatePattern.PIPELINE, {
      keywords: [0.8, 0.9, 0.7, 0.6, 0.5],
      structure: [0.9, 0.8, 0.7],
      complexity: 0.6,
      domain: [0.5, 0.7, 0.9, 0.8],
      intent: [0.8, 0.9, 0.7]
    });
    
    // Repository Pattern
    this.patternFeatures.set(TemplatePattern.REPOSITORY, {
      keywords: [0.7, 0.8, 0.9, 0.6, 0.5],
      structure: [0.8, 0.7, 0.9],
      complexity: 0.5,
      domain: [0.7, 0.8, 0.6, 0.9],
      intent: [0.9, 0.7, 0.6]
    });
    
    // Other patterns...
    this.initializeRemainingPatterns();
  }

  /**
   * Initialize remaining patterns
   */
  private initializeRemainingPatterns(): void {
    // Factory Pattern
    this.patternFeatures.set(TemplatePattern.FACTORY, {
      keywords: [0.8, 0.7, 0.9, 0.6, 0.5],
      structure: [0.7, 0.8, 0.9],
      complexity: 0.5,
      domain: [0.7, 0.8, 0.6, 0.7],
      intent: [0.9, 0.8, 0.6]
    });
    
    // Observer Pattern
    this.patternFeatures.set(TemplatePattern.OBSERVER, {
      keywords: [0.7, 0.8, 0.6, 0.9, 0.5],
      structure: [0.8, 0.7, 0.6],
      complexity: 0.6,
      domain: [0.6, 0.7, 0.8, 0.6],
      intent: [0.8, 0.9, 0.7]
    });
    
    // Strategy Pattern
    this.patternFeatures.set(TemplatePattern.STRATEGY, {
      keywords: [0.7, 0.6, 0.8, 0.7, 0.9],
      structure: [0.7, 0.8, 0.7],
      complexity: 0.6,
      domain: [0.7, 0.7, 0.7, 0.7],
      intent: [0.8, 0.7, 0.8]
    });
    
    // Chain of Responsibility
    this.patternFeatures.set(TemplatePattern.CHAIN_OF_RESPONSIBILITY, {
      keywords: [0.6, 0.7, 0.8, 0.9, 0.7],
      structure: [0.8, 0.9, 0.7],
      complexity: 0.7,
      domain: [0.6, 0.7, 0.8, 0.7],
      intent: [0.7, 0.8, 0.9]
    });
  }

  /**
   * Initialize feature weights
   */
  private initializeFeatureWeights(): void {
    this.featureWeights.set('keywords', 0.3);
    this.featureWeights.set('structure', 0.25);
    this.featureWeights.set('complexity', 0.15);
    this.featureWeights.set('domain', 0.2);
    this.featureWeights.set('intent', 0.1);
  }

  /**
   * Extract features from analysis
   */
  private extractFeatures(analysis: any): FeatureVector {
    return {
      keywords: this.extractKeywordFeatures(analysis),
      structure: this.extractStructureFeatures(analysis),
      complexity: this.extractComplexityFeature(analysis),
      domain: this.extractDomainFeatures(analysis),
      intent: this.extractIntentFeatures(analysis)
    };
  }

  /**
   * Extract keyword features
   */
  private extractKeywordFeatures(analysis: any): number[] {
    const keywords = analysis.keywords || [];
    const features = new Array(5).fill(0);
    
    // Map keywords to feature positions
    keywords.forEach((keyword: string, index: number) => {
      if (index < features.length) {
        features[index] = 1.0;
      }
    });
    
    return features;
  }

  /**
   * Extract structure features
   */
  private extractStructureFeatures(analysis: any): number[] {
    // Analyze structural hints in the prompt
    return [0.7, 0.6, 0.8]; // Placeholder values
  }

  /**
   * Extract complexity feature
   */
  private extractComplexityFeature(analysis: any): number {
    return analysis.complexity / 5.0; // Normalize to 0-1
  }

  /**
   * Extract domain features
   */
  private extractDomainFeatures(analysis: any): number[] {
    const domain = analysis.domain;
    const features = new Array(4).fill(0);
    
    // Map domain to feature position
    const domainMap: Record<string, number> = {
      'web-app': 0,
      'api-service': 1,
      'mobile-app': 2,
      'data-pipeline': 3
    };
    
    if (domain && domainMap[domain] !== undefined) {
      features[domainMap[domain]] = 1.0;
    }
    
    return features;
  }

  /**
   * Extract intent features
   */
  private extractIntentFeatures(analysis: any): number[] {
    const intent = analysis.intent;
    const features = new Array(3).fill(0);
    
    // Map intent to features
    const intentMap: Record<string, number> = {
      'create': 0,
      'fix': 1,
      'test': 2
    };
    
    if (intent && intentMap[intent] !== undefined) {
      features[intentMap[intent]] = 1.0;
    }
    
    return features;
  }

  /**
   * Calculate similarity between feature vectors
   */
  private calculateSimilarity(
    features1: FeatureVector,
    features2: FeatureVector
  ): number {
    let totalSimilarity = 0;
    let totalWeight = 0;
    
    // Keywords similarity
    const keywordSim = this.cosineSimilarity(
      features1.keywords,
      features2.keywords
    );
    totalSimilarity += keywordSim * (this.featureWeights.get('keywords') || 0);
    totalWeight += this.featureWeights.get('keywords') || 0;
    
    // Structure similarity
    const structureSim = this.cosineSimilarity(
      features1.structure,
      features2.structure
    );
    totalSimilarity += structureSim * (this.featureWeights.get('structure') || 0);
    totalWeight += this.featureWeights.get('structure') || 0;
    
    // Complexity similarity
    const complexitySim = 1 - Math.abs(features1.complexity - features2.complexity);
    totalSimilarity += complexitySim * (this.featureWeights.get('complexity') || 0);
    totalWeight += this.featureWeights.get('complexity') || 0;
    
    // Domain similarity
    const domainSim = this.cosineSimilarity(
      features1.domain,
      features2.domain
    );
    totalSimilarity += domainSim * (this.featureWeights.get('domain') || 0);
    totalWeight += this.featureWeights.get('domain') || 0;
    
    // Intent similarity
    const intentSim = this.cosineSimilarity(
      features1.intent,
      features2.intent
    );
    totalSimilarity += intentSim * (this.featureWeights.get('intent') || 0);
    totalWeight += this.featureWeights.get('intent') || 0;
    
    return totalWeight > 0 ? totalSimilarity / totalWeight : 0;
  }

  /**
   * Calculate cosine similarity
   */
  private cosineSimilarity(vec1: number[], vec2: number[]): number {
    if (vec1.length !== vec2.length) return 0;
    
    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;
    
    for (let i = 0; i < vec1.length; i++) {
      dotProduct += vec1[i] * vec2[i];
      norm1 += vec1[i] * vec1[i];
      norm2 += vec2[i] * vec2[i];
    }
    
    norm1 = Math.sqrt(norm1);
    norm2 = Math.sqrt(norm2);
    
    if (norm1 === 0 || norm2 === 0) return 0;
    
    return dotProduct / (norm1 * norm2);
  }

  /**
   * Apply ML-based adjustments
   */
  private async applyMLAdjustments(
    baseScore: number,
    pattern: TemplatePattern,
    analysis: any
  ): Promise<number> {
    // Placeholder for ML model predictions
    // In production, this would use a trained model
    
    // Simple heuristic adjustments for now
    let adjustedScore = baseScore;
    
    // Boost score for certain keyword combinations
    if (analysis.keywords?.includes('microservice') && 
        pattern === TemplatePattern.MICROSERVICES) {
      adjustedScore *= 1.2;
    }
    
    if (analysis.keywords?.includes('pipeline') && 
        pattern === TemplatePattern.PIPELINE) {
      adjustedScore *= 1.2;
    }
    
    return Math.min(adjustedScore, 1.0);
  }

  /**
   * Get pattern keywords
   */
  private getPatternKeywords(pattern: TemplatePattern): string[] {
    const keywordMap: Record<TemplatePattern, string[]> = {
      [TemplatePattern.MVC]: ['mvc', 'model', 'view', 'controller'],
      [TemplatePattern.MICROSERVICES]: ['microservice', 'service', 'api', 'distributed'],
      [TemplatePattern.SERVERLESS]: ['serverless', 'lambda', 'function', 'faas'],
      [TemplatePattern.EVENT_DRIVEN]: ['event', 'message', 'queue', 'async'],
      [TemplatePattern.PIPELINE]: ['pipeline', 'etl', 'flow', 'process'],
      [TemplatePattern.REPOSITORY]: ['repository', 'storage', 'data', 'persistence'],
      [TemplatePattern.FACTORY]: ['factory', 'create', 'instantiate', 'generate'],
      [TemplatePattern.OBSERVER]: ['observer', 'subscribe', 'notify', 'watch'],
      [TemplatePattern.STRATEGY]: ['strategy', 'algorithm', 'policy', 'behavior'],
      [TemplatePattern.CHAIN_OF_RESPONSIBILITY]: ['chain', 'handler', 'middleware', 'filter']
    };
    
    return keywordMap[pattern] || [];
  }

  /**
   * Get domain keywords
   */
  private getDomainKeywords(domain: TemplateDomain): string[] {
    const keywordMap: Record<TemplateDomain, string[]> = {
      [TemplateDomain.WEB_APP]: ['web', 'frontend', 'ui', 'browser'],
      [TemplateDomain.API_SERVICE]: ['api', 'backend', 'service', 'rest'],
      [TemplateDomain.MOBILE_APP]: ['mobile', 'ios', 'android', 'app'],
      [TemplateDomain.DATA_PIPELINE]: ['data', 'etl', 'pipeline', 'processing'],
      [TemplateDomain.ML_MODEL]: ['ml', 'machine learning', 'model', 'ai'],
      [TemplateDomain.INFRASTRUCTURE]: ['infrastructure', 'deploy', 'cloud', 'devops'],
      [TemplateDomain.SECURITY]: ['security', 'auth', 'encryption', 'compliance'],
      [TemplateDomain.TESTING]: ['test', 'qa', 'validation', 'quality'],
      [TemplateDomain.DOCUMENTATION]: ['docs', 'documentation', 'guide', 'manual'],
      [TemplateDomain.MONITORING]: ['monitor', 'observability', 'metrics', 'logging']
    };
    
    return keywordMap[domain] || [];
  }

  /**
   * Analyze prompt for pattern matching
   */
  private async analyzePrompt(prompt: string): Promise<any> {
    const tokens = this.tokenizer.tokenize(prompt.toLowerCase());
    const stems = tokens.map((token: string) => natural.PorterStemmer.stem(token));
    
    return {
      tokens,
      stems,
      keywords: this.extractKeywords(tokens),
      complexity: this.estimateComplexity(prompt),
      originalPrompt: prompt
    };
  }

  /**
   * Extract keywords from tokens
   */
  private extractKeywords(tokens: string[]): string[] {
    const stopWords = ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at'];
    return tokens.filter(t => !stopWords.includes(t) && t.length > 2);
  }

  /**
   * Estimate complexity from prompt
   */
  private estimateComplexity(prompt: string): number {
    const wordCount = prompt.split(' ').length;
    let complexity = 1;
    
    if (wordCount > 20) complexity++;
    if (wordCount > 50) complexity++;
    if (prompt.includes('complex') || prompt.includes('advanced')) complexity++;
    if (prompt.includes('simple') || prompt.includes('basic')) complexity--;
    
    return Math.max(1, Math.min(complexity, 5));
  }

  /**
   * Extract pattern features
   */
  private extractPatternFeatures(
    pattern: TemplatePattern,
    analysis: any
  ): Map<string, number> {
    const features = new Map<string, number>();
    
    // Add relevant features
    features.set('keyword_match', 0.8);
    features.set('structure_match', 0.7);
    features.set('complexity_match', 0.6);
    
    return features;
  }

  /**
   * Calculate confidence
   */
  private calculateConfidence(
    score: number,
    features: Map<string, number>
  ): number {
    let confidence = score;
    
    // Adjust based on feature strengths
    let featureAvg = 0;
    features.forEach(value => featureAvg += value);
    featureAvg /= features.size;
    
    confidence = confidence * 0.7 + featureAvg * 0.3;
    
    return Math.min(confidence, 1.0);
  }

  /**
   * Generate reasoning for pattern match
   */
  private generateReasoning(
    pattern: TemplatePattern,
    features: Map<string, number>
  ): string[] {
    const reasons: string[] = [];
    
    if (features.get('keyword_match')! > 0.7) {
      reasons.push(`Strong keyword match for ${pattern} pattern`);
    }
    
    if (features.get('structure_match')! > 0.6) {
      reasons.push('Structural requirements align with pattern');
    }
    
    if (features.get('complexity_match')! > 0.5) {
      reasons.push('Complexity level appropriate for pattern');
    }
    
    return reasons;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
    this.logger.info('Pattern matcher cache cleared');
  }
}
