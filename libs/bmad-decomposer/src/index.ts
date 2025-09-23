/**
 * B-Mad Decomposer Module
 * @module bmad-decomposer
 * @description Multi-strategy recursive task decomposition engine
 */

// Core engine
export { DecompositionEngine } from './engine/decomposition-engine';

// Types
export * from './types/decomposition.types';

// Strategies
export {
  FunctionalDecompositionStrategy,
  TemporalDecompositionStrategy,
  DataDrivenDecompositionStrategy,
  ComplexityBasedDecompositionStrategy,
  RiskBasedDecompositionStrategy,
  DomainSpecificDecompositionStrategy
} from './strategies';

// Utilities
export * from './utils/decomposition-utils';

// Version
export const VERSION = '1.0.0';

/**
 * Create a pre-configured decomposition engine
 */
export function createDecompositionEngine(config?: any) {
  return new DecompositionEngine(config);
}

/**
 * Default export
 */
export default DecompositionEngine;
