/**
 * Tests for Weighted Calculator
 */

import { WeightedCalculator } from '../src/calculators/weighted-calculator';
import { BMadTask } from '../src/core/confidence-engine';

describe('WeightedCalculator', () => {
  let calculator: WeightedCalculator;

  beforeEach(() => {
    calculator = new WeightedCalculator();
  });

  describe('calculate', () => {
    it('should calculate weighted confidence score', async () => {
      const task: BMadTask = {
        id: 'test-1',
        type: 'execution',
        complexity: 5,
        status: 'pending',
        clarificationResult: {
          confidence: 0.8,
          completeness: 0.9,
          questionsAsked: 5,
          questionsAnswered: 5,
        },
        validationResults: [
          { checkpointId: 'cp1', passed: true, score: 0.9, message: 'Pass' },
        ],
      };

      const score = await calculator.calculate(task);

      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(1);
    });

    it('should handle missing clarification data', async () => {
      const task: BMadTask = {
        id: 'test-2',
        type: 'execution',
        complexity: 5,
        status: 'pending',
      };

      const score = await calculator.calculate(task);

      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(1);
    });

    it('should handle missing validation data', async () => {
      const task: BMadTask = {
        id: 'test-3',
        type: 'execution',
        complexity: 5,
        status: 'pending',
        clarificationResult: {
          confidence: 0.8,
          completeness: 0.9,
          questionsAsked: 5,
          questionsAnswered: 5,
        },
      };

      const score = await calculator.calculate(task);

      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(1);
    });

    it('should apply complexity penalty', async () => {
      const simpleTask: BMadTask = {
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

      const simpleScore = await calculator.calculate(simpleTask);
      const complexScore = await calculator.calculate(complexTask);

      expect(simpleScore).toBeGreaterThan(complexScore);
    });

    it('should consider task status', async () => {
      const pendingTask: BMadTask = {
        id: 'test-6',
        type: 'execution',
        complexity: 5,
        status: 'pending',
      };

      const executingTask: BMadTask = {
        id: 'test-7',
        type: 'execution',
        complexity: 5,
        status: 'executing',
      };

      const pendingScore = await calculator.calculate(pendingTask);
      const executingScore = await calculator.calculate(executingTask);

      expect(executingScore).toBeGreaterThan(pendingScore);
    });
  });

  describe('updateWeights', () => {
    it('should update factor weights', async () => {
      const task: BMadTask = {
        id: 'test-8',
        type: 'execution',
        complexity: 5,
        status: 'pending',
        clarificationResult: {
          confidence: 0.8,
          completeness: 0.9,
          questionsAsked: 5,
          questionsAnswered: 5,
        },
      };

      const score1 = await calculator.calculate(task);

      calculator.updateWeights({
        clarification: 0.5,
        validation: 0.2,
        complexity: 0.2,
        dependencies: 0.05,
        historical: 0.05,
      });

      const score2 = await calculator.calculate(task);

      expect(score2).not.toEqual(score1);
    });
  });

  describe('edge cases', () => {
    it('should handle zero complexity', async () => {
      const task: BMadTask = {
        id: 'test-9',
        type: 'execution',
        complexity: 0,
        status: 'pending',
      };

      const score = await calculator.calculate(task);

      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(1);
    });

    it('should handle maximum complexity', async () => {
      const task: BMadTask = {
        id: 'test-10',
        type: 'execution',
        complexity: 10,
        status: 'pending',
      };

      const score = await calculator.calculate(task);

      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThan(0.5); // Should be low due to high complexity
    });

    it('should handle empty validation results', async () => {
      const task: BMadTask = {
        id: 'test-11',
        type: 'execution',
        complexity: 5,
        status: 'pending',
        validationResults: [],
      };

      const score = await calculator.calculate(task);

      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(1);
    });
  });
});
