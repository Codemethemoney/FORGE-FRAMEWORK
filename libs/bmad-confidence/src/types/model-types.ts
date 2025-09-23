/**
 * Model type definitions for confidence scoring
 */

import { ConfidenceScore } from './confidence-types';

export interface ModelDefinition {
  id: string;
  name: string;
  version: string;
  type: ModelType;
  architecture: ModelArchitecture;
  parameters: ModelParameters;
  metadata: ModelMetadata;
}

export enum ModelType {
  STATISTICAL = 'statistical',
  MACHINE_LEARNING = 'machine_learning',
  DEEP_LEARNING = 'deep_learning',
  ENSEMBLE = 'ensemble',
  HYBRID = 'hybrid',
}

export enum ModelArchitecture {
  LINEAR_REGRESSION = 'linear_regression',
  LOGISTIC_REGRESSION = 'logistic_regression',
  DECISION_TREE = 'decision_tree',
  RANDOM_FOREST = 'random_forest',
  NEURAL_NETWORK = 'neural_network',
  BAYESIAN_NETWORK = 'bayesian_network',
  SVM = 'svm',
  ENSEMBLE_VOTING = 'ensemble_voting',
  ENSEMBLE_STACKING = 'ensemble_stacking',
}

export interface ModelParameters {
  hyperparameters: Record<string, any>;
  features: string[];
  targets: string[];
  preprocessing?: PreprocessingConfig;
  postprocessing?: PostprocessingConfig;
}

export interface ModelMetadata {
  createdAt: number;
  updatedAt: number;
  trainedOn: number;
  datasetSize: number;
  performance: ModelPerformanceMetrics;
  tags?: string[];
  description?: string;
}

export interface ModelPerformanceMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  mse: number;
  mae: number;
  r2: number;
  auc?: number;
  confusionMatrix?: number[][];
  featureImportance?: Record<string, number>;
}

export interface PreprocessingConfig {
  normalization?: NormalizationMethod;
  featureScaling?: ScalingMethod;
  featureSelection?: SelectionMethod;
  dimensionalityReduction?: ReductionMethod;
}

export interface PostprocessingConfig {
  smoothing?: SmoothingMethod;
  clipping?: { min: number; max: number };
  rounding?: number;
  calibration?: CalibrationMethod;
}

export enum NormalizationMethod {
  MIN_MAX = 'min_max',
  Z_SCORE = 'z_score',
  ROBUST = 'robust',
  UNIT_VECTOR = 'unit_vector',
}

export enum ScalingMethod {
  STANDARD = 'standard',
  MIN_MAX = 'min_max',
  MAX_ABS = 'max_abs',
  ROBUST = 'robust',
}

export enum SelectionMethod {
  VARIANCE_THRESHOLD = 'variance_threshold',
  CORRELATION = 'correlation',
  MUTUAL_INFORMATION = 'mutual_information',
  CHI_SQUARE = 'chi_square',
  RECURSIVE_ELIMINATION = 'recursive_elimination',
}

export enum ReductionMethod {
  PCA = 'pca',
  LDA = 'lda',
  TSNE = 'tsne',
  UMAP = 'umap',
}

export enum SmoothingMethod {
  MOVING_AVERAGE = 'moving_average',
  EXPONENTIAL = 'exponential',
  SAVITZKY_GOLAY = 'savitzky_golay',
  KALMAN = 'kalman',
}

export enum CalibrationMethod {
  PLATT = 'platt',
  ISOTONIC = 'isotonic',
  BETA = 'beta',
  TEMPERATURE = 'temperature',
}

export interface ModelTrainingConfig {
  epochs: number;
  batchSize: number;
  learningRate: number;
  optimizer: OptimizerType;
  lossFunction: LossFunction;
  metrics: string[];
  validationSplit: number;
  earlyStopping?: EarlyStoppingConfig;
  callbacks?: CallbackConfig[];
}

export enum OptimizerType {
  SGD = 'sgd',
  ADAM = 'adam',
  RMSPROP = 'rmsprop',
  ADAGRAD = 'adagrad',
  ADADELTA = 'adadelta',
}

export enum LossFunction {
  MSE = 'mse',
  MAE = 'mae',
  CROSS_ENTROPY = 'cross_entropy',
  BINARY_CROSS_ENTROPY = 'binary_cross_entropy',
  HUBER = 'huber',
  HINGE = 'hinge',
}

export interface EarlyStoppingConfig {
  monitor: string;
  patience: number;
  minDelta: number;
  mode: 'min' | 'max' | 'auto';
  restoreBestWeights: boolean;
}

export interface CallbackConfig {
  type: string;
  config: Record<string, any>;
}

export interface ModelPrediction {
  taskId: string;
  confidence: ConfidenceScore;
  uncertainty?: number;
  explanation?: string;
  features?: Record<string, number>;
  metadata?: Record<string, any>;
}

export interface ModelEvaluation {
  modelId: string;
  timestamp: number;
  testSetSize: number;
  metrics: ModelPerformanceMetrics;
  predictions: ModelPrediction[];
  errors: Array<{
    taskId: string;
    predicted: ConfidenceScore;
    actual: ConfidenceScore;
    error: number;
  }>;
}
