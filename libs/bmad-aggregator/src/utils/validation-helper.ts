/**
 * @fileoverview Validation helper for aggregation inputs
 * @module @forge/bmad-aggregator/utils
 * @version 1.0.0
 */

import { BMadResult, AggregationItem, AggregationConfig } from '../types';

/**
 * Validation helper for aggregation system
 */
export class ValidationHelper {
  /**
   * Validate BMad results array
   */
  validateResults(results: BMadResult[]): boolean {
    if (!Array.isArray(results)) return false;
    
    for (const result of results) {
      if (!this.validateResult(result)) {
        return false;
      }
    }
    
    return true;
  }

  /**
   * Validate individual result
   */
  validateResult(result: BMadResult): boolean {
    // Check required fields
    if (!result || typeof result !== 'object') return false;
    if (!result.id || typeof result.id !== 'string') return false;
    if (!result.type || typeof result.type !== 'string') return false;
    
    // Check optional fields if present
    if (result.confidence !== undefined) {
      if (typeof result.confidence !== 'number' || 
          result.confidence < 0 || 
          result.confidence > 1) {
        return false;
      }
    }
    
    if (result.parentId !== undefined && typeof result.parentId !== 'string') {
      return false;
    }
    
    if (result.timestamp !== undefined) {
      const date = new Date(result.timestamp);
      if (isNaN(date.getTime())) {
        return false;
      }
    }
    
    return true;
  }

  /**
   * Validate aggregation item
   */
  validateAggregationItem(item: AggregationItem): boolean {
    if (!item || typeof item !== 'object') return false;
    if (!item.id || typeof item.id !== 'string') return false;
    if (!item.sourceId || typeof item.sourceId !== 'string') return false;
    if (!item.type || typeof item.type !== 'string') return false;
    
    // Validate confidence
    if (typeof item.confidence !== 'number' || 
        item.confidence < 0 || 
        item.confidence > 1) {
      return false;
    }
    
    // Validate timestamp
    if (!(item.timestamp instanceof Date) || isNaN(item.timestamp.getTime())) {
      return false;
    }
    
    // Validate weight if present
    if (item.weight !== undefined) {
      if (typeof item.weight !== 'number' || item.weight < 0) {
        return false;
      }
    }
    
    return true;
  }

  /**
   * Validate aggregation configuration
   */
  validateConfig(config: AggregationConfig): boolean {
    if (!config || typeof config !== 'object') return false;
    
    // Validate required fields
    if (!config.strategy || typeof config.strategy !== 'string') return false;
    if (!config.conflictResolution || typeof config.conflictResolution !== 'string') return false;
    
    // Validate numeric fields
    const numericFields = ['maxDepth', 'parallelism', 'timeout'];
    for (const field of numericFields) {
      if (typeof (config as any)[field] !== 'number' || (config as any)[field] <= 0) {
        return false;
      }
    }
    
    // Validate retry policy
    if (!this.validateRetryPolicy(config.retryPolicy)) return false;
    
    // Validate thresholds
    if (!this.validateThresholds(config.thresholds)) return false;
    
    // Validate weights if present
    if (config.weights && !this.validateWeights(config.weights)) {
      return false;
    }
    
    return true;
  }

  /**
   * Validate retry policy
   */
  private validateRetryPolicy(policy: any): boolean {
    if (!policy || typeof policy !== 'object') return false;
    
    if (typeof policy.maxRetries !== 'number' || policy.maxRetries < 0) {
      return false;
    }
    
    if (!['linear', 'exponential'].includes(policy.backoff)) {
      return false;
    }
    
    if (typeof policy.initialDelay !== 'number' || policy.initialDelay < 0) {
      return false;
    }
    
    if (typeof policy.maxDelay !== 'number' || policy.maxDelay < policy.initialDelay) {
      return false;
    }
    
    return true;
  }

  /**
   * Validate thresholds
   */
  private validateThresholds(thresholds: any): boolean {
    if (!thresholds || typeof thresholds !== 'object') return false;
    
    const fields = [
      'minConfidence',
      'maxConflicts',
      'consensusThreshold',
      'qualityThreshold',
      'timeoutThreshold'
    ];
    
    for (const field of fields) {
      const value = thresholds[field];
      if (typeof value !== 'number') return false;
      
      // Special validation for confidence/threshold values
      if (field.includes('Confidence') || field.includes('Threshold')) {
        if (field !== 'maxConflicts' && field !== 'timeoutThreshold') {
          if (value < 0 || value > 1) return false;
        }
      }
      
      // Special validation for counts
      if (field === 'maxConflicts' && value < 0) return false;
      if (field === 'timeoutThreshold' && value <= 0) return false;
    }
    
    return true;
  }

  /**
   * Validate weight configuration
   */
  private validateWeights(weights: any): boolean {
    if (!weights || typeof weights !== 'object') return false;
    
    const standardWeights = ['confidence', 'recency', 'source', 'quality'];
    let totalWeight = 0;
    
    for (const weight of standardWeights) {
      const value = weights[weight];
      if (typeof value !== 'number' || value < 0 || value > 1) {
        return false;
      }
      totalWeight += value;
    }
    
    // Weights should sum to approximately 1
    if (Math.abs(totalWeight - 1.0) > 0.01) {
      return false;
    }
    
    // Validate custom weights if present
    if (weights.custom) {
      if (typeof weights.custom !== 'object') return false;
      
      for (const value of Object.values(weights.custom)) {
        if (typeof value !== 'number' || (value as number) < 0 || (value as number) > 1) {
          return false;
        }
      }
    }
    
    return true;
  }

  /**
   * Validate hierarchy relationships
   */
  validateHierarchy(results: BMadResult[]): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    const idSet = new Set(results.map(r => r.id));
    
    for (const result of results) {
      if (result.parentId && !idSet.has(result.parentId)) {
        errors.push(`Orphaned node: ${result.id} references non-existent parent ${result.parentId}`);
      }
    }
    
    // Check for circular dependencies
    const circularCheck = this.checkCircularDependencies(results);
    if (!circularCheck.valid) {
      errors.push(...circularCheck.errors);
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Check for circular dependencies
   */
  private checkCircularDependencies(
    results: BMadResult[]
  ): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    
    const hasCircularDependency = (id: string, resultMap: Map<string, BMadResult>): boolean => {
      visited.add(id);
      recursionStack.add(id);
      
      const result = resultMap.get(id);
      if (result?.parentId) {
        if (!visited.has(result.parentId)) {
          if (hasCircularDependency(result.parentId, resultMap)) {
            return true;
          }
        } else if (recursionStack.has(result.parentId)) {
          errors.push(`Circular dependency detected: ${id} -> ${result.parentId}`);
          return true;
        }
      }
      
      recursionStack.delete(id);
      return false;
    };
    
    const resultMap = new Map(results.map(r => [r.id, r]));
    
    for (const result of results) {
      if (!visited.has(result.id)) {
        if (hasCircularDependency(result.id, resultMap)) {
          return { valid: false, errors };
        }
      }
    }
    
    return { valid: true, errors: [] };
  }

  /**
   * Sanitize results for processing
   */
  sanitizeResults(results: BMadResult[]): BMadResult[] {
    return results.map(result => ({
      ...result,
      id: this.sanitizeString(result.id),
      type: this.sanitizeString(result.type),
      parentId: result.parentId ? this.sanitizeString(result.parentId) : undefined,
      confidence: this.clampNumber(result.confidence || 0.5, 0, 1),
      timestamp: result.timestamp || new Date().toISOString()
    }));
  }

  /**
   * Sanitize string value
   */
  private sanitizeString(value: string): string {
    return value.trim().replace(/[^\w\-_.]/g, '');
  }

  /**
   * Clamp number to range
   */
  private clampNumber(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}
