/**
 * @fileoverview Merge Strategy for combining all results
 * @module @forge/bmad-aggregator/strategies
 * @version 1.0.0
 */

import { 
  IAggregationStrategy, 
  AggregationStrategyType, 
  AggregatedResult,
  AggregationConfig,
  BMadResult,
  AggregationStatus
} from '../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * Merge strategy that combines all results into a unified output
 */
export class MergeStrategy implements IAggregationStrategy {
  type = AggregationStrategyType.MERGE;
  name = 'Merge Strategy';

  /**
   * Aggregate results by merging them together
   */
  async aggregate(results: BMadResult[], config?: AggregationConfig): Promise<AggregatedResult> {
    const aggregationId = uuidv4();
    const startTime = new Date();
    
    // Group results by type
    const groupedResults = this.groupByType(results);
    
    // Merge each group
    const mergedGroups = new Map<string, any>();
    for (const [type, typeResults] of groupedResults) {
      mergedGroups.set(type, await this.mergeGroup(typeResults));
    }
    
    // Create final output
    const finalOutput = this.createFinalOutput(mergedGroups);
    
    // Calculate confidence
    const confidence = this.calculateConfidence(results);
    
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
        strategyEfficiency: 1.0,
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
    // Merge strategy can always be applied as fallback
    return true;
  }

  /**
   * Calculate strategy efficiency
   */
  calculateEfficiency(results: BMadResult[]): number {
    // Merge is most efficient for homogeneous results
    const types = new Set(results.map(r => r.type));
    return 1.0 / types.size;
  }

  /**
   * Get strategy metadata
   */
  getMetadata(): Record<string, any> {
    return {
      description: 'Combines all results through deep merging',
      complexity: 'O(n)',
      bestFor: ['homogeneous data', 'non-conflicting results'],
      limitations: ['may lose granularity', 'conflicts need resolution']
    };
  }

  /**
   * Group results by type
   */
  private groupByType(results: BMadResult[]): Map<string, BMadResult[]> {
    const grouped = new Map<string, BMadResult[]>();
    
    for (const result of results) {
      const type = result.type || 'unknown';
      if (!grouped.has(type)) {
        grouped.set(type, []);
      }
      grouped.get(type)!.push(result);
    }
    
    return grouped;
  }

  /**
   * Merge a group of results
   */
  private async mergeGroup(results: BMadResult[]): Promise<any> {
    if (results.length === 0) return null;
    if (results.length === 1) return results[0].output;
    
    // Deep merge outputs
    let merged: any = {};
    
    for (const result of results) {
      merged = this.deepMerge(merged, result.output);
    }
    
    return merged;
  }

  /**
   * Deep merge two objects
   */
  private deepMerge(target: any, source: any): any {
    if (!source) return target;
    if (!target) return source;
    
    // Handle arrays
    if (Array.isArray(target) && Array.isArray(source)) {
      return [...target, ...source];
    }
    
    // Handle objects
    if (typeof target === 'object' && typeof source === 'object') {
      const result = { ...target };
      
      for (const key in source) {
        if (source.hasOwnProperty(key)) {
          if (key in result && typeof result[key] === 'object' && typeof source[key] === 'object') {
            result[key] = this.deepMerge(result[key], source[key]);
          } else {
            result[key] = source[key];
          }
        }
      }
      
      return result;
    }
    
    // Primitive values - source wins
    return source;
  }

  /**
   * Create final output structure
   */
  private createFinalOutput(mergedGroups: Map<string, any>): any {
    if (mergedGroups.size === 1) {
      // Single type - return merged result directly
      return mergedGroups.values().next().value;
    }
    
    // Multiple types - structure by type
    const output: Record<string, any> = {};
    
    for (const [type, data] of mergedGroups) {
      output[type] = data;
    }
    
    return output;
  }

  /**
   * Calculate aggregate confidence
   */
  private calculateConfidence(results: BMadResult[]): number {
    if (results.length === 0) return 0;
    
    const confidences = results
      .map(r => r.confidence || 0.5)
      .filter(c => c > 0);
    
    if (confidences.length === 0) return 0.5;
    
    // Average confidence
    const avg = confidences.reduce((a, b) => a + b, 0) / confidences.length;
    return Number(avg.toFixed(4));
  }
}
