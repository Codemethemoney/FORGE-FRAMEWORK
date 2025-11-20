/**
 * @fileoverview Traceability manager for mapping audit trail
 * @module @forge/bmad-mapper/traceability
 */
import { BMadTask } from '@forge/bmad-core';
import { USAContract } from '@forge/usa-contracts';
import { MappingContext, MappingTrace, TraceabilityEntry } from '../types/mapper.types';
/**
 * Manages traceability for mappings
 */
export declare class TraceabilityManager {
    private readonly logger;
    private readonly traces;
    constructor();
    /**
     * Create traceability records for mapping
     */
    createTraces(task: BMadTask, contract: USAContract, context: MappingContext): Promise<MappingTrace[]>;
    /**
     * Trace primary field mappings
     */
    private tracePrimaryMappings;
    /**
     * Trace requirement mappings
     */
    private traceRequirementMappings;
    /**
     * Trace metadata mappings
     */
    private traceMetadataMappings;
    /**
     * Store traceability entries
     */
    private storeTraceability;
    /**
     * Retrieve traceability for a mapping
     */
    getTraceability(taskId: string, contractId: string): Promise<TraceabilityEntry[]>;
    /**
     * Generate traceability matrix
     */
    generateMatrix(tasks: BMadTask[], contracts: USAContract[]): Promise<Map<string, Map<string, TraceabilityEntry>>>;
    /**
     * Generate requirement ID
     */
    private generateRequirementId;
    /**
     * Calculate coverage percentage
     */
    private calculateCoverage;
    /**
     * Generate evidence string
     */
    private generateEvidence;
    /**
     * Calculate average coverage
     */
    private calculateAverageCoverage;
    /**
     * Determine overall status
     */
    private determineOverallStatus;
    /**
     * Export traceability report
     */
    exportReport(format: 'json' | 'csv' | 'html'): Promise<string>;
    /**
     * Export as CSV
     */
    private exportAsCSV;
    /**
     * Export as HTML
     */
    private exportAsHTML;
    /**
     * Clear all traces
     */
    clearTraces(): void;
}
//# sourceMappingURL=traceability-manager.d.ts.map