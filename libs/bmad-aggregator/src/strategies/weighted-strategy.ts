/**
 * @fileoverview Weighted Strategy for confidence-based aggregation
 * @module @forge/bmad-aggregator/strategies
 * @version 1.0.0
 */

import { 
  IAggregationStrategy, 
  AggregationStrategyType, 
  AggregatedResult,
  AggregationConfig,
  BMadResult,
  AggregationStatus,
  WeightConfiguration
} from '../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * Weighted strategy that aggregates based on confidence and other weights
 */
export class WeightedStrategy implements IAggregationStrategy {
  type = AggregationStrategyType.WEIGHTED;
  name = 'Weighted Strategy';

  /**
   * Aggregate results using weighted combination
   */
  async aggregate(results: BMadResult[], config?: AggregationConfig): Promise<AggregatedResult> {
    const aggregationId = uuidv4();
    const startTime = new Date();
    
    // Calculate weights for each result
    const weights = this.calculateWeights(results, config?.weights);
    
    // Sort by weight (highest first)
    const weightedResults = results
      .map((r, i) => ({ result: r, weight: weights[i] }))
      .sort((a, b) => b.weight - a.weight);
    
    // Aggregate with weights
    const finalOutput = await this.weightedAggregate(weightedResults);
    
    // Calculate weighted confidence
    const confidence = this.calculateWeightedConfidence(weightedResults);
    
    return {
      id: aggregationId,
      status: AggregationStatus.COMPLETED,
      strategy: this.type,
      items: [],
      conflicts: [],
      resolvedConflicts: [],
      finalOutput,
      confidence,
      metrics: {
        totalItems: results.length,
        processedItems: results.length,
        conflictsDetected: 0,
        conflictsResolved: 0,
        averageConfidence: confidence,
        processingTime: Date.now() - startTime.getTime(),
        memoryUsage: process.memoryUsage().heapUsed,
        strategyEfficiency: this.calculateEfficiency(results),
        qualityScore: confidence
      },
      metadata: {
        startTime,
        endTime: new Date(),
        version: '1.0.0',
        depth: 0,
        history: [],
        configuration: config!
      }
    };
  }

  /**
   * Check if strategy can be applied
   */
  canApply(results: BMadResult[]): boolean {
    // Requires confidence scores or weights
    return results.some(r => r.confidence !== undefined || r.metadata?.weight !== undefined);
  }

  /**
   * Calculate strategy efficiency
   */
  calculateEfficiency(results: BMadResult[]): number {
    // More efficient with varied confidence scores
    const confidences = results.map(r => r.confidence || 0.5);
    const variance = this.calculateVariance(confidences);
    return Math.min(1, variance * 2); // Higher variance = higher efficiency
  }

  /**
   * Get strategy metadata
   */
  getMetadata(): Record<string, any> {
    return {
      description: 'Aggregates results based on weighted confidence scores',
      complexity: 'O(n log n)',
      bestFor: ['results with confidence scores', 'prioritized aggregation'],
      limitations: ['requires meaningful weights', 'may ignore low-confidence results']
    };
  }

  /**
   * Calculate weights for each result
   */
  private calculateWeights(results: BMadResult[], weightConfig?: WeightConfiguration): number[] {
    const config = weightConfig || {
      confidence: 0.4,
      recency: 0.2,
      source: 0.2,
      quality: 0.2
    };
    
    const now = Date.now();
    
    return results.map(result => {
      let weight = 0;
      
      // Confidence weight
      if (config.confidence > 0) {
        weight += (result.confidence || 0.5) * config.confidence;
      }
      
      // Recency weight (newer = higher)
      if (config.recency > 0 && result.timestamp) {
        const age = now - new Date(result.timestamp).getTime();
        const recencyScore = Math.max(0, 1 - (age / (1000 * 60 * 60 * 24))); // Decay over days
        weight += recencyScore * config.recency;
      }
      
      // Source weight (from metadata)
      if (config.source > 0 && result.metadata?.sourceWeight) {
        weight += result.metadata.sourceWeight * config.source;
      }
      
      // Quality weight (from validation score)
      if (config.quality > 0 && result.validationScore) {
        weight += result.validationScore * config.quality;
      }
      
      // Custom weights
      if (config.custom && result.metadata) {
        for (const [key, factor] of Object.entries(config.custom)) {
          if (result.metadata[key]) {
            weight += result.metadata[key] * factor;
          }
        }
      }
      
      return Math.max(0, Math.min(1, weight)); // Clamp to [0, 1]
    });
  }

  /**
   * Perform weighted aggregation
   */
  private async weightedAggregate(
    weightedResults: Array<{ result: BMadResult; weight: number }>
  ): Promise<any> {
    if (weightedResults.length === 0) return null;
    
    // For single result, return it directly
    if (weightedResults.length === 1) {
      return weightedResults[0].result.output;
    }
    
    // Group by type for structured aggregation
    const typeGroups = this.groupByType(weightedResults);
    
    // Aggregate each type group
    const aggregated: Record<string, any> = {};
    
    for (const [type, group] of typeGroups) {
      aggregated[type] = await this.aggregateTypeGroup(group);
    }
    
    // If only one type, return its aggregation directly
    if (Object.keys(aggregated).length === 1) {
      return Object.values(aggregated)[0];
    }
    
    return aggregated;
  }

  /**
   * Group weighted results by type
   */
  private groupByType(
    weightedResults: Array<{ result: BMadResult; weight: number }>
  ): Map<string, Array<{ result: BMadResult; weight: number }>> {
    const groups = new Map<string, Array<{ result: BMadResult; weight: number }>>();
    
    for (const wr of weightedResults) {
      const type = wr.result.type || 'unknown';
      if (!groups.has(type)) {
        groups.set(type, []);
      }
      groups.get(type)!.push(wr);
    }
    
    return groups;
  }

  /**
   * Aggregate a group of same-type results
   */
  private async aggregateTypeGroup(
    group: Array<{ result: BMadResult; weight: number }>
  ): Promise<any> {
    // Sort by weight descending
    const sorted = group.sort((a, b) => b.weight - a.weight);
    
    // Use threshold to determine how many to include
    const threshold = 0.1; // Include results with weight > 10% of max
    const maxWeight = sorted[0].weight;
    const significant = sorted.filter(wr => wr.weight >= maxWeight * threshold);
    
    if (significant.length === 1) {
      return significant[0].result.output;
    }
    
    // Weighted merge of significant results
    return this.weightedMerge(significant);
  }

  /**
   * Perform weighted merge of results
   */
  private weightedMerge(
    weightedResults: Array<{ result: BMadResult; weight: number }>
  ): any {
    // For objects, merge with weight consideration
    if (this.areAllObjects(weightedResults.map(wr => wr.result.output))) {
      return this.weightedObjectMerge(weightedResults);
    }
    
    // For arrays, concatenate and deduplicate
    if (this.areAllArrays(weightedResults.map(wr => wr.result.output))) {
      return this.weightedArrayMerge(weightedResults);
    }
    
    // For primitives, return highest weight
    return weightedResults[0].result.output;
  }

  /**
   * Weighted merge for objects
   */
  private weightedObjectMerge(
    weightedResults: Array<{ result: BMadResult; weight: number }>
  ): any {
    const merged: Record<string, any> = {};
    const fieldWeights: Record<string, number> = {};
    
    for (const { result, weight } of weightedResults) {
      const output = result.output;
      
      if (typeof output === 'object' && output !== null) {
        for (const [key, value] of Object.entries(output)) {
          if (!merged.hasOwnProperty(key) || weight > (fieldWeights[key] || 0)) {
            merged[key] = value;
            fieldWeights[key] = weight;
          }
        }
      }
    }
    
    return merged;
  }

  /**
   * Weighted merge for arrays
   */
  private weightedArrayMerge(
    weightedResults: Array<{ result: BMadResult; weight: number }>
  ): any[] {
    const items = new Map<string, { value: any; weight: number }>();
    
    for (const { result, weight } of weightedResults) {
      if (Array.isArray(result.output)) {
        for (const item of result.output) {
          const key = JSON.stringify(item);
          const existing = items.get(key);
          
          if (!existing || weight > existing.weight) {
            items.set(key, { value: item, weight });
          }
        }
      }
    }
    
    // Sort by weight and return values
    return Array.from(items.values())
      .sort((a, b) => b.weight - a.weight)
      .map(item => item.value);
  }

  /**
   * Calculate weighted confidence
   */
  private calculateWeightedConfidence(
    weightedResults: Array<{ result: BMadResult; weight: number }>
  ): number {
    if (weightedResults.length === 0) return 0;
    
    let totalWeight = 0;
    let weightedConfidence = 0;
    
    for (const { result, weight } of weightedResults) {
      const confidence = result.confidence || 0.5;
      weightedConfidence += confidence * weight;
      totalWeight += weight;
    }
    
    if (totalWeight === 0) return 0.5;
    
    return Number((weightedConfidence / totalWeight).toFixed(4));
  }

  /**
   * Check if all values are objects
   */
  private areAllObjects(values: any[]): boolean {
    return values.every(v => typeof v === 'object' && v !== null && !Array.isArray(v));
  }

  /**
   * Check if all values are arrays
   */
  private areAllArrays(values: any[]): boolean {
    return values.every(v => Array.isArray(v));
  }

  /**
   * Calculate variance of numbers
   */
  private calculateVariance(numbers: number[]): number {
    if (numbers.length < 2) return 0;
    
    const mean = numbers.reduce((a, b) => a + b, 0) / numbers.length;
    const squaredDiffs = numbers.map(n => Math.pow(n - mean, 2));
    return squaredDiffs.reduce((a, b) => a + b, 0) / numbers.length;
  }
}
