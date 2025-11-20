/**
 * @fileoverview Requirement extractor for task analysis
 * @module @forge/bmad-mapper/transformers
 */
import { BMadTask } from '@forge/bmad-core';
import { ClarificationResult } from '@forge/bmad-clarifier';
import { RequirementExtraction } from '../types/mapper.types';
/**
 * Extracts requirements from tasks and clarifications
 */
export declare class RequirementExtractor {
    private readonly logger;
    private readonly patterns;
    constructor();
    /**
     * Extract requirements from clarification result
     */
    extractFromClarification(clarification: ClarificationResult): RequirementExtraction;
    /**
     * Extract requirements from task
     */
    extractFromTask(task: BMadTask): RequirementExtraction;
    /**
     * Analyze text for requirements
     */
    private analyzeText;
    /**
     * Check if sentence is a functional requirement
     */
    private isFunctionalRequirement;
    /**
     * Check if sentence is a non-functional requirement
     */
    private isNonFunctionalRequirement;
    /**
     * Clean requirement text
     */
    private cleanRequirement;
    /**
     * Generate acceptance criteria from requirements
     */
    private generateAcceptanceCriteria;
    /**
     * Extract action from requirement
     */
    private extractAction;
    /**
     * Extract expected outcome from requirement
     */
    private extractOutcome;
    /**
     * Initialize extraction patterns
     */
    private initializePatterns;
    /**
     * Extract structured requirements using patterns
     */
    extractStructured(text: string): {
        userStories: string[];
        features: string[];
        performance: string[];
    };
}
//# sourceMappingURL=requirement-extractor.d.ts.map