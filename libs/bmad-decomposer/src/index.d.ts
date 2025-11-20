/**
 * B-Mad Decomposer Module
 * @module bmad-decomposer
 * @description Multi-strategy recursive task decomposition engine
 */
export { DecompositionEngine } from './engine/decomposition-engine';
export * from './types/decomposition.types';
export { FunctionalDecomposition, TemporalDecomposition, DataDrivenDecomposition, ComplexityBasedDecomposition, RiskBasedDecomposition, DomainSpecificDecomposition, DecompositionStrategyFactory, strategyFactory } from './strategies';
export * from './utils/decomposition-utils';
export declare const VERSION = "1.0.0";
/**
 * Create a pre-configured decomposition engine
 */
export declare function createDecompositionEngine(config?: any): any;
/**
 * Default export
 */
export default DecompositionEngine;
//# sourceMappingURL=index.d.ts.map