/**
 * @fileoverview Consensus Strategy for majority-based aggregation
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
 * Consensus strategy that uses voting/agreement mechanisms
 */
export class ConsensusStrategy implements IAggregationStrategy {
  type = AggregationStrategyType.CONSENSUS;
  name = 'Consensus Strategy';

  /**
   * Aggregate results through consensus building
   */
  async aggregate(results: BMadResult[], config?: AggregationConfig): Promise<AggregatedResult> {
    const aggregationId = uuidv4();
    const startTime = new Date();
    
    // Build consensus groups
    const consensusGroups = this.buildConsensusGroups(results);
    
    // Find consensus for each group
    const consensusResults = new Map<string, any>();
    const consensusConfidence = new Map<string, number>();
    
    for (const [key, group] of consensusGroups) {
      const { value, confidence } = this.findConsensus(group, config?.thresholds?.consensusThreshold || 0.7);
      consensusResults.set(key, value);
      consensusConfidence.set(key, confidence);
    }
    
    // Create final output
    const finalOutput = this.buildFinalOutput(consensusResults);
    
    // Calculate overall consensus confidence
    const confidence = this.calculateConsensusConfidence(consensusConfidence);
    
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
          action: 'consensus_built',
          details: `Found consensus for ${consensusResults.size} groups`
        }],
        configuration: config!
      }
    };
  }

  /**
   * Check if strategy can be applied
   */
  canApply(results: BMadResult[]): boolean {
    // Need at least 3 results for meaningful consensus
    return results.length >= 3;
  }

  /**
   * Calculate strategy efficiency
   */
  calculateEfficiency(results: BMadResult[]): number {
    // Efficiency based on agreement level
    const groups = this.buildConsensusGroups(results);
    let totalAgreement = 0;
    
    for (const group of groups.values()) {
      const uniqueOutputs = new Set(group.map(r => JSON.stringify(r.output)));
      const agreementRatio = 1 / uniqueOutputs.size;
      totalAgreement += agreementRatio;
    }
    
    return totalAgreement / Math.max(1, groups.size);
  }

  /**
   * Get strategy metadata
   */
  getMetadata(): Record<string, any> {
    return {
      description: 'Finds consensus through majority voting',
      complexity: 'O(n²)',
      bestFor: ['multiple similar results', 'validation scenarios'],
      limitations: ['requires multiple results', 'may lose minority insights']
    };
  }

  /**
   * Build consensus groups based on result types
   */
  private buildConsensusGroups(results: BMadResult[]): Map<string, BMadResult[]> {
    const groups = new Map<string, BMadResult[]>();
    
    for (const result of results) {
      const key = result.type || 'default';
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(result);
    }
    
    return groups;
  }

  /**
   * Find consensus within a group
   */
  private findConsensus(
    group: BMadResult[], 
    threshold: number
  ): { value: any; confidence: number } {
    if (group.length === 0) {
      return { value: null, confidence: 0 };
    }
    
    if (group.length === 1) {
      return { value: group[0].output, confidence: group[0].confidence || 0.5 };
    }
    
    // Count occurrences of each unique output
    const outputCounts = new Map<string, { count: number; value: any; confidence: number }>();
    
    for (const result of group) {
      const key = this.normalizeOutput(result.output);
      
      if (!outputCounts.has(key)) {
        outputCounts.set(key, {
          count: 0,
          value: result.output,
          confidence: 0
        });
      }
      
      const entry = outputCounts.get(key)!;
      entry.count++;
      entry.confidence = Math.max(entry.confidence, result.confidence || 0.5);
    }
    
    // Find the output with highest count
    let maxCount = 0;
    let consensusValue: any = null;
    let consensusConfidence = 0;
    
    for (const entry of outputCounts.values()) {
      if (entry.count > maxCount) {
        maxCount = entry.count;
        consensusValue = entry.value;
        consensusConfidence = entry.confidence;
      }
    }
    
    // Calculate consensus ratio
    const consensusRatio = maxCount / group.length;
    
    // Adjust confidence based on consensus ratio
    const adjustedConfidence = consensusConfidence * consensusRatio;
    
    // If consensus ratio is below threshold, return with lower confidence
    if (consensusRatio < threshold) {
      return {
        value: consensusValue,
        confidence: adjustedConfidence * 0.7 // Penalty for weak consensus
      };
    }
    
    return {
      value: consensusValue,
      confidence: adjustedConfidence
    };
  }

  /**
   * Normalize output for comparison
   */
  private normalizeOutput(output: any): string {
    if (output === null || output === undefined) {
      return 'null';
    }
    
    if (typeof output === 'object') {
      // Sort keys for consistent comparison
      const sorted = this.sortObject(output);
      return JSON.stringify(sorted);
    }
    
    return JSON.stringify(output);
  }

  /**
   * Sort object keys recursively
   */
  private sortObject(obj: any): any {
    if (Array.isArray(obj)) {
      return obj.map(item => this.sortObject(item));
    }
    
    if (obj !== null && typeof obj === 'object') {
      const sorted: Record<string, any> = {};
      const keys = Object.keys(obj).sort();
      
      for (const key of keys) {
        sorted[key] = this.sortObject(obj[key]);
      }
      
      return sorted;
    }
    
    return obj;
  }

  /**
   * Build final output from consensus results
   */
  private buildFinalOutput(consensusResults: Map<string, any>): any {
    if (consensusResults.size === 0) {
      return null;
    }
    
    if (consensusResults.size === 1) {
      return consensusResults.values().next().value;
    }
    
    // Multiple types - structure output
    const output: Record<string, any> = {};
    
    for (const [type, value] of consensusResults) {
      output[type] = value;
    }
    
    return output;
  }

  /**
   * Calculate overall consensus confidence
   */
  private calculateConsensusConfidence(confidences: Map<string, number>): number {
    if (confidences.size === 0) return 0;
    
    const values = Array.from(confidences.values());
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    
    // Apply penalty if there's high variance in confidences
    const variance = this.calculateVariance(values);
    const variancePenalty = Math.min(0.2, variance);
    
    return Number(Math.max(0, avg - variancePenalty).toFixed(4));
  }

  /**
   * Calculate variance
   */
  private calculateVariance(numbers: number[]): number {
    if (numbers.length < 2) return 0;
    
    const mean = numbers.reduce((a, b) => a + b, 0) / numbers.length;
    const squaredDiffs = numbers.map(n => Math.pow(n - mean, 2));
    return squaredDiffs.reduce((a, b) => a + b, 0) / numbers.length;
  }
}
