/**
 * @fileoverview Main Task-to-Contract Mapping Engine
 * @module @forge/bmad-mapper/engine
 */
import { EventEmitter } from 'events';
import { BMadTask } from '@forge/bmad-core';
import { ClarificationResult } from '@forge/bmad-clarifier';
import { USAContract } from '@forge/usa-contracts';
import { MappingResult, MapperConfig, MapperStats } from '../types/mapper.types';
/**
 * Main mapping engine for task-to-contract transformation
 */
export declare class TaskContractMapper extends EventEmitter {
    private readonly config;
    private readonly logger;
    private readonly cache;
    private readonly templateSelector;
    private readonly ruleEngine;
    private readonly requirementExtractor;
    private readonly intentFormulator;
    private readonly scopeCalculator;
    private readonly complianceMapper;
    private readonly validator;
    private readonly traceabilityManager;
    private readonly scopeOptimizer;
    private readonly performanceMonitor;
    private readonly queue;
    private readonly mutex;
    private stats;
    constructor(config?: Partial<MapperConfig>);
    /**
     * Initialize configuration with defaults
     */
    private initializeConfig;
    /**
     * Initialize the mapping engine
     */
    private initialize;
    /**
     * Map a task to a contract
     */
    mapTaskToContract(task: BMadTask, clarification?: ClarificationResult): Promise<MappingResult>;
    /**
     * Map a contract to a task (reverse mapping)
     */
    mapContractToTask(contract: USAContract): Promise<MappingResult>;
    /**
     * Batch map multiple tasks
     */
    batchMapTasks(tasks: BMadTask[], clarifications?: Map<string, ClarificationResult>): Promise<MappingResult[]>;
    /**
     * Extract requirements from task
     */
    private extractRequirements;
    /**
     * Formulate intent from task and requirements
     */
    private formulateIntent;
    /**
     * Calculate scope from task
     */
    private calculateScope;
    /**
     * Map compliance requirements
     */
    private mapCompliance;
    /**
     * Create validation requirements
     */
    private createValidation;
    /**
     * Define acceptance criteria
     */
    private defineAcceptance;
    /**
     * Generate contract from components
     */
    private generateContract;
    /**
     * Validate mapping between task and contract
     */
    private validateMapping;
    /**
     * Calculate confidence score
     */
    private calculateConfidence;
    /**
     * Optimize contract
     */
    private optimizeContract;
    /**
     * Create traceability records
     */
    private createTraceability;
    /**
     * Learn from mapping for future improvements
     */
    private learnFromMapping;
    /**
     * Create mapping context
     */
    private createContext;
    /**
     * Generate contract ID from task ID
     */
    private generateContractId;
    /**
     * Check cache for existing mapping
     */
    private checkCache;
    /**
     * Cache mapping result
     */
    private cacheResult;
    /**
     * Extract task properties from contract
     */
    private extractTaskProperties;
    /**
     * Infer task type from contract
     */
    private inferTaskType;
    /**
     * Infer complexity from contract
     */
    private inferComplexity;
    /**
     * Calculate metrics
     */
    private calculateMetrics;
    /**
     * Build mapping result
     */
    private buildMappingResult;
    /**
     * Handle mapping error
     */
    private handleMappingError;
    /**
     * Update statistics
     */
    private updateStats;
    /**
     * Set up event handlers
     */
    private setupEventHandlers;
    /**
     * Get mapper statistics
     */
    getStats(): MapperStats;
    /**
     * Reset statistics
     */
    resetStats(): void;
    /**
     * Clear cache
     */
    clearCache(): Promise<void>;
    /**
     * Shutdown mapper
     */
    shutdown(): Promise<void>;
}
//# sourceMappingURL=task-contract-mapper.d.ts.map