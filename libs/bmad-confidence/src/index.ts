/**
 * B-Mad Confidence System
 * Main entry point for the confidence scoring library
 */

// Core exports
export * from './core/confidence-engine';
export * from './core/confidence-aggregator';
export * from './core/factor-manager';

// Type exports
export * from './types/confidence-types';
export * from './types/factor-types';
export * from './types/model-types';
export * from './types/strategy-types';

// Calculator exports
export * from './calculators/base-calculator';
export * from './calculators/weighted-calculator';
export * from './calculators/bayesian-calculator';
export * from './calculators/ml-calculator';
export * from './calculators/ensemble-calculator';

// Factor exports
export * from './factors/clarification-factor';
export * from './factors/validation-factor';
export * from './factors/complexity-factor';
export * from './factors/historical-factor';
export * from './factors/time-factor';
export * from './factors/agent-expertise-factor';

// Strategy exports
export * from './strategies/base-strategy';
export * from './strategies/conservative-strategy';
export * from './strategies/aggressive-strategy';
export * from './strategies/balanced-strategy';
export * from './strategies/adaptive-strategy';
export * from './strategies/context-aware-strategy';

// Model exports
export * from './models/confidence-model';
export * from './models/decay-model';
export * from './models/boost-model';

// History exports
export * from './history/performance-tracker';
export * from './history/success-registry';
export * from './history/failure-analyzer';

// Monitoring exports
export * from './monitoring/confidence-monitor';
export * from './monitoring/alert-manager';

// Optimization exports
export * from './optimization/confidence-optimizer';
export * from './optimization/threshold-optimizer';

// Utility exports
export * from './utils/confidence-utils';
export * from './utils/validation-utils';

// Default exports
import { ConfidenceEngine } from './core/confidence-engine';
import { ConfidenceAggregator } from './core/confidence-aggregator';
import { FactorManager } from './core/factor-manager';
import { PerformanceTracker } from './history/performance-tracker';
import { SuccessRegistry } from './history/success-registry';
import { FailureAnalyzer } from './history/failure-analyzer';
import { ConfidenceMonitor } from './monitoring/confidence-monitor';
import { AlertManager } from './monitoring/alert-manager';
import { ConfidenceOptimizer, OptimizationMethod, OptimizationObjective } from './optimization/confidence-optimizer';
import { ThresholdOptimizer } from './optimization/threshold-optimizer';

/**
 * Create a default confidence system with standard configuration
 */
export function createConfidenceSystem(config?: {
  strategy?: 'conservative' | 'aggressive' | 'balanced' | 'adaptive';
  enableMonitoring?: boolean;
  enableOptimization?: boolean;
  customFactors?: any[];
}) {
  const engine = new ConfidenceEngine({
    strategy: config?.strategy || 'balanced',
    enableML: true,
    enableCache: true,
  });

  const aggregator = new ConfidenceAggregator();
  const factorManager = new FactorManager();
  
  // History tracking
  const performanceTracker = new PerformanceTracker();
  const successRegistry = new SuccessRegistry();
  const failureAnalyzer = new FailureAnalyzer();
  
  // Monitoring
  let monitor: ConfidenceMonitor | undefined;
  let alertManager: AlertManager | undefined;
  
  if (config?.enableMonitoring) {
    monitor = new ConfidenceMonitor();
    alertManager = new AlertManager();
    monitor.start();
  }
  
  // Optimization
  let optimizer: ConfidenceOptimizer | undefined;
  let thresholdOptimizer: ThresholdOptimizer | undefined;
  
  if (config?.enableOptimization) {
    optimizer = new ConfidenceOptimizer(
      {
        enabled: true,
        method: OptimizationMethod.BAYESIAN_OPTIMIZATION,
        objective: OptimizationObjective.MINIMIZE_ERROR,
        iterations: 100,
        learningRate: 0.01,
        convergenceThreshold: 0.001,
      },
      performanceTracker,
      successRegistry,
      failureAnalyzer
    );
    
    thresholdOptimizer = new ThresholdOptimizer(undefined, performanceTracker);
  }
  
  // Add custom factors if provided
  if (config?.customFactors) {
    for (const factor of config.customFactors) {
      factorManager.registerFactor(factor);
    }
  }
  
  return {
    engine,
    aggregator,
    factorManager,
    performanceTracker,
    successRegistry,
    failureAnalyzer,
    monitor,
    alertManager,
    optimizer,
    thresholdOptimizer,
    
    // Convenience methods
    async calculateConfidence(task: any) {
      return await engine.calculateConfidence(task);
    },
    
    async optimizeSystem() {
      if (optimizer) {
        const evaluator = async (params: Record<string, any>) => {
          // Apply parameters to engine
          engine.updateWeights(params);
          
          // Evaluate performance
          const metrics = performanceTracker.getPerformance();
          return metrics.mae; // Minimize error
        };
        
        return await optimizer.optimize(evaluator);
      }
      throw new Error('Optimization not enabled');
    },
    
    getSystemHealth() {
      if (monitor) {
        return monitor.getHealthStatus();
      }
      return null;
    },
    
    shutdown() {
      if (monitor) {
        monitor.stop();
      }
      engine.clearCache();
    },
  };
}

// Export main classes as default
export default {
  ConfidenceEngine,
  ConfidenceAggregator,
  FactorManager,
  PerformanceTracker,
  SuccessRegistry,
  FailureAnalyzer,
  ConfidenceMonitor,
  AlertManager,
  ConfidenceOptimizer,
  ThresholdOptimizer,
  createConfidenceSystem,
};
