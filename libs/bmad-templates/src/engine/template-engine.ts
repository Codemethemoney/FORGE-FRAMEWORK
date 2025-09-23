/**
 * B-Mad Template Engine
 * @module @forge/bmad-templates/engine
 * @version 1.0.0
 */

import { EventEmitter } from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';
import * as natural from 'natural';
import { LRUCache } from 'lru-cache';
import { Logger } from 'winston';
import {
  BMadTemplate,
  TemplateContext,
  TemplateInstantiationResult,
  TemplateSelectionCriteria,
  TemplateMatch,
  TemplateDomain,
  TemplatePattern,
  ExecutionPlan,
  ExecutionPhase,
  DependencyGraph,
  Resource,
  ParallelizationOpportunity,
  PerformanceMetrics
} from '../types';
import { BMadTask, TaskType, ComplexityLevel } from '@forge/bmad-core';
import { USAContract } from '@forge/usa-contracts';
import { TemplateRegistry } from './template-registry';
import { PatternMatcher } from '../patterns/pattern-matcher';
import { TemplateValidator } from '../validation/template-validator';
import { TemplateCache } from '../cache/template-cache';
import { createLogger } from '../utils/logger';

/**
 * Template engine configuration
 */
export interface TemplateEngineConfig {
  maxCacheSize?: number;
  cacheTTL?: number;
  enableLearning?: boolean;
  confidenceThreshold?: number;
  maxRetries?: number;
  timeout?: number;
  parallelizationEnabled?: boolean;
  logger?: Logger;
}

/**
 * Main template engine for B-Mad system
 */
export class TemplateEngine extends EventEmitter {
  private registry: TemplateRegistry;
  private patternMatcher: PatternMatcher;
  private validator: TemplateValidator;
  private cache: TemplateCache;
  private config: Required<TemplateEngineConfig>;
  private logger: Logger;
  private tokenizer: any; // NLP tokenizer
  private tfidf: any; // TF-IDF for similarity

  constructor(config: TemplateEngineConfig = {}) {
    super();
    
    this.config = {
      maxCacheSize: config.maxCacheSize || 1000,
      cacheTTL: config.cacheTTL || 3600000, // 1 hour
      enableLearning: config.enableLearning ?? true,
      confidenceThreshold: config.confidenceThreshold || 0.7,
      maxRetries: config.maxRetries || 3,
      timeout: config.timeout || 30000,
      parallelizationEnabled: config.parallelizationEnabled ?? true,
      logger: config.logger || createLogger('TemplateEngine')
    };
    
    this.logger = this.config.logger;
    this.registry = new TemplateRegistry();
    this.patternMatcher = new PatternMatcher();
    this.validator = new TemplateValidator();
    this.cache = new TemplateCache({
      maxSize: this.config.maxCacheSize,
      ttl: this.config.cacheTTL
    });
    
    // Initialize NLP components
    this.tokenizer = new natural.WordTokenizer();
    this.tfidf = new natural.TfIdf();
    
    this.initializeDefaultTemplates();
    this.setupEventHandlers();
  }

  /**
   * Select best matching template for a prompt
   */
  async selectTemplate(
    prompt: string,
    domain?: TemplateDomain,
    criteria?: TemplateSelectionCriteria
  ): Promise<TemplateMatch | null> {
    const startTime = Date.now();
    this.logger.info('Selecting template for prompt', { prompt, domain });
    
    try {
      // Check cache first
      const cacheKey = this.generateCacheKey(prompt, domain);
      const cached = this.cache.getMatch(cacheKey);
      if (cached) {
        this.logger.debug('Template match found in cache', { cacheKey });
        this.emit('template:cache-hit', { prompt, template: cached });
        return cached;
      }
      
      // Analyze prompt
      const analysis = await this.analyzePrompt(prompt);
      
      // Get candidate templates
      const candidates = await this.getCandidateTemplates(
        analysis,
        domain,
        criteria
      );
      
      if (candidates.length === 0) {
        this.logger.warn('No matching templates found', { prompt, domain });
        return null;
      }
      
      // Score and rank candidates
      const scored = await this.scoreCandidates(
        candidates,
        prompt,
        analysis
      );
      
      // Select best match
      const bestMatch = scored[0];
      
      if (bestMatch.confidence < this.config.confidenceThreshold) {
        this.logger.warn('Best match below confidence threshold', {
          match: bestMatch,
          threshold: this.config.confidenceThreshold
        });
      }
      
      // Cache the result
      this.cache.setMatch(cacheKey, bestMatch);
      
      // Record metrics
      const metrics: PerformanceMetrics = {
        executionTime: Date.now() - startTime,
        memoryUsage: process.memoryUsage().heapUsed,
        cpuUsage: process.cpuUsage().user,
        taskCount: 0,
        successRate: 1,
        errorCount: 0,
        retryCount: 0
      };
      
      this.emit('template:selected', {
        prompt,
        template: bestMatch.template,
        confidence: bestMatch.confidence,
        metrics
      });
      
      return bestMatch;
      
    } catch (error) {
      this.logger.error('Error selecting template', error as Error);
      this.emit('template:selection-error', { prompt, error });
      throw error;
    }
  }

  /**
   * Instantiate a template with context
   */
  async instantiateTemplate(
    template: BMadTemplate,
    context: TemplateContext
  ): Promise<TemplateInstantiationResult> {
    const startTime = Date.now();
    const executionId = uuidv4();
    
    this.logger.info('Instantiating template', {
      templateId: template.id,
      executionId
    });
    
    try {
      // Validate template
      const validationResult = await this.validator.validateTemplate(template);
      if (!validationResult.valid) {
        throw new Error(
          `Template validation failed: ${validationResult.errors[0]?.message}`
        );
      }
      
      // Process questions and gather requirements
      const requirements = await this.processQuestions(
        template.questions,
        context
      );
      
      // Generate task structure
      const task = await this.generateTask(
        template,
        context,
        requirements
      );
      
      // Generate contracts
      const contracts = await this.generateContracts(
        template,
        task,
        context
      );
      
      // Create validation checkpoints
      const validations = await this.createValidations(
        template,
        task
      );
      
      // Build execution plan
      const executionPlan = await this.buildExecutionPlan(
        template,
        task,
        contracts
      );
      
      // Calculate confidence
      const confidence = this.calculateConfidence(
        template,
        context,
        task,
        executionPlan
      );
      
      // Generate warnings and suggestions
      const warnings = this.generateWarnings(template, context);
      const suggestions = this.generateSuggestions(template, context);
      
      const result: TemplateInstantiationResult = {
        task,
        contracts,
        validations,
        executionPlan,
        confidence,
        warnings: warnings.length > 0 ? warnings : undefined,
        suggestions: suggestions.length > 0 ? suggestions : undefined
      };
      
      // Record metrics
      const metrics: PerformanceMetrics = {
        executionTime: Date.now() - startTime,
        memoryUsage: process.memoryUsage().heapUsed,
        cpuUsage: process.cpuUsage().user,
        taskCount: this.countTasks(task),
        successRate: 1,
        errorCount: 0,
        retryCount: 0
      };
      
      // Update template statistics
      await this.updateTemplateStats(template, metrics, confidence);
      
      // Store for learning if enabled
      if (this.config.enableLearning) {
        await this.storeLearningData(
          template,
          executionId,
          context,
          result,
          metrics
        );
      }
      
      this.emit('template:instantiated', {
        templateId: template.id,
        executionId,
        result,
        metrics
      });
      
      return result;
      
    } catch (error) {
      this.logger.error('Error instantiating template', error as Error);
      this.emit('template:instantiation-error', {
        templateId: template.id,
        executionId,
        error
      });
      throw error;
    }
  }

  /**
   * Apply template to prompt (combined selection and instantiation)
   */
  async applyTemplate(
    prompt: string,
    domain?: TemplateDomain
  ): Promise<TemplateInstantiationResult | null> {
    // Select best template
    const match = await this.selectTemplate(prompt, domain);
    if (!match) {
      this.logger.warn('No template found for prompt', { prompt, domain });
      return null;
    }
    
    // Create context from prompt
    const context = await this.createContext(prompt, domain, match.template);
    
    // Instantiate template
    return this.instantiateTemplate(match.template, context);
  }

  /**
   * Analyze prompt for template matching
   */
  private async analyzePrompt(prompt: string): Promise<any> {
    const tokens = this.tokenizer.tokenize(prompt.toLowerCase());
    const stems = tokens.map(token => natural.PorterStemmer.stem(token));
    
    // Extract entities and keywords
    const keywords = await this.extractKeywords(prompt);
    const entities = await this.extractEntities(prompt);
    
    // Detect intent and domain
    const intent = await this.detectIntent(prompt);
    const detectedDomain = await this.detectDomain(prompt);
    
    // Calculate complexity
    const complexity = this.estimateComplexity(prompt);
    
    return {
      tokens,
      stems,
      keywords,
      entities,
      intent,
      domain: detectedDomain,
      complexity,
      originalPrompt: prompt
    };
  }

  /**
   * Get candidate templates based on analysis
   */
  private async getCandidateTemplates(
    analysis: any,
    domain?: TemplateDomain,
    criteria?: TemplateSelectionCriteria
  ): Promise<BMadTemplate[]> {
    // Start with all templates
    let candidates = this.registry.getAllTemplates();
    
    // Filter by domain
    if (domain) {
      candidates = candidates.filter(t => t.domain === domain);
    } else if (analysis.domain) {
      candidates = candidates.filter(t => 
        t.domain === analysis.domain ||
        this.isDomainCompatible(t.domain, analysis.domain)
      );
    }
    
    // Apply selection criteria
    if (criteria) {
      candidates = this.applyCriteria(candidates, criteria);
    }
    
    // Filter by complexity
    candidates = candidates.filter(t =>
      this.isComplexityCompatible(t, analysis.complexity)
    );
    
    return candidates;
  }

  /**
   * Score and rank candidate templates
   */
  private async scoreCandidates(
    candidates: BMadTemplate[],
    prompt: string,
    analysis: any
  ): Promise<TemplateMatch[]> {
    const matches: TemplateMatch[] = [];
    
    for (const template of candidates) {
      const score = await this.scoreTemplate(template, prompt, analysis);
      const confidence = this.calculateMatchConfidence(
        template,
        score,
        analysis
      );
      const reasons = this.generateMatchReasons(
        template,
        score,
        analysis
      );
      
      matches.push({
        template,
        score,
        confidence,
        reasons
      });
    }
    
    // Sort by score (descending)
    matches.sort((a, b) => b.score - a.score);
    
    return matches;
  }

  /**
   * Score a single template
   */
  private async scoreTemplate(
    template: BMadTemplate,
    prompt: string,
    analysis: any
  ): Promise<number> {
    let score = 0;
    
    // Keyword matching (30%)
    const keywordScore = this.calculateKeywordScore(
      template,
      analysis.keywords
    );
    score += keywordScore * 0.3;
    
    // Domain relevance (25%)
    const domainScore = this.calculateDomainScore(
      template,
      analysis.domain
    );
    score += domainScore * 0.25;
    
    // Pattern matching (20%)
    const patternScore = await this.patternMatcher.matchPattern(
      template.pattern,
      analysis
    );
    score += patternScore * 0.2;
    
    // Historical performance (15%)
    const performanceScore = this.calculatePerformanceScore(template);
    score += performanceScore * 0.15;
    
    // Complexity match (10%)
    const complexityScore = this.calculateComplexityScore(
      template,
      analysis.complexity
    );
    score += complexityScore * 0.1;
    
    return score;
  }

  /**
   * Generate task from template
   */
  private async generateTask(
    template: BMadTemplate,
    context: TemplateContext,
    requirements: string[]
  ): Promise<BMadTask> {
    const taskId = uuidv4();
    
    const task: BMadTask = {
      id: taskId,
      level: 0,
      type: this.determineTaskType(template, context),
      name: this.generateTaskName(template, context),
      description: this.generateTaskDescription(template, context, requirements),
      complexity: this.calculateTaskComplexity(template, context),
      dependencies: [],
      children: [],
      metadata: {
        ...context.metadata,
        templateId: template.id,
        templateVersion: template.version
      },
      status: 'pending',
      confidence: context.confidence
    };
    
    // Apply decomposition strategy
    if (template.decompositionStrategy) {
      task.children = await this.applyDecomposition(
        task,
        template.decompositionStrategy,
        context
      );
    }
    
    return task;
  }

  /**
   * Generate contracts from template
   */
  private async generateContracts(
    template: BMadTemplate,
    task: BMadTask,
    context: TemplateContext
  ): Promise<USAContract[]> {
    const contracts: USAContract[] = [];
    
    for (const contractTemplate of template.contracts) {
      const contract = await this.instantiateContract(
        contractTemplate,
        task,
        context
      );
      contracts.push(contract);
    }
    
    return contracts;
  }

  /**
   * Build execution plan
   */
  private async buildExecutionPlan(
    template: BMadTemplate,
    task: BMadTask,
    contracts: USAContract[]
  ): Promise<ExecutionPlan> {
    // Create phases from task hierarchy
    const phases = this.createPhases(task);
    
    // Build dependency graph
    const dependencies = this.buildDependencyGraph(phases, task);
    
    // Calculate critical path
    dependencies.criticalPath = this.calculateCriticalPath(dependencies);
    
    // Estimate time
    const estimatedTime = this.estimateExecutionTime(phases, dependencies);
    
    // Determine required resources
    const requiredResources = this.determineResources(task, contracts);
    
    // Identify parallelization opportunities
    const parallelizationOpportunities = this.identifyParallelization(
      phases,
      dependencies
    );
    
    return {
      phases,
      dependencies,
      estimatedTime,
      requiredResources,
      parallelizationOpportunities
    };
  }

  /**
   * Calculate confidence for template match
   */
  private calculateMatchConfidence(
    template: BMadTemplate,
    score: number,
    analysis: any
  ): number {
    let confidence = score;
    
    // Adjust based on template success rate
    confidence *= template.successRate;
    
    // Adjust based on usage count (more usage = more confidence)
    const usageBoost = Math.min(template.usageCount / 100, 1.0);
    confidence = confidence * 0.8 + usageBoost * 0.2;
    
    // Adjust based on complexity match
    const complexityMatch = 1 - Math.abs(
      this.normalizeComplexity(template) - 
      this.normalizeComplexity(analysis.complexity)
    );
    confidence *= complexityMatch;
    
    return Math.min(confidence, 1.0);
  }

  /**
   * Initialize default templates
   */
  private initializeDefaultTemplates(): void {
    // Load built-in templates
    this.loadBuiltinTemplates();
    
    // Load custom templates from configuration
    this.loadCustomTemplates();
    
    this.logger.info('Templates initialized', {
      count: this.registry.getTemplateCount()
    });
  }

  /**
   * Setup event handlers
   */
  private setupEventHandlers(): void {
    this.on('template:selected', (data) => {
      this.logger.debug('Template selected', data);
    });
    
    this.on('template:instantiated', (data) => {
      this.logger.debug('Template instantiated', data);
    });
    
    this.on('template:error', (error) => {
      this.logger.error('Template error', error);
    });
  }

  /**
   * Helper methods
   */
  
  private generateCacheKey(prompt: string, domain?: TemplateDomain): string {
    return `${domain || 'any'}:${prompt.toLowerCase().substring(0, 100)}`;
  }
  
  private countTasks(task: BMadTask): number {
    let count = 1;
    for (const child of task.children) {
      count += this.countTasks(child);
    }
    return count;
  }
  
  private determineTaskType(
    template: BMadTemplate,
    context: TemplateContext
  ): TaskType {
    // Implementation based on template pattern
    switch (template.pattern) {
      case TemplatePattern.MICROSERVICES:
        return TaskType.COMPOSITE;
      case TemplatePattern.PIPELINE:
        return TaskType.AGGREGATE;
      default:
        return TaskType.ATOMIC;
    }
  }
  
  private generateTaskName(
    template: BMadTemplate,
    context: TemplateContext
  ): string {
    return `${template.name} - ${context.prompt.substring(0, 50)}`;
  }
  
  private generateTaskDescription(
    template: BMadTemplate,
    context: TemplateContext,
    requirements: string[]
  ): string {
    return `${template.description}\n\nRequirements:\n${requirements.join('\n')}`;
  }
  
  private calculateTaskComplexity(
    template: BMadTemplate,
    context: TemplateContext
  ): ComplexityLevel {
    // Base complexity from template
    let complexity = this.getTemplateComplexity(template);
    
    // Adjust based on context
    if (context.constraints.length > 5) complexity++;
    if (context.requirements.length > 10) complexity++;
    
    return Math.min(Math.max(complexity, 1), 5) as ComplexityLevel;
  }
  
  private getTemplateComplexity(template: BMadTemplate): number {
    // Calculate based on various factors
    let complexity = 1;
    
    if (template.questions.length > 10) complexity++;
    if (template.contracts.length > 5) complexity++;
    if (template.decompositionStrategy.maxDepth > 3) complexity++;
    
    return complexity;
  }
  
  private normalizeComplexity(value: any): number {
    if (typeof value === 'number') {
      return value / 5; // Assuming max complexity is 5
    }
    return 0.5; // Default to medium complexity
  }
  
  // Additional helper methods would be implemented here...
  
  private async extractKeywords(prompt: string): Promise<string[]> {
    // Simple keyword extraction
    const tokens = this.tokenizer.tokenize(prompt.toLowerCase());
    const stopWords = ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at'];
    return tokens.filter(t => !stopWords.includes(t) && t.length > 2);
  }
  
  private async extractEntities(prompt: string): Promise<any[]> {
    // Placeholder for entity extraction
    return [];
  }
  
  private async detectIntent(prompt: string): Promise<string> {
    // Simple intent detection
    if (prompt.includes('build') || prompt.includes('create')) return 'create';
    if (prompt.includes('fix') || prompt.includes('repair')) return 'fix';
    if (prompt.includes('test') || prompt.includes('validate')) return 'test';
    return 'general';
  }
  
  private async detectDomain(prompt: string): Promise<TemplateDomain | null> {
    // Simple domain detection
    const promptLower = prompt.toLowerCase();
    
    if (promptLower.includes('web') || promptLower.includes('website')) {
      return TemplateDomain.WEB_APP;
    }
    if (promptLower.includes('api') || promptLower.includes('service')) {
      return TemplateDomain.API_SERVICE;
    }
    if (promptLower.includes('mobile') || promptLower.includes('app')) {
      return TemplateDomain.MOBILE_APP;
    }
    if (promptLower.includes('data') || promptLower.includes('pipeline')) {
      return TemplateDomain.DATA_PIPELINE;
    }
    if (promptLower.includes('ml') || promptLower.includes('model')) {
      return TemplateDomain.ML_MODEL;
    }
    
    return null;
  }
  
  private estimateComplexity(prompt: string): number {
    // Simple complexity estimation based on prompt length and keywords
    const wordCount = prompt.split(' ').length;
    let complexity = 1;
    
    if (wordCount > 20) complexity++;
    if (wordCount > 50) complexity++;
    if (prompt.includes('complex') || prompt.includes('advanced')) complexity++;
    
    return complexity;
  }
}
