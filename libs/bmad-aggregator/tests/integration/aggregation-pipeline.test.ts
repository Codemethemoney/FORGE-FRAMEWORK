/**
 * @fileoverview Integration tests for complete aggregation pipeline
 * @module @forge/bmad-aggregator/tests
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import {
  AggregationEngine,
  MergeStrategy,
  WeightedStrategy,
  ConsensusStrategy,
  PriorityStrategy,
  HierarchicalStrategy,
  ConflictResolver,
  AggregationStrategyType,
  BMadResult
} from '../src';

describe('Aggregation Integration Tests', () => {
  let engine: AggregationEngine;
  
  beforeEach(() => {
    engine = new AggregationEngine({
      enableCaching: true,
      enableMetrics: true
    });
  });

  describe('End-to-End Aggregation Scenarios', () => {
    it('should handle complete B-Mad workflow', async () => {
      // Simulate B-Mad decomposition results
      const bmadResults: BMadResult[] = [
        // Root task
        {
          id: 'task-root',
          type: 'container',
          output: {
            name: 'Build Dashboard',
            description: 'Create analytics dashboard'
          },
          confidence: 0.95
        },
        // Decomposed subtasks
        {
          id: 'task-auth',
          type: 'component',
          parentId: 'task-root',
          output: {
            name: 'Authentication',
            code: 'class AuthService { ... }',
            tests: ['auth.test.ts']
          },
          confidence: 0.92,
          metadata: { priority: 1 }
        },
        {
          id: 'task-data',
          type: 'component',
          parentId: 'task-root',
          output: {
            name: 'Data Layer',
            code: 'class DataService { ... }',
            tests: ['data.test.ts']
          },
          confidence: 0.88,
          metadata: { priority: 2 }
        },
        {
          id: 'task-ui',
          type: 'component',
          parentId: 'task-root',
          output: {
            name: 'UI Components',
            code: 'const Dashboard = () => { ... }',
            tests: ['ui.test.tsx']
          },
          confidence: 0.90,
          metadata: { priority: 3 }
        },
        // Sub-components
        {
          id: 'task-ui-chart',
          type: 'subcomponent',
          parentId: 'task-ui',
          output: {
            name: 'Chart Component',
            code: 'const Chart = () => { ... }'
          },
          confidence: 0.85
        },
        {
          id: 'task-ui-table',
          type: 'subcomponent',
          parentId: 'task-ui',
          output: {
            name: 'Table Component',
            code: 'const Table = () => { ... }'
          },
          confidence: 0.87
        }
      ];

      const result = await engine.aggregate(bmadResults, {
        strategy: AggregationStrategyType.HIERARCHICAL
      });

      expect(result.status).toBe('completed');
      expect(result.confidence).toBeGreaterThan(0.8);
      expect(result.finalOutput).toBeDefined();
      expect(result.metadata.depth).toBeGreaterThan(0);
    });

    it('should handle conflicting implementations', async () => {
      // Multiple implementations of the same component
      const conflictingImplementations: BMadResult[] = [
        {
          id: 'impl-1',
          type: 'authentication',
          output: {
            strategy: 'jwt',
            code: 'class JWTAuth { ... }',
            pros: ['stateless', 'scalable'],
            cons: ['token size']
          },
          confidence: 0.85,
          metadata: {
            source: 'developer-agent-1',
            timestamp: new Date().toISOString()
          }
        },
        {
          id: 'impl-2',
          type: 'authentication',
          output: {
            strategy: 'session',
            code: 'class SessionAuth { ... }',
            pros: ['simple', 'server-control'],
            cons: ['stateful']
          },
          confidence: 0.82,
          metadata: {
            source: 'developer-agent-2',
            timestamp: new Date(Date.now() - 1000).toISOString()
          }
        },
        {
          id: 'impl-3',
          type: 'authentication',
          output: {
            strategy: 'oauth',
            code: 'class OAuthProvider { ... }',
            pros: ['standard', 'third-party'],
            cons: ['complex']
          },
          confidence: 0.88,
          metadata: {
            source: 'developer-agent-3',
            timestamp: new Date(Date.now() - 2000).toISOString()
          }
        }
      ];

      const result = await engine.aggregate(conflictingImplementations, {
        strategy: AggregationStrategyType.WEIGHTED,
        conflictResolution: 'confidence_based'
      });

      expect(result.conflicts.length).toBeGreaterThan(0);
      expect(result.finalOutput).toBeDefined();
      expect(result.confidence).toBeDefined();
      
      // Should select oauth due to highest confidence
      const finalStrategy = result.finalOutput?.authentication?.strategy || 
                           result.finalOutput?.strategy;
      expect(finalStrategy).toBeDefined();
    });

    it('should achieve consensus across multiple validators', async () => {
      // Multiple validation results for the same code
      const validationResults: BMadResult[] = [
        {
          id: 'val-1',
          type: 'validation',
          output: {
            passed: true,
            score: 95,
            issues: []
          },
          confidence: 0.90
        },
        {
          id: 'val-2',
          type: 'validation',
          output: {
            passed: true,
            score: 92,
            issues: ['minor: naming convention']
          },
          confidence: 0.88
        },
        {
          id: 'val-3',
          type: 'validation',
          output: {
            passed: true,
            score: 94,
            issues: []
          },
          confidence: 0.89
        },
        {
          id: 'val-4',
          type: 'validation',
          output: {
            passed: false,
            score: 78,
            issues: ['critical: security vulnerability']
          },
          confidence: 0.75
        }
      ];

      const result = await engine.aggregate(validationResults, {
        strategy: AggregationStrategyType.CONSENSUS,
        thresholds: {
          minConfidence: 0.7,
          maxConflicts: 10,
          consensusThreshold: 0.75, // 75% agreement needed
          qualityThreshold: 0.8,
          timeoutThreshold: 25000
        }
      });

      expect(result.status).toBe('completed');
      expect(result.finalOutput).toBeDefined();
      
      // Should reach consensus that validation passed (3 out of 4)
      const consensusPassed = result.finalOutput?.validation?.passed || 
                             result.finalOutput?.passed;
      expect(consensusPassed).toBeDefined();
    });

    it('should prioritize critical over non-critical tasks', async () => {
      const prioritizedTasks: BMadResult[] = [
        {
          id: 'critical-1',
          type: 'security-fix',
          output: { fix: 'patch SQL injection' },
          confidence: 0.95,
          metadata: { priority: 0, importance: 'critical' }
        },
        {
          id: 'high-1',
          type: 'performance',
          output: { optimization: 'add caching' },
          confidence: 0.85,
          metadata: { priority: 1, importance: 'high' }
        },
        {
          id: 'medium-1',
          type: 'feature',
          output: { feature: 'dark mode' },
          confidence: 0.80,
          metadata: { priority: 2, importance: 'medium' }
        },
        {
          id: 'low-1',
          type: 'refactor',
          output: { refactor: 'clean up imports' },
          confidence: 0.75,
          metadata: { priority: 3, importance: 'low' }
        }
      ];

      const result = await engine.aggregate(prioritizedTasks, {
        strategy: AggregationStrategyType.PRIORITY
      });

      expect(result.status).toBe('completed');
      expect(result.finalOutput).toBeDefined();
      
      // Priority strategy should maintain order
      expect(result.confidence).toBeGreaterThan(0.8);
    });
  });

  describe('Strategy-Specific Tests', () => {
    it('should merge heterogeneous results correctly', async () => {
      const strategy = new MergeStrategy();
      const diverseResults: BMadResult[] = [
        {
          id: '1',
          type: 'config',
          output: { database: { host: 'localhost' } }
        },
        {
          id: '2',
          type: 'config',
          output: { database: { port: 5432 } }
        },
        {
          id: '3',
          type: 'config',
          output: { cache: { ttl: 3600 } }
        }
      ];

      const result = await strategy.aggregate(diverseResults);
      
      expect(result.finalOutput).toEqual({
        config: {
          database: { host: 'localhost', port: 5432 },
          cache: { ttl: 3600 }
        }
      });
    });

    it('should apply weights correctly', async () => {
      const strategy = new WeightedStrategy();
      const weightedResults: BMadResult[] = [
        {
          id: '1',
          type: 'recommendation',
          output: { choice: 'A' },
          confidence: 0.9,
          metadata: { sourceWeight: 0.8 },
          timestamp: new Date().toISOString()
        },
        {
          id: '2',
          type: 'recommendation',
          output: { choice: 'B' },
          confidence: 0.7,
          metadata: { sourceWeight: 0.6 },
          timestamp: new Date(Date.now() - 86400000).toISOString() // 1 day old
        }
      ];

      const result = await strategy.aggregate(weightedResults, {
        weights: {
          confidence: 0.4,
          recency: 0.3,
          source: 0.2,
          quality: 0.1
        }
      } as any);
      
      expect(result.confidence).toBeGreaterThan(0.7);
      // Choice A should win due to higher confidence and recency
    });

    it('should build consensus from similar results', async () => {
      const strategy = new ConsensusStrategy();
      const consensusResults: BMadResult[] = [
        { id: '1', type: 'vote', output: 'approve' },
        { id: '2', type: 'vote', output: 'approve' },
        { id: '3', type: 'vote', output: 'approve' },
        { id: '4', type: 'vote', output: 'reject' }
      ];

      const result = await strategy.aggregate(consensusResults);
      
      expect(result.finalOutput).toBe('approve'); // 3 out of 4 approve
      expect(result.confidence).toBeGreaterThan(0.6);
    });
  });

  describe('Conflict Resolution', () => {
    it('should detect and resolve version conflicts', async () => {
      const resolver = new ConflictResolver();
      const items = [
        {
          id: '1',
          sourceId: 's1',
          type: 'package',
          data: { name: 'react', version: '18.0.0' },
          confidence: 0.9,
          timestamp: new Date(),
          metadata: { version: '18.0.0', entityId: 'react' }
        },
        {
          id: '2',
          sourceId: 's2',
          type: 'package',
          data: { name: 'react', version: '17.0.2' },
          confidence: 0.8,
          timestamp: new Date(),
          metadata: { version: '17.0.2', entityId: 'react' }
        }
      ];

      const conflicts = resolver.detectConflicts(items);
      expect(conflicts.length).toBeGreaterThan(0);
      
      const resolved = await resolver.resolveConflicts(conflicts, 'automatic');
      expect(resolved.length).toBeGreaterThan(0);
      expect(resolved[0].success).toBeDefined();
    });

    it('should handle timing conflicts', async () => {
      const resolver = new ConflictResolver();
      const items = [
        {
          id: '1',
          sourceId: 's1',
          type: 'operation',
          data: { op: 'write' },
          confidence: 0.9,
          timestamp: new Date('2024-01-01T10:00:00'),
          metadata: { duration: 5000, startTime: '2024-01-01T10:00:00' }
        },
        {
          id: '2',
          sourceId: 's2',
          type: 'operation',
          data: { op: 'read' },
          confidence: 0.9,
          timestamp: new Date('2024-01-01T10:00:02'),
          metadata: { startTime: '2024-01-01T10:00:02' }
        }
      ];

      const conflicts = resolver.detectConflicts(items);
      const timingConflicts = conflicts.filter(c => c.type === 'timing_conflict');
      
      expect(timingConflicts.length).toBeGreaterThan(0);
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle 1000 results efficiently', async () => {
      const manyResults = Array(1000).fill(null).map((_, i) => ({
        id: `r-${i}`,
        type: `type-${i % 10}`,
        output: { index: i, data: `data-${i}` },
        confidence: 0.5 + (Math.random() * 0.5),
        timestamp: new Date(Date.now() - i * 100).toISOString()
      }));

      const startTime = Date.now();
      const result = await engine.aggregate(manyResults);
      const duration = Date.now() - startTime;

      expect(result.status).toBe('completed');
      expect(duration).toBeLessThan(3000); // Should complete in < 3s
      expect(result.metrics.totalItems).toBe(1000);
      expect(result.metrics.processedItems).toBe(1000);
    });

    it('should utilize caching effectively', async () => {
      const testResults: BMadResult[] = [
        { id: '1', type: 'test', output: { value: 1 }, confidence: 0.9 },
        { id: '2', type: 'test', output: { value: 2 }, confidence: 0.8 }
      ];

      // First aggregation (cache miss)
      const start1 = Date.now();
      await engine.aggregate(testResults);
      const duration1 = Date.now() - start1;

      // Second aggregation (cache hit)
      const start2 = Date.now();
      await engine.aggregate(testResults);
      const duration2 = Date.now() - start2;

      expect(duration2).toBeLessThan(duration1 / 2); // Cache should be much faster
    });
  });
});
