/**
 * Confidence Utilities
 * Helper functions for confidence scoring operations
 */

import { ConfidenceScore, ConfidenceLevel } from '../types/confidence-types';

/**
 * Convert confidence score to percentage string
 */
export function toPercentage(score: ConfidenceScore, decimals: number = 1): string {
  return `${(score * 100).toFixed(decimals)}%`;
}

/**
 * Parse percentage string to confidence score
 */
export function fromPercentage(percentage: string): ConfidenceScore {
  const value = parseFloat(percentage.replace('%', ''));
  return Math.max(0, Math.min(1, value / 100));
}

/**
 * Get confidence level from score
 */
export function getConfidenceLevel(score: ConfidenceScore): ConfidenceLevel {
  if (score < 0.2) return 'very_low';
  if (score < 0.4) return 'low';
  if (score < 0.6) return 'moderate';
  if (score < 0.8) return 'high';
  return 'very_high';
}

/**
 * Get confidence level description
 */
export function getConfidenceLevelDescription(level: ConfidenceLevel): string {
  const descriptions: Record<ConfidenceLevel, string> = {
    very_low: 'Very Low Confidence - High risk, requires significant review',
    low: 'Low Confidence - Substantial risk, needs careful consideration',
    moderate: 'Moderate Confidence - Acceptable risk with some uncertainty',
    high: 'High Confidence - Low risk, likely to succeed',
    very_high: 'Very High Confidence - Minimal risk, highly likely to succeed',
  };
  return descriptions[level];
}

/**
 * Get confidence level color for UI
 */
export function getConfidenceLevelColor(level: ConfidenceLevel): string {
  const colors: Record<ConfidenceLevel, string> = {
    very_low: '#dc2626', // red-600
    low: '#ea580c', // orange-600
    moderate: '#ca8a04', // yellow-600
    high: '#65a30d', // lime-600
    very_high: '#16a34a', // green-600
  };
  return colors[level];
}

/**
 * Calculate weighted average of confidence scores
 */
export function weightedAverage(
  scores: ConfidenceScore[],
  weights?: number[]
): ConfidenceScore {
  if (scores.length === 0) return 0;
  
  if (!weights || weights.length !== scores.length) {
    // Simple average if no weights
    return scores.reduce((sum, score) => sum + score, 0) / scores.length;
  }
  
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  if (totalWeight === 0) return 0;
  
  const weightedSum = scores.reduce(
    (sum, score, i) => sum + score * weights[i],
    0
  );
  
  return Math.max(0, Math.min(1, weightedSum / totalWeight));
}

/**
 * Calculate confidence interval
 */
export function confidenceInterval(
  scores: ConfidenceScore[],
  confidence: number = 0.95
): {
  mean: ConfidenceScore;
  lower: ConfidenceScore;
  upper: ConfidenceScore;
  margin: number;
} {
  if (scores.length === 0) {
    return { mean: 0, lower: 0, upper: 0, margin: 0 };
  }
  
  const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
  
  if (scores.length === 1) {
    return { mean, lower: mean, upper: mean, margin: 0 };
  }
  
  // Calculate standard deviation
  const variance = scores.reduce(
    (sum, s) => sum + Math.pow(s - mean, 2),
    0
  ) / (scores.length - 1);
  const stdDev = Math.sqrt(variance);
  
  // Z-score for confidence level
  const zScores: Record<number, number> = {
    0.90: 1.645,
    0.95: 1.96,
    0.99: 2.576,
  };
  const z = zScores[confidence] || 1.96;
  
  // Calculate margin of error
  const margin = z * (stdDev / Math.sqrt(scores.length));
  
  return {
    mean,
    lower: Math.max(0, mean - margin),
    upper: Math.min(1, mean + margin),
    margin,
  };
}

/**
 * Combine multiple confidence scores with different strategies
 */
export function combineScores(
  scores: ConfidenceScore[],
  strategy: 'min' | 'max' | 'average' | 'median' | 'product' = 'average'
): ConfidenceScore {
  if (scores.length === 0) return 0;
  
  switch (strategy) {
    case 'min':
      return Math.min(...scores);
    
    case 'max':
      return Math.max(...scores);
    
    case 'average':
      return scores.reduce((sum, s) => sum + s, 0) / scores.length;
    
    case 'median':
      const sorted = [...scores].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 === 0
        ? (sorted[mid - 1] + sorted[mid]) / 2
        : sorted[mid];
    
    case 'product':
      // Geometric mean
      const product = scores.reduce((prod, s) => prod * s, 1);
      return Math.pow(product, 1 / scores.length);
    
    default:
      return scores.reduce((sum, s) => sum + s, 0) / scores.length;
  }
}

/**
 * Apply confidence threshold
 */
export function applyThreshold(
  score: ConfidenceScore,
  threshold: ConfidenceScore,
  action: 'binary' | 'scale' | 'clip' = 'binary'
): ConfidenceScore {
  switch (action) {
    case 'binary':
      return score >= threshold ? 1 : 0;
    
    case 'scale':
      // Scale from threshold to 1
      if (score < threshold) return 0;
      return (score - threshold) / (1 - threshold);
    
    case 'clip':
      return Math.max(threshold, score);
    
    default:
      return score >= threshold ? 1 : 0;
  }
}

/**
 * Calculate confidence trend
 */
export function calculateTrend(
  scores: ConfidenceScore[]
): {
  direction: 'increasing' | 'decreasing' | 'stable';
  slope: number;
  change: number;
} {
  if (scores.length < 2) {
    return { direction: 'stable', slope: 0, change: 0 };
  }
  
  // Simple linear regression
  const n = scores.length;
  const x = Array.from({ length: n }, (_, i) => i);
  
  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = scores.reduce((a, b) => a + b, 0);
  const sumXY = x.reduce((sum, xi, i) => sum + xi * scores[i], 0);
  const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);
  
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const change = scores[scores.length - 1] - scores[0];
  
  let direction: 'increasing' | 'decreasing' | 'stable';
  if (Math.abs(slope) < 0.01) {
    direction = 'stable';
  } else if (slope > 0) {
    direction = 'increasing';
  } else {
    direction = 'decreasing';
  }
  
  return { direction, slope, change };
}

/**
 * Smooth confidence scores using moving average
 */
export function smoothScores(
  scores: ConfidenceScore[],
  windowSize: number = 3
): ConfidenceScore[] {
  if (scores.length === 0 || windowSize <= 1) {
    return [...scores];
  }
  
  const smoothed: ConfidenceScore[] = [];
  const halfWindow = Math.floor(windowSize / 2);
  
  for (let i = 0; i < scores.length; i++) {
    const start = Math.max(0, i - halfWindow);
    const end = Math.min(scores.length, i + halfWindow + 1);
    const window = scores.slice(start, end);
    const avg = window.reduce((sum, s) => sum + s, 0) / window.length;
    smoothed.push(avg);
  }
  
  return smoothed;
}

/**
 * Detect anomalies in confidence scores
 */
export function detectAnomalies(
  scores: ConfidenceScore[],
  method: 'zscore' | 'iqr' | 'isolation' = 'zscore',
  threshold: number = 3
): {
  anomalies: number[]; // Indices of anomalous scores
  scores: ConfidenceScore[];
} {
  if (scores.length < 5) {
    return { anomalies: [], scores: [] };
  }
  
  const anomalies: number[] = [];
  
  switch (method) {
    case 'zscore': {
      const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
      const variance = scores.reduce(
        (sum, s) => sum + Math.pow(s - mean, 2),
        0
      ) / scores.length;
      const stdDev = Math.sqrt(variance);
      
      scores.forEach((score, i) => {
        const zScore = Math.abs((score - mean) / stdDev);
        if (zScore > threshold) {
          anomalies.push(i);
        }
      });
      break;
    }
    
    case 'iqr': {
      const sorted = [...scores].sort((a, b) => a - b);
      const q1 = sorted[Math.floor(sorted.length * 0.25)];
      const q3 = sorted[Math.floor(sorted.length * 0.75)];
      const iqr = q3 - q1;
      const lowerBound = q1 - threshold * iqr;
      const upperBound = q3 + threshold * iqr;
      
      scores.forEach((score, i) => {
        if (score < lowerBound || score > upperBound) {
          anomalies.push(i);
        }
      });
      break;
    }
    
    case 'isolation': {
      // Simplified isolation forest approach
      const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
      
      scores.forEach((score, i) => {
        const isolationScore = Math.abs(score - mean) / mean;
        if (isolationScore > threshold / 10) {
          anomalies.push(i);
        }
      });
      break;
    }
  }
  
  return {
    anomalies,
    scores: anomalies.map(i => scores[i]),
  };
}

/**
 * Format confidence score for display
 */
export function formatConfidence(
  score: ConfidenceScore,
  format: 'percentage' | 'decimal' | 'level' | 'emoji' = 'percentage'
): string {
  switch (format) {
    case 'percentage':
      return toPercentage(score);
    
    case 'decimal':
      return score.toFixed(3);
    
    case 'level':
      return getConfidenceLevel(score);
    
    case 'emoji':
      const level = getConfidenceLevel(score);
      const emojis: Record<ConfidenceLevel, string> = {
        very_low: '🔴',
        low: '🟠',
        moderate: '🟡',
        high: '🟢',
        very_high: '✅',
      };
      return emojis[level];
    
    default:
      return toPercentage(score);
  }
}

/**
 * Compare two confidence scores
 */
export function compareScores(
  score1: ConfidenceScore,
  score2: ConfidenceScore,
  tolerance: number = 0.01
): -1 | 0 | 1 {
  const diff = score1 - score2;
  
  if (Math.abs(diff) < tolerance) {
    return 0; // Equal within tolerance
  }
  
  return diff > 0 ? 1 : -1;
}

/**
 * Calculate confidence entropy
 */
export function calculateEntropy(scores: ConfidenceScore[]): number {
  if (scores.length === 0) return 0;
  
  // Discretize scores into bins
  const bins = 10;
  const histogram = new Array(bins).fill(0);
  
  for (const score of scores) {
    const bin = Math.min(Math.floor(score * bins), bins - 1);
    histogram[bin]++;
  }
  
  // Calculate entropy
  let entropy = 0;
  const total = scores.length;
  
  for (const count of histogram) {
    if (count > 0) {
      const p = count / total;
      entropy -= p * Math.log2(p);
    }
  }
  
  // Normalize to 0-1 range
  const maxEntropy = Math.log2(bins);
  return entropy / maxEntropy;
}

/**
 * Calculate confidence diversity
 */
export function calculateDiversity(scores: ConfidenceScore[]): number {
  if (scores.length < 2) return 0;
  
  // Calculate pairwise differences
  let totalDiff = 0;
  let pairCount = 0;
  
  for (let i = 0; i < scores.length; i++) {
    for (let j = i + 1; j < scores.length; j++) {
      totalDiff += Math.abs(scores[i] - scores[j]);
      pairCount++;
    }
  }
  
  return pairCount > 0 ? totalDiff / pairCount : 0;
}

/**
 * Validate confidence score
 */
export function isValidConfidenceScore(value: any): value is ConfidenceScore {
  return (
    typeof value === 'number' &&
    !isNaN(value) &&
    value >= 0 &&
    value <= 1
  );
}

/**
 * Clamp confidence score to valid range
 */
export function clampConfidence(value: number): ConfidenceScore {
  return Math.max(0, Math.min(1, value));
}

/**
 * Linear interpolation between confidence scores
 */
export function lerp(
  from: ConfidenceScore,
  to: ConfidenceScore,
  t: number
): ConfidenceScore {
  const clamped = Math.max(0, Math.min(1, t));
  return clampConfidence(from + (to - from) * clamped);
}

/**
 * Calculate confidence from success rate
 */
export function successRateToConfidence(
  successes: number,
  total: number,
  minSamples: number = 10
): ConfidenceScore {
  if (total === 0) return 0.5; // No data, neutral confidence
  
  const rate = successes / total;
  
  // Adjust confidence based on sample size
  const sampleFactor = Math.min(1, total / minSamples);
  
  // Weighted average between rate and neutral (0.5)
  return rate * sampleFactor + 0.5 * (1 - sampleFactor);
}

/**
 * Calculate confidence decay over time
 */
export function timeDecay(
  initialConfidence: ConfidenceScore,
  elapsedTime: number,
  halfLife: number
): ConfidenceScore {
  if (elapsedTime <= 0 || halfLife <= 0) {
    return initialConfidence;
  }
  
  // Exponential decay
  const decayFactor = Math.pow(0.5, elapsedTime / halfLife);
  
  // Decay toward neutral (0.5) rather than zero
  const neutral = 0.5;
  return neutral + (initialConfidence - neutral) * decayFactor;
}

/**
 * Adjust confidence based on complexity
 */
export function adjustForComplexity(
  baseConfidence: ConfidenceScore,
  complexity: number,
  maxComplexity: number = 10
): ConfidenceScore {
  const normalizedComplexity = Math.min(complexity / maxComplexity, 1);
  
  // Exponential penalty for complexity
  const penalty = Math.pow(normalizedComplexity, 2) * 0.5;
  
  return Math.max(0, baseConfidence - penalty);
}

/**
 * Aggregate confidence from multiple sources
 */
export function aggregateConfidence(
  sources: Array<{
    score: ConfidenceScore;
    weight?: number;
    reliability?: number;
  }>,
  method: 'weighted' | 'reliable' | 'conservative' = 'weighted'
): ConfidenceScore {
  if (sources.length === 0) return 0;
  
  switch (method) {
    case 'weighted': {
      const totalWeight = sources.reduce((sum, s) => sum + (s.weight || 1), 0);
      const weightedSum = sources.reduce(
        (sum, s) => sum + s.score * (s.weight || 1),
        0
      );
      return totalWeight > 0 ? weightedSum / totalWeight : 0;
    }
    
    case 'reliable': {
      // Weight by reliability
      const totalReliability = sources.reduce(
        (sum, s) => sum + (s.reliability || 1),
        0
      );
      const reliableSum = sources.reduce(
        (sum, s) => sum + s.score * (s.reliability || 1),
        0
      );
      return totalReliability > 0 ? reliableSum / totalReliability : 0;
    }
    
    case 'conservative': {
      // Use minimum score (most conservative)
      return Math.min(...sources.map(s => s.score));
    }
    
    default:
      return combineScores(sources.map(s => s.score), 'average');
  }
}
