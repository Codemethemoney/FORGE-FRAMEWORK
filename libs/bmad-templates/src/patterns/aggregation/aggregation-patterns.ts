/**
 * @fileoverview Aggregation Patterns for B-MAD Templates
 * @module @forge/bmad-templates/patterns/aggregation
 */

import type { BMadResult } from '../../types';

/**
 * Aggregation pattern interface
 */
export interface AggregationPattern {
  id: string;
  name: string;
  description: string;
  aggregate: (results: BMadResult[]) => BMadResult;
  validate?: (results: BMadResult[]) => boolean;
  priority?: number;
}

/**
 * Merge aggregation pattern
 * Combines all results into a single result
 */
export class MergeAggregationPattern implements AggregationPattern {
  id = 'merge-aggregation';
  name = 'Merge Aggregation';
  description = 'Combine all results preserving all data';
  priority = 1;
  
  aggregate(results: BMadResult[]): BMadResult {
    if (results.length === 0) {
      throw new Error('No results to aggregate');
    }
    
    const merged: BMadResult = {
      taskId: `merged-${Date.now()}`,
      success: results.every(r => r.success),
      outputs: results.flatMap(r => r.outputs || []),
      metrics: this.mergeMetrics(results),
      validations: results.flatMap(r => r.validations || []),
      artifacts: results.flatMap(r => r.artifacts || []),
      confidence: this.calculateAverageConfidence(results),
      metadata: this.mergeMetadata(results)
    };
    
    return merged;
  }
  
  private mergeMetrics(results: BMadResult[]): any {
    const metrics: any = {};
    
    results.forEach(result => {
      if (result.metrics) {
        Object.entries(result.metrics).forEach(([key, value]) => {
          if (typeof value === 'number') {
            metrics[key] = (metrics[key] || 0) + value;
          } else {
            metrics[key] = value;
          }
        });
      }
    });
    
    return metrics;
  }
  
  private calculateAverageConfidence(results: BMadResult[]): number {
    const confidences = results
      .map(r => r.confidence || 0)
      .filter(c => c > 0);
    
    if (confidences.length === 0) return 0;
    
    return confidences.reduce((a, b) => a + b, 0) / confidences.length;
  }
  
  private mergeMetadata(results: BMadResult[]): any {
    const metadata: any = {
      aggregatedAt: new Date(),
      resultCount: results.length,
      sources: results.map(r => r.taskId)
    };
    
    // Merge all metadata
    results.forEach(result => {
      if (result.metadata) {
        Object.entries(result.metadata).forEach(([key, value]) => {
          if (!metadata[key]) {
            metadata[key] = value;
          }
        });
      }
    });
    
    return metadata;
  }
  
  validate(results: BMadResult[]): boolean {
    return results.length > 0;
  }
}

/**
 * Weighted aggregation pattern
 * Combines results based on weights/confidence
 */
export class WeightedAggregationPattern implements AggregationPattern {
  id = 'weighted-aggregation';
  name = 'Weighted Aggregation';
  description = 'Aggregate based on confidence weights';
  priority = 2;
  
  aggregate(results: BMadResult[]): BMadResult {
    const weights = this.calculateWeights(results);
    
    return {
      taskId: `weighted-${Date.now()}`,
      success: this.weightedSuccess(results, weights),
      outputs: this.selectWeightedOutputs(results, weights),
      metrics: this.weightedMetrics(results, weights),
      validations: this.selectValidations(results, weights),
      artifacts: this.selectArtifacts(results, weights),
      confidence: this.weightedConfidence(results, weights),
      metadata: {
        aggregationType: 'weighted',
        weights,
        timestamp: new Date()
      }
    };
  }
  
  private calculateWeights(results: BMadResult[]): number[] {
    const totalConfidence = results.reduce(
      (sum, r) => sum + (r.confidence || 0.5), 
      0
    );
    
    return results.map(r => 
      (r.confidence || 0.5) / totalConfidence
    );
  }
  
  private weightedSuccess(results: BMadResult[], weights: number[]): boolean {
    const weightedSum = results.reduce(
      (sum, r, i) => sum + (r.success ? weights[i] : 0),
      0
    );
    
    return weightedSum > 0.5;
  }
  
  private selectWeightedOutputs(results: BMadResult[], weights: number[]): any[] {
    const outputs: any[] = [];
    
    results.forEach((result, index) => {
      if (weights[index] > 0.1) { // Only include significant contributors
        outputs.push(...(result.outputs || []));
      }
    });
    
    return outputs;
  }
  
  private weightedMetrics(results: BMadResult[], weights: number[]): any {
    const metrics: any = {};
    
    results.forEach((result, index) => {
      if (result.metrics) {
        Object.entries(result.metrics).forEach(([key, value]) => {
          if (typeof value === 'number') {
            metrics[key] = (metrics[key] || 0) + value * weights[index];
          }
        });
      }
    });
    
    return metrics;
  }
  
  private selectValidations(results: BMadResult[], weights: number[]): any[] {
    const validations: any[] = [];
    
    results.forEach((result, index) => {
      if (weights[index] > 0.2 && result.validations) {
        validations.push(...result.validations);
      }
    });
    
    return validations;
  }
  
  private selectArtifacts(results: BMadResult[], weights: number[]): any[] {
    const artifacts: any[] = [];
    
    results.forEach((result, index) => {
      if (weights[index] > 0.15 && result.artifacts) {
        artifacts.push(...result.artifacts);
      }
    });
    
    return artifacts;
  }
  
  private weightedConfidence(results: BMadResult[], weights: number[]): number {
    return results.reduce(
      (sum, r, i) => sum + (r.confidence || 0) * weights[i],
      0
    );
  }
}

/**
 * Consensus aggregation pattern
 * Uses majority voting for decisions
 */
export class ConsensusAggregationPattern implements AggregationPattern {
  id = 'consensus-aggregation';
  name = 'Consensus Aggregation';
  description = 'Aggregate using majority consensus';
  priority = 3;
  
  aggregate(results: BMadResult[]): BMadResult {
    const consensus = this.findConsensus(results);
    
    return {
      taskId: `consensus-${Date.now()}`,
      success: consensus.success,
      outputs: consensus.outputs,
      metrics: this.aggregateMetrics(results),
      validations: consensus.validations,
      artifacts: consensus.artifacts,
      confidence: consensus.confidence,
      metadata: {
        aggregationType: 'consensus',
        agreementLevel: consensus.agreementLevel,
        totalVotes: results.length,
        timestamp: new Date()
      }
    };
  }
  
  private findConsensus(results: BMadResult[]): any {
    // Success consensus
    const successVotes = results.filter(r => r.success).length;
    const success = successVotes > results.length / 2;
    
    // Output consensus (take most common outputs)
    const outputCounts = new Map<string, number>();
    results.forEach(result => {
      (result.outputs || []).forEach(output => {
        const key = JSON.stringify(output);
        outputCounts.set(key, (outputCounts.get(key) || 0) + 1);
      });
    });
    
    // Select outputs that appear in majority
    const threshold = results.length / 2;
    const consensusOutputs: any[] = [];
    outputCounts.forEach((count, key) => {
      if (count >= threshold) {
        consensusOutputs.push(JSON.parse(key));
      }
    });
    
    // Validation consensus
    const validationCounts = new Map<string, number>();
    results.forEach(result => {
      (result.validations || []).forEach(validation => {
        const key = `${validation.type}:${validation.passed}`;
        validationCounts.set(key, (validationCounts.get(key) || 0) + 1);
      });
    });
    
    const consensusValidations: any[] = [];
    validationCounts.forEach((count, key) => {
      if (count >= threshold) {
        const [type, passed] = key.split(':');
        consensusValidations.push({ type, passed: passed === 'true' });
      }
    });
    
    // Calculate agreement level
    const agreementLevel = Math.max(
      successVotes / results.length,
      consensusOutputs.length > 0 ? 0.7 : 0.3
    );
    
    return {
      success,
      outputs: consensusOutputs,
      validations: consensusValidations,
      artifacts: results.flatMap(r => r.artifacts || []),
      confidence: agreementLevel,
      agreementLevel
    };
  }
  
  private aggregateMetrics(results: BMadResult[]): any {
    const metrics: any = {};
    
    // Calculate median for numeric metrics
    const metricValues: Map<string, number[]> = new Map();
    
    results.forEach(result => {
      if (result.metrics) {
        Object.entries(result.metrics).forEach(([key, value]) => {
          if (typeof value === 'number') {
            if (!metricValues.has(key)) {
              metricValues.set(key, []);
            }
            metricValues.get(key)!.push(value);
          }
        });
      }
    });
    
    metricValues.forEach((values, key) => {
      values.sort((a, b) => a - b);
      const mid = Math.floor(values.length / 2);
      metrics[key] = values.length % 2 
        ? values[mid]
        : (values[mid - 1] + values[mid]) / 2;
    });
    
    return metrics;
  }
}

/**
 * Priority aggregation pattern
 * Aggregates based on task priority
 */
export class PriorityAggregationPattern implements AggregationPattern {
  id = 'priority-aggregation';
  name = 'Priority Aggregation';
  description = 'Aggregate based on result priority';
  priority = 4;
  
  aggregate(results: BMadResult[]): BMadResult {
    // Sort by priority (assuming it's in metadata)
    const sorted = [...results].sort((a, b) => {
      const aPriority = a.metadata?.priority || 0;
      const bPriority = b.metadata?.priority || 0;
      return bPriority - aPriority;
    });
    
    // Take highest priority result as base
    const primary = sorted[0];
    
    return {
      taskId: `priority-${Date.now()}`,
      success: primary.success,
      outputs: this.collectPriorityOutputs(sorted),
      metrics: this.aggregatePriorityMetrics(sorted),
      validations: primary.validations || [],
      artifacts: this.collectPriorityArtifacts(sorted),
      confidence: primary.confidence || 0,
      metadata: {
        aggregationType: 'priority',
        primaryTaskId: primary.taskId,
        priorities: sorted.map(r => ({
          taskId: r.taskId,
          priority: r.metadata?.priority || 0
        })),
        timestamp: new Date()
      }
    };
  }
  
  private collectPriorityOutputs(sorted: BMadResult[]): any[] {
    const outputs: any[] = [];
    const seen = new Set<string>();
    
    // Collect outputs in priority order, avoiding duplicates
    sorted.forEach(result => {
      (result.outputs || []).forEach(output => {
        const key = JSON.stringify(output);
        if (!seen.has(key)) {
          seen.add(key);
          outputs.push(output);
        }
      });
    });
    
    return outputs;
  }
  
  private aggregatePriorityMetrics(sorted: BMadResult[]): any {
    const metrics: any = {};
    
    // Use metrics from highest priority tasks
    sorted.slice(0, 3).forEach(result => {
      if (result.metrics) {
        Object.entries(result.metrics).forEach(([key, value]) => {
          if (!metrics[key]) {
            metrics[key] = value;
          }
        });
      }
    });
    
    return metrics;
  }
  
  private collectPriorityArtifacts(sorted: BMadResult[]): any[] {
    const artifacts: any[] = [];
    
    // Collect artifacts from high-priority results only
    sorted.slice(0, Math.min(5, sorted.length)).forEach(result => {
      artifacts.push(...(result.artifacts || []));
    });
    
    return artifacts;
  }
}

/**
 * Hierarchical aggregation pattern
 * Aggregates results respecting task hierarchy
 */
export class HierarchicalAggregationPattern implements AggregationPattern {
  id = 'hierarchical-aggregation';
  name = 'Hierarchical Aggregation';
  description = 'Aggregate respecting task hierarchy';
  priority = 5;
  
  aggregate(results: BMadResult[]): BMadResult {
    // Build hierarchy tree
    const tree = this.buildHierarchy(results);
    
    // Aggregate from leaves to root
    const aggregated = this.aggregateTree(tree);
    
    return {
      taskId: `hierarchical-${Date.now()}`,
      success: aggregated.success,
      outputs: aggregated.outputs,
      metrics: aggregated.metrics,
      validations: aggregated.validations,
      artifacts: aggregated.artifacts,
      confidence: aggregated.confidence,
      metadata: {
        aggregationType: 'hierarchical',
        levels: tree.depth,
        nodeCount: tree.nodeCount,
        timestamp: new Date()
      }
    };
  }
  
  private buildHierarchy(results: BMadResult[]): any {
    const nodes = new Map<string, any>();
    
    // Create nodes
    results.forEach(result => {
      nodes.set(result.taskId, {
        result,
        children: [],
        parent: result.metadata?.parentId
      });
    });
    
    // Build parent-child relationships
    nodes.forEach(node => {
      if (node.parent && nodes.has(node.parent)) {
        nodes.get(node.parent)!.children.push(node);
      }
    });
    
    // Find root nodes
    const roots = Array.from(nodes.values())
      .filter(node => !node.parent);
    
    // Calculate tree depth
    const calculateDepth = (node: any, depth = 0): number => {
      if (node.children.length === 0) return depth;
      return Math.max(
        ...node.children.map((child: any) => 
          calculateDepth(child, depth + 1)
        )
      );
    };
    
    return {
      roots,
      nodes,
      depth: Math.max(...roots.map(r => calculateDepth(r))),
      nodeCount: nodes.size
    };
  }
  
  private aggregateTree(tree: any): any {
    // Aggregate each subtree
    const aggregateNode = (node: any): any => {
      if (node.children.length === 0) {
        // Leaf node
        return node.result;
      }
      
      // Aggregate children first
      const childResults = node.children.map((child: any) => 
        aggregateNode(child)
      );
      
      // Combine with current node
      const combined = [node.result, ...childResults];
      
      return {
        taskId: node.result.taskId,
        success: combined.every(r => r.success),
        outputs: combined.flatMap(r => r.outputs || []),
        metrics: this.mergeMetrics(combined),
        validations: combined.flatMap(r => r.validations || []),
        artifacts: combined.flatMap(r => r.artifacts || []),
        confidence: this.averageConfidence(combined)
      };
    };
    
    // Aggregate all roots
    const rootResults = tree.roots.map((root: any) => aggregateNode(root));
    
    // Final aggregation
    if (rootResults.length === 1) {
      return rootResults[0];
    }
    
    return {
      success: rootResults.every((r: any) => r.success),
      outputs: rootResults.flatMap((r: any) => r.outputs || []),
      metrics: this.mergeMetrics(rootResults),
      validations: rootResults.flatMap((r: any) => r.validations || []),
      artifacts: rootResults.flatMap((r: any) => r.artifacts || []),
      confidence: this.averageConfidence(rootResults)
    };
  }
  
  private mergeMetrics(results: any[]): any {
    const metrics: any = {};
    
    results.forEach(result => {
      if (result.metrics) {
        Object.entries(result.metrics).forEach(([key, value]) => {
          if (typeof value === 'number') {
            metrics[key] = (metrics[key] || 0) + value;
          }
        });
      }
    });
    
    return metrics;
  }
  
  private averageConfidence(results: any[]): number {
    const confidences = results
      .map(r => r.confidence || 0)
      .filter(c => c > 0);
    
    if (confidences.length === 0) return 0;
    
    return confidences.reduce((a, b) => a + b, 0) / confidences.length;
  }
}

/**
 * Aggregation pattern registry
 */
export class AggregationPatternRegistry {
  private patterns: Map<string, AggregationPattern> = new Map();
  
  constructor() {
    this.registerDefaultPatterns();
  }
  
  private registerDefaultPatterns(): void {
    this.register(new MergeAggregationPattern());
    this.register(new WeightedAggregationPattern());
    this.register(new ConsensusAggregationPattern());
    this.register(new PriorityAggregationPattern());
    this.register(new HierarchicalAggregationPattern());
  }
  
  register(pattern: AggregationPattern): void {
    this.patterns.set(pattern.id, pattern);
  }
  
  get(id: string): AggregationPattern | undefined {
    return this.patterns.get(id);
  }
  
  selectBest(results: BMadResult[]): AggregationPattern {
    // Select based on result characteristics
    if (this.hasHierarchy(results)) {
      return this.patterns.get('hierarchical-aggregation')!;
    }
    
    if (this.hasHighVariance(results)) {
      return this.patterns.get('consensus-aggregation')!;
    }
    
    if (this.hasPriorities(results)) {
      return this.patterns.get('priority-aggregation')!;
    }
    
    if (this.hasConfidenceScores(results)) {
      return this.patterns.get('weighted-aggregation')!;
    }
    
    return this.patterns.get('merge-aggregation')!;
  }
  
  private hasHierarchy(results: BMadResult[]): boolean {
    return results.some(r => r.metadata?.parentId);
  }
  
  private hasHighVariance(results: BMadResult[]): boolean {
    const successRate = results.filter(r => r.success).length / results.length;
    return successRate > 0.2 && successRate < 0.8;
  }
  
  private hasPriorities(results: BMadResult[]): boolean {
    return results.some(r => r.metadata?.priority !== undefined);
  }
  
  private hasConfidenceScores(results: BMadResult[]): boolean {
    return results.filter(r => r.confidence && r.confidence > 0).length > 
           results.length * 0.7;
  }
  
  getAll(): AggregationPattern[] {
    return Array.from(this.patterns.values());
  }
}

// Export patterns and registry
export {
  MergeAggregationPattern,
  WeightedAggregationPattern,
  ConsensusAggregationPattern,
  PriorityAggregationPattern,
  HierarchicalAggregationPattern,
  AggregationPatternRegistry
};
