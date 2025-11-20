/**
 * @fileoverview Compliance mapper for regulatory requirements
 * @module @forge/bmad-mapper/transformers
 */
import { ComplianceMapping } from '../types/mapper.types';
/**
 * Maps compliance requirements from metadata
 */
export declare class ComplianceMapper {
    private readonly logger;
    private readonly standards;
    constructor();
    /**
     * Map compliance requirements from metadata
     */
    map(metadata: any): ComplianceMapping;
    /**
     * Extract standards from metadata
     */
    private extractStandards;
    /**
     * Extract regulations from metadata
     */
    private extractRegulations;
    /**
     * Extract policies from metadata
     */
    private extractPolicies;
    /**
     * Generate compliance requirements
     */
    private generateRequirements;
    /**
     * Get standard-specific requirements
     */
    private getStandardRequirements;
    /**
     * Get regulation-specific requirements
     */
    private getRegulationRequirements;
    /**
     * Generate compliance validations
     */
    private generateValidations;
    /**
     * Determine validation frequency
     */
    private determineFrequency;
    /**
     * Initialize standards mapping
     */
    private initializeStandards;
    /**
     * Generate unique ID
     */
    private generateId;
}
//# sourceMappingURL=compliance-mapper.d.ts.map