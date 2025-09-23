/**
 * @fileoverview Core Aggregation Engine for B-Mad System
 * @module @forge/bmad-aggregator/core
 * @version 1.0.0
 * @license MIT
 */

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { performance } from 'perf_hooks';
import { 
  AggregationStrategyType, 
  AggregationStatus, 
  AggregatedResult, 
  AggregationConfig, 
  AggregationMetrics,
  AggregationItem,
  AggregationConflict,
  AggregationEventType,
  AggregationEvent,
  IAggregationStrategy,
  IConflictResolver,
  AggregationMetadata,
  ResolvedConflict,
  ThresholdConfiguration,
  BMadResult
} from '../types';

import { MergeStrategy } from '../strategies/merge-strategy';
import { WeightedStrategy } from '../strategies/weighted-strategy';
import { ConsensusStrategy } from '../strategies/consensus-strategy';
import { PriorityStrategy } from '../strategies/priority-strategy';
import { HierarchicalStrategy } from '../strategies/hierarchical-strategy';
import { ConflictResolver } from '../resolvers/conflict-resolver';
import { MetricsCollector } from '../utils/metrics-collector';
import { CacheManager } from '../utils/cache-manager';
import { ValidationHelper } from '../utils/validation-helper';

/**
 * Core aggregation engine that coordinates result assembly
 */
export class AggregationEngine extends EventEmitter {
  private strategies: Map<AggregationStrategyType, IAggregationStrategy>;
  private conflictResolver: IConflictResolver;
  private metricsCollector: MetricsCollector;
  private cacheManager: CacheManager;
  private validationHelper: ValidationHelper;
  private activeAggregations: Map<string, AggregatedResult>;
  private config: AggregationConfig;

  constructor(config?: Partial<AggregationConfig>) {
    super();
    
    this.config = this.initializeConfig(config);
    this.strategies = this.initializeStrategies();
    this.conflictResolver = new ConflictResolver();
    this.metricsCollector = new MetricsCollector();
    this.cacheManager = new CacheManager(this.config.enableCaching);
    this.validationHelper = new ValidationHelper();
    this.activeAggregations = new Map();
  }

  /**
   * Initialize configuration with defaults
   */
  private initializeConfig(config?: Partial<AggregationConfig>): AggregationConfig {
    const defaults: AggregationConfig = {
      strategy: AggregationStrategyType.WEIGHTED,
      conflictResolution: 'automatic',
      maxDepth: 10,
      parallelism: 4,
      timeout: 30000,
      retryPolicy: {
        maxRetries: 3,
        backoff: 'exponential',
        initialDelay: 100,
        maxDelay: 5000
      },
      weights: {
        confidence: 0.4,
        recency: 0.2,
        source: 0.2,
        quality: 0.2
      },
      thresholds: {
        minConfidence: 0.6,
        maxConflicts: 10,
        consensusThreshold: 0.7,
        qualityThreshold: 0.8,
        timeoutThreshold: 25000
      },
      enableCaching: true,
      enableMetrics: true
    };

    return { ...defaults, ...config };
  }

  /**
   * Initialize aggregation strategies
   */
  private initializeStrategies(): Map<AggregationStrategyType, IAggregationStrategy> {
    const strategies = new Map<AggregationStrategyType, IAggregationStrategy>();
    
    strategies.set(AggregationStrategyType.MERGE, new MergeStrategy());
    strategies.set(AggregationStrategyType.WEIGHTED, new WeightedStrategy());
    strategies.set(AggregationStrategyType.CONSENSUS, new ConsensusStrategy());
    strategies.set(AggregationStrategyType.PRIORITY, new PriorityStrategy());
    strategies.set(AggregationStrategyType.HIERARCHICAL, new HierarchicalStrategy());
    
    return strategies;
  }

  /**
   * Main aggregation method
   */
  async aggregate(results: BMadResult[], customConfig?: Partial<AggregationConfig>): Promise<AggregatedResult> {
    const startTime = performance.now();
    const aggregationId = uuidv4();
    const config = { ...this.config, ...customConfig };

    try {
      // Emit start event
      this.emitEvent(AggregationEventType.STARTED, { aggregationId, resultsCount: results.length });

      // Validate inputs
      this.validateInputs(results);

      // Check cache
      const cacheKey = this.cacheManager.generateKey(results, config);
      const cachedResult = await this.cacheManager.get(cacheKey);
      if (cachedResult) {
        return cachedResult as AggregatedResult;
      }

      // Select strategy
      const strategy = this.selectStrategy(results, config);
      this.emitEvent(AggregationEventType.STRATEGY_SELECTED, { 
        strategy: strategy.type,
        reason: this.getStrategySelectionReason(results, strategy)
      });

      // Create initial aggregation result
      const aggregatedResult = this.initializeResult(aggregationId, strategy.type, config);
      this.activeAggregations.set(aggregationId, aggregatedResult);

      // Convert results to aggregation items
      const items = await this.convertToItems(results);
      aggregatedResult.items = items;

      // Detect conflicts
      const conflicts = await this.detectConflicts(items);
      aggregatedResult.conflicts = conflicts;

      if (conflicts.length > 0) {
        this.emitEvent(AggregationEventType.CONFLICT_DETECTED, { 
          conflicts: conflicts.length,
          types: conflicts.map(c => c.type)
        });

        // Resolve conflicts if possible
        if (conflicts.length <= config.thresholds.maxConflicts) {
          const resolved = await this.resolveConflicts(conflicts, config);
          aggregatedResult.resolvedConflicts = resolved;
          
          // Update items based on resolutions
          items.forEach(item => this.applyResolutions(item, resolved));
        } else {
          aggregatedResult.status = AggregationStatus.REQUIRES_MANUAL_REVIEW;
        }
      }

      // Apply aggregation strategy
      const strategyResult = await strategy.aggregate(results, config);
      
      // Merge strategy results
      aggregatedResult.finalOutput = strategyResult.finalOutput;
      aggregatedResult.confidence = this.calculateFinalConfidence(
        strategyResult,
        aggregatedResult.resolvedConflicts
      );

      // Calculate metrics
      const endTime = performance.now();
      aggregatedResult.metrics = this.calculateMetrics(
        items,
        conflicts,
        aggregatedResult.resolvedConflicts,
        endTime - startTime
      );

      // Update metadata
      aggregatedResult.metadata.endTime = new Date();
      aggregatedResult.status = this.determineFinalStatus(aggregatedResult);

      // Cache result
      if (config.enableCaching) {
        await this.cacheManager.set(cacheKey, aggregatedResult);
      }

      // Emit completion
      this.emitEvent(AggregationEventType.COMPLETED, { 
        aggregationId,
        confidence: aggregatedResult.confidence,
        processingTime: aggregatedResult.metrics.processingTime
      });

      return aggregatedResult;

    } catch (error) {
      // Handle errors
      const failedResult = this.createFailedResult(aggregationId, error as Error);
      this.emitEvent(AggregationEventType.FAILED, { aggregationId, error });
      return failedResult;
    } finally {
      this.activeAggregations.delete(aggregationId);
    }
  }

  /**
   * Select optimal strategy based on results
   */
  private selectStrategy(results: BMadResult[], config: AggregationConfig): IAggregationStrategy {
    // Try to use configured strategy first
    let strategy = this.strategies.get(config.strategy);
    
    if (strategy && strategy.canApply(results)) {
      return strategy;
    }

    // Fallback selection based on result characteristics
    const resultTypes = new Set(results.map(r => r.type));
    const hasHierarchy = results.some(r => r.parentId);
    const hasConsensusNeeds = resultTypes.size === 1 && results.length > 3;
    
    if (hasHierarchy) {
      strategy = this.strategies.get(AggregationStrategyType.HIERARCHICAL);
    } else if (hasConsensusNeeds) {
      strategy = this.strategies.get(AggregationStrategyType.CONSENSUS);
    } else if (results.every(r => r.confidence)) {
      strategy = this.strategies.get(AggregationStrategyType.WEIGHTED);
    } else {
      strategy = this.strategies.get(AggregationStrategyType.MERGE);
    }

    return strategy || this.strategies.get(AggregationStrategyType.MERGE)!;
  }

  /**
   * Get strategy selection reason for debugging
   */
  private getStrategySelectionReason(results: BMadResult[], strategy: IAggregationStrategy): string {
    const reasons: string[] = [];
    
    if (results.some(r => r.parentId)) {
      reasons.push('Hierarchical structure detected');
    }
    if (results.every(r => r.confidence)) {
      reasons.push('All results have confidence scores');
    }
    if (new Set(results.map(r => r.type)).size === 1) {
      reasons.push('Homogeneous result types');
    }
    
    return reasons.join(', ') || 'Default strategy selection';
  }

  /**
   * Convert BMad results to aggregation items
   */
  private async convertToItems(results: BMadResult[]): Promise<AggregationItem[]> {
    return results.map(result => ({
      id: uuidv4(),
      sourceId: result.id,
      type: result.type,
      data: result.output,
      confidence: result.confidence || 0.5,
      weight: result.metadata?.weight,
      timestamp: new Date(result.timestamp),
      metadata: result.metadata
    }));
  }

  /**
   * Detect conflicts in aggregation items
   */
  private async detectConflicts(items: AggregationItem[]): Promise<AggregationConflict[]> {
    return this.conflictResolver.detectConflicts(items);
  }

  /**
   * Resolve conflicts based on configuration
   */
  private async resolveConflicts(
    conflicts: AggregationConflict[], 
    config: AggregationConfig
  ): Promise<ResolvedConflict[]> {
    return this.conflictResolver.resolveConflicts(conflicts, config.conflictResolution);
  }

  /**
   * Apply resolutions to an item
   */
  private applyResolutions(item: AggregationItem, resolutions: ResolvedConflict[]): void {
    resolutions.forEach(resolution => {
      if (resolution.success && resolution.impact?.includes(item.id)) {
        // Apply resolution impact to item
        if (resolution.resolution.strategy === 'merge') {
          // Merge logic
          item.data = { ...item.data, _resolved: true };
        } else if (resolution.resolution.strategy === 'override') {
          // Override logic
          item.confidence *= 0.9; // Reduce confidence for overridden items
        }
      }
    });
  }

  /**
   * Calculate final confidence score
   */
  private calculateFinalConfidence(
    strategyResult: AggregatedResult,
    resolvedConflicts: ResolvedConflict[]
  ): number {
    let confidence = strategyResult.confidence;
    
    // Reduce confidence based on conflicts
    const conflictPenalty = resolvedConflicts.length * 0.02;
    confidence = Math.max(0, confidence - conflictPenalty);
    
    // Boost confidence for successful resolutions
    const resolutionBoost = resolvedConflicts.filter(r => r.success).length * 0.01;
    confidence = Math.min(1, confidence + resolutionBoost);
    
    return Number(confidence.toFixed(4));
  }

  /**
   * Calculate aggregation metrics
   */
  private calculateMetrics(
    items: AggregationItem[],
    conflicts: AggregationConflict[],
    resolved: ResolvedConflict[],
    processingTime: number
  ): AggregationMetrics {
    const confidences = items.map(i => i.confidence);
    const avgConfidence = confidences.reduce((a, b) => a + b, 0) / confidences.length || 0;
    
    return {
      totalItems: items.length,
      processedItems: items.length,
      conflictsDetected: conflicts.length,
      conflictsResolved: resolved.filter(r => r.success).length,
      averageConfidence: Number(avgConfidence.toFixed(4)),
      processingTime: Math.round(processingTime),
      memoryUsage: process.memoryUsage().heapUsed,
      strategyEfficiency: this.calculateStrategyEfficiency(items, conflicts, resolved),
      qualityScore: this.calculateQualityScore(items, conflicts, resolved, avgConfidence)
    };
  }

  /**
   * Calculate strategy efficiency
   */
  private calculateStrategyEfficiency(
    items: AggregationItem[],
    conflicts: AggregationConflict[],
    resolved: ResolvedConflict[]
  ): number {
    const conflictRatio = conflicts.length / Math.max(1, items.length);
    const resolutionRate = resolved.filter(r => r.success).length / Math.max(1, conflicts.length);
    
    // Efficiency = high resolution rate and low conflict ratio
    const efficiency = (resolutionRate * 0.6) + ((1 - conflictRatio) * 0.4);
    return Number(efficiency.toFixed(4));
  }

  /**
   * Calculate overall quality score
   */
  private calculateQualityScore(
    items: AggregationItem[],
    conflicts: AggregationConflict[],
    resolved: ResolvedConflict[],
    avgConfidence: number
  ): number {
    const factors = {
      confidence: avgConfidence * 0.3,
      completeness: (items.length > 0 ? 1 : 0) * 0.2,
      conflictHandling: (resolved.filter(r => r.success).length / Math.max(1, conflicts.length)) * 0.3,
      consistency: this.calculateConsistency(items) * 0.2
    };
    
    const score = Object.values(factors).reduce((a, b) => a + b, 0);
    return Number(Math.min(1, score).toFixed(4));
  }

  /**
   * Calculate consistency across items
   */
  private calculateConsistency(items: AggregationItem[]): number {
    if (items.length < 2) return 1;
    
    // Check type consistency
    const types = new Set(items.map(i => i.type));
    const typeConsistency = 1 / types.size;
    
    // Check confidence variance
    const confidences = items.map(i => i.confidence);
    const mean = confidences.reduce((a, b) => a + b, 0) / confidences.length;
    const variance = confidences.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / confidences.length;
    const confidenceConsistency = 1 / (1 + variance);
    
    return (typeConsistency + confidenceConsistency) / 2;
  }

  /**
   * Determine final status
   */
  private determineFinalStatus(result: AggregatedResult): AggregationStatus {
    if (result.conflicts.length > result.resolvedConflicts.length) {
      return AggregationStatus.CONFLICT_DETECTED;
    }
    if (result.confidence < this.config.thresholds.minConfidence) {
      return AggregationStatus.PARTIAL;
    }
    if (result.metrics.qualityScore < this.config.thresholds.qualityThreshold) {
      return AggregationStatus.REQUIRES_MANUAL_REVIEW;
    }
    return AggregationStatus.COMPLETED;
  }

  /**
   * Initialize aggregation result
   */
  private initializeResult(
    id: string, 
    strategy: AggregationStrategyType,
    config: AggregationConfig
  ): AggregatedResult {
    return {
      id,
      status: AggregationStatus.IN_PROGRESS,
      strategy,
      items: [],
      conflicts: [],
      resolvedConflicts: [],
      finalOutput: null,
      confidence: 0,
      metrics: {
        totalItems: 0,
        processedItems: 0,
        conflictsDetected: 0,
        conflictsResolved: 0,
        averageConfidence: 0,
        processingTime: 0,
        memoryUsage: 0,
        strategyEfficiency: 0,
        qualityScore: 0
      },
      metadata: {
        startTime: new Date(),
        version: '1.0.0',
        depth: 0,
        history: [],
        configuration: config
      }
    };
  }

  /**
   * Create failed result
   */
  private createFailedResult(id: string, error: Error): AggregatedResult {
    const result = this.initializeResult(id, AggregationStrategyType.MERGE, this.config);
    result.status = AggregationStatus.FAILED;
    result.metadata.endTime = new Date();
    result.metadata.history.push({
      timestamp: new Date(),
      action: 'aggregation_failed',
      details: error.message
    });
    return result;
  }

  /**
   * Validate inputs
   */
  private validateInputs(results: BMadResult[]): void {
    if (!results || results.length === 0) {
      throw new Error('No results provided for aggregation');
    }
    
    if (!this.validationHelper.validateResults(results)) {
      throw new Error('Invalid result format detected');
    }
  }

  /**
   * Emit aggregation event
   */
  private emitEvent(type: AggregationEventType, data: any): void {
    const event: AggregationEvent = {
      type,
      timestamp: new Date(),
      data
    };
    
    this.emit(type, event);
    
    if (this.config.enableMetrics) {
      this.metricsCollector.recordEvent(event);
    }
  }

  /**
   * Get active aggregations
   */
  getActiveAggregations(): AggregatedResult[] {
    return Array.from(this.activeAggregations.values());
  }

  /**
   * Get metrics
   */
  getMetrics(): any {
    return this.metricsCollector.getMetrics();
  }

  /**
   * Clear cache
   */
  async clearCache(): Promise<void> {
    await this.cacheManager.clear();
  }
}
