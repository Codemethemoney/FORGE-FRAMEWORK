/**
 * @fileoverview Execution planning engine with optimization algorithms
 * @module @forge/agent-orchestrator/planning
 * @version 1.0.0
 * @license MIT
 */
import type { Task } from '@forge/agent-tasks';
import type { ExecutionPlan, PlanningAlgorithm, PlanningConstraints, PlanOptimizationResult, PlanningOptimizerConfig, ScheduleAnalysis, ScheduleVisualization } from '../types';
/**
 * Execution planner with multiple algorithms
 */
export declare class ExecutionPlanner {
    private readonly config;
    private readonly algorithms;
    private readonly optimizer;
    private readonly analyzer;
    constructor(config?: Partial<PlanningOptimizerConfig>);
    /**
     * Initialize planning algorithms
     */
    private initializeAlgorithms;
    /**
     * Create execution plan for tasks
     */
    createPlan(tasks: Task[], algorithm?: PlanningAlgorithm, constraints?: PlanningConstraints): Promise<ExecutionPlan>;
    /**
     * Optimize existing plan
     */
    optimizePlan(plan: ExecutionPlan, constraints?: PlanningConstraints): Promise<PlanOptimizationResult>;
    /**
     * Validate tasks
     */
    private validateTasks;
    /**
     * Validate constraints
     */
    private validateConstraints;
    /**
     * Check plan feasibility
     */
    private checkFeasibility;
    /**
     * Calculate resource efficiency
     */
    private calculateResourceEfficiency;
    /**
     * Calculate parallelization ratio
     */
    private calculateParallelizationRatio;
    /**
     * Calculate load balance
     */
    private calculateLoadBalance;
    /**
     * Calculate resource improvement
     */
    private calculateResourceImprovement;
    /**
     * Calculate max CPU usage
     */
    private calculateMaxCpuUsage;
    /**
     * Calculate max memory usage
     */
    private calculateMaxMemoryUsage;
    /**
     * Convert plan to specification
     */
    private convertToSpec;
    /**
     * Generate plan ID
     */
    private generatePlanId;
    /**
     * Get visualization data
     */
    getVisualization(plan: ExecutionPlan): ScheduleVisualization;
    /**
     * Get plan analysis
     */
    analyzePlan(plan: ExecutionPlan): ScheduleAnalysis;
}
//# sourceMappingURL=execution-planner.d.ts.map