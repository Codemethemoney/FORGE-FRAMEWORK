/**
 * @fileoverview Scope calculator for contract generation
 * @module @forge/bmad-mapper/transformers
 */
import { BMadTask } from '@forge/bmad-core';
import { RequirementExtraction, ScopeCalculation } from '../types/mapper.types';
/**
 * Calculates scope from tasks and requirements
 */
export declare class ScopeCalculator {
    private readonly logger;
    constructor();
    /**
     * Calculate scope from task and requirements
     */
    calculate(task: BMadTask, requirements: RequirementExtraction): ScopeCalculation;
    /**
     * Define scope boundaries
     */
    private defineBoundaries;
    /**
     * Define inclusions
     */
    private defineInclusions;
    /**
     * Define exclusions
     */
    private defineExclusions;
    /**
     * Identify dependencies
     */
    private identifyDependencies;
    /**
     * Identify assumptions
     */
    private identifyAssumptions;
    /**
     * Identify risks
     */
    private identifyRisks;
    /**
     * Check if requirement is an inclusion
     */
    private isInclusionRequirement;
    /**
     * Summarize text to key points
     */
    private summarize;
}
//# sourceMappingURL=scope-calculator.d.ts.map