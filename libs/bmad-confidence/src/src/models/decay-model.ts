/**
 * Decay Model for Confidence Scoring
 * Models how confidence decays over time and with complexity
 */

import { ConfidenceScore, normalizeConfidenceScore } from '../types/confidence-types';

export enum DecayType {
  LINEAR = 'linear',
  EXPONENTIAL = 'exponential',
  LOGARITHMIC = 'logarithmic',
  SIGMOID = 'sigmoid',
  POWER = 'power',
  GAUSSIAN = 'gaussian',
  CUSTOM = 'custom',
}

export interface DecayParameters {
  type: DecayType;
  rate: number;
  offset?: number;
  scale?: number;
  threshold?: number;
  customFunction?: DecayFunction;
}

export type DecayFunction = (
  initial: ConfidenceScore,
  factor: number,
  params: DecayParameters
) => ConfidenceScore;

export interface DecayContext {
  timeElapsed?: number;
  complexity?: number;
  retries?: number;
  errors?: number;
  dependencies?: number;
}

export class DecayModel {
  private parameters: DecayParameters;
  private decayFunctions: Map<DecayType, DecayFunction>;
  private cache: Map<string, ConfidenceScore>;
  
  constructor(parameters: DecayParameters) {
    this.parameters = parameters;
    this.decayFunctions = new Map();
    this.cache = new Map();
    
    this.initializeDecayFunctions();
  }

  /**
   * Apply decay to confidence score
   */
  apply(
    initial: ConfidenceScore,
    context: DecayContext
  ): ConfidenceScore {
    const cacheKey = this.getCacheKey(initial, context);
    const cached = this.cache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    // Calculate composite decay factor
    const factor = this.calculateCompositeFactor(context);
    
    // Apply decay function
    const decayFunction = this.decayFunctions.get(this.parameters.type);
    if (!decayFunction) {
      throw new Error(`Unknown decay type: ${this.parameters.type}`);
    }

    const decayed = decayFunction(initial, factor, this.parameters);
    const normalized = normalizeConfidenceScore(decayed);
    
    // Cache result
    this.cache.set(cacheKey, normalized);
    if (this.cache.size > 1000) {
      // Remove oldest entry
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    
    return normalized;
  }

  /**
   * Apply time-based decay
   */
  applyTimeDecay(
    initial: ConfidenceScore,
    timeElapsed: number,
    expectedTime: number
  ): ConfidenceScore {
    if (timeElapsed <= expectedTime) {
      return initial; // No decay within expected time
    }

    const overtimeRatio = (timeElapsed - expectedTime) / expectedTime;
    return this.apply(initial, { timeElapsed: overtimeRatio });
  }

  /**
   * Apply complexity-based decay
   */
  applyComplexityDecay(
    initial: ConfidenceScore,
    complexity: number,
    maxComplexity: number = 10
  ): ConfidenceScore {
    const normalizedComplexity = Math.min(complexity / maxComplexity, 1);
    return this.apply(initial, { complexity: normalizedComplexity });
  }

  /**
   * Apply retry-based decay
   */
  applyRetryDecay(
    initial: ConfidenceScore,
    retries: number,
    maxRetries: number = 5
  ): ConfidenceScore {
    if (retries === 0) {
      return initial;
    }

    const normalizedRetries = Math.min(retries / maxRetries, 1);
    return this.apply(initial, { retries: normalizedRetries });
  }

  /**
   * Calculate decay rate for given context
   */
  calculateDecayRate(context: DecayContext): number {
    const factor = this.calculateCompositeFactor(context);
    return this.parameters.rate * factor;
  }

  /**
   * Estimate confidence after decay
   */
  estimate(
    initial: ConfidenceScore,
    futureContext: DecayContext
  ): {
    estimated: ConfidenceScore;
    decayAmount: number;
    decayRate: number;
  } {
    const estimated = this.apply(initial, futureContext);
    const decayAmount = initial - estimated;
    const decayRate = this.calculateDecayRate(futureContext);
    
    return {
      estimated,
      decayAmount,
      decayRate,
    };
  }

  /**
   * Find context that achieves target confidence
   */
  findTargetContext(
    initial: ConfidenceScore,
    target: ConfidenceScore,
    contextType: keyof DecayContext
  ): number | null {
    // Binary search to find the context value
    let low = 0;
    let high = 100;
    const epsilon = 0.001;
    
    while (high - low > epsilon) {
      const mid = (low + high) / 2;
      const context: DecayContext = { [contextType]: mid };
      const result = this.apply(initial, context);
      
      if (Math.abs(result - target) < epsilon) {
        return mid;
      }
      
      if (result > target) {
        low = mid;
      } else {
        high = mid;
      }
    }
    
    return null;
  }

  /**
   * Get decay curve data for visualization
   */
  getDecayCurve(
    initial: ConfidenceScore,
    contextType: keyof DecayContext,
    points: number = 100
  ): Array<{ factor: number; confidence: ConfidenceScore }> {
    const curve: Array<{ factor: number; confidence: ConfidenceScore }> = [];
    
    for (let i = 0; i <= points; i++) {
      const factor = i / points;
      const context: DecayContext = { [contextType]: factor };
      const confidence = this.apply(initial, context);
      curve.push({ factor, confidence });
    }
    
    return curve;
  }

  /**
   * Optimize decay parameters based on historical data
   */
  optimize(
    data: Array<{
      initial: ConfidenceScore;
      context: DecayContext;
      actual: ConfidenceScore;
    }>
  ): DecayParameters {
    // Simple optimization using grid search
    const rateOptions = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3];
    const scaleOptions = [0.8, 0.9, 1.0, 1.1, 1.2];
    
    let bestParams = { ...this.parameters };
    let bestError = Infinity;
    
    for (const rate of rateOptions) {
      for (const scale of scaleOptions) {
        const testParams: DecayParameters = {
          ...this.parameters,
          rate,
          scale,
        };
        
        const testModel = new DecayModel(testParams);
        let totalError = 0;
        
        for (const sample of data) {
          const predicted = testModel.apply(sample.initial, sample.context);
          const error = Math.pow(predicted - sample.actual, 2);
          totalError += error;
        }
        
        const avgError = totalError / data.length;
        
        if (avgError < bestError) {
          bestError = avgError;
          bestParams = testParams;
        }
      }
    }
    
    return bestParams;
  }

  /**
   * Update decay parameters
   */
  updateParameters(parameters: Partial<DecayParameters>): void {
    this.parameters = { ...this.parameters, ...parameters };
    this.cache.clear(); // Clear cache when parameters change
  }

  /**
   * Get current parameters
   */
  getParameters(): DecayParameters {
    return { ...this.parameters };
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  // Private helper methods

  private initializeDecayFunctions(): void {
    // Linear decay: f(x) = initial * (1 - rate * factor)
    this.decayFunctions.set(DecayType.LINEAR, (initial, factor, params) => {
      const scale = params.scale || 1;
      return initial * (1 - params.rate * factor * scale);
    });

    // Exponential decay: f(x) = initial * e^(-rate * factor)
    this.decayFunctions.set(DecayType.EXPONENTIAL, (initial, factor, params) => {
      const scale = params.scale || 1;
      return initial * Math.exp(-params.rate * factor * scale);
    });

    // Logarithmic decay: f(x) = initial * (1 - log(1 + factor) / log(max))
    this.decayFunctions.set(DecayType.LOGARITHMIC, (initial, factor, params) => {
      const scale = params.scale || 1;
      const maxValue = 10; // Logarithm base
      return initial * (1 - Math.log(1 + factor * scale) / Math.log(maxValue));
    });

    // Sigmoid decay: f(x) = initial / (1 + e^(rate * (factor - offset)))
    this.decayFunctions.set(DecayType.SIGMOID, (initial, factor, params) => {
      const offset = params.offset || 0.5;
      const scale = params.scale || 1;
      return initial / (1 + Math.exp(params.rate * (factor * scale - offset)));
    });

    // Power decay: f(x) = initial * (1 - factor)^rate
    this.decayFunctions.set(DecayType.POWER, (initial, factor, params) => {
      const scale = params.scale || 1;
      return initial * Math.pow(1 - factor * scale, params.rate);
    });

    // Gaussian decay: f(x) = initial * e^(-(factor^2) / (2 * sigma^2))
    this.decayFunctions.set(DecayType.GAUSSIAN, (initial, factor, params) => {
      const sigma = params.rate; // Use rate as sigma
      const scale = params.scale || 1;
      return initial * Math.exp(-(Math.pow(factor * scale, 2)) / (2 * Math.pow(sigma, 2)));
    });

    // Custom decay function
    this.decayFunctions.set(DecayType.CUSTOM, (initial, factor, params) => {
      if (params.customFunction) {
        return params.customFunction(initial, factor, params);
      }
      return initial; // No decay if no custom function
    });
  }

  private calculateCompositeFactor(context: DecayContext): number {
    let compositeFactor = 0;
    let weightSum = 0;
    
    // Time factor
    if (context.timeElapsed !== undefined) {
      compositeFactor += context.timeElapsed * 1.0;
      weightSum += 1.0;
    }
    
    // Complexity factor
    if (context.complexity !== undefined) {
      compositeFactor += context.complexity * 1.2; // Higher weight for complexity
      weightSum += 1.2;
    }
    
    // Retry factor
    if (context.retries !== undefined) {
      compositeFactor += context.retries * 0.8;
      weightSum += 0.8;
    }
    
    // Error factor
    if (context.errors !== undefined) {
      compositeFactor += context.errors * 0.9;
      weightSum += 0.9;
    }
    
    // Dependencies factor
    if (context.dependencies !== undefined) {
      compositeFactor += context.dependencies * 0.6;
      weightSum += 0.6;
    }
    
    return weightSum > 0 ? compositeFactor / weightSum : 0;
  }

  private getCacheKey(initial: ConfidenceScore, context: DecayContext): string {
    const contextStr = Object.entries(context)
      .map(([k, v]) => `${k}:${v}`)
      .join('|');
    return `${initial.toFixed(4)}|${contextStr}`;
  }
}

/**
 * Adaptive Decay Model that learns from historical data
 */
export class AdaptiveDecayModel extends DecayModel {
  private history: Array<{
    initial: ConfidenceScore;
    context: DecayContext;
    actual: ConfidenceScore;
    timestamp: number;
  }>;
  private adaptationInterval: number;
  private lastAdaptation: number;
  private minHistorySize: number;
  
  constructor(
    parameters: DecayParameters,
    config?: {
      adaptationInterval?: number;
      minHistorySize?: number;
    }
  ) {
    super(parameters);
    
    this.history = [];
    this.adaptationInterval = config?.adaptationInterval || 100; // Adapt every 100 samples
    this.minHistorySize = config?.minHistorySize || 50;
    this.lastAdaptation = 0;
  }

  /**
   * Apply decay and learn from result
   */
  applyAndLearn(
    initial: ConfidenceScore,
    context: DecayContext,
    actual?: ConfidenceScore
  ): ConfidenceScore {
    const predicted = this.apply(initial, context);
    
    // Store in history if actual is provided
    if (actual !== undefined) {
      this.history.push({
        initial,
        context,
        actual,
        timestamp: Date.now(),
      });
      
      // Limit history size
      if (this.history.length > 1000) {
        this.history.shift();
      }
      
      // Check if adaptation is needed
      if (this.history.length - this.lastAdaptation >= this.adaptationInterval &&
          this.history.length >= this.minHistorySize) {
        this.adapt();
      }
    }
    
    return predicted;
  }

  /**
   * Adapt parameters based on history
   */
  adapt(): void {
    if (this.history.length < this.minHistorySize) {
      return;
    }

    // Use recent history for adaptation
    const recentHistory = this.history.slice(-200);
    
    // Optimize parameters
    const optimizedParams = this.optimize(recentHistory);
    
    // Update if improvement is significant
    const currentError = this.calculateError(this.getParameters());
    const newError = this.calculateError(optimizedParams);
    
    if (newError < currentError * 0.95) { // 5% improvement threshold
      this.updateParameters(optimizedParams);
      this.lastAdaptation = this.history.length;
    }
  }

  /**
   * Calculate error for given parameters
   */
  private calculateError(params: DecayParameters): number {
    const testModel = new DecayModel(params);
    let totalError = 0;
    
    for (const sample of this.history.slice(-100)) {
      const predicted = testModel.apply(sample.initial, sample.context);
      const error = Math.pow(predicted - sample.actual, 2);
      totalError += error;
    }
    
    return totalError / Math.min(this.history.length, 100);
  }

  /**
   * Get adaptation statistics
   */
  getAdaptationStats(): {
    historySize: number;
    lastAdaptation: number;
    averageError: number;
    trend: 'improving' | 'stable' | 'degrading';
  } {
    const avgError = this.calculateError(this.getParameters());
    
    // Calculate trend
    let trend: 'improving' | 'stable' | 'degrading' = 'stable';
    if (this.history.length >= 20) {
      const oldError = this.calculateErrorForRange(0, 10);
      const newError = this.calculateErrorForRange(-10);
      
      if (newError < oldError * 0.9) {
        trend = 'improving';
      } else if (newError > oldError * 1.1) {
        trend = 'degrading';
      }
    }
    
    return {
      historySize: this.history.length,
      lastAdaptation: this.lastAdaptation,
      averageError: avgError,
      trend,
    };
  }

  private calculateErrorForRange(start: number, end?: number): number {
    const subset = end !== undefined 
      ? this.history.slice(start, end)
      : this.history.slice(start);
    
    if (subset.length === 0) return 0;
    
    let totalError = 0;
    for (const sample of subset) {
      const predicted = this.apply(sample.initial, sample.context);
      const error = Math.pow(predicted - sample.actual, 2);
      totalError += error;
    }
    
    return totalError / subset.length;
  }
}
