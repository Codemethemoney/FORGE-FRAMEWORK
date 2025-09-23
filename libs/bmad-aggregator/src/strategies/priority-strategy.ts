/**
 * @fileoverview Priority Strategy for ordered aggregation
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
 * Priority strategy that aggregates based on priority ordering
 */
export class PriorityStrategy implements IAggregationStrategy {
  type = AggregationStrategyType.PRIORITY;
  name = 'Priority Strategy';

  /**
   * Aggregate results based on priority
   */
  async aggregate(results: BMadResult[], config?: AggregationConfig): Promise<AggregatedResult> {
    const aggregationId = uuidv4();
    const startTime = new Date();
    
    // Sort results by priority
    const prioritized = this.prioritizeResults(results);
    
    // Build output respecting priority
    const finalOutput = await this.buildPrioritizedOutput(prioritized);
    
    // Calculate confidence based on priority alignment
    const confidence = this.calculatePriorityConfidence(prioritized);
    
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
        history: [{
          timestamp: new Date(),
          action: 'priority_ordering',
          details: `Ordered ${results.length} results by priority`
        }],
        configuration: config!
      }
    };
  }

  /**
   * Check if strategy can be applied
   */
  canApply(results: BMadResult[]): boolean {
    // Check if results have priority information
    return results.some(r => 
      r.metadata?.priority !== undefined ||
      r.metadata?.order !== undefined ||
      r.metadata?.importance !== undefined
    );
  }

  /**
   * Calculate strategy efficiency
   */
  calculateEfficiency(results: BMadResult[]): number {
    // Efficiency based on priority clarity
    const hasPriority = results.filter(r => 
      r.metadata?.priority !== undefined
    ).length;
    
    return hasPriority / results.length;
  }

  /**
   * Get strategy metadata
   */
  getMetadata(): Record<string, any> {
    return {
      description: 'Aggregates based on explicit priority ordering',
      complexity: 'O(n log n)',
      bestFor: ['ordered results', 'tiered processing', 'fallback chains'],
      limitations: ['requires priority metadata', 'may ignore lower priority items']
    };
  }

  /**
   * Prioritize results based on various factors
   */
  private prioritizeResults(results: BMadResult[]): BMadResult[] {
    return results.sort((a, b) => {
      // Compare explicit priority
      const aPriority = this.extractPriority(a);
      const bPriority = this.extractPriority(b);
      
      if (aPriority !== bPriority) {
        return aPriority - bPriority; // Lower number = higher priority
      }
      
      // Compare confidence as secondary criterion
      const aConfidence = a.confidence || 0.5;
      const bConfidence = b.confidence || 0.5;
      
      if (aConfidence !== bConfidence) {
        return bConfidence - aConfidence; // Higher confidence first
      }
      
      // Compare timestamp as tertiary criterion
      const aTime = a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const bTime = b.timestamp ? new Date(b.timestamp).getTime() : 0;
      
      return bTime - aTime; // Newer first
    });
  }

  /**
   * Extract priority from result
   */
  private extractPriority(result: BMadResult): number {
    if (result.metadata?.priority !== undefined) {
      return Number(result.metadata.priority);
    }
    
    if (result.metadata?.order !== undefined) {
      return Number(result.metadata.order);
    }
    
    if (result.metadata?.importance !== undefined) {
      // Convert importance (high/medium/low) to numeric
      const importance = String(result.metadata.importance).toLowerCase();
      switch (importance) {
        case 'critical': return 0;
        case 'high': return 1;
        case 'medium': return 2;
        case 'low': return 3;
        default: return 4;
      }
    }
    
    // Default priority
    return 5;
  }

  /**
   * Build output respecting priority order
   */
  private async buildPrioritizedOutput(prioritized: BMadResult[]): Promise<any> {
    if (prioritized.length === 0) return null;
    
    // Group by type while maintaining priority order
    const typeGroups = new Map<string, BMadResult[]>();
    const typeFirstPriority = new Map<string, number>();
    
    for (let i = 0; i < prioritized.length; i++) {
      const result = prioritized[i];
      const type = result.type || 'default';
      
      if (!typeGroups.has(type)) {
        typeGroups.set(type, []);
        typeFirstPriority.set(type, i); // Track first occurrence priority
      }
      
      typeGroups.get(type)!.push(result);
    }
    
    // Sort types by their first occurrence priority
    const sortedTypes = Array.from(typeGroups.keys()).sort((a, b) => {
      const aPrio = typeFirstPriority.get(a)!;
      const bPrio = typeFirstPriority.get(b)!;
      return aPrio - bPrio;
    });
    
    // Build output
    if (sortedTypes.length === 1) {
      // Single type - use cascade approach
      return this.cascadeMerge(typeGroups.get(sortedTypes[0])!);
    }
    
    // Multiple types - structure with priority order
    const output: Record<string, any> = {};
    
    for (const type of sortedTypes) {
      const results = typeGroups.get(type)!;
      output[type] = await this.cascadeMerge(results);
    }
    
    return output;
  }

  /**
   * Cascade merge respecting priority
   */
  private cascadeMerge(prioritized: BMadResult[]): any {
    if (prioritized.length === 0) return null;
    if (prioritized.length === 1) return prioritized[0].output;
    
    // Start with highest priority
    let merged = this.deepClone(prioritized[0].output);
    
    // Cascade through lower priorities, only adding missing fields
    for (let i = 1; i < prioritized.length; i++) {
      merged = this.cascadeUpdate(merged, prioritized[i].output);
    }
    
    return merged;
  }

  /**
   * Update target with source, preserving existing values
   */
  private cascadeUpdate(target: any, source: any): any {
    if (source === null || source === undefined) {
      return target;
    }
    
    if (target === null || target === undefined) {
      return source;
    }
    
    // Handle arrays - concatenate unique items
    if (Array.isArray(target) && Array.isArray(source)) {
      const combined = [...target];
      for (const item of source) {
        const exists = combined.some(existing => 
          JSON.stringify(existing) === JSON.stringify(item)
        );
        if (!exists) {
          combined.push(item);
        }
      }
      return combined;
    }
    
    // Handle objects - cascade merge
    if (typeof target === 'object' && typeof source === 'object') {
      const result = { ...target };
      
      for (const key in source) {
        if (source.hasOwnProperty(key)) {
          if (!result.hasOwnProperty(key)) {
            // Add missing field
            result[key] = source[key];
          } else if (typeof result[key] === 'object' && typeof source[key] === 'object') {
            // Recursive cascade for nested objects
            result[key] = this.cascadeUpdate(result[key], source[key]);
          }
          // Existing primitive values are preserved
        }
      }
      
      return result;
    }
    
    // For primitives, target wins (higher priority)
    return target;
  }

  /**
   * Deep clone an object
   */
  private deepClone(obj: any): any {
    if (obj === null || typeof obj !== 'object') {
      return obj;
    }
    
    if (Array.isArray(obj)) {
      return obj.map(item => this.deepClone(item));
    }
    
    const cloned: Record<string, any> = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        cloned[key] = this.deepClone(obj[key]);
      }
    }
    
    return cloned;
  }

  /**
   * Calculate confidence based on priority alignment
   */
  private calculatePriorityConfidence(prioritized: BMadResult[]): number {
    if (prioritized.length === 0) return 0;
    
    // Weight confidence by priority
    let weightedSum = 0;
    let weightTotal = 0;
    
    for (let i = 0; i < prioritized.length; i++) {
      const result = prioritized[i];
      const confidence = result.confidence || 0.5;
      
      // Exponential decay for lower priorities
      const weight = Math.pow(0.8, i);
      
      weightedSum += confidence * weight;
      weightTotal += weight;
    }
    
    if (weightTotal === 0) return 0.5;
    
    return Number((weightedSum / weightTotal).toFixed(4));
  }
}
