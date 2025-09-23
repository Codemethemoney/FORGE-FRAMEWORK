/**
 * @forge/ml-core - Machine Learning Core Module
 * Provides ML capabilities for the FORGE Framework
 */

export * from './types';
export * from './models';
export * from './trainers';

// ML Core version
export const ML_CORE_VERSION = '0.0.0';

// Re-export main interfaces
export interface MLModel {
  id: string;
  name: string;
  version: string;
  type: ModelType;
  predict(input: any): Promise<any>;
  evaluate(data: any): Promise<MetricsResult>;
}

export enum ModelType {
  CLASSIFICATION = 'classification',
  REGRESSION = 'regression',
  CLUSTERING = 'clustering',
  RECOMMENDATION = 'recommendation'
}

export interface MetricsResult {
  accuracy?: number;
  precision?: number;
  recall?: number;
  f1Score?: number;
  loss?: number;
  [key: string]: any;
}

export interface TrainingConfig {
  epochs: number;
  batchSize: number;
  learningRate: number;
  validationSplit?: number;
  callbacks?: TrainingCallback[];
}

export interface TrainingCallback {
  onEpochEnd?: (epoch: number, logs: any) => void;
  onBatchEnd?: (batch: number, logs: any) => void;
  onTrainEnd?: (logs: any) => void;
}

// Placeholder implementations
export const types = {};
export const models = {};
export const trainers = {};
