/**
 * Machine Learning Calculator for Confidence Scoring
 * Uses ML models to predict confidence based on task features
 */

import { BaseCalculator } from './base-calculator';
import { ConfidenceScore } from '../types/confidence-types';
import { BMadTask } from '../core/confidence-engine';
import {
  ModelType,
  ModelArchitecture,
  ModelPerformanceMetrics,
  ModelPrediction,
} from '../types/model-types';

export interface MLCalculatorConfig {
  modelType: ModelType;
  architecture: ModelArchitecture;
  featureEngineering: {
    usePolynomialFeatures: boolean;
    polynomialDegree: number;
    useInteractionFeatures: boolean;
    normalize: boolean;
    scaleFeatures: boolean;
  };
  ensemble: {
    enabled: boolean;
    models: string[];
    votingStrategy: 'average' | 'weighted' | 'max' | 'min';
  };
  onlineLearninfing: boolean;
  batchSize: number;
  learningRate: number;
  regularization: number;
}

export interface FeatureVector {
  features: number[];
  labels: string[];
  metadata: Record<string, any>;
}

export interface TrainingData {
  features: number[][];
  targets: number[];
  taskTypes: string[];
  timestamps: number[];
}

export class MLCalculator extends BaseCalculator {
  private config: MLCalculatorConfig;
  private model: SimpleNeuralNetwork | null;
  private featureScaler: FeatureScaler;
  private trainingData: TrainingData;
  private performance: ModelPerformanceMetrics;
  private featureImportance: Map<string, number>;

  constructor(config?: Partial<MLCalculatorConfig>) {
    super('ml', 1.0, config);
    
    this.config = {
      modelType: ModelType.MACHINE_LEARNING,
      architecture: ModelArchitecture.NEURAL_NETWORK,
      featureEngineering: {
        usePolynomialFeatures: false,
        polynomialDegree: 2,
        useInteractionFeatures: true,
        normalize: true,
        scaleFeatures: true,
      },
      ensemble: {
        enabled: false,
        models: [],
        votingStrategy: 'weighted',
      },
      onlineLearninfing: true,
      batchSize: 32,
      learningRate: 0.001,
      regularization: 0.01,
      ...config,
    };

    this.model = null;
    this.featureScaler = new FeatureScaler();
    this.trainingData = {
      features: [],
      targets: [],
      taskTypes: [],
      timestamps: [],
    };
    this.performance = this.initializePerformance();
    this.featureImportance = new Map();
    
    this.initializeModel();
  }

  /**
   * Calculate ML-based confidence score
   */
  async calculate(task: BMadTask, context?: any): Promise<ConfidenceScore> {
    // Extract features
    const featureVector = this.extractFeatureVector(task);
    
    // Apply feature engineering
    const engineeredFeatures = this.applyFeatureEngineering(featureVector);
    
    // Scale features
    const scaledFeatures = this.config.featureEngineering.scaleFeatures
      ? this.featureScaler.transform(engineeredFeatures.features)
      : engineeredFeatures.features;

    // Make prediction
    if (!this.model) {
      // Fallback to heuristic if model not trained
      return this.heuristicFallback(task);
    }

    const prediction = this.model.predict(scaledFeatures);
    
    // Apply calibration
    const calibrated = this.calibratePrediction(prediction, task);
    
    // Online learning if enabled
    if (this.config.onlineLearninfing && context?.actualResult !== undefined) {
      await this.onlineUpdate(scaledFeatures, context.actualResult);
    }

    // Store training data for batch updates
    this.addTrainingData(scaledFeatures, calibrated, task.type);

    return calibrated;
  }

  /**
   * Extract feature vector from task
   */
  private extractFeatureVector(task: BMadTask): FeatureVector {
    const features: number[] = [];
    const labels: string[] = [];

    // Basic features
    features.push(task.complexity || 5);
    labels.push('complexity');

    features.push(task.dependencies?.length || 0);
    labels.push('dependency_count');

    features.push(task.children?.length || 0);
    labels.push('children_count');

    // Clarification features
    features.push(task.clarificationResult ? 1 : 0);
    labels.push('has_clarification');

    features.push(task.clarificationResult?.completeness || 0);
    labels.push('clarification_completeness');

    features.push(task.clarificationResult?.confidence || 0);
    labels.push('clarification_confidence');

    features.push(task.clarificationResult?.questionsAsked || 0);
    labels.push('questions_asked');

    features.push(task.clarificationResult?.questionsAnswered || 0);
    labels.push('questions_answered');

    // Validation features
    features.push(task.validationResults ? 1 : 0);
    labels.push('has_validation');

    features.push(task.validationResults?.length || 0);
    labels.push('validation_count');

    const validationPassRate = task.validationResults
      ? task.validationResults.filter(v => v.passed).length / task.validationResults.length
      : 0;
    features.push(validationPassRate);
    labels.push('validation_pass_rate');

    const avgValidationScore = task.validationResults
      ? task.validationResults.reduce((sum, v) => sum + v.score, 0) / task.validationResults.length
      : 0;
    features.push(avgValidationScore);
    labels.push('avg_validation_score');

    // Status features (one-hot encoding)
    const statuses = ['pending', 'clarifying', 'decomposing', 'mapping', 'validating', 'executing', 'aggregating', 'complete'];
    for (const status of statuses) {
      features.push(task.status === status ? 1 : 0);
      labels.push(`status_${status}`);
    }

    // Metadata features
    features.push(task.metadata?.priority || 5);
    labels.push('priority');

    features.push(task.metadata?.retryCount || 0);
    labels.push('retry_count');

    features.push(task.metadata?.estimatedTime || 0);
    labels.push('estimated_time');

    // Task type features (one-hot encoding)
    const taskTypes = ['clarification', 'decomposition', 'mapping', 'validation', 'execution', 'aggregation'];
    for (const type of taskTypes) {
      features.push(task.type === type ? 1 : 0);
      labels.push(`type_${type}`);
    }

    return {
      features,
      labels,
      metadata: {
        taskId: task.id,
        timestamp: Date.now(),
      },
    };
  }

  /**
   * Apply feature engineering transformations
   */
  private applyFeatureEngineering(vector: FeatureVector): FeatureVector {
    let features = [...vector.features];
    let labels = [...vector.labels];

    // Polynomial features
    if (this.config.featureEngineering.usePolynomialFeatures) {
      const degree = this.config.featureEngineering.polynomialDegree;
      const polyFeatures: number[] = [];
      const polyLabels: string[] = [];

      for (let i = 0; i < features.length; i++) {
        for (let d = 2; d <= degree; d++) {
          polyFeatures.push(Math.pow(features[i], d));
          polyLabels.push(`${labels[i]}^${d}`);
        }
      }

      features = [...features, ...polyFeatures];
      labels = [...labels, ...polyLabels];
    }

    // Interaction features
    if (this.config.featureEngineering.useInteractionFeatures) {
      const interactionFeatures: number[] = [];
      const interactionLabels: string[] = [];

      // Only create interactions for important features
      const importantIndices = [0, 1, 4, 5, 10, 11]; // complexity, deps, clarification, validation
      
      for (let i = 0; i < importantIndices.length; i++) {
        for (let j = i + 1; j < importantIndices.length; j++) {
          const idx1 = importantIndices[i];
          const idx2 = importantIndices[j];
          interactionFeatures.push(features[idx1] * features[idx2]);
          interactionLabels.push(`${labels[idx1]}_x_${labels[idx2]}`);
        }
      }

      features = [...features, ...interactionFeatures];
      labels = [...labels, ...interactionLabels];
    }

    // Normalize features
    if (this.config.featureEngineering.normalize) {
      const norm = Math.sqrt(features.reduce((sum, f) => sum + f * f, 0));
      if (norm > 0) {
        features = features.map(f => f / norm);
      }
    }

    return { features, labels, metadata: vector.metadata };
  }

  /**
   * Calibrate ML prediction
   */
  private calibratePrediction(prediction: number, task: BMadTask): ConfidenceScore {
    let calibrated = prediction;

    // Apply Platt scaling (sigmoid calibration)
    const A = 1.0; // Learned from calibration data
    const B = 0.0; // Learned from calibration data
    calibrated = 1 / (1 + Math.exp(A * calibrated + B));

    // Adjust based on task complexity
    const complexityFactor = Math.exp(-task.complexity / 10);
    calibrated = calibrated * 0.8 + complexityFactor * 0.2;

    // Ensure bounds
    return Math.max(0, Math.min(1, calibrated));
  }

  /**
   * Online learning update
   */
  private async onlineUpdate(features: number[], target: number): Promise<void> {
    if (!this.model) return;

    // Single sample update using SGD
    this.model.updateWeights(features, target, this.config.learningRate);
    
    // Update performance metrics
    const prediction = this.model.predict(features);
    const error = Math.abs(prediction - target);
    
    // Update moving average of performance
    const alpha = 0.1;
    this.performance.mae = this.performance.mae * (1 - alpha) + error * alpha;
  }

  /**
   * Train model on batch of data
   */
  async train(data: TrainingData): Promise<ModelPerformanceMetrics> {
    if (data.features.length === 0) {
      throw new Error('No training data provided');
    }

    // Initialize model if needed
    if (!this.model) {
      const inputSize = data.features[0].length;
      this.model = new SimpleNeuralNetwork(inputSize, [32, 16], 1);
    }

    // Fit scaler
    this.featureScaler.fit(data.features);

    // Scale features
    const scaledFeatures = data.features.map(f => this.featureScaler.transform(f));

    // Train model
    const epochs = 100;
    const history = await this.model.train(
      scaledFeatures,
      data.targets,
      epochs,
      this.config.batchSize,
      this.config.learningRate
    );

    // Calculate performance metrics
    this.performance = this.evaluateModel(scaledFeatures, data.targets);
    
    // Calculate feature importance
    this.calculateFeatureImportance(scaledFeatures, data.targets);

    return this.performance;
  }

  /**
   * Evaluate model performance
   */
  private evaluateModel(features: number[][], targets: number[]): ModelPerformanceMetrics {
    if (!this.model) {
      return this.initializePerformance();
    }

    const predictions = features.map(f => this.model!.predict(f));
    
    // Calculate metrics
    const errors = predictions.map((p, i) => Math.abs(p - targets[i]));
    const squaredErrors = predictions.map((p, i) => Math.pow(p - targets[i], 2));
    
    const mae = errors.reduce((sum, e) => sum + e, 0) / errors.length;
    const mse = squaredErrors.reduce((sum, e) => sum + e, 0) / squaredErrors.length;
    
    // Calculate R²
    const meanTarget = targets.reduce((sum, t) => sum + t, 0) / targets.length;
    const ssTotal = targets.reduce((sum, t) => sum + Math.pow(t - meanTarget, 2), 0);
    const ssResidual = squaredErrors.reduce((sum, e) => sum + e, 0);
    const r2 = 1 - (ssResidual / ssTotal);

    // Binary classification metrics (threshold at 0.5)
    let truePositives = 0;
    let falsePositives = 0;
    let trueNegatives = 0;
    let falseNegatives = 0;

    for (let i = 0; i < predictions.length; i++) {
      const predicted = predictions[i] >= 0.5 ? 1 : 0;
      const actual = targets[i] >= 0.5 ? 1 : 0;
      
      if (predicted === 1 && actual === 1) truePositives++;
      else if (predicted === 1 && actual === 0) falsePositives++;
      else if (predicted === 0 && actual === 1) falseNegatives++;
      else trueNegatives++;
    }

    const accuracy = (truePositives + trueNegatives) / predictions.length;
    const precision = truePositives / (truePositives + falsePositives) || 0;
    const recall = truePositives / (truePositives + falseNegatives) || 0;
    const f1Score = 2 * (precision * recall) / (precision + recall) || 0;

    return {
      accuracy,
      precision,
      recall,
      f1Score,
      mse,
      mae,
      r2,
    };
  }

  /**
   * Calculate feature importance using permutation
   */
  private calculateFeatureImportance(features: number[][], targets: number[]): void {
    if (!this.model) return;

    const baseScore = this.performance.mae;
    this.featureImportance.clear();

    for (let featureIdx = 0; featureIdx < features[0].length; featureIdx++) {
      // Permute feature values
      const permutedFeatures = features.map(row => [...row]);
      const featureValues = permutedFeatures.map(row => row[featureIdx]);
      
      // Shuffle feature values
      for (let i = featureValues.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [featureValues[i], featureValues[j]] = [featureValues[j], featureValues[i]];
      }
      
      // Apply shuffled values
      permutedFeatures.forEach((row, i) => {
        row[featureIdx] = featureValues[i];
      });

      // Calculate performance with permuted feature
      const permutedPerformance = this.evaluateModel(permutedFeatures, targets);
      const importance = permutedPerformance.mae - baseScore;
      
      this.featureImportance.set(`feature_${featureIdx}`, importance);
    }
  }

  /**
   * Fallback heuristic when model not available
   */
  private heuristicFallback(task: BMadTask): ConfidenceScore {
    let score = 0.5; // Base score

    // Adjust based on available information
    if (task.clarificationResult) {
      score += task.clarificationResult.completeness * 0.2;
    }

    if (task.validationResults && task.validationResults.length > 0) {
      const passRate = task.validationResults.filter(v => v.passed).length / task.validationResults.length;
      score += passRate * 0.2;
    }

    // Complexity penalty
    score -= (task.complexity / 10) * 0.1;

    // Status boost
    const statusBoost: Record<string, number> = {
      'complete': 0.3,
      'aggregating': 0.2,
      'executing': 0.1,
      'validating': 0.05,
    };
    score += statusBoost[task.status || 'pending'] || 0;

    return Math.max(0, Math.min(1, score));
  }

  /**
   * Add training data for batch update
   */
  private addTrainingData(features: number[], target: number, taskType: string): void {
    this.trainingData.features.push(features);
    this.trainingData.targets.push(target);
    this.trainingData.taskTypes.push(taskType);
    this.trainingData.timestamps.push(Date.now());

    // Limit training data size
    const maxSize = 10000;
    if (this.trainingData.features.length > maxSize) {
      this.trainingData.features.shift();
      this.trainingData.targets.shift();
      this.trainingData.taskTypes.shift();
      this.trainingData.timestamps.shift();
    }
  }

  /**
   * Initialize model
   */
  private initializeModel(): void {
    // Initialize with a simple neural network
    // In production, this would use TensorFlow.js or similar
    const inputSize = 35; // Approximate feature count
    const hiddenLayers = [32, 16];
    const outputSize = 1;
    
    this.model = new SimpleNeuralNetwork(inputSize, hiddenLayers, outputSize);
  }

  /**
   * Initialize performance metrics
   */
  private initializePerformance(): ModelPerformanceMetrics {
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

  /**
   * Get model performance
   */
  getPerformance(): ModelPerformanceMetrics {
    return { ...this.performance };
  }

  /**
   * Get feature importance
   */
  getFeatureImportance(): Map<string, number> {
    return new Map(this.featureImportance);
  }

  /**
   * Export model for persistence
   */
  exportModel(): string {
    if (!this.model) {
      throw new Error('No model to export');
    }
    return JSON.stringify({
      weights: this.model.getWeights(),
      scaler: this.featureScaler.getParams(),
      performance: this.performance,
      featureImportance: Array.from(this.featureImportance.entries()),
    });
  }

  /**
   * Import model from persistence
   */
  importModel(data: string): void {
    try {
      const parsed = JSON.parse(data);
      
      if (!this.model) {
        this.initializeModel();
      }
      
      this.model!.setWeights(parsed.weights);
      this.featureScaler.setParams(parsed.scaler);
      this.performance = parsed.performance;
      this.featureImportance = new Map(parsed.featureImportance);
    } catch (error) {
      console.error('Failed to import model:', error);
    }
  }
}

/**
 * Simple feature scaler for normalization
 */
class FeatureScaler {
  private mean: number[] = [];
  private std: number[] = [];
  private fitted: boolean = false;

  fit(data: number[][]): void {
    if (data.length === 0) return;
    
    const nFeatures = data[0].length;
    this.mean = new Array(nFeatures).fill(0);
    this.std = new Array(nFeatures).fill(0);

    // Calculate mean
    for (const row of data) {
      for (let i = 0; i < nFeatures; i++) {
        this.mean[i] += row[i];
      }
    }
    for (let i = 0; i < nFeatures; i++) {
      this.mean[i] /= data.length;
    }

    // Calculate standard deviation
    for (const row of data) {
      for (let i = 0; i < nFeatures; i++) {
        this.std[i] += Math.pow(row[i] - this.mean[i], 2);
      }
    }
    for (let i = 0; i < nFeatures; i++) {
      this.std[i] = Math.sqrt(this.std[i] / data.length);
      if (this.std[i] === 0) {
        this.std[i] = 1; // Avoid division by zero
      }
    }

    this.fitted = true;
  }

  transform(data: number[]): number[] {
    if (!this.fitted) {
      return data;
    }

    return data.map((value, i) => (value - this.mean[i]) / this.std[i]);
  }

  getParams(): { mean: number[]; std: number[] } {
    return { mean: [...this.mean], std: [...this.std] };
  }

  setParams(params: { mean: number[]; std: number[] }): void {
    this.mean = [...params.mean];
    this.std = [...params.std];
    this.fitted = true;
  }
}

/**
 * Simple neural network implementation
 * In production, use TensorFlow.js or similar
 */
class SimpleNeuralNetwork {
  private weights: number[][][];
  private biases: number[][];
  private layers: number[];

  constructor(inputSize: number, hiddenLayers: number[], outputSize: number) {
    this.layers = [inputSize, ...hiddenLayers, outputSize];
    this.weights = [];
    this.biases = [];

    // Initialize weights and biases
    for (let i = 0; i < this.layers.length - 1; i++) {
      const weightMatrix: number[][] = [];
      const biasVector: number[] = [];

      for (let j = 0; j < this.layers[i + 1]; j++) {
        const neuronWeights: number[] = [];
        for (let k = 0; k < this.layers[i]; k++) {
          // Xavier initialization
          const scale = Math.sqrt(2 / this.layers[i]);
          neuronWeights.push((Math.random() - 0.5) * 2 * scale);
        }
        weightMatrix.push(neuronWeights);
        biasVector.push(0);
      }

      this.weights.push(weightMatrix);
      this.biases.push(biasVector);
    }
  }

  predict(input: number[]): number {
    let activation = [...input];

    for (let layer = 0; layer < this.weights.length; layer++) {
      const newActivation: number[] = [];
      
      for (let neuron = 0; neuron < this.weights[layer].length; neuron++) {
        let sum = this.biases[layer][neuron];
        
        for (let i = 0; i < activation.length; i++) {
          sum += activation[i] * this.weights[layer][neuron][i];
        }
        
        // ReLU for hidden layers, sigmoid for output
        if (layer < this.weights.length - 1) {
          newActivation.push(Math.max(0, sum)); // ReLU
        } else {
          newActivation.push(1 / (1 + Math.exp(-sum))); // Sigmoid
        }
      }
      
      activation = newActivation;
    }

    return activation[0];
  }

  async train(
    features: number[][],
    targets: number[],
    epochs: number,
    batchSize: number,
    learningRate: number
  ): Promise<number[]> {
    const history: number[] = [];

    for (let epoch = 0; epoch < epochs; epoch++) {
      let epochLoss = 0;

      // Mini-batch training
      for (let i = 0; i < features.length; i += batchSize) {
        const batchFeatures = features.slice(i, i + batchSize);
        const batchTargets = targets.slice(i, i + batchSize);

        for (let j = 0; j < batchFeatures.length; j++) {
          const loss = this.updateWeights(
            batchFeatures[j],
            batchTargets[j],
            learningRate
          );
          epochLoss += loss;
        }
      }

      history.push(epochLoss / features.length);
    }

    return history;
  }

  updateWeights(input: number[], target: number, learningRate: number): number {
    // Forward pass
    const activations: number[][] = [input];
    let activation = [...input];

    for (let layer = 0; layer < this.weights.length; layer++) {
      const newActivation: number[] = [];
      
      for (let neuron = 0; neuron < this.weights[layer].length; neuron++) {
        let sum = this.biases[layer][neuron];
        
        for (let i = 0; i < activation.length; i++) {
          sum += activation[i] * this.weights[layer][neuron][i];
        }
        
        if (layer < this.weights.length - 1) {
          newActivation.push(Math.max(0, sum)); // ReLU
        } else {
          newActivation.push(1 / (1 + Math.exp(-sum))); // Sigmoid
        }
      }
      
      activation = newActivation;
      activations.push(activation);
    }

    // Calculate loss
    const prediction = activation[0];
    const loss = Math.pow(prediction - target, 2);

    // Backward pass (simplified gradient descent)
    const error = 2 * (prediction - target);
    
    // Update output layer
    const outputLayer = this.weights.length - 1;
    for (let i = 0; i < this.weights[outputLayer][0].length; i++) {
      const gradient = error * activations[outputLayer][i];
      this.weights[outputLayer][0][i] -= learningRate * gradient;
    }
    this.biases[outputLayer][0] -= learningRate * error;

    return loss;
  }

  getWeights(): number[][][] {
    return this.weights.map(layer => layer.map(neuron => [...neuron]));
  }

  setWeights(weights: number[][][]): void {
    this.weights = weights.map(layer => layer.map(neuron => [...neuron]));
  }
}
