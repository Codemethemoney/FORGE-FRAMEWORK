/**
 * @fileoverview Hierarchical Strategy for tree-based aggregation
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

interface HierarchyNode {
  id: string;
  result: BMadResult;
  children: HierarchyNode[];
  parent?: HierarchyNode;
  level: number;
  aggregatedOutput?: any;
}

/**
 * Hierarchical strategy for tree-structured result aggregation
 */
export class HierarchicalStrategy implements IAggregationStrategy {
  type = AggregationStrategyType.HIERARCHICAL;
  name = 'Hierarchical Strategy';

  /**
   * Aggregate results following hierarchical structure
   */
  async aggregate(results: BMadResult[], config?: AggregationConfig): Promise<AggregatedResult> {
    const aggregationId = uuidv4();
    const startTime = new Date();
    
    // Build hierarchy tree
    const rootNodes = this.buildHierarchy(results);
    
    // Aggregate from leaves to root
    const aggregatedRoots = await Promise.all(
      rootNodes.map(root => this.aggregateNode(root))
    );
    
    // Combine root aggregations
    const finalOutput = this.combineRoots(aggregatedRoots);
    
    // Calculate hierarchical confidence
    const confidence = this.calculateHierarchicalConfidence(rootNodes);
    
    // Count tree statistics
    const stats = this.calculateTreeStats(rootNodes);
    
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
        depth: stats.maxDepth,
        history: [{
          timestamp: new Date(),
          action: 'hierarchy_built',
          details: `Trees: ${rootNodes.length}, Max depth: ${stats.maxDepth}, Leaves: ${stats.leafCount}`
        }],
        configuration: config!
      }
    };
  }

  /**
   * Check if strategy can be applied
   */
  canApply(results: BMadResult[]): boolean {
    // Check for hierarchical relationships
    return results.some(r => r.parentId !== undefined);
  }

  /**
   * Calculate strategy efficiency
   */
  calculateEfficiency(results: BMadResult[]): number {
    // Efficiency based on hierarchy completeness
    const hasParent = results.filter(r => r.parentId).length;
    const orphans = results.filter(r => 
      r.parentId && !results.find(p => p.id === r.parentId)
    ).length;
    
    if (results.length === 0) return 0;
    
    const completeness = 1 - (orphans / results.length);
    const hierarchyRatio = hasParent / results.length;
    
    return (completeness * 0.6) + (hierarchyRatio * 0.4);
  }

  /**
   * Get strategy metadata
   */
  getMetadata(): Record<string, any> {
    return {
      description: 'Bottom-up aggregation following parent-child relationships',
      complexity: 'O(n log n)',
      bestFor: ['tree-structured data', 'decomposed tasks', 'nested results'],
      limitations: ['requires parent-child relationships', 'orphaned nodes reduce efficiency']
    };
  }

  /**
   * Build hierarchy tree from results
   */
  private buildHierarchy(results: BMadResult[]): HierarchyNode[] {
    const nodeMap = new Map<string, HierarchyNode>();
    const rootNodes: HierarchyNode[] = [];
    
    // Create nodes
    for (const result of results) {
      const node: HierarchyNode = {
        id: result.id,
        result,
        children: [],
        level: 0
      };
      nodeMap.set(result.id, node);
    }
    
    // Build relationships
    for (const result of results) {
      const node = nodeMap.get(result.id)!;
      
      if (result.parentId) {
        const parent = nodeMap.get(result.parentId);
        if (parent) {
          parent.children.push(node);
          node.parent = parent;
        } else {
          // Orphaned node - treat as root
          rootNodes.push(node);
        }
      } else {
        // No parent - it's a root
        rootNodes.push(node);
      }
    }
    
    // Calculate levels
    for (const root of rootNodes) {
      this.calculateLevels(root, 0);
    }
    
    return rootNodes;
  }

  /**
   * Calculate node levels recursively
   */
  private calculateLevels(node: HierarchyNode, level: number): void {
    node.level = level;
    for (const child of node.children) {
      this.calculateLevels(child, level + 1);
    }
  }

  /**
   * Aggregate a node and its children (bottom-up)
   */
  private async aggregateNode(node: HierarchyNode): Promise<any> {
    // Base case: leaf node
    if (node.children.length === 0) {
      node.aggregatedOutput = node.result.output;
      return node.aggregatedOutput;
    }
    
    // Recursively aggregate children
    const childAggregations = await Promise.all(
      node.children.map(child => this.aggregateNode(child))
    );
    
    // Combine current node with aggregated children
    node.aggregatedOutput = this.combineNodeWithChildren(
      node.result.output,
      childAggregations,
      node
    );
    
    return node.aggregatedOutput;
  }

  /**
   * Combine parent output with children aggregations
   */
  private combineNodeWithChildren(
    parentOutput: any,
    childAggregations: any[],
    node: HierarchyNode
  ): any {
    // If parent output is null, return combined children
    if (parentOutput === null || parentOutput === undefined) {
      return this.mergeChildren(childAggregations);
    }
    
    // If no children aggregations, return parent
    if (childAggregations.length === 0) {
      return parentOutput;
    }
    
    // Combine based on output type
    if (typeof parentOutput === 'object' && !Array.isArray(parentOutput)) {
      // Object: add children under special key or merge
      const combined = { ...parentOutput };
      
      // Check if parent has a designated children field
      if (combined.children !== undefined) {
        combined.children = childAggregations;
      } else if (combined.subtasks !== undefined) {
        combined.subtasks = childAggregations;
      } else if (combined.components !== undefined) {
        combined.components = childAggregations;
      } else {
        // Add as _children to avoid conflicts
        combined._children = childAggregations;
        
        // Also try intelligent merging
        const mergedChildren = this.mergeChildren(childAggregations);
        if (typeof mergedChildren === 'object' && !Array.isArray(mergedChildren)) {
          // Merge child properties into parent
          for (const [key, value] of Object.entries(mergedChildren)) {
            if (!combined.hasOwnProperty(key)) {
              combined[key] = value;
            }
          }
        }
      }
      
      return combined;
    }
    
    // Array: concatenate
    if (Array.isArray(parentOutput)) {
      return [...parentOutput, ...childAggregations.flat()];
    }
    
    // Primitive: create structured output
    return {
      value: parentOutput,
      children: childAggregations
    };
  }

  /**
   * Merge multiple children aggregations
   */
  private mergeChildren(childAggregations: any[]): any {
    if (childAggregations.length === 0) return null;
    if (childAggregations.length === 1) return childAggregations[0];
    
    // Check if all children are objects
    const allObjects = childAggregations.every(c => 
      typeof c === 'object' && c !== null && !Array.isArray(c)
    );
    
    if (allObjects) {
      // Deep merge objects
      let merged: Record<string, any> = {};
      for (const child of childAggregations) {
        merged = this.deepMerge(merged, child);
      }
      return merged;
    }
    
    // Check if all children are arrays
    const allArrays = childAggregations.every(c => Array.isArray(c));
    if (allArrays) {
      return childAggregations.flat();
    }
    
    // Mixed types - return as array
    return childAggregations;
  }

  /**
   * Deep merge two objects
   */
  private deepMerge(target: any, source: any): any {
    if (!source) return target;
    if (!target) return source;
    
    const result = { ...target };
    
    for (const key in source) {
      if (source.hasOwnProperty(key)) {
        if (key in result && 
            typeof result[key] === 'object' && 
            typeof source[key] === 'object' &&
            !Array.isArray(result[key]) &&
            !Array.isArray(source[key])) {
          result[key] = this.deepMerge(result[key], source[key]);
        } else if (key in result && 
                   Array.isArray(result[key]) && 
                   Array.isArray(source[key])) {
          result[key] = [...result[key], ...source[key]];
        } else {
          result[key] = source[key];
        }
      }
    }
    
    return result;
  }

  /**
   * Combine multiple root aggregations
   */
  private combineRoots(roots: any[]): any {
    if (roots.length === 0) return null;
    if (roots.length === 1) return roots[0];
    
    // Multiple roots - structure them
    return {
      roots: roots,
      merged: this.mergeChildren(roots)
    };
  }

  /**
   * Calculate confidence for hierarchical structure
   */
  private calculateHierarchicalConfidence(roots: HierarchyNode[]): number {
    if (roots.length === 0) return 0;
    
    let totalConfidence = 0;
    let totalWeight = 0;
    
    for (const root of roots) {
      const { confidence, weight } = this.calculateNodeConfidence(root);
      totalConfidence += confidence * weight;
      totalWeight += weight;
    }
    
    if (totalWeight === 0) return 0.5;
    
    return Number((totalConfidence / totalWeight).toFixed(4));
  }

  /**
   * Calculate confidence for a node and its subtree
   */
  private calculateNodeConfidence(
    node: HierarchyNode
  ): { confidence: number; weight: number } {
    const nodeConfidence = node.result.confidence || 0.5;
    
    if (node.children.length === 0) {
      // Leaf node
      return { confidence: nodeConfidence, weight: 1 };
    }
    
    // Calculate children confidence
    let childConfidence = 0;
    let childWeight = 0;
    
    for (const child of node.children) {
      const childResult = this.calculateNodeConfidence(child);
      childConfidence += childResult.confidence * childResult.weight;
      childWeight += childResult.weight;
    }
    
    if (childWeight > 0) {
      childConfidence /= childWeight;
    }
    
    // Combine parent and children confidence
    const combined = (nodeConfidence * 0.4) + (childConfidence * 0.6);
    const totalWeight = 1 + (childWeight * 0.5); // Parent has more weight
    
    return { 
      confidence: combined, 
      weight: totalWeight 
    };
  }

  /**
   * Calculate tree statistics
   */
  private calculateTreeStats(
    roots: HierarchyNode[]
  ): { maxDepth: number; nodeCount: number; leafCount: number } {
    let maxDepth = 0;
    let nodeCount = 0;
    let leafCount = 0;
    
    const traverse = (node: HierarchyNode) => {
      nodeCount++;
      maxDepth = Math.max(maxDepth, node.level);
      
      if (node.children.length === 0) {
        leafCount++;
      } else {
        for (const child of node.children) {
          traverse(child);
        }
      }
    };
    
    for (const root of roots) {
      traverse(root);
    }
    
    return { maxDepth, nodeCount, leafCount };
  }
}
