/**
 * Tests for Confidence Engine
 */

import { ConfidenceEngine, BMadTask } from '../src/core/confidence-engine';
import { ConfidenceResult } from '../src/types/confidence-types';

describe('ConfidenceEngine', () => {
  let engine: ConfidenceEngine;

  beforeEach(() => {
    engine = new ConfidenceEngine({
      strategy: 'balanced',
      enableML: false, // Disable ML for deterministic tests
      enableCache: false,
    });
  });

  describe('calculateConfidence', () => {
    it('should calculate confidence for a simple task', async () => {
      const task: BMadTask = {
        id: 'test-1',
        type: 'execution',
        complexity: 3,
        status: 'pending',
      };

      const result = await engine.calculateConfidence(task);

      expect(result).toBeDefined();
      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
      expect(result.level).toBeDefined();
      expect(result.factors).toBeDefined();
    });

    it('should increase confidence with clarification', async () => {
      const taskWithoutClarification: BMadTask = {
        id: 'test-2',
        type: 'execution',
        complexity: 5,
        status: 'pending',
      };

      const taskWithClarification: BMadTask = {
        ...taskWithoutClarification,
        clarificationResult: {
          confidence: 0.8,
          completeness: 0.9,
          questionsAsked: 5,
          questionsAnswered: 5,
        },
      };

      const result1 = await engine.calculateConfidence(taskWithoutClarification);
      const result2 = await engine.calculateConfidence(taskWithClarification);

      expect(result2.confidence).toBeGreaterThan(result1.confidence);
    });

    it('should increase confidence with validation', async () => {
      const taskWithoutValidation: BMadTask = {
        id: 'test-3',
        type: 'execution',
        complexity: 4,
        status: 'pending',
      };

      const taskWithValidation: BMadTask = {
        ...taskWithoutValidation,
        validationResults: [
          { checkpointId: 'cp1', passed: true, score: 0.9, message: 'Pass' },
          { checkpointId: 'cp2', passed: true, score: 0.85, message: 'Pass' },
        ],
      };

      const result1 = await engine.calculateConfidence(taskWithoutValidation);
      const result2 = await engine.calculateConfidence(taskWithValidation);

      expect(result2.confidence).toBeGreaterThan(result1.confidence);
    });

    it('should decrease confidence with high complexity', async () => {
      const simpleTa task: BMadTask = {
        id: 'test-4',
        type: 'execution',
        complexity: 2,
        status: 'pending',
      };

      const complexTask: BMadTask = {
        id: 'test-5',
        type: 'execution',
        complexity: 9,
        status: 'pending',
      };

      const result1 = await engine.calculateConfidence(simpleTask);
      const result2 = await engine.calculateConfidence(complexTask);

      expect(result1.confidence).toBeGreaterThan(result2.confidence);
    });

    it('should handle dependencies correctly', async () => {
      const taskWithDependencies: BMadTask = {
        id: 'test-6',
        type: 'execution',
        complexity: 4,
        dependencies: ['dep-1', 'dep-2', 'dep-3'],
        status: 'pending',
      };

      const result = await engine.calculateConfidence(taskWithDependencies);

      expect(result).toBeDefined();
      expect(result.confidence).toBeLessThan(0.8); // Dependencies should reduce confidence
    });
  });

  describe('adjustForUncertainty', () => {
    it('should apply uncertainty correctly', async () => {
      const task: BMadTask = {
        id: 'test-7',
        type: 'execution',
        complexity: 5,
        status: 'pending',
      };

      const result = await engine.calculateConfidence(task);
      const adjusted = await engine.adjustForUncertainty(result, 0.2);

      expect(adjusted.confidence).toBeLessThan(result.confidence);
      expect(adjusted.uncertainty).toBe(0.2);
    });
  });

  describe('compareConfidence', () => {
    it('should compare two confidence results', async () => {
      const task1: BMadTask = {
        id: 'test-8',
        type: 'execution',
        complexity: 3,
        status: 'pending',
      };

      const task2: BMadTask = {
        id: 'test-9',
        type: 'execution',
        complexity: 7,
        status: 'pending',
      };

      const result1 = await engine.calculateConfidence(task1);
      const result2 = await engine.calculateConfidence(task2);
      
      const comparison = engine.compareConfidence(result1, result2);

      expect(comparison.better).toBe(result1);
      expect(comparison.difference).toBeGreaterThan(0);
      expect(comparison.significant).toBeDefined();
    });
  });

  describe('cache functionality', () => {
    it('should cache results when enabled', async () => {
      const cachedEngine = new ConfidenceEngine({
        strategy: 'balanced',
        enableCache: true,
      });

      const task: BMadTask = {
        id: 'test-10',
        type: 'execution',
        complexity: 5,
        status: 'pending',
      };

      const result1 = await cachedEngine.calculateConfidence(task);
      const result2 = await cachedEngine.calculateConfidence(task);

      expect(result1).toEqual(result2);
    });
  });

  describe('strategy changes', () => {
    it('should produce different results with different strategies', async () => {
      const conservativeEngine = new ConfidenceEngine({ strategy: 'conservative' });
      const aggressiveEngine = new ConfidenceEngine({ strategy: 'aggressive' });

      const task: BMadTask = {
        id: 'test-11',
        type: 'execution',
        complexity: 5,
        status: 'pending',
      };

      const conservativeResult = await conservativeEngine.calculateConfidence(task);
      const aggressiveResult = await aggressiveEngine.calculateConfidence(task);

      expect(conservativeResult.confidence).toBeLessThan(aggressiveResult.confidence);
    });
  });
});
