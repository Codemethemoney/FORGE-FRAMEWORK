/**
 * @fileoverview Scope optimizer for contract optimization
 * @module @forge/bmad-mapper/optimization
 */
import { USAContract } from '@forge/usa-contracts';
import { BMadTask } from '@forge/bmad-core';
import { OptimizationSuggestion } from '../types/mapper.types';
/**
 * Optimizes contract scope and boundaries
 */
export declare class ScopeOptimizer {
    private readonly logger;
    private readonly optimizationRules;
    constructor();
    /**
     * Optimize contract based on task
     */
    optimize(contract: USAContract, task: BMadTask): Promise<OptimizationSuggestion[]>;
    /**
     * Apply optimizations to contract
     */
    applyOptimizations(contract: USAContract, suggestions: OptimizationSuggestion[]): Promise<USAContract>;
    /**
     * Initialize optimization rules
     */
    private initializeRules;
    /**
     * Apply a single suggestion
     */
    private applySuggestion;
    /**
     * Group similar requirements
     */
    private groupSimilarRequirements;
    /**
     * Get requirement key for grouping
     */
    private getRequirementKey;
    /**
     * Merge similar requirements
     */
    private mergeRequirements;
    /**
     * Get essential validators for task type
     */
    private getEssentialValidators;
    /**
     * Find circular dependencies
     */
    private findCircularDependencies;
    /**
     * Get default inclusions for task type
     */
    private getDefaultInclusions;
    /**
     * Get default exclusions for task type
     */
    private getDefaultExclusions;
}
//# sourceMappingURL=scope-optimizer.d.ts.map