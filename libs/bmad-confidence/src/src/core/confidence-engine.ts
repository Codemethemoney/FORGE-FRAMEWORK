/**
 * Core Confidence Engine for B-Mad System
 * Orchestrates all confidence scoring operations
 */

import { EventEmitter } from 'eventemitter3';
import {
  BMadTask,
  BMadResult,
  ConfidenceScore,
  ConfidenceResult,
  ConfidenceContext,
  ConfidenceStrategy,
  ConfidenceThresholds,
  ConfidenceFactor,
  ConfidenceLevel,
  getConfidenceLevel,
  normalizeConfidenceScore,
} from '@forge/bmad-interfaces';

export interface ConfidenceEngineConfig {
  strategies?: Map<string, ConfidenceStrategy>;
  thresholds?: ConfidenceThresholds;
  defaultStrategy?: string;
  cacheEnabled?: boolean;
  cacheSize?: number;
  cacheTTL?: number;
  historicalDataEnabled?: boolean;
  propagationEnabled?: boolean;
  monitoringEnabled?: boolean;
  debugMode?: boolean;
}

export class ConfidenceEngine extends EventEmitter {
  private strategies: Map<string, ConfidenceStrategy>;
  private thresholds: ConfidenceThresholds;
  private defaultStrategy: string;
  private cache: Map<string, { result: ConfidenceResult; expiry: number }>;
  private historicalData: Map<string, BMadResult[]>;
  private config: ConfidenceEngineConfig;
  private metrics: {
    totalCalculations: number;
    cacheHits: number;
    cacheMisses: number;
    averageCalculationTime: number;
    averageConfidence: number;
  };

  constructor(config: ConfidenceEngineConfig = {}) {
    super();
    
    this.config = {
      cacheEnabled: true,
      cacheSize: 1000,
      cacheTTL: 300000, // 5 minutes
      historicalDataEnabled: true,
      propagationEnabled: true,
      monitoringEnabled: true,
      debugMode: false,
      ...config,
    };

    this.strategies = config.strategies || this.initializeDefaultStrategies();
    this.thresholds = config.thresholds || this.getDefaultThresholds();
    this.defaultStrategy = config.defaultStrategy || 'weighted';
    this.cache = new Map();
    this.historicalData = new Map();
    
    this.metrics = {
      totalCalculations: 0,
      cacheHits: 0,
      cacheMisses: 0,
      averageCalculationTime: 0,
      averageConfidence: 0.5,
    };

    this.setupCacheCleanup();
    this.emit('engine:initialized', { config: this.config });
  }

  /**
   * Calculate confidence for a B-Mad task
   */
  async calculateConfidence(
    task: BMadTask,
    strategyName?: string,
    context?: Partial<ConfidenceContext>
  ): Promise<ConfidenceResult> {
    const startTime = Date.now();
    
    try {
      // Check cache first
      const cacheKey = this.getCacheKey(task, strategyName);
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        this.metrics.cacheHits++;
        this.emit('confidence:cache-hit', { taskId: task.id, cacheKey });
        return cached;
      }
      this.metrics.cacheMisses++;

      // Create full context
      const fullContext = this.createContext(task, context);
      
      // Select strategy
      const strategy = this.selectStrategy(strategyName);
      
      // Calculate confidence
      const result = await strategy.calculate(task, fullContext);
      
      // Validate result
      if (!strategy.validate(result)) {
        throw new Error(`Invalid confidence result for task ${task.id}`);
      }

      // Apply post-processing
      const processedResult = this.postProcess(result, task);
      
      // Cache result
      if (this.config.cacheEnabled) {
        this.addToCache(cacheKey, processedResult);
      }

      // Store historical data
      if (this.config.historicalDataEnabled) {
        this.storeHistoricalData(task, processedResult);
      }

      // Update metrics
      this.updateMetrics(processedResult, Date.now() - startTime);
      
      // Emit events
      this.emit('confidence:calculated', {
        taskId: task.id,
        result: processedResult,
        strategy: strategyName || this.defaultStrategy,
      });

      // Check thresholds
      this.checkThresholds(task, processedResult);

      return processedResult;
      
    } catch (error) {
      this.emit('confidence:error', { taskId: task.id, error });
      throw error;
    }
  }

  /**
   * Calculate confidence with factors
   */
  async calculateWithFactors(
    task: BMadTask,
    factors: ConfidenceFactor[]
  ): Promise<ConfidenceResult> {
    const baseResult = await this.calculateConfidence(task);
    
    // Apply each factor
    let adjustedScore = baseResult.score;
    const appliedFactors: ConfidenceFactor[] = [];
    
    for (const factor of factors) {
      const adjustment = this.applyFactor(adjustedScore, factor);
      adjustedScore = normalizeConfidenceScore(adjustment);
      appliedFactors.push({
        ...factor,
        value: adjustment - adjustedScore,
      });
    }

    const result: ConfidenceResult = {
      ...baseResult,
      score: adjustedScore,
      level: getConfidenceLevel(adjustedScore),
      factors: [...baseResult.factors, ...appliedFactors],
    };

    this.emit('confidence:factors-applied', {
      taskId: task.id,
      original: baseResult.score,
      adjusted: adjustedScore,
      factors: appliedFactors,
    });

    return result;
  }

  /**
   * Batch calculate confidence for multiple tasks
   */
  async batchCalculate(
    tasks: BMadTask[],
    strategyName?: string
  ): Promise<Map<string, ConfidenceResult>> {
    const results = new Map<string, ConfidenceResult>();
    
    // Process in parallel with concurrency limit
    const batchSize = 10;
    for (let i = 0; i < tasks.length; i += batchSize) {
      const batch = tasks.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(task => this.calculateConfidence(task, strategyName))
      );
      
      batch.forEach((task, index) => {
        results.set(task.id, batchResults[index]);
      });
    }

    this.emit('confidence:batch-complete', {
      count: tasks.length,
      averageScore: this.calculateAverage(Array.from(results.values())),
    });

    return results;
  }

  /**
   * Propagate confidence through task hierarchy
   */
  async propagateConfidence(
    task: BMadTask,
    parentConfidence?: ConfidenceScore
  ): Promise<Map<string, ConfidenceResult>> {
    const results = new Map<string, ConfidenceResult>();
    
    // Calculate task's own confidence
    const context = parentConfidence ? { parentConfidence } : undefined;
    const taskResult = await this.calculateConfidence(task, undefined, context);
    results.set(task.id, taskResult);

    // Propagate to children if they exist
    if (task.children && task.children.length > 0) {
      for (const childId of task.children) {
        // In real implementation, would fetch child task
        // For now, create a placeholder
        const childTask: BMadTask = {
          id: childId,
          name: `Child of ${task.name}`,
          type: task.type,
          description: '',
          complexity: Math.max(1, task.complexity - 1),
          parentId: task.id,
        };

        const childResults = await this.propagateConfidence(
          childTask,
          taskResult.score
        );
        
        childResults.forEach((result, id) => results.set(id, result));
      }
    }

    this.emit('confidence:propagated', {
      rootTask: task.id,
      totalTasks: results.size,
      averageConfidence: this.calculateAverage(Array.from(results.values())),
    });

    return results;
  }

  /**
   * Get historical confidence for a task type
   */
  getHistoricalConfidence(taskType: string): {
    average: ConfidenceScore;
    trend: number;
    samples: number;
  } {
    const history = this.historicalData.get(taskType) || [];
    if (history.length === 0) {
      return { average: 0.5, trend: 0, samples: 0 };
    }

    const scores = history.map(r => r.confidence);
    const average = scores.reduce((a, b) => a + b, 0) / scores.length;
    
    // Calculate trend (simple linear regression)
    const trend = this.calculateTrend(scores);

    return { average, trend, samples: history.length };
  }

  /**
   * Optimize strategy based on historical performance
   */
  async optimizeStrategy(strategyName: string): Promise<void> {
    const strategy = this.strategies.get(strategyName);
    if (!strategy || !strategy.optimize) {
      return;
    }

    // Collect historical data for all task types
    const historicalMap = new Map<string, any>();
    this.historicalData.forEach((results, taskType) => {
      const scores = results.map(r => r.confidence);
      const successRate = results.filter(r => r.success).length / results.length;
      
      historicalMap.set(taskType, {
        taskType,
        scores,
        successRate,
        averageScore: scores.reduce((a, b) => a + b, 0) / scores.length,
        trend: this.calculateTrend(scores),
        lastUpdated: Date.now(),
        sampleSize: results.length,
      });
    });

    // Optimize each task type
    for (const [taskType, historical] of historicalMap) {
      strategy.optimize(historical);
    }

    this.emit('strategy:optimized', { strategy: strategyName });
  }

  /**
   * Get confidence metrics
   */
  getMetrics() {
    return {
      ...this.metrics,
      cacheSize: this.cache.size,
      historicalDataPoints: Array.from(this.historicalData.values())
        .reduce((sum, arr) => sum + arr.length, 0),
      strategies: Array.from(this.strategies.keys()),
      thresholds: this.thresholds,
    };
  }

  /**
   * Clear cache and historical data
   */
  reset(): void {
    this.cache.clear();
    this.historicalData.clear();
    this.metrics = {
      totalCalculations: 0,
      cacheHits: 0,
      cacheMisses: 0,
      averageCalculationTime: 0,
      averageConfidence: 0.5,
    };
    this.emit('engine:reset');
  }

  // Private helper methods

  private initializeDefaultStrategies(): Map<string, ConfidenceStrategy> {
    const strategies = new Map<string, ConfidenceStrategy>();
    
    // Add default strategies (will be implemented in calculator files)
    // For now, add a simple weighted strategy
    strategies.set('weighted', {
      name: 'weighted',
      calculate: async (task, context) => this.weightedStrategy(task, context),
      validate: (result) => result.score >= 0 && result.score <= 1,
    });

    strategies.set('bayesian', {
      name: 'bayesian',
      calculate: async (task, context) => this.bayesianStrategy(task, context),
      validate: (result) => result.score >= 0 && result.score <= 1,
    });

    return strategies;
  }

  private async weightedStrategy(
    task: BMadTask,
    context: ConfidenceContext
  ): Promise<ConfidenceResult> {
    const factors: ConfidenceFactor[] = [];
    let weightedSum = 0;
    let totalWeight = 0;

    // Base confidence from task status
    const statusWeight = 0.2;
    const statusScore = this.getStatusConfidence(task);
    weightedSum += statusScore * statusWeight;
    totalWeight += statusWeight;
    factors.push({
      name: 'status',
      weight: statusWeight,
      value: statusScore,
    });

    // Clarification completeness
    if (task.clarificationResult) {
      const clarificationWeight = 0.3;
      const clarificationScore = task.clarificationResult.completeness;
      weightedSum += clarificationScore * clarificationWeight;
      totalWeight += clarificationWeight;
      factors.push({
        name: 'clarification',
        weight: clarificationWeight,
        value: clarificationScore,
      });
    }

    // Validation results
    if (task.validationResults && task.validationResults.length > 0) {
      const validationWeight = 0.3;
      const passedValidations = task.validationResults.filter(v => v.passed).length;
      const validationScore = passedValidations / task.validationResults.length;
      weightedSum += validationScore * validationWeight;
      totalWeight += validationWeight;
      factors.push({
        name: 'validation',
        weight: validationWeight,
        value: validationScore,
      });
    }

    // Complexity factor (inverse relationship)
    const complexityWeight = 0.2;
    const complexityScore = Math.exp(-task.complexity / 10);
    weightedSum += complexityScore * complexityWeight;
    totalWeight += complexityWeight;
    factors.push({
      name: 'complexity',
      weight: complexityWeight,
      value: complexityScore,
    });

    // Parent confidence influence
    if (context.parentConfidence !== undefined) {
      const parentWeight = 0.15;
      weightedSum += context.parentConfidence * parentWeight;
      totalWeight += parentWeight;
      factors.push({
        name: 'parent',
        weight: parentWeight,
        value: context.parentConfidence,
      });
    }

    const finalScore = totalWeight > 0 ? weightedSum / totalWeight : 0.5;

    return {
      score: normalizeConfidenceScore(finalScore),
      level: getConfidenceLevel(finalScore),
      factors,
      timestamp: Date.now(),
      calculationTime: 0,
      metadata: {
        method: 'weighted',
        confidence: 0.85,
      },
    };
  }

  private async bayesianStrategy(
    task: BMadTask,
    context: ConfidenceContext
  ): Promise<ConfidenceResult> {
    // Simplified Bayesian approach
    // Prior probability based on historical data
    const historical = this.getHistoricalConfidence(task.type);
    let prior = historical.average || 0.5;

    // Likelihood based on current evidence
    const evidence = this.collectEvidence(task);
    const likelihood = this.calculateLikelihood(evidence);

    // Posterior = (Likelihood * Prior) / Evidence
    // Simplified: we'll use weighted average
    const posterior = (likelihood * 0.7 + prior * 0.3);

    return {
      score: normalizeConfidenceScore(posterior),
      level: getConfidenceLevel(posterior),
      factors: [
        { name: 'prior', weight: 0.3, value: prior },
        { name: 'likelihood', weight: 0.7, value: likelihood },
      ],
      timestamp: Date.now(),
      calculationTime: 0,
      metadata: {
        method: 'bayesian',
        confidence: 0.75,
        iterations: 1,
      },
    };
  }

  private getStatusConfidence(task: BMadTask): ConfidenceScore {
    const statusScores: Record<string, ConfidenceScore> = {
      'pending': 0.1,
      'clarifying': 0.3,
      'decomposing': 0.4,
      'mapping': 0.5,
      'validating': 0.6,
      'executing': 0.7,
      'aggregating': 0.8,
      'complete': 0.95,
    };
    return statusScores[task.status || 'pending'] || 0.1;
  }

  private collectEvidence(task: BMadTask): Record<string, any> {
    return {
      hasClarification: !!task.clarificationResult,
      hasValidation: !!task.validationResults,
      hasDependencies: (task.dependencies?.length || 0) > 0,
      complexity: task.complexity,
      hasChildren: (task.children?.length || 0) > 0,
    };
  }

  private calculateLikelihood(evidence: Record<string, any>): ConfidenceScore {
    let score = 0.5; // Base likelihood

    if (evidence.hasClarification) score += 0.15;
    if (evidence.hasValidation) score += 0.15;
    if (!evidence.hasDependencies) score += 0.1;
    if (evidence.complexity < 5) score += 0.1;
    if (!evidence.hasChildren) score += 0.05;

    return normalizeConfidenceScore(score);
  }

  private createContext(
    task: BMadTask,
    partial?: Partial<ConfidenceContext>
  ): ConfidenceContext {
    return {
      taskId: task.id,
      taskType: task.type,
      timestamp: Date.now(),
      dependencies: task.dependencies,
      metadata: task.metadata,
      ...partial,
    };
  }

  private selectStrategy(name?: string): ConfidenceStrategy {
    const strategyName = name || this.defaultStrategy;
    const strategy = this.strategies.get(strategyName);
    
    if (!strategy) {
      throw new Error(`Strategy '${strategyName}' not found`);
    }
    
    return strategy;
  }

  private postProcess(
    result: ConfidenceResult,
    task: BMadTask
  ): ConfidenceResult {
    // Apply any global adjustments
    let adjustedScore = result.score;

    // Apply minimum threshold
    if (adjustedScore < this.thresholds.minimum) {
      adjustedScore = this.thresholds.minimum;
    }

    // Apply task-specific adjustments
    if (task.metadata?.priority && task.metadata.priority > 8) {
      // High priority tasks get a slight confidence boost
      adjustedScore = Math.min(1, adjustedScore * 1.1);
    }

    return {
      ...result,
      score: normalizeConfidenceScore(adjustedScore),
      level: getConfidenceLevel(adjustedScore),
    };
  }

  private applyFactor(
    current: ConfidenceScore,
    factor: ConfidenceFactor
  ): number {
    if (factor.boost) {
      return current * (1 + factor.boost);
    }
    if (factor.decay) {
      return current * (1 - factor.decay);
    }
    return current + (factor.value * factor.weight);
  }

  private getCacheKey(task: BMadTask, strategy?: string): string {
    const strategyName = strategy || this.defaultStrategy;
    return `${task.id}:${task.status}:${strategyName}`;
  }

  private getFromCache(key: string): ConfidenceResult | null {
    if (!this.config.cacheEnabled) return null;
    
    const cached = this.cache.get(key);
    if (!cached) return null;
    
    if (Date.now() > cached.expiry) {
      this.cache.delete(key);
      return null;
    }
    
    return cached.result;
  }

  private addToCache(key: string, result: ConfidenceResult): void {
    if (!this.config.cacheEnabled) return;
    
    // Enforce cache size limit
    if (this.cache.size >= (this.config.cacheSize || 1000)) {
      // Remove oldest entry
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(key, {
      result,
      expiry: Date.now() + (this.config.cacheTTL || 300000),
    });
  }

  private storeHistoricalData(task: BMadTask, result: ConfidenceResult): void {
    if (!this.config.historicalDataEnabled) return;
    
    const history = this.historicalData.get(task.type) || [];
    history.push({
      taskId: task.id,
      success: result.score >= this.thresholds.target,
      confidence: result.score,
      duration: result.calculationTime,
      timestamp: result.timestamp,
    });

    // Keep only last 1000 entries per type
    if (history.length > 1000) {
      history.shift();
    }

    this.historicalData.set(task.type, history);
  }

  private updateMetrics(result: ConfidenceResult, calculationTime: number): void {
    this.metrics.totalCalculations++;
    
    // Update average calculation time
    const prevAvg = this.metrics.averageCalculationTime;
    const n = this.metrics.totalCalculations;
    this.metrics.averageCalculationTime = (prevAvg * (n - 1) + calculationTime) / n;

    // Update average confidence
    const prevConf = this.metrics.averageConfidence;
    this.metrics.averageConfidence = (prevConf * (n - 1) + result.score) / n;
  }

  private checkThresholds(task: BMadTask, result: ConfidenceResult): void {
    if (result.score < this.thresholds.minimum) {
      this.emit('confidence:threshold-violation', {
        taskId: task.id,
        score: result.score,
        threshold: 'minimum',
        value: this.thresholds.minimum,
      });
    } else if (result.score < this.thresholds.warning) {
      this.emit('confidence:warning', {
        taskId: task.id,
        score: result.score,
        threshold: 'warning',
        value: this.thresholds.warning,
      });
    } else if (result.score >= this.thresholds.optimal) {
      this.emit('confidence:optimal', {
        taskId: task.id,
        score: result.score,
      });
    }
  }

  private calculateAverage(results: ConfidenceResult[]): ConfidenceScore {
    if (results.length === 0) return 0.5;
    const sum = results.reduce((acc, r) => acc + r.score, 0);
    return sum / results.length;
  }

  private calculateTrend(scores: ConfidenceScore[]): number {
    if (scores.length < 2) return 0;

    // Simple linear regression
    const n = scores.length;
    const indices = Array.from({ length: n }, (_, i) => i);
    
    const sumX = indices.reduce((a, b) => a + b, 0);
    const sumY = scores.reduce((a, b) => a + b, 0);
    const sumXY = indices.reduce((sum, x, i) => sum + x * scores[i], 0);
    const sumX2 = indices.reduce((sum, x) => sum + x * x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    return slope;
  }

  private getDefaultThresholds(): ConfidenceThresholds {
    return {
      minimum: 0.1,
      warning: 0.4,
      target: 0.7,
      optimal: 0.9,
    };
  }

  private setupCacheCleanup(): void {
    if (!this.config.cacheEnabled) return;
    
    // Clean expired cache entries every minute
    setInterval(() => {
      const now = Date.now();
      const keysToDelete: string[] = [];
      
      this.cache.forEach((value, key) => {
        if (now > value.expiry) {
          keysToDelete.push(key);
        }
      });

      keysToDelete.forEach(key => this.cache.delete(key));
      
      if (keysToDelete.length > 0) {
        this.emit('cache:cleaned', { removed: keysToDelete.length });
      }
    }, 60000);
  }

  // Public configuration methods

  setThresholds(thresholds: Partial<ConfidenceThresholds>): void {
    this.thresholds = { ...this.thresholds, ...thresholds };
    this.emit('thresholds:updated', this.thresholds);
  }

  registerStrategy(name: string, strategy: ConfidenceStrategy): void {
    this.strategies.set(name, strategy);
    this.emit('strategy:registered', { name });
  }

  setDefaultStrategy(name: string): void {
    if (!this.strategies.has(name)) {
      throw new Error(`Strategy '${name}' not found`);
    }
    this.defaultStrategy = name;
    this.emit('strategy:default-changed', { name });
  }
}
