/**
 * Decomposition Strategies for B-MAD
 * @module bmad-decomposer/strategies
 */
import { BMadTask, TaskType } from '@forge/bmad-core';
import { DecompositionStrategy, DecompositionContext } from '../types/decomposition.types';
/**
 * Base decomposition strategy with common functionality
 */
declare abstract class BaseDecompositionStrategy implements DecompositionStrategy {
    abstract name: string;
    abstract canDecompose(task: BMadTask, context: DecompositionContext): boolean;
    abstract decompose(task: BMadTask, context: DecompositionContext): Promise<BMadTask[]>;
    getConfidence(task: BMadTask, context: DecompositionContext): number;
    protected createSubtask(parentTask: BMadTask, name: string, description: string, type: TaskType, estimatedSize: number): BMadTask;
}
/**
 * Functional decomposition strategy
 * Breaks tasks down by functionality
 */
export declare class FunctionalDecomposition extends BaseDecompositionStrategy {
    name: string;
    canDecompose(task: BMadTask, context: DecompositionContext): boolean;
    decompose(task: BMadTask, context: DecompositionContext): Promise<BMadTask[]>;
    private identifyFunctionalUnits;
}
/**
 * Temporal decomposition strategy
 * Breaks tasks down by time sequence
 */
export declare class TemporalDecomposition extends BaseDecompositionStrategy {
    name: string;
    canDecompose(task: BMadTask, context: DecompositionContext): boolean;
    decompose(task: BMadTask, context: DecompositionContext): Promise<BMadTask[]>;
    private identifyTemporalPhases;
}
/**
 * Data-driven decomposition strategy
 * Breaks tasks down by data flow
 */
export declare class DataDrivenDecomposition extends BaseDecompositionStrategy {
    name: string;
    canDecompose(task: BMadTask, context: DecompositionContext): boolean;
    decompose(task: BMadTask, context: DecompositionContext): Promise<BMadTask[]>;
}
/**
 * Complexity-based decomposition strategy
 * Breaks tasks down by complexity levels
 */
export declare class ComplexityBasedDecomposition extends BaseDecompositionStrategy {
    name: string;
    canDecompose(task: BMadTask, context: DecompositionContext): boolean;
    decompose(task: BMadTask, context: DecompositionContext): Promise<BMadTask[]>;
    private reducedComplexity;
}
/**
 * Risk-based decomposition strategy
 * Breaks tasks down by risk factors
 */
export declare class RiskBasedDecomposition extends BaseDecompositionStrategy {
    name: string;
    canDecompose(task: BMadTask, context: DecompositionContext): boolean;
    decompose(task: BMadTask, context: DecompositionContext): Promise<BMadTask[]>;
}
/**
 * Domain-specific decomposition strategy
 * Breaks tasks down by domain knowledge
 */
export declare class DomainSpecificDecomposition extends BaseDecompositionStrategy {
    name: string;
    private domainPatterns;
    canDecompose(task: BMadTask, context: DecompositionContext): boolean;
    decompose(task: BMadTask, context: DecompositionContext): Promise<BMadTask[]>;
}
/**
 * Strategy factory and registry
 */
export declare class DecompositionStrategyFactory {
    private strategies;
    constructor();
    registerStrategy(strategy: DecompositionStrategy): void;
    getStrategy(name: string): DecompositionStrategy | undefined;
    getAllStrategies(): DecompositionStrategy[];
    findBestStrategy(task: BMadTask, context: DecompositionContext): DecompositionStrategy | undefined;
}
export declare const strategyFactory: DecompositionStrategyFactory;
export {};
//# sourceMappingURL=index.d.ts.map