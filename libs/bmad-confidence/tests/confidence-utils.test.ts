/**
 * Tests for Confidence Utils
 */

import * as utils from '../src/utils/confidence-utils';
import { ConfidenceScore, ConfidenceLevel } from '../src/types/confidence-types';

describe('Confidence Utils', () => {
  describe('toPercentage', () => {
    it('should convert score to percentage', () => {
      expect(utils.toPercentage(0.75)).toBe('75.0%');
      expect(utils.toPercentage(0.333, 2)).toBe('33.30%');
      expect(utils.toPercentage(1)).toBe('100.0%');
      expect(utils.toPercentage(0)).toBe('0.0%');
    });
  });

  describe('fromPercentage', () => {
    it('should parse percentage to score', () => {
      expect(utils.fromPercentage('75%')).toBe(0.75);
      expect(utils.fromPercentage('100%')).toBe(1);
      expect(utils.fromPercentage('0%')).toBe(0);
      expect(utils.fromPercentage('33.3%')).toBeCloseTo(0.333, 3);
    });
  });

  describe('getConfidenceLevel', () => {
    it('should return correct confidence level', () => {
      expect(utils.getConfidenceLevel(0.1)).toBe('very_low');
      expect(utils.getConfidenceLevel(0.3)).toBe('low');
      expect(utils.getConfidenceLevel(0.5)).toBe('moderate');
      expect(utils.getConfidenceLevel(0.7)).toBe('high');
      expect(utils.getConfidenceLevel(0.9)).toBe('very_high');
    });
  });

  describe('weightedAverage', () => {
    it('should calculate weighted average', () => {
      const scores = [0.8, 0.6, 0.9];
      const weights = [0.5, 0.3, 0.2];
      const result = utils.weightedAverage(scores, weights);
      expect(result).toBeCloseTo(0.75, 2);
    });

    it('should calculate simple average without weights', () => {
      const scores = [0.8, 0.6, 0.9];
      const result = utils.weightedAverage(scores);
      expect(result).toBeCloseTo(0.767, 2);
    });

    it('should handle empty array', () => {
      expect(utils.weightedAverage([])).toBe(0);
    });
  });

  describe('confidenceInterval', () => {
    it('should calculate confidence interval', () => {
      const scores = [0.7, 0.75, 0.8, 0.72, 0.78];
      const result = utils.confidenceInterval(scores);
      
      expect(result.mean).toBeCloseTo(0.75, 2);
      expect(result.lower).toBeLessThan(result.mean);
      expect(result.upper).toBeGreaterThan(result.mean);
      expect(result.margin).toBeGreaterThan(0);
    });

    it('should handle single value', () => {
      const result = utils.confidenceInterval([0.75]);
      expect(result.mean).toBe(0.75);
      expect(result.lower).toBe(0.75);
      expect(result.upper).toBe(0.75);
      expect(result.margin).toBe(0);
    });

    it('should handle empty array', () => {
      const result = utils.confidenceInterval([]);
      expect(result.mean).toBe(0);
      expect(result.lower).toBe(0);
      expect(result.upper).toBe(0);
      expect(result.margin).toBe(0);
    });
  });

  describe('combineScores', () => {
    const scores = [0.6, 0.7, 0.8, 0.9];

    it('should calculate min', () => {
      expect(utils.combineScores(scores, 'min')).toBe(0.6);
    });

    it('should calculate max', () => {
      expect(utils.combineScores(scores, 'max')).toBe(0.9);
    });

    it('should calculate average', () => {
      expect(utils.combineScores(scores, 'average')).toBe(0.75);
    });

    it('should calculate median', () => {
      expect(utils.combineScores(scores, 'median')).toBe(0.75);
    });

    it('should calculate product (geometric mean)', () => {
      const result = utils.combineScores(scores, 'product');
      expect(result).toBeCloseTo(0.741, 2);
    });
  });

  describe('applyThreshold', () => {
    it('should apply binary threshold', () => {
      expect(utils.applyThreshold(0.7, 0.5, 'binary')).toBe(1);
      expect(utils.applyThreshold(0.3, 0.5, 'binary')).toBe(0);
    });

    it('should apply scale threshold', () => {
      expect(utils.applyThreshold(0.7, 0.5, 'scale')).toBeCloseTo(0.4, 1);
      expect(utils.applyThreshold(0.3, 0.5, 'scale')).toBe(0);
    });

    it('should apply clip threshold', () => {
      expect(utils.applyThreshold(0.7, 0.5, 'clip')).toBe(0.7);
      expect(utils.applyThreshold(0.3, 0.5, 'clip')).toBe(0.5);
    });
  });

  describe('calculateTrend', () => {
    it('should detect increasing trend', () => {
      const scores = [0.5, 0.55, 0.6, 0.65, 0.7];
      const result = utils.calculateTrend(scores);
      expect(result.direction).toBe('increasing');
      expect(result.slope).toBeGreaterThan(0);
    });

    it('should detect decreasing trend', () => {
      const scores = [0.7, 0.65, 0.6, 0.55, 0.5];
      const result = utils.calculateTrend(scores);
      expect(result.direction).toBe('decreasing');
      expect(result.slope).toBeLessThan(0);
    });

    it('should detect stable trend', () => {
      const scores = [0.6, 0.61, 0.59, 0.6, 0.6];
      const result = utils.calculateTrend(scores);
      expect(result.direction).toBe('stable');
      expect(Math.abs(result.slope)).toBeLessThan(0.01);
    });
  });

  describe('smoothScores', () => {
    it('should smooth scores with moving average', () => {
      const scores = [0.5, 0.9, 0.4, 0.8, 0.6];
      const smoothed = utils.smoothScores(scores, 3);
      
      // Check that smoothing reduces variance
      const originalVariance = calculateVariance(scores);
      const smoothedVariance = calculateVariance(smoothed);
      expect(smoothedVariance).toBeLessThan(originalVariance);
    });

    it('should handle window size 1', () => {
      const scores = [0.5, 0.9, 0.4];
      const smoothed = utils.smoothScores(scores, 1);
      expect(smoothed).toEqual(scores);
    });
  });

  describe('detectAnomalies', () => {
    it('should detect anomalies using z-score', () => {
      const scores = [0.5, 0.52, 0.48, 0.51, 0.9, 0.49]; // 0.9 is anomaly
      const result = utils.detectAnomalies(scores, 'zscore', 2);
      expect(result.anomalies).toContain(4);
      expect(result.scores).toContain(0.9);
    });

    it('should detect anomalies using IQR', () => {
      const scores = [0.5, 0.52, 0.48, 0.51, 0.1, 0.49]; // 0.1 is anomaly
      const result = utils.detectAnomalies(scores, 'iqr', 1.5);
      expect(result.anomalies.length).toBeGreaterThan(0);
    });

    it('should handle no anomalies', () => {
      const scores = [0.5, 0.52, 0.48, 0.51, 0.49];
      const result = utils.detectAnomalies(scores, 'zscore', 3);
      expect(result.anomalies).toHaveLength(0);
    });
  });

  describe('formatConfidence', () => {
    it('should format as percentage', () => {
      expect(utils.formatConfidence(0.75, 'percentage')).toBe('75.0%');
    });

    it('should format as decimal', () => {
      expect(utils.formatConfidence(0.75, 'decimal')).toBe('0.750');
    });

    it('should format as level', () => {
      expect(utils.formatConfidence(0.75, 'level')).toBe('high');
    });

    it('should format as emoji', () => {
      expect(utils.formatConfidence(0.75, 'emoji')).toBe('🟢');
      expect(utils.formatConfidence(0.15, 'emoji')).toBe('🔴');
    });
  });

  describe('compareScores', () => {
    it('should compare scores correctly', () => {
      expect(utils.compareScores(0.8, 0.6)).toBe(1);
      expect(utils.compareScores(0.6, 0.8)).toBe(-1);
      expect(utils.compareScores(0.6, 0.605, 0.01)).toBe(0);
    });
  });

  describe('calculateEntropy', () => {
    it('should calculate low entropy for uniform scores', () => {
      const scores = Array(10).fill(0.5);
      const entropy = utils.calculateEntropy(scores);
      expect(entropy).toBeLessThan(0.5);
    });

    it('should calculate high entropy for diverse scores', () => {
      const scores = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
      const entropy = utils.calculateEntropy(scores);
      expect(entropy).toBeGreaterThan(0.5);
    });
  });

  describe('calculateDiversity', () => {
    it('should calculate low diversity for similar scores', () => {
      const scores = [0.5, 0.51, 0.49, 0.5];
      const diversity = utils.calculateDiversity(scores);
      expect(diversity).toBeLessThan(0.1);
    });

    it('should calculate high diversity for different scores', () => {
      const scores = [0.1, 0.5, 0.9];
      const diversity = utils.calculateDiversity(scores);
      expect(diversity).toBeGreaterThan(0.3);
    });
  });

  describe('isValidConfidenceScore', () => {
    it('should validate correct scores', () => {
      expect(utils.isValidConfidenceScore(0.5)).toBe(true);
      expect(utils.isValidConfidenceScore(0)).toBe(true);
      expect(utils.isValidConfidenceScore(1)).toBe(true);
    });

    it('should reject invalid scores', () => {
      expect(utils.isValidConfidenceScore(-0.1)).toBe(false);
      expect(utils.isValidConfidenceScore(1.1)).toBe(false);
      expect(utils.isValidConfidenceScore(NaN)).toBe(false);
      expect(utils.isValidConfidenceScore('0.5')).toBe(false);
      expect(utils.isValidConfidenceScore(undefined)).toBe(false);
    });
  });

  describe('clampConfidence', () => {
    it('should clamp values to valid range', () => {
      expect(utils.clampConfidence(0.5)).toBe(0.5);
      expect(utils.clampConfidence(-0.5)).toBe(0);
      expect(utils.clampConfidence(1.5)).toBe(1);
    });
  });

  describe('lerp', () => {
    it('should interpolate between scores', () => {
      expect(utils.lerp(0.2, 0.8, 0.5)).toBe(0.5);
      expect(utils.lerp(0.2, 0.8, 0)).toBe(0.2);
      expect(utils.lerp(0.2, 0.8, 1)).toBe(0.8);
      expect(utils.lerp(0.2, 0.8, 0.25)).toBe(0.35);
    });
  });

  describe('successRateToConfidence', () => {
    it('should convert success rate with sample adjustment', () => {
      expect(utils.successRateToConfidence(8, 10, 10)).toBe(0.8);
      expect(utils.successRateToConfidence(4, 5, 10)).toBeCloseTo(0.65, 2);
      expect(utils.successRateToConfidence(0, 0)).toBe(0.5);
    });
  });

  describe('timeDecay', () => {
    it('should apply exponential decay', () => {
      expect(utils.timeDecay(0.9, 0, 100)).toBe(0.9);
      expect(utils.timeDecay(0.9, 100, 100)).toBeCloseTo(0.7, 1);
      expect(utils.timeDecay(0.9, 200, 100)).toBeCloseTo(0.6, 1);
    });
  });

  describe('adjustForComplexity', () => {
    it('should reduce confidence based on complexity', () => {
      expect(utils.adjustForComplexity(0.8, 0)).toBe(0.8);
      expect(utils.adjustForComplexity(0.8, 5)).toBeLessThan(0.8);
      expect(utils.adjustForComplexity(0.8, 10)).toBeLessThan(0.5);
    });
  });

  describe('aggregateConfidence', () => {
    it('should aggregate with weighted method', () => {
      const sources = [
        { score: 0.8, weight: 2 },
        { score: 0.6, weight: 1 },
      ];
      expect(utils.aggregateConfidence(sources, 'weighted')).toBeCloseTo(0.733, 2);
    });

    it('should aggregate with reliable method', () => {
      const sources = [
        { score: 0.8, reliability: 0.9 },
        { score: 0.6, reliability: 0.5 },
      ];
      expect(utils.aggregateConfidence(sources, 'reliable')).toBeCloseTo(0.733, 2);
    });

    it('should aggregate with conservative method', () => {
      const sources = [
        { score: 0.8 },
        { score: 0.6 },
        { score: 0.7 },
      ];
      expect(utils.aggregateConfidence(sources, 'conservative')).toBe(0.6);
    });
  });
});

// Helper function
function calculateVariance(values: number[]): number {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
}
