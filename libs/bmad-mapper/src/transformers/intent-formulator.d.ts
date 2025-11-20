/**
 * @fileoverview Intent formulator for contract generation
 * @module @forge/bmad-mapper/transformers
 */
import { BMadTask } from '@forge/bmad-core';
import { RequirementExtraction, IntentFormulation } from '../types/mapper.types';
/**
 * Formulates intent from tasks and requirements
 */
export declare class IntentFormulator {
    private readonly logger;
    constructor();
    /**
     * Formulate intent from task and requirements
     */
    formulate(task: BMadTask, requirements: RequirementExtraction): IntentFormulation;
    /**
     * Extract primary intent
     */
    private extractPrimaryIntent;
    /**
     * Extract secondary intents
     */
    private extractSecondaryIntents;
    /**
     * Build context description
     */
    private buildContext;
    /**
     * Extract goals from requirements
     */
    private extractGoals;
    /**
     * Extract constraints
     */
    private extractConstraints;
    /**
     * Format intent string
     */
    private formatIntent;
    /**
     * Check if NFR is important
     */
    private isImportantNFR;
    /**
     * Get complexity label
     */
    private getComplexityLabel;
    /**
     * Extract goal from acceptance criterion
     */
    private extractGoalFromCriterion;
}
//# sourceMappingURL=intent-formulator.d.ts.map