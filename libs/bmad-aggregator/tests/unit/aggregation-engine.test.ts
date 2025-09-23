/**
 * @fileoverview Unit tests for Aggregation Engine
 * @module @forge/bmad-aggregator/tests
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { 
  AggregationEngine,
  AggregationStrategyType,
  AggregationStatus,
  BMadResult,
  AggregationConfig
} from '../src';

describe('AggregationEngine', () => {
  let engine: AggregationEngine;
  let mockResults: BMadResult[];

  beforeEach(() => {
    engine = new AggregationEngine();
    
    mockResults = [
      {
        id: 'result-1',
        type: 'code',
        output: { code: 'function test() {}' },
        confidence: 0.9,
        timestamp: new Date().toISOString(),
        metadata: { priority: 1 }
      },
      {
        id: 'result-2',
        type: 'code',
        output: { code: 'function test2() {}' },
        confidence: 0.8,
        timestamp: new Date().toISOString(),
        metadata: { priority: 2 }
      },
      {
        id: 'result-3',
        type: 'test',
        output: { tests: ['test1', 'test2'] },
        confidence: 0.85,
        timestamp: new Date().toISOString(),
        metadata: { priority: 1 }
      }
    ];
  });

  afterEach(() => {
    engine.clearCache();
  });

  describe('Basic Aggregation', () => {
    it('should aggregate results successfully', async () => {
      const result = await engine.aggregate(mockResults);
      
      expect(result).toBeDefined();
      expect(result.status).toBe(AggregationStatus.COMPLETED);
      expect(result.strategy).toBe(AggregationStrategyType.WEIGHTED);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.finalOutput).toBeDefined();
    });

    it('should handle empty results', async () => {
      await expect(engine.aggregate([])).rejects.toThrow('No results provided');
    });

    it('should select appropriate strategy', async () => {
      const config: Partial<AggregationConfig> = {
        strategy: AggregationStrategyType.CONSENSUS
      };
      
      const result = await engine.aggregate([...mockResults, ...mockResults], config);
      expect(result.strategy).toBe(AggregationStrategyType.CONSENSUS);
    });

    it('should respect configuration overrides', async () => {
      const config: Partial<AggregationConfig> = {
        strategy: AggregationStrategyType.PRIORITY,
        thresholds: {
          minConfidence: 0.9,
          maxConflicts: 5,
          consensusThreshold: 0.8,
          qualityThreshold: 0.9,
          timeoutThreshold: 10000
        }
      };
      
      const result = await engine.aggregate(mockResults, config);
      expect(result.metadata.configuration.thresholds.minConfidence).toBe(0.9);
    });
  });

  describe('Strategy Selection', () => {
    it('should use merge strategy for heterogeneous results', async () => {
      const mixedResults: BMadResult[] = [
        { id: '1', type: 'type1', output: { a: 1 } },
        { id: '2', type: 'type2', output: { b: 2 } },
        { id: '3', type: 'type3', output: { c: 3 } }
      ];
      
      const config: Partial<AggregationConfig> = {
        strategy: AggregationStrategyType.MERGE
      };
      
      const result = await engine.aggregate(mixedResults, config);
      expect(result.strategy).toBe(AggregationStrategyType.MERGE);
    });

    it('should use hierarchical strategy for parent-child results', async () => {
      const hierarchicalResults: BMadResult[] = [
        { id: 'parent', type: 'container', output: { name: 'parent' } },
        { id: 'child1', type: 'item', parentId: 'parent', output: { name: 'child1' } },
        { id: 'child2', type: 'item', parentId: 'parent', output: { name: 'child2' } }
      ];
      
      const config: Partial<AggregationConfig> = {
        strategy: AggregationStrategyType.HIERARCHICAL
      };
      
      const result = await engine.aggregate(hierarchicalResults, config);
      expect(result.strategy).toBe(AggregationStrategyType.HIERARCHICAL);
    });

    it('should use weighted strategy when confidence scores present', async () => {
      const result = await engine.aggregate(mockResults);
      expect(result.strategy).toBe(AggregationStrategyType.WEIGHTED);
    });
  });

  describe('Conflict Detection and Resolution', () => {
    it('should detect data conflicts', async () => {
      const conflictingResults: BMadResult[] = [
        {
          id: 'r1',
          type: 'config',
          output: { setting: 'value1' },
          confidence: 0.9
        },
        {
          id: 'r2',
          type: 'config',
          output: { setting: 'value2' },
          confidence: 0.8
        }
      ];
      
      const result = await engine.aggregate(conflictingResults);
      expect(result.conflicts.length).toBeGreaterThan(0);
    });

    it('should resolve conflicts automatically when possible', async () => {
      const conflictingResults: BMadResult[] = [
        {
          id: 'r1',
          type: 'data',
          output: { value: 100 },
          confidence: 0.9,
          timestamp: new Date(Date.now() - 1000).toISOString()
        },
        {
          id: 'r2',
          type: 'data',
          output: { value: 200 },
          confidence: 0.7,
          timestamp: new Date().toISOString()
        }
      ];
      
      const config: Partial<AggregationConfig> = {
        conflictResolution: 'automatic'
      };
      
      const result = await engine.aggregate(conflictingResults, config);
      expect(result.resolvedConflicts.length).toBeGreaterThan(0);
    });

    it('should handle manual conflict resolution mode', async () => {
      const conflictingResults: BMadResult[] = [
        {
          id: 'r1',
          type: 'critical',
          output: { action: 'delete' },
          confidence: 0.9
        },
        {
          id: 'r2',
          type: 'critical',
          output: { action: 'preserve' },
          confidence: 0.9
        }
      ];
      
      const config: Partial<AggregationConfig> = {
        conflictResolution: 'manual'
      };
      
      const result = await engine.aggregate(conflictingResults, config);
      expect(result.status).toBeDefined();
    });
  });

  describe('Performance and Caching', () => {
    it('should cache aggregation results', async () => {
      const result1 = await engine.aggregate(mockResults);
      const startTime = Date.now();
      const result2 = await engine.aggregate(mockResults);
      const duration = Date.now() - startTime;
      
      expect(result2.id).not.toBe(result1.id); // Different aggregation IDs
      expect(duration).toBeLessThan(10); // Cache hit should be fast
    });

    it('should respect cache disabled setting', async () => {
      const config: Partial<AggregationConfig> = {
        enableCaching: false
      };
      
      const result1 = await engine.aggregate(mockResults, config);
      const result2 = await engine.aggregate(mockResults, config);
      
      expect(result1.id).not.toBe(result2.id);
    });

    it('should handle concurrent aggregations', async () => {
      const promises = Array(10).fill(null).map(() => 
        engine.aggregate(mockResults)
      );
      
      const results = await Promise.all(promises);
      
      results.forEach(result => {
        expect(result.status).toBe(AggregationStatus.COMPLETED);
      });
    });
  });

  describe('Metrics and Events', () => {
    it('should emit aggregation events', async () => {
      const events: any[] = [];
      
      engine.on('aggregation:started', (event) => events.push(event));
      engine.on('aggregation:completed', (event) => events.push(event));
      
      await engine.aggregate(mockResults);
      
      expect(events.length).toBeGreaterThan(0);
      expect(events.some(e => e.type === 'aggregation:started')).toBe(true);
      expect(events.some(e => e.type === 'aggregation:completed')).toBe(true);
    });

    it('should track metrics', async () => {
      await engine.aggregate(mockResults);
      const metrics = engine.getMetrics();
      
      expect(metrics.totalAggregations).toBeGreaterThan(0);
      expect(metrics.successfulAggregations).toBeGreaterThan(0);
    });

    it('should calculate quality scores', async () => {
      const result = await engine.aggregate(mockResults);
      
      expect(result.metrics.qualityScore).toBeDefined();
      expect(result.metrics.qualityScore).toBeGreaterThan(0);
      expect(result.metrics.qualityScore).toBeLessThanOrEqual(1);
    });
  });

  describe('Error Handling', () => {
    it('should handle strategy errors gracefully', async () => {
      const invalidResults: BMadResult[] = [
        { id: 'invalid', type: null as any, output: null }
      ];
      
      const result = await engine.aggregate(invalidResults);
      expect(result.status).toBeDefined();
    });

    it('should handle timeout', async () => {
      const config: Partial<AggregationConfig> = {
        timeout: 1,
        thresholds: {
          minConfidence: 0.6,
          maxConflicts: 10,
          consensusThreshold: 0.7,
          qualityThreshold: 0.8,
          timeoutThreshold: 1
        }
      };
      
      // Create many results to potentially cause timeout
      const manyResults = Array(1000).fill(null).map((_, i) => ({
        id: `result-${i}`,
        type: 'test',
        output: { data: i }
      }));
      
      const result = await engine.aggregate(manyResults, config);
      expect(result).toBeDefined();
    });

    it('should validate inputs', async () => {
      const invalidInputs = [
        null,
        undefined,
        {},
        { notAResult: true }
      ];
      
      for (const invalid of invalidInputs) {
        await expect(engine.aggregate(invalid as any)).rejects.toThrow();
      }
    });
  });

  describe('Advanced Scenarios', () => {
    it('should handle deeply nested hierarchies', async () => {
      const deepHierarchy: BMadResult[] = [];
      
      for (let i = 0; i < 10; i++) {
        deepHierarchy.push({
          id: `level-${i}`,
          type: 'node',
          parentId: i > 0 ? `level-${i - 1}` : undefined,
          output: { level: i },
          confidence: 0.9 - (i * 0.05)
        });
      }
      
      const config: Partial<AggregationConfig> = {
        strategy: AggregationStrategyType.HIERARCHICAL,
        maxDepth: 10
      };
      
      const result = await engine.aggregate(deepHierarchy, config);
      expect(result.status).toBe(AggregationStatus.COMPLETED);
      expect(result.metadata.depth).toBeLessThanOrEqual(10);
    });

    it('should handle circular dependencies', async () => {
      const circularResults: BMadResult[] = [
        { id: 'a', type: 'node', parentId: 'c', output: { name: 'a' } },
        { id: 'b', type: 'node', parentId: 'a', output: { name: 'b' } },
        { id: 'c', type: 'node', parentId: 'b', output: { name: 'c' } }
      ];
      
      const result = await engine.aggregate(circularResults);
      expect(result).toBeDefined();
      // Should not hang due to circular dependency
    });

    it('should handle large result sets efficiently', async () => {
      const largeSet = Array(1000).fill(null).map((_, i) => ({
        id: `result-${i}`,
        type: `type-${i % 10}`,
        output: { value: i, data: Array(100).fill(i) },
        confidence: Math.random(),
        timestamp: new Date(Date.now() - i * 1000).toISOString()
      }));
      
      const startTime = Date.now();
      const result = await engine.aggregate(largeSet);
      const duration = Date.now() - startTime;
      
      expect(result.status).toBe(AggregationStatus.COMPLETED);
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
      expect(result.metrics.processingTime).toBeDefined();
    });
  });
});
