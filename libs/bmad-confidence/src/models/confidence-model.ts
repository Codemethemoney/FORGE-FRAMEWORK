/**
 * Confidence Model for B-Mad System
 * Core model architecture for confidence predictions
 */

import { EventEmitter } from 'eventemitter3';
import {
  ConfidenceScore,
  ConfidenceResult,
  ConfidenceLevel,
  normalizeConfidenceScore,
} from '../types/confidence-types';
import {
  ModelType,
  ModelArchitecture,
  ModelPerformanceMetrics,
  ModelPrediction,
  ModelTrainingConfig,
} from '../types/model-types';
import { BMadTask } from '../core/confidence-engine';

export interface ConfidenceModelConfig {
  id: string;
  name: string;
  version: string;
  type: ModelType;
  architecture: ModelArchitecture;
  features: string[];
  hyperparameters: Record<string, any>;
  trainingConfig?: ModelTrainingConfig;
  persistencePath?: string;
}

export interface TrainingData {
  features: number[][];
  targets: ConfidenceScore[];
  weights?: number[];
  metadata?: Record<string, any>[];
}

export interface ModelState {
  trained: boolean;
  lastTraining: number;
  totalSamples: number;
  performance: ModelPerformanceMetrics;
  featureImportance: Map<string, number>;
}

export abstract class ConfidenceModel extends EventEmitter {
  protected config: ConfidenceModelConfig;
  protected state: ModelState;
  protected featureExtractor: FeatureExtractor;
  protected isTraining: boolean;
  
  constructor(config: ConfidenceModelConfig) {
    super();
    
    this.config = config;
    this.state = {
      trained: false,
      lastTraining: 0,
      totalSamples: 0,
      performance: this.initializePerformance(),
      featureImportance: new Map(),
    };
    
    this.featureExtractor = new FeatureExtractor(config.features);
    this.isTraining = false;
  }

  /**
   * Predict confidence for a task
   */
  abstract predict(task: BMadTask): Promise<ModelPrediction>;

  /**
   * Train the model on data
   */
  abstract train(data: TrainingData): Promise<ModelPerformanceMetrics>;

  /**
   * Evaluate model on test data
   */
  abstract evaluate(data: TrainingData): Promise<ModelPerformanceMetrics>;

  /**
   * Save model to disk
   */
  abstract save(path?: string): Promise<void>;

  /**
   * Load model from disk
   */
  abstract load(path?: string): Promise<void>;

  /**
   * Get model information
   */
  getInfo(): {
    config: ConfidenceModelConfig;
    state: ModelState;
  } {
    return {
      config: { ...this.config },
      state: { ...this.state },
    };
  }

  /**
   * Get performance metrics
   */
  getPerformance(): ModelPerformanceMetrics {
    return { ...this.state.performance };
  }

  /**
   * Get feature importance
   */
  getFeatureImportance(): Map<string, number> {
    return new Map(this.state.featureImportance);
  }

  /**
   * Check if model is trained
   */
  isTrained(): boolean {
    return this.state.trained;
  }

  /**
   * Check if model is currently training
   */
  isCurrentlyTraining(): boolean {
    return this.isTraining;
  }

  // Protected helper methods

  protected extractFeatures(task: BMadTask): number[] {
    return this.featureExtractor.extract(task);
  }

  protected initializePerformance(): ModelPerformanceMetrics {
    return {
      accuracy: 0,
      precision: 0,
      recall: 0,
      f1Score: 0,
      mse: 1,
      mae: 0.5,
      r2: 0,
    };
  }

  protected calculateMetrics(
    predictions: ConfidenceScore[],
    actuals: ConfidenceScore[]
  ): ModelPerformanceMetrics {
    if (predictions.length !== actuals.length || predictions.length === 0) {
      return this.initializePerformance();
    }

    const n = predictions.length;
    
    // Calculate errors
    const errors = predictions.map((p, i) => Math.abs(p - actuals[i]));
    const squaredErrors = predictions.map((p, i) => Math.pow(p - actuals[i], 2));
    
    // Binary classification metrics (threshold at 0.5)
    let truePositives = 0;
    let falsePositives = 0;
    let trueNegatives = 0;
    let falseNegatives = 0;
    
    for (let i = 0; i < n; i++) {
      const predHigh = predictions[i] >= 0.5;
      const actualHigh = actuals[i] >= 0.5;
      
      if (predHigh && actualHigh) truePositives++;
      else if (predHigh && !actualHigh) falsePositives++;
      else if (!predHigh && actualHigh) falseNegatives++;
      else trueNegatives++;
    }
    
    const accuracy = (truePositives + trueNegatives) / n;
    const precision = truePositives / (truePositives + falsePositives) || 0;
    const recall = truePositives / (truePositives + falseNegatives) || 0;
    const f1Score = 2 * (precision * recall) / (precision + recall) || 0;
    
    // Regression metrics
    const mae = errors.reduce((sum, e) => sum + e, 0) / n;
    const mse = squaredErrors.reduce((sum, e) => sum + e, 0) / n;
    
    // R-squared
    const meanActual = actuals.reduce((sum, a) => sum + a, 0) / n;
    const ssTotal = actuals.reduce((sum, a) => sum + Math.pow(a - meanActual, 2), 0);
    const ssResidual = squaredErrors.reduce((sum, e) => sum + e, 0);
    const r2 = 1 - (ssResidual / ssTotal);
    
    return {
      accuracy,
      precision,
      recall,
      f1Score,
      mse,
      mae,
      r2: isNaN(r2) ? 0 : r2,
    };
  }

  protected updateState(metrics: ModelPerformanceMetrics, samplesAdded: number): void {
    this.state.performance = metrics;
    this.state.totalSamples += samplesAdded;
    this.state.lastTraining = Date.now();
    this.state.trained = true;
  }
}

/**
 * Feature Extractor for tasks
 */
class FeatureExtractor {
  private featureNames: string[];
  private featureExtractors: Map<string, (task: BMadTask) => number>;
  
  constructor(featureNames: string[]) {
    this.featureNames = featureNames;
    this.featureExtractors = new Map();
    this.initializeExtractors();
  }

  extract(task: BMadTask): number[] {
    const features: number[] = [];
    
    for (const name of this.featureNames) {
      const extractor = this.featureExtractors.get(name);
      if (extractor) {
        features.push(extractor(task));
      } else {
        features.push(0); // Default value
      }
    }
    
    return features;
  }

  private initializeExtractors(): void {
    // Basic task properties
    this.featureExtractors.set('complexity', (task) => task.complexity || 5);
    this.featureExtractors.set('has_dependencies', (task) => task.dependencies ? 1 : 0);
    this.featureExtractors.set('dependency_count', (task) => task.dependencies?.length || 0);
    this.featureExtractors.set('has_children', (task) => task.children ? 1 : 0);
    this.featureExtractors.set('children_count', (task) => task.children?.length || 0);
    
    // Clarification features
    this.featureExtractors.set('has_clarification', (task) => task.clarificationResult ? 1 : 0);
    this.featureExtractors.set('clarification_completeness', (task) => 
      task.clarificationResult?.completeness || 0
    );
    this.featureExtractors.set('clarification_confidence', (task) => 
      task.clarificationResult?.confidence || 0
    );
    this.featureExtractors.set('questions_asked', (task) => 
      task.clarificationResult?.questionsAsked || 0
    );
    this.featureExtractors.set('questions_answered', (task) => 
      task.clarificationResult?.questionsAnswered || 0
    );
    
    // Validation features
    this.featureExtractors.set('has_validation', (task) => 
      task.validationResults && task.validationResults.length > 0 ? 1 : 0
    );
    this.featureExtractors.set('validation_count', (task) => 
      task.validationResults?.length || 0
    );
    this.featureExtractors.set('validation_pass_rate', (task) => {
      if (!task.validationResults || task.validationResults.length === 0) return 0;
      const passed = task.validationResults.filter(v => v.passed).length;
      return passed / task.validationResults.length;
    });
    this.featureExtractors.set('avg_validation_score', (task) => {
      if (!task.validationResults || task.validationResults.length === 0) return 0;
      const sum = task.validationResults.reduce((acc, v) => acc + v.score, 0);
      return sum / task.validationResults.length;
    });
    
    // Status features
    const statuses = ['pending', 'clarifying', 'decomposing', 'mapping', 
                     'validating', 'executing', 'aggregating', 'complete'];
    for (const status of statuses) {
      this.featureExtractors.set(`status_${status}`, (task) => 
        task.status === status ? 1 : 0
      );
    }
    
    // Metadata features
    this.featureExtractors.set('priority', (task) => task.metadata?.priority || 5);
    this.featureExtractors.set('retry_count', (task) => task.metadata?.retryCount || 0);
    this.featureExtractors.set('estimated_time', (task) => task.metadata?.estimatedTime || 0);
    
    // Type features
    const types = ['clarification', 'decomposition', 'mapping', 
                  'validation', 'execution', 'aggregation'];
    for (const type of types) {
      this.featureExtractors.set(`type_${type}`, (task) => 
        task.type === type ? 1 : 0
      );
    }
  }
}

/**
 * Simple Linear Model implementation
 */
export class LinearConfidenceModel extends ConfidenceModel {
  private weights: number[];
  private bias: number;
  private learningRate: number;
  private regularization: number;
  
  constructor(config: ConfidenceModelConfig) {
    super({
      ...config,
      type: ModelType.STATISTICAL,
      architecture: ModelArchitecture.LINEAR_REGRESSION,
    });
    
    this.weights = new Array(config.features.length).fill(0);
    this.bias = 0;
    this.learningRate = config.hyperparameters?.learningRate || 0.01;
    this.regularization = config.hyperparameters?.regularization || 0.001;
  }

  async predict(task: BMadTask): Promise<ModelPrediction> {
    const features = this.extractFeatures(task);
    
    // Linear combination
    let score = this.bias;
    for (let i = 0; i < features.length; i++) {
      score += features[i] * this.weights[i];
    }
    
    // Apply sigmoid to get probability
    const confidence = 1 / (1 + Math.exp(-score));
    
    return {
      taskId: task.id,
      confidence: normalizeConfidenceScore(confidence),
      uncertainty: this.state.trained ? 0.1 : 0.5,
      features: Object.fromEntries(
        this.config.features.map((name, i) => [name, features[i]])
      ),
      metadata: {
        modelId: this.config.id,
        modelVersion: this.config.version,
      },
    };
  }

  async train(data: TrainingData): Promise<ModelPerformanceMetrics> {
    this.isTraining = true;
    this.emit('training:start', { samples: data.features.length });
    
    try {
      // Stochastic Gradient Descent
      const epochs = this.config.trainingConfig?.epochs || 100;
      const batchSize = this.config.trainingConfig?.batchSize || 32;
      
      for (let epoch = 0; epoch < epochs; epoch++) {
        let epochLoss = 0;
        
        // Process batches
        for (let i = 0; i < data.features.length; i += batchSize) {
          const batchFeatures = data.features.slice(i, i + batchSize);
          const batchTargets = data.targets.slice(i, i + batchSize);
          const batchWeights = data.weights?.slice(i, i + batchSize);
          
          const batchLoss = this.trainBatch(
            batchFeatures,
            batchTargets,
            batchWeights
          );
          epochLoss += batchLoss;
        }
        
        if (epoch % 10 === 0) {
          this.emit('training:progress', {
            epoch,
            loss: epochLoss / data.features.length,
          });
        }
      }
      
      // Calculate final metrics
      const predictions = await Promise.all(
        data.features.map(f => this.predictFromFeatures(f))
      );
      const metrics = this.calculateMetrics(predictions, data.targets);
      
      // Calculate feature importance
      this.calculateFeatureImportance();
      
      // Update state
      this.updateState(metrics, data.features.length);
      
      this.emit('training:complete', { metrics });
      
      return metrics;
      
    } finally {
      this.isTraining = false;
    }
  }

  async evaluate(data: TrainingData): Promise<ModelPerformanceMetrics> {
    const predictions = await Promise.all(
      data.features.map(f => this.predictFromFeatures(f))
    );
    
    return this.calculateMetrics(predictions, data.targets);
  }

  async save(path?: string): Promise<void> {
    const savePath = path || this.config.persistencePath;
    if (!savePath) {
      throw new Error('No save path provided');
    }
    
    const modelData = {
      config: this.config,
      weights: this.weights,
      bias: this.bias,
      state: this.state,
    };
    
    // In real implementation, would save to file
    this.emit('model:saved', { path: savePath });
  }

  async load(path?: string): Promise<void> {
    const loadPath = path || this.config.persistencePath;
    if (!loadPath) {
      throw new Error('No load path provided');
    }
    
    // In real implementation, would load from file
    // For now, just emit event
    this.emit('model:loaded', { path: loadPath });
  }

  private trainBatch(
    features: number[][],
    targets: ConfidenceScore[],
    weights?: number[]
  ): number {
    let totalLoss = 0;
    
    for (let i = 0; i < features.length; i++) {
      const prediction = this.predictFromFeatures(features[i]);
      const error = prediction - targets[i];
      const sampleWeight = weights ? weights[i] : 1;
      
      // Update weights using gradient descent
      for (let j = 0; j < this.weights.length; j++) {
        const gradient = error * features[i][j] * sampleWeight;
        const regularizationTerm = this.regularization * this.weights[j];
        this.weights[j] -= this.learningRate * (gradient + regularizationTerm);
      }
      
      // Update bias
      this.bias -= this.learningRate * error * sampleWeight;
      
      totalLoss += Math.pow(error, 2) * sampleWeight;
    }
    
    return totalLoss / features.length;
  }

  private predictFromFeatures(features: number[]): ConfidenceScore {
    let score = this.bias;
    for (let i = 0; i < features.length; i++) {
      score += features[i] * this.weights[i];
    }
    
    // Apply sigmoid
    return 1 / (1 + Math.exp(-score));
  }

  private calculateFeatureImportance(): void {
    this.state.featureImportance.clear();
    
    // Use absolute weight values as importance
    const totalWeight = this.weights.reduce((sum, w) => sum + Math.abs(w), 0);
    
    if (totalWeight > 0) {
      for (let i = 0; i < this.weights.length; i++) {
        const importance = Math.abs(this.weights[i]) / totalWeight;
        this.state.featureImportance.set(this.config.features[i], importance);
      }
    }
  }
}
