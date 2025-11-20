/**
 * @fileoverview Mapping validator for task-contract validation
 * @module @forge/bmad-mapper/validators
 */
import { BMadTask } from '@forge/bmad-core';
import { USAContract } from '@forge/usa-contracts';
import { MappingContext, ValidationResult } from '../types/mapper.types';
/**
 * Validates mappings between tasks and contracts
 */
export declare class MappingValidator {
    private readonly logger;
    private readonly schemas;
    constructor();
    /**
     * Validate mapping between task and contract
     */
    validate(task: BMadTask, contract: USAContract, context: MappingContext): Promise<ValidationResult[]>;
    /**
     * Validate contract structure
     */
    private validateStructure;
    /**
     * Validate semantic correctness
     */
    private validateSemantics;
    /**
     * Validate completeness of mapping
     */
    private validateCompleteness;
    /**
     * Validate consistency between task and contract
     */
    private validateConsistency;
    /**
     * Strict validation for high-assurance mode
     */
    private validateStrict;
    /**
     * Validate intent alignment
     */
    private validateIntentAlignment;
    /**
     * Validate scope alignment
     */
    private validateScopeAlignment;
    /**
     * Validate complexity mapping
     */
    private validateComplexityMapping;
    /**
     * Check requirements coverage
     */
    private checkRequirementsCoverage;
    /**
     * Validate dependency consistency
     */
    private validateDependencyConsistency;
    /**
     * Validate metadata consistency
     */
    private validateMetadataConsistency;
    /**
     * Extract all fields from contract
     */
    private extractContractFields;
    /**
     * Check if field is mapped
     */
    private isFieldMapped;
    /**
     * Check for ambiguity in contract
     */
    private checkForAmbiguity;
    /**
     * Calculate similarity between two strings
     */
    private calculateSimilarity;
    /**
     * Estimate contract complexity
     */
    private estimateContractComplexity;
    /**
     * Initialize validation schemas
     */
    private initializeSchemas;
}
//# sourceMappingURL=mapping-validator.d.ts.map