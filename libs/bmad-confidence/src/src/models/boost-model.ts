/**
 * Boost Model for Confidence Scoring
 * Models how confidence can be boosted based on positive factors
 */

import { ConfidenceScore, normalizeConfidenceScore } from '../types/confidence-types';

export enum BoostType {
  LINEAR = 'linear',
  MULTIPLICATIVE = 'multiplicative',
  EXPONENTIAL = 'exponential',
  LOGARITHMIC = 'logarithmic',
  SIGMOID = 'sigmoid',
  THRESHOLD = 'threshold',
  CUSTOM = 'custom',
}

export interface BoostParameters {
  type: BoostType;
  rate: number;
  maxBoost: number;
  minThreshold?: number;
  scale?: number;
  customFunction?: BoostFunction;
}

export type BoostFunction = (
  current: ConfidenceScore,
  factor: number,
  params: BoostParameters
) => ConfidenceScore;

export interface BoostFactor {
  name: string;
  value: number;
  weight: number;
  type: 'positive' | 'multiplicative' | 'conditional';
  condition?: (score: ConfidenceScore) => boolean;
}

export interface BoostContext {
  clarificationQuality?: number;
  validationSuccess?: number;
  historicalPerformance?: number;
  agentExpertise?: number;
  taskPriority?: number;
  additionalResources?: number;
  recentSuccesses?: number;
}

export class BoostModel {
  private parameters: BoostParameters;
  private boostFunctions: Map<BoostType, BoostFunction>;
  private boostHistory: Array<{
    initial: ConfidenceScore;
    boosted: ConfidenceScore;
    factors: BoostFactor[];
    timestamp: number;
  }>;
  private cache: Map<string, ConfidenceScore>;
  
  constructor(parameters: BoostParameters) {
    this.parameters = parameters;
    this.boostFunctions = new Map();
    this.boostHistory = [];
    this.cache = new Map();
    
    this.initializeBoostFunctions();
  }

  /**
   * Apply boost to confidence score
   */
  apply(
    current: ConfidenceScore,
    context: BoostContext
  ): ConfidenceScore {
    const cacheKey = this.getCacheKey(current, context);
    const cached = this.cache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    // Convert context to boost factors
    const factors = this.contextToFactors(context);
    
    // Apply boost based on factors
    let boosted = current;
    for (const factor of factors) {
      boosted = this.applyFactor(boosted, factor);
    }
    
    // Ensure boost doesn't exceed maximum
    const maxBoosted = Math.min(
      boosted,
      current + this.parameters.maxBoost
    );
    
    const normalized = normalizeConfidenceScore(maxBoosted);
    
    // Record history
    this.boostHistory.push({
      initial: current,
      boosted: normalized,
      factors,
      timestamp: Date.now(),
    });
    
    // Limit history size
    if (this.boostHistory.length > 1000) {
      this.boostHistory.shift();
    }
    
    // Cache result
    this.cache.set(cacheKey, normalized);
    if (this.cache.size > 1000) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    
    return normalized;
  }

  /**
   * Apply multiple boost factors
   */
  applyFactors(
    current: ConfidenceScore,
    factors: BoostFactor[]
  ): ConfidenceScore {
    let boosted = current;
    
    // Sort factors by type for consistent application
    const sorted = [...factors].sort((a, b) => {
      const typeOrder = { positive: 0, multiplicative: 1, conditional: 2 };
      return typeOrder[a.type] - typeOrder[b.type];
    });
    
    for (const factor of sorted) {
      boosted = this.applyFactor(boosted, factor);
    }
    
    return normalizeConfidenceScore(boosted);
  }

  /**
   * Calculate optimal boost for target confidence
   */
  calculateOptimalBoost(
    current: ConfidenceScore,
    target: ConfidenceScore,
    availableFactors: BoostFactor[]
  ): {
    factors: BoostFactor[];
    achievable: ConfidenceScore;
    gap: number;
  } {
    if (current >= target) {
      return {
        factors: [],
        achievable: current,
        gap: 0,
      };
    }

    // Greedy approach: apply factors that give best boost
    const sorted = [...availableFactors].sort((a, b) => b.weight - a.weight);
    const selectedFactors: BoostFactor[] = [];
    let achievable = current;
    
    for (const factor of sorted) {
      const newScore = this.applyFactor(achievable, factor);
      if (newScore > achievable) {
        selectedFactors.push(factor);
        achievable = newScore;
        
        if (achievable >= target) {
          break;
        }
      }
    }
    
    return {
      factors: selectedFactors,
      achievable,
      gap: Math.max(0, target - achievable),
    };
  }

  /**
   * Analyze boost effectiveness
   */
  analyzeEffectiveness(): {
    averageBoost: number;
    maxBoost: number;
    mostEffectiveFactor: string | null;
    boostDistribution: Map<string, number>;
  } {
    if (this.boostHistory.length === 0) {
      return {
        averageBoost: 0,
        maxBoost: 0,
        mostEffectiveFactor: null,
        boostDistribution: new Map(),
      };
    }

    let totalBoost = 0;
    let maxBoost = 0;
    const factorEffectiveness = new Map<string, number[]>();
    const boostDistribution = new Map<string, number>();
    
    for (const record of this.boostHistory) {
      const boost = record.boosted - record.initial;
      totalBoost += boost;
      maxBoost = Math.max(maxBoost, boost);
      
      // Track factor effectiveness
      for (const factor of record.factors) {
        if (!factorEffectiveness.has(factor.name)) {
          factorEffectiveness.set(factor.name, []);
        }
        factorEffectiveness.get(factor.name)!.push(factor.value * factor.weight);
      }
      
      // Categorize boost amount
      const category = this.categorizeBoost(boost);
      boostDistribution.set(
        category,
        (boostDistribution.get(category) || 0) + 1
      );
    }
    
    // Find most effective factor
    let mostEffectiveFactor: string | null = null;
    let highestAverage = 0;
    
    for (const [factor, values] of factorEffectiveness) {
      const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
      if (avg > highestAverage) {
        highestAverage = avg;
        mostEffectiveFactor = factor;
      }
    }
    
    return {
      averageBoost: totalBoost / this.boostHistory.length,
      maxBoost,
      mostEffectiveFactor,
      boostDistribution,
    };
  }

  /**
   * Get boost curve for visualization
   */
  getBoostCurve(
    initial: ConfidenceScore,
    factorName: string,
    points: number = 100
  ): Array<{ factor: number; confidence: ConfidenceScore }> {
    const curve: Array<{ factor: number; confidence: ConfidenceScore }> = [];
    
    for (let i = 0; i <= points; i++) {
      const factorValue = i / points;
      const factor: BoostFactor = {
        name: factorName,
        value: factorValue,
        weight: 1.0,
        type: 'positive',
      };
      
      const boosted = this.applyFactor(initial, factor);
      curve.push({ factor: factorValue, confidence: boosted });
    }
    
    return curve;
  }

  /**
   * Optimize boost parameters based on historical data
   */
  optimize(
    targetBoosts: Array<{
      initial: ConfidenceScore;
      factors: BoostFactor[];
      desired: ConfidenceScore;
    }>
  ): BoostParameters {
    // Grid search for optimal parameters
    const rateOptions = [0.05, 0.1, 0.15, 0.2, 0.25];
    const maxBoostOptions = [0.1, 0.2, 0.3, 0.4, 0.5];
    
    let bestParams = { ...this.parameters };
    let bestError = Infinity;
    
    for (const rate of rateOptions) {
      for (const maxBoost of maxBoostOptions) {
        const testParams: BoostParameters = {
          ...this.parameters,
          rate,
          maxBoost,
        };
        
        const testModel = new BoostModel(testParams);
        let totalError = 0;
        
        for (const sample of targetBoosts) {
          const predicted = testModel.applyFactors(sample.initial, sample.factors);
          const error = Math.pow(predicted - sample.desired, 2);
          totalError += error;
        }
        
        const avgError = totalError / targetBoosts.length;
        
        if (avgError < bestError) {
          bestError = avgError;
          bestParams = testParams;
        }
      }
    }
    
    return bestParams;
  }

  /**
   * Update boost parameters
   */
  updateParameters(parameters: Partial<BoostParameters>): void {
    this.parameters = { ...this.parameters, ...parameters };
    this.cache.clear();
  }

  /**
   * Get current parameters
   */
  getParameters(): BoostParameters {
    return { ...this.parameters };
  }

  /**
   * Get boost history
   */
  getHistory(limit?: number): Array<{
    initial: ConfidenceScore;
    boosted: ConfidenceScore;
    boost: number;
    factors: string[];
    timestamp: number;
  }> {
    const history = limit 
      ? this.boostHistory.slice(-limit)
      : [...this.boostHistory];
    
    return history.map(record => ({
      initial: record.initial,
      boosted: record.boosted,
      boost: record.boosted - record.initial,
      factors: record.factors.map(f => f.name),
      timestamp: record.timestamp,
    }));
  }

  /**
   * Clear cache and history
   */
  reset(): void {
    this.cache.clear();
    this.boostHistory = [];
  }

  // Private helper methods

  private initializeBoostFunctions(): void {
    // Linear boost: f(x) = current + rate * factor
    this.boostFunctions.set(BoostType.LINEAR, (current, factor, params) => {
      const scale = params.scale || 1;
      return current + params.rate * factor * scale;
    });

    // Multiplicative boost: f(x) = current * (1 + rate * factor)
    this.boostFunctions.set(BoostType.MULTIPLICATIVE, (current, factor, params) => {
      const scale = params.scale || 1;
      return current * (1 + params.rate * factor * scale);
    });

    // Exponential boost: f(x) = current * e^(rate * factor)
    this.boostFunctions.set(BoostType.EXPONENTIAL, (current, factor, params) => {
      const scale = params.scale || 1;
      return current * Math.exp(params.rate * factor * scale);
    });

    // Logarithmic boost: f(x) = current + rate * log(1 + factor)
    this.boostFunctions.set(BoostType.LOGARITHMIC, (current, factor, params) => {
      const scale = params.scale || 1;
      return current + params.rate * Math.log(1 + factor * scale);
    });

    // Sigmoid boost: smooth transition
    this.boostFunctions.set(BoostType.SIGMOID, (current, factor, params) => {
      const scale = params.scale || 1;
      const sigmoid = 1 / (1 + Math.exp(-10 * (factor * scale - 0.5)));
      return current + params.rate * sigmoid;
    });

    // Threshold boost: only apply if above threshold
    this.boostFunctions.set(BoostType.THRESHOLD, (current, factor, params) => {
      const threshold = params.minThreshold || 0.5;
      if (current >= threshold) {
        return current + params.rate * factor;
      }
      return current;
    });

    // Custom boost function
    this.boostFunctions.set(BoostType.CUSTOM, (current, factor, params) => {
      if (params.customFunction) {
        return params.customFunction(current, factor, params);
      }
      return current;
    });
  }

  private contextToFactors(context: BoostContext): BoostFactor[] {
    const factors: BoostFactor[] = [];
    
    if (context.clarificationQuality !== undefined && context.clarificationQuality > 0.7) {
      factors.push({
        name: 'clarificationQuality',
        value: context.clarificationQuality,
        weight: 0.3,
        type: 'positive',
      });
    }
    
    if (context.validationSuccess !== undefined && context.validationSuccess > 0.8) {
      factors.push({
        name: 'validationSuccess',
        value: context.validationSuccess,
        weight: 0.25,
        type: 'positive',
      });
    }
    
    if (context.historicalPerformance !== undefined && context.historicalPerformance > 0.6) {
      factors.push({
        name: 'historicalPerformance',
        value: context.historicalPerformance,
        weight: 0.2,
        type: 'multiplicative',
      });
    }
    
    if (context.agentExpertise !== undefined && context.agentExpertise > 0.7) {
      factors.push({
        name: 'agentExpertise',
        value: context.agentExpertise,
        weight: 0.15,
        type: 'positive',
      });
    }
    
    if (context.taskPriority !== undefined && context.taskPriority > 7) {
      factors.push({
        name: 'taskPriority',
        value: context.taskPriority / 10,
        weight: 0.1,
        type: 'conditional',
        condition: (score) => score > 0.5,
      });
    }
    
    if (context.additionalResources !== undefined && context.additionalResources > 0) {
      factors.push({
        name: 'additionalResources',
        value: Math.min(context.additionalResources, 1),
        weight: 0.15,
        type: 'positive',
      });
    }
    
    if (context.recentSuccesses !== undefined && context.recentSuccesses > 3) {
      factors.push({
        name: 'recentSuccesses',
        value: Math.min(context.recentSuccesses / 10, 1),
        weight: 0.1,
        type: 'multiplicative',
      });
    }
    
    return factors;
  }

  private applyFactor(
    current: ConfidenceScore,
    factor: BoostFactor
  ): ConfidenceScore {
    // Check condition if present
    if (factor.condition && !factor.condition(current)) {
      return current;
    }

    const boostFunction = this.boostFunctions.get(this.parameters.type);
    if (!boostFunction) {
      return current;
    }

    let boosted = current;
    
    switch (factor.type) {
      case 'positive':
        boosted = boostFunction(current, factor.value * factor.weight, this.parameters);
        break;
      
      case 'multiplicative':
        const multiplier = 1 + (factor.value * factor.weight * this.parameters.rate);
        boosted = current * multiplier;
        break;
      
      case 'conditional':
        if (factor.condition && factor.condition(current)) {
          boosted = boostFunction(current, factor.value * factor.weight, this.parameters);
        }
        break;
    }
    
    // Apply max boost limit
    const maxAllowed = current + this.parameters.maxBoost;
    return Math.min(boosted, maxAllowed);
  }

  private categorizeBoost(boost: number): string {
    if (boost < 0.05) return 'minimal';
    if (boost < 0.1) return 'small';
    if (boost < 0.2) return 'moderate';
    if (boost < 0.3) return 'significant';
    return 'large';
  }

  private getCacheKey(current: ConfidenceScore, context: BoostContext): string {
    const contextStr = Object.entries(context)
      .map(([k, v]) => `${k}:${v?.toFixed(3)}`)
      .join('|');
    return `${current.toFixed(4)}|${contextStr}`;
  }
}

/**
 * Dynamic Boost Model that adjusts based on performance
 */
export class DynamicBoostModel extends BoostModel {
  private performanceHistory: Array<{
    predicted: ConfidenceScore;
    actual: ConfidenceScore;
    factors: BoostFactor[];
    timestamp: number;
  }>;
  private factorEffectiveness: Map<string, number>;
  private adaptationEnabled: boolean;
  
  constructor(
    parameters: BoostParameters,
    config?: {
      adaptationEnabled?: boolean;
    }
  ) {
    super(parameters);
    
    this.performanceHistory = [];
    this.factorEffectiveness = new Map();
    this.adaptationEnabled = config?.adaptationEnabled ?? true;
    
    this.initializeFactorEffectiveness();
  }

  /**
   * Apply boost and learn from outcome
   */
  applyAndLearn(
    current: ConfidenceScore,
    context: BoostContext,
    actual?: ConfidenceScore
  ): ConfidenceScore {
    const factors = this.adjustFactorsBasedOnEffectiveness(
      this.contextToFactors(context)
    );
    
    const boosted = this.applyFactors(current, factors);
    
    // Learn from outcome if provided
    if (actual !== undefined && this.adaptationEnabled) {
      this.performanceHistory.push({
        predicted: boosted,
        actual,
        factors,
        timestamp: Date.now(),
      });
      
      // Update factor effectiveness
      this.updateFactorEffectiveness(boosted, actual, factors);
      
      // Limit history size
      if (this.performanceHistory.length > 500) {
        this.performanceHistory.shift();
      }
      
      // Periodically adapt parameters
      if (this.performanceHistory.length % 50 === 0) {
        this.adaptParameters();
      }
    }
    
    return boosted;
  }

  /**
   * Get factor effectiveness scores
   */
  getFactorEffectiveness(): Map<string, number> {
    return new Map(this.factorEffectiveness);
  }

  /**
   * Reset learning
   */
  resetLearning(): void {
    this.performanceHistory = [];
    this.initializeFactorEffectiveness();
  }

  // Private helper methods

  private initializeFactorEffectiveness(): void {
    const defaultFactors = [
      'clarificationQuality',
      'validationSuccess',
      'historicalPerformance',
      'agentExpertise',
      'taskPriority',
      'additionalResources',
      'recentSuccesses',
    ];
    
    for (const factor of defaultFactors) {
      this.factorEffectiveness.set(factor, 1.0);
    }
  }

  private contextToFactors(context: BoostContext): BoostFactor[] {
    // Convert context to factors (simplified)
    const factors: BoostFactor[] = [];
    
    for (const [key, value] of Object.entries(context)) {
      if (value !== undefined && value > 0) {
        factors.push({
          name: key,
          value,
          weight: 0.2,
          type: 'positive',
        });
      }
    }
    
    return factors;
  }

  private adjustFactorsBasedOnEffectiveness(factors: BoostFactor[]): BoostFactor[] {
    return factors.map(factor => ({
      ...factor,
      weight: factor.weight * (this.factorEffectiveness.get(factor.name) || 1.0),
    }));
  }

  private updateFactorEffectiveness(
    predicted: ConfidenceScore,
    actual: ConfidenceScore,
    factors: BoostFactor[]
  ): void {
    const error = Math.abs(predicted - actual);
    const success = error < 0.1; // Within 10% is considered successful
    
    for (const factor of factors) {
      const current = this.factorEffectiveness.get(factor.name) || 1.0;
      
      // Adjust effectiveness based on success
      const adjustment = success ? 0.05 : -0.05;
      const newEffectiveness = Math.max(0.1, Math.min(2.0, current + adjustment));
      
      this.factorEffectiveness.set(factor.name, newEffectiveness);
    }
  }

  private adaptParameters(): void {
    if (this.performanceHistory.length < 20) {
      return;
    }

    // Analyze recent performance
    const recent = this.performanceHistory.slice(-20);
    const errors = recent.map(h => Math.abs(h.predicted - h.actual));
    const avgError = errors.reduce((sum, e) => sum + e, 0) / errors.length;
    
    // Adjust rate based on error
    if (avgError > 0.15) {
      // Too much error, reduce boost rate
      this.updateParameters({
        rate: this.getParameters().rate * 0.9,
      });
    } else if (avgError < 0.05) {
      // Good performance, can be more aggressive
      this.updateParameters({
        rate: Math.min(this.getParameters().rate * 1.1, 0.5),
      });
    }
  }
}
