/**
 * Confidence Optimizer for B-Mad System
 * Optimizes confidence scoring parameters based on performance
 */

import { EventEmitter } from 'eventemitter3';
import { ConfidenceScore } from '../types/confidence-types';
import { BMadTask } from '../core/confidence-engine';
import { PerformanceTracker } from '../history/performance-tracker';
import { SuccessRegistry } from '../history/success-registry';
import { FailureAnalyzer } from '../history/failure-analyzer';

export interface OptimizationConfig {
  enabled: boolean;
  method: OptimizationMethod;
  objective: OptimizationObjective;
  constraints?: OptimizationConstraint[];
  iterations: number;
  learningRate: number;
  convergenceThreshold: number;
  populationSize?: number; // For genetic algorithms
  crossoverRate?: number;
  mutationRate?: number;
  patience?: number; // Early stopping
  validationSplit?: number;
}

export enum OptimizationMethod {
  GRADIENT_DESCENT = 'gradient_descent',
  GENETIC_ALGORITHM = 'genetic_algorithm',
  SIMULATED_ANNEALING = 'simulated_annealing',
  BAYESIAN_OPTIMIZATION = 'bayesian_optimization',
  GRID_SEARCH = 'grid_search',
  RANDOM_SEARCH = 'random_search',
}

export enum OptimizationObjective {
  MINIMIZE_ERROR = 'minimize_error',
  MAXIMIZE_ACCURACY = 'maximize_accuracy',
  BALANCE_PRECISION_RECALL = 'balance_precision_recall',
  MINIMIZE_FALSE_POSITIVES = 'minimize_false_positives',
  MINIMIZE_FALSE_NEGATIVES = 'minimize_false_negatives',
  CUSTOM = 'custom',
}

export interface OptimizationConstraint {
  parameter: string;
  min?: number;
  max?: number;
  discrete?: boolean;
  values?: any[];
}

export interface OptimizationResult {
  method: OptimizationMethod;
  objective: OptimizationObjective;
  iterations: number;
  converged: boolean;
  bestParameters: Record<string, any>;
  bestScore: number;
  improvement: number;
  history: OptimizationHistory[];
  duration: number;
}

export interface OptimizationHistory {
  iteration: number;
  parameters: Record<string, any>;
  score: number;
  improvement: number;
  timestamp: number;
}

export interface ParameterSpace {
  [key: string]: {
    current: number;
    min: number;
    max: number;
    step?: number;
    type: 'continuous' | 'discrete' | 'categorical';
    options?: any[];
  };
}

export class ConfidenceOptimizer extends EventEmitter {
  private config: OptimizationConfig;
  private parameterSpace: ParameterSpace;
  private optimizationHistory: OptimizationHistory[];
  private bestParameters: Record<string, any>;
  private bestScore: number;
  private currentIteration: number;
  private isOptimizing: boolean;
  private performanceTracker: PerformanceTracker;
  private successRegistry: SuccessRegistry;
  private failureAnalyzer: FailureAnalyzer;
  private objectiveFunction?: (params: Record<string, any>) => Promise<number>;
  
  constructor(
    config: OptimizationConfig,
    performanceTracker: PerformanceTracker,
    successRegistry: SuccessRegistry,
    failureAnalyzer: FailureAnalyzer
  ) {
    super();
    
    this.config = config;
    this.parameterSpace = {};
    this.optimizationHistory = [];
    this.bestParameters = {};
    this.bestScore = Infinity;
    this.currentIteration = 0;
    this.isOptimizing = false;
    
    this.performanceTracker = performanceTracker;
    this.successRegistry = successRegistry;
    this.failureAnalyzer = failureAnalyzer;
    
    this.initializeParameterSpace();
  }

  /**
   * Start optimization process
   */
  async optimize(
    evaluator: (params: Record<string, any>) => Promise<number>,
    initialParameters?: Record<string, any>
  ): Promise<OptimizationResult> {
    if (this.isOptimizing) {
      throw new Error('Optimization already in progress');
    }

    this.isOptimizing = true;
    this.objectiveFunction = evaluator;
    const startTime = Date.now();
    
    // Initialize parameters
    if (initialParameters) {
      this.updateParameterSpace(initialParameters);
    }
    
    // Reset optimization state
    this.currentIteration = 0;
    this.optimizationHistory = [];
    this.bestScore = await this.evaluateObjective(this.getCurrentParameters());
    this.bestParameters = { ...this.getCurrentParameters() };
    
    this.emit('optimization:started', {
      method: this.config.method,
      objective: this.config.objective,
      parameters: this.parameterSpace,
    });

    try {
      // Run optimization based on method
      let converged = false;
      
      switch (this.config.method) {
        case OptimizationMethod.GRADIENT_DESCENT:
          converged = await this.runGradientDescent();
          break;
        
        case OptimizationMethod.GENETIC_ALGORITHM:
          converged = await this.runGeneticAlgorithm();
          break;
        
        case OptimizationMethod.SIMULATED_ANNEALING:
          converged = await this.runSimulatedAnnealing();
          break;
        
        case OptimizationMethod.BAYESIAN_OPTIMIZATION:
          converged = await this.runBayesianOptimization();
          break;
        
        case OptimizationMethod.GRID_SEARCH:
          converged = await this.runGridSearch();
          break;
        
        case OptimizationMethod.RANDOM_SEARCH:
          converged = await this.runRandomSearch();
          break;
      }
      
      const result: OptimizationResult = {
        method: this.config.method,
        objective: this.config.objective,
        iterations: this.currentIteration,
        converged,
        bestParameters: this.bestParameters,
        bestScore: this.bestScore,
        improvement: this.calculateImprovement(),
        history: this.optimizationHistory,
        duration: Date.now() - startTime,
      };
      
      this.emit('optimization:completed', result);
      
      return result;
      
    } finally {
      this.isOptimizing = false;
    }
  }

  /**
   * Stop optimization
   */
  stop(): void {
    if (this.isOptimizing) {
      this.isOptimizing = false;
      this.emit('optimization:stopped', {
        iteration: this.currentIteration,
        bestScore: this.bestScore,
      });
    }
  }

  /**
   * Get current optimization status
   */
  getStatus(): {
    isOptimizing: boolean;
    currentIteration: number;
    bestScore: number;
    convergence: number;
  } {
    const convergence = this.calculateConvergence();
    
    return {
      isOptimizing: this.isOptimizing,
      currentIteration: this.currentIteration,
      bestScore: this.bestScore,
      convergence,
    };
  }

  /**
   * Suggest parameters based on historical data
   */
  async suggestParameters(): Promise<Record<string, any>> {
    // Analyze successful configurations
    const successStats = this.successRegistry.getStatistics();
    const failureAnalysis = this.failureAnalyzer.analyzeFailures();
    
    // Learn from failures
    const learnings = this.failureAnalyzer.learnFromFailures();
    
    // Suggest adjustments
    const suggestions: Record<string, any> = {};
    
    for (const [param, adjustment] of learnings.adjustments) {
      const space = this.parameterSpace[param];
      if (space) {
        suggestions[param] = Math.max(
          space.min,
          Math.min(space.max, space.current + adjustment)
        );
      }
    }
    
    // Apply success patterns
    const patterns = this.successRegistry.getPatterns();
    if (patterns.length > 0) {
      const topPattern = patterns[0];
      for (const [factor, range] of topPattern.factorRanges) {
        if (this.parameterSpace[factor]) {
          suggestions[factor] = (range.min + range.max) / 2;
        }
      }
    }
    
    this.emit('parameters:suggested', suggestions);
    
    return suggestions;
  }

  /**
   * Validate parameters
   */
  validateParameters(parameters: Record<string, any>): {
    valid: boolean;
    violations: string[];
  } {
    const violations: string[] = [];
    
    for (const [param, value] of Object.entries(parameters)) {
      const space = this.parameterSpace[param];
      
      if (!space) {
        violations.push(`Unknown parameter: ${param}`);
        continue;
      }
      
      if (value < space.min || value > space.max) {
        violations.push(`${param} = ${value} outside bounds [${space.min}, ${space.max}]`);
      }
      
      if (space.type === 'discrete' && space.step) {
        const steps = (value - space.min) / space.step;
        if (!Number.isInteger(steps)) {
          violations.push(`${param} = ${value} not aligned with step ${space.step}`);
        }
      }
      
      if (space.type === 'categorical' && space.options) {
        if (!space.options.includes(value)) {
          violations.push(`${param} = ${value} not in options ${space.options}`);
        }
      }
    }
    
    // Check constraints
    if (this.config.constraints) {
      for (const constraint of this.config.constraints) {
        const value = parameters[constraint.parameter];
        
        if (constraint.min !== undefined && value < constraint.min) {
          violations.push(`Constraint violation: ${constraint.parameter} < ${constraint.min}`);
        }
        
        if (constraint.max !== undefined && value > constraint.max) {
          violations.push(`Constraint violation: ${constraint.parameter} > ${constraint.max}`);
        }
        
        if (constraint.values && !constraint.values.includes(value)) {
          violations.push(`Constraint violation: ${constraint.parameter} not in allowed values`);
        }
      }
    }
    
    return {
      valid: violations.length === 0,
      violations,
    };
  }

  // Private optimization methods

  private async runGradientDescent(): Promise<boolean> {
    const epsilon = 0.0001; // For numerical gradient
    let noImprovement = 0;
    const patience = this.config.patience || 10;
    
    while (this.currentIteration < this.config.iterations && this.isOptimizing) {
      const currentParams = this.getCurrentParameters();
      const gradients: Record<string, number> = {};
      
      // Calculate numerical gradients
      for (const [param, space] of Object.entries(this.parameterSpace)) {
        if (space.type === 'continuous') {
          const plus = { ...currentParams, [param]: space.current + epsilon };
          const minus = { ...currentParams, [param]: space.current - epsilon };
          
          const scorePlus = await this.evaluateObjective(plus);
          const scoreMinus = await this.evaluateObjective(minus);
          
          gradients[param] = (scorePlus - scoreMinus) / (2 * epsilon);
        }
      }
      
      // Update parameters
      let improved = false;
      for (const [param, gradient] of Object.entries(gradients)) {
        const space = this.parameterSpace[param];
        const newValue = space.current - this.config.learningRate * gradient;
        
        space.current = Math.max(space.min, Math.min(space.max, newValue));
        
        if (Math.abs(gradient) > this.config.convergenceThreshold) {
          improved = true;
        }
      }
      
      // Evaluate new parameters
      const newScore = await this.evaluateObjective(this.getCurrentParameters());
      
      if (newScore < this.bestScore) {
        this.bestScore = newScore;
        this.bestParameters = { ...this.getCurrentParameters() };
        noImprovement = 0;
      } else {
        noImprovement++;
      }
      
      // Record history
      this.recordHistory(this.getCurrentParameters(), newScore);
      
      // Check early stopping
      if (noImprovement >= patience || !improved) {
        return true; // Converged
      }
      
      this.currentIteration++;
      
      this.emit('optimization:iteration', {
        iteration: this.currentIteration,
        score: newScore,
        improvement: this.bestScore - newScore,
      });
    }
    
    return this.currentIteration >= this.config.iterations;
  }

  private async runGeneticAlgorithm(): Promise<boolean> {
    const populationSize = this.config.populationSize || 50;
    const crossoverRate = this.config.crossoverRate || 0.8;
    const mutationRate = this.config.mutationRate || 0.1;
    
    // Initialize population
    let population = this.initializePopulation(populationSize);
    let scores = await this.evaluatePopulation(population);
    
    // Track best
    const bestIdx = scores.indexOf(Math.min(...scores));
    if (scores[bestIdx] < this.bestScore) {
      this.bestScore = scores[bestIdx];
      this.bestParameters = { ...population[bestIdx] };
    }
    
    while (this.currentIteration < this.config.iterations && this.isOptimizing) {
      // Selection
      const parents = this.tournamentSelection(population, scores);
      
      // Crossover
      const offspring: Record<string, any>[] = [];
      for (let i = 0; i < parents.length - 1; i += 2) {
        if (Math.random() < crossoverRate) {
          const [child1, child2] = this.crossover(parents[i], parents[i + 1]);
          offspring.push(child1, child2);
        } else {
          offspring.push({ ...parents[i] }, { ...parents[i + 1] });
        }
      }
      
      // Mutation
      for (const individual of offspring) {
        if (Math.random() < mutationRate) {
          this.mutate(individual);
        }
      }
      
      // Evaluate offspring
      const offspringScores = await this.evaluatePopulation(offspring);
      
      // Combine and select
      population = [...population, ...offspring];
      scores = [...scores, ...offspringScores];
      
      // Keep best individuals
      const sortedIndices = scores
        .map((_, i) => i)
        .sort((a, b) => scores[a] - scores[b]);
      
      population = sortedIndices.slice(0, populationSize).map(i => population[i]);
      scores = sortedIndices.slice(0, populationSize).map(i => scores[i]);
      
      // Update best
      if (scores[0] < this.bestScore) {
        this.bestScore = scores[0];
        this.bestParameters = { ...population[0] };
      }
      
      // Record history
      this.recordHistory(population[0], scores[0]);
      
      this.currentIteration++;
      
      this.emit('optimization:iteration', {
        iteration: this.currentIteration,
        score: scores[0],
        populationBest: Math.min(...scores),
        populationAvg: scores.reduce((a, b) => a + b, 0) / scores.length,
      });
      
      // Check convergence
      const variance = this.calculateVariance(scores);
      if (variance < this.config.convergenceThreshold) {
        return true;
      }
    }
    
    return false;
  }

  private async runSimulatedAnnealing(): Promise<boolean> {
    let temperature = 1.0;
    const coolingRate = 0.95;
    const minTemperature = 0.001;
    
    let currentParams = { ...this.getCurrentParameters() };
    let currentScore = await this.evaluateObjective(currentParams);
    
    this.bestScore = currentScore;
    this.bestParameters = { ...currentParams };
    
    while (
      this.currentIteration < this.config.iterations &&
      temperature > minTemperature &&
      this.isOptimizing
    ) {
      // Generate neighbor
      const neighbor = this.generateNeighbor(currentParams);
      const neighborScore = await this.evaluateObjective(neighbor);
      
      // Calculate acceptance probability
      const delta = neighborScore - currentScore;
      const acceptanceProbability = delta < 0 
        ? 1.0 
        : Math.exp(-delta / temperature);
      
      // Accept or reject
      if (Math.random() < acceptanceProbability) {
        currentParams = neighbor;
        currentScore = neighborScore;
        
        if (currentScore < this.bestScore) {
          this.bestScore = currentScore;
          this.bestParameters = { ...currentParams };
        }
      }
      
      // Cool down
      temperature *= coolingRate;
      
      // Record history
      this.recordHistory(currentParams, currentScore);
      
      this.currentIteration++;
      
      this.emit('optimization:iteration', {
        iteration: this.currentIteration,
        score: currentScore,
        bestScore: this.bestScore,
        temperature,
      });
    }
    
    return temperature <= minTemperature;
  }

  private async runBayesianOptimization(): Promise<boolean> {
    // Simplified Bayesian optimization using Gaussian Process approximation
    const observations: Array<{ params: Record<string, any>; score: number }> = [];
    const explorationWeight = 1.5; // UCB parameter
    
    // Initial random sampling
    const initialSamples = Math.min(10, this.config.iterations / 4);
    for (let i = 0; i < initialSamples; i++) {
      const params = this.randomParameters();
      const score = await this.evaluateObjective(params);
      observations.push({ params, score });
      
      if (score < this.bestScore) {
        this.bestScore = score;
        this.bestParameters = { ...params };
      }
      
      this.currentIteration++;
    }
    
    while (this.currentIteration < this.config.iterations && this.isOptimizing) {
      // Find next point to evaluate using UCB
      const candidate = this.findNextCandidate(observations, explorationWeight);
      
      // Evaluate candidate
      const score = await this.evaluateObjective(candidate);
      observations.push({ params: candidate, score });
      
      if (score < this.bestScore) {
        this.bestScore = score;
        this.bestParameters = { ...candidate };
      }
      
      // Record history
      this.recordHistory(candidate, score);
      
      this.currentIteration++;
      
      this.emit('optimization:iteration', {
        iteration: this.currentIteration,
        score,
        bestScore: this.bestScore,
        observations: observations.length,
      });
      
      // Check convergence
      if (observations.length > 10) {
        const recentScores = observations.slice(-10).map(o => o.score);
        const variance = this.calculateVariance(recentScores);
        if (variance < this.config.convergenceThreshold) {
          return true;
        }
      }
    }
    
    return false;
  }

  private async runGridSearch(): Promise<boolean> {
    const grid = this.generateGrid();
    const totalPoints = grid.length;
    let evaluated = 0;
    
    for (const params of grid) {
      if (!this.isOptimizing) break;
      
      const score = await this.evaluateObjective(params);
      
      if (score < this.bestScore) {
        this.bestScore = score;
        this.bestParameters = { ...params };
      }
      
      this.recordHistory(params, score);
      
      evaluated++;
      this.currentIteration++;
      
      this.emit('optimization:iteration', {
        iteration: this.currentIteration,
        score,
        bestScore: this.bestScore,
        progress: evaluated / totalPoints,
      });
      
      if (this.currentIteration >= this.config.iterations) {
        break;
      }
    }
    
    return evaluated >= totalPoints;
  }

  private async runRandomSearch(): Promise<boolean> {
    let noImprovement = 0;
    const patience = this.config.patience || Math.floor(this.config.iterations / 10);
    
    while (this.currentIteration < this.config.iterations && this.isOptimizing) {
      const params = this.randomParameters();
      const score = await this.evaluateObjective(params);
      
      if (score < this.bestScore) {
        this.bestScore = score;
        this.bestParameters = { ...params };
        noImprovement = 0;
      } else {
        noImprovement++;
      }
      
      this.recordHistory(params, score);
      
      this.currentIteration++;
      
      this.emit('optimization:iteration', {
        iteration: this.currentIteration,
        score,
        bestScore: this.bestScore,
      });
      
      // Early stopping
      if (noImprovement >= patience) {
        return true;
      }
    }
    
    return false;
  }

  // Helper methods

  private initializeParameterSpace(): void {
    // Default parameter space for confidence scoring
    this.parameterSpace = {
      clarificationWeight: {
        current: 0.3,
        min: 0.1,
        max: 0.5,
        type: 'continuous',
      },
      validationWeight: {
        current: 0.3,
        min: 0.1,
        max: 0.5,
        type: 'continuous',
      },
      complexityWeight: {
        current: 0.2,
        min: 0.05,
        max: 0.3,
        type: 'continuous',
      },
      historicalWeight: {
        current: 0.15,
        min: 0.05,
        max: 0.25,
        type: 'continuous',
      },
      timeWeight: {
        current: 0.05,
        min: 0.0,
        max: 0.15,
        type: 'continuous',
      },
      decayRate: {
        current: 0.1,
        min: 0.01,
        max: 0.3,
        type: 'continuous',
      },
      boostRate: {
        current: 0.1,
        min: 0.01,
        max: 0.3,
        type: 'continuous',
      },
    };
  }

  private updateParameterSpace(parameters: Record<string, any>): void {
    for (const [param, value] of Object.entries(parameters)) {
      if (this.parameterSpace[param]) {
        this.parameterSpace[param].current = value;
      }
    }
  }

  private getCurrentParameters(): Record<string, any> {
    const params: Record<string, any> = {};
    for (const [key, space] of Object.entries(this.parameterSpace)) {
      params[key] = space.current;
    }
    return params;
  }

  private async evaluateObjective(params: Record<string, any>): Promise<number> {
    if (this.objectiveFunction) {
      return await this.objectiveFunction(params);
    }
    
    // Default objective: minimize error from performance tracker
    const metrics = this.performanceTracker.getPerformance();
    
    switch (this.config.objective) {
      case OptimizationObjective.MINIMIZE_ERROR:
        return metrics.mae;
      
      case OptimizationObjective.MAXIMIZE_ACCURACY:
        return 1 - metrics.accuracy;
      
      case OptimizationObjective.BALANCE_PRECISION_RECALL:
        return 1 - metrics.f1Score;
      
      case OptimizationObjective.MINIMIZE_FALSE_POSITIVES:
        return 1 - metrics.precision;
      
      case OptimizationObjective.MINIMIZE_FALSE_NEGATIVES:
        return 1 - metrics.recall;
      
      default:
        return metrics.mae;
    }
  }

  private recordHistory(params: Record<string, any>, score: number): void {
    const improvement = this.optimizationHistory.length > 0
      ? this.optimizationHistory[this.optimizationHistory.length - 1].score - score
      : 0;
    
    this.optimizationHistory.push({
      iteration: this.currentIteration,
      parameters: { ...params },
      score,
      improvement,
      timestamp: Date.now(),
    });
  }

  private calculateImprovement(): number {
    if (this.optimizationHistory.length < 2) {
      return 0;
    }
    
    const initialScore = this.optimizationHistory[0].score;
    return initialScore - this.bestScore;
  }

  private calculateConvergence(): number {
    if (this.optimizationHistory.length < 10) {
      return 0;
    }
    
    const recent = this.optimizationHistory.slice(-10);
    const scores = recent.map(h => h.score);
    const variance = this.calculateVariance(scores);
    
    return Math.exp(-variance * 10); // Higher convergence for lower variance
  }

  private calculateVariance(values: number[]): number {
    if (values.length === 0) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    return values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
  }

  // Genetic algorithm helpers

  private initializePopulation(size: number): Record<string, any>[] {
    const population: Record<string, any>[] = [];
    
    for (let i = 0; i < size; i++) {
      population.push(this.randomParameters());
    }
    
    return population;
  }

  private async evaluatePopulation(
    population: Record<string, any>[]
  ): Promise<number[]> {
    const scores: number[] = [];
    
    for (const individual of population) {
      scores.push(await this.evaluateObjective(individual));
    }
    
    return scores;
  }

  private tournamentSelection(
    population: Record<string, any>[],
    scores: number[],
    tournamentSize: number = 3
  ): Record<string, any>[] {
    const selected: Record<string, any>[] = [];
    
    for (let i = 0; i < population.length; i++) {
      const tournament: number[] = [];
      
      for (let j = 0; j < tournamentSize; j++) {
        tournament.push(Math.floor(Math.random() * population.length));
      }
      
      const winner = tournament.reduce((best, idx) => 
        scores[idx] < scores[best] ? idx : best
      );
      
      selected.push({ ...population[winner] });
    }
    
    return selected;
  }

  private crossover(
    parent1: Record<string, any>,
    parent2: Record<string, any>
  ): [Record<string, any>, Record<string, any>] {
    const child1: Record<string, any> = {};
    const child2: Record<string, any> = {};
    
    for (const param of Object.keys(parent1)) {
      if (Math.random() < 0.5) {
        child1[param] = parent1[param];
        child2[param] = parent2[param];
      } else {
        child1[param] = parent2[param];
        child2[param] = parent1[param];
      }
    }
    
    return [child1, child2];
  }

  private mutate(individual: Record<string, any>): void {
    for (const [param, space] of Object.entries(this.parameterSpace)) {
      if (Math.random() < 0.1) { // 10% chance per parameter
        if (space.type === 'continuous') {
          const range = space.max - space.min;
          const mutation = (Math.random() - 0.5) * range * 0.2;
          individual[param] = Math.max(
            space.min,
            Math.min(space.max, individual[param] + mutation)
          );
        } else if (space.type === 'categorical' && space.options) {
          individual[param] = space.options[
            Math.floor(Math.random() * space.options.length)
          ];
        }
      }
    }
  }

  // Other optimization helpers

  private randomParameters(): Record<string, any> {
    const params: Record<string, any> = {};
    
    for (const [key, space] of Object.entries(this.parameterSpace)) {
      if (space.type === 'continuous') {
        params[key] = space.min + Math.random() * (space.max - space.min);
      } else if (space.type === 'discrete') {
        const steps = Math.floor((space.max - space.min) / (space.step || 1));
        params[key] = space.min + Math.floor(Math.random() * steps) * (space.step || 1);
      } else if (space.type === 'categorical' && space.options) {
        params[key] = space.options[Math.floor(Math.random() * space.options.length)];
      }
    }
    
    return params;
  }

  private generateNeighbor(current: Record<string, any>): Record<string, any> {
    const neighbor = { ...current };
    const params = Object.keys(this.parameterSpace);
    const paramToChange = params[Math.floor(Math.random() * params.length)];
    const space = this.parameterSpace[paramToChange];
    
    if (space.type === 'continuous') {
      const range = space.max - space.min;
      const change = (Math.random() - 0.5) * range * 0.1;
      neighbor[paramToChange] = Math.max(
        space.min,
        Math.min(space.max, current[paramToChange] + change)
      );
    } else if (space.type === 'categorical' && space.options) {
      const currentIdx = space.options.indexOf(current[paramToChange]);
      const newIdx = (currentIdx + 1) % space.options.length;
      neighbor[paramToChange] = space.options[newIdx];
    }
    
    return neighbor;
  }

  private generateGrid(): Record<string, any>[] {
    const grid: Record<string, any>[] = [];
    const stepsPerDimension = 5; // Adjust for resolution
    
    // Simplified grid generation for continuous parameters
    const continuousParams = Object.entries(this.parameterSpace)
      .filter(([_, space]) => space.type === 'continuous');
    
    const generateCombinations = (index: number, current: Record<string, any>) => {
      if (index >= continuousParams.length) {
        grid.push({ ...current });
        return;
      }
      
      const [param, space] = continuousParams[index];
      const step = (space.max - space.min) / (stepsPerDimension - 1);
      
      for (let i = 0; i < stepsPerDimension; i++) {
        current[param] = space.min + i * step;
        generateCombinations(index + 1, current);
      }
    };
    
    generateCombinations(0, {});
    
    return grid;
  }

  private findNextCandidate(
    observations: Array<{ params: Record<string, any>; score: number }>,
    explorationWeight: number
  ): Record<string, any> {
    // Simplified UCB acquisition function
    const candidates: Array<{ params: Record<string, any>; ucb: number }> = [];
    
    for (let i = 0; i < 100; i++) {
      const params = this.randomParameters();
      const ucb = this.calculateUCB(params, observations, explorationWeight);
      candidates.push({ params, ucb });
    }
    
    // Return candidate with highest UCB
    candidates.sort((a, b) => b.ucb - a.ucb);
    return candidates[0].params;
  }

  private calculateUCB(
    params: Record<string, any>,
    observations: Array<{ params: Record<string, any>; score: number }>,
    explorationWeight: number
  ): number {
    if (observations.length === 0) {
      return 0;
    }
    
    // Simplified: use inverse distance weighting
    let weightedMean = 0;
    let totalWeight = 0;
    
    for (const obs of observations) {
      const distance = this.parameterDistance(params, obs.params);
      const weight = 1 / (distance + 0.001);
      weightedMean += obs.score * weight;
      totalWeight += weight;
    }
    
    const mean = totalWeight > 0 ? weightedMean / totalWeight : 0;
    const uncertainty = 1 / Math.sqrt(observations.length);
    
    return -mean + explorationWeight * uncertainty; // Negative because we minimize
  }

  private parameterDistance(p1: Record<string, any>, p2: Record<string, any>): number {
    let distance = 0;
    
    for (const param of Object.keys(p1)) {
      const space = this.parameterSpace[param];
      if (space && space.type === 'continuous') {
        const normalized1 = (p1[param] - space.min) / (space.max - space.min);
        const normalized2 = (p2[param] - space.min) / (space.max - space.min);
        distance += Math.pow(normalized1 - normalized2, 2);
      }
    }
    
    return Math.sqrt(distance);
  }
}
