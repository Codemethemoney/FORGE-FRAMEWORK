/**
 * @fileoverview Error classes for the Agent Orchestrator system
 * @module @forge/agent-orchestrator/errors
 * @version 1.0.0
 * @license MIT
 */
/**
 * Base error for all orchestrator errors
 */
export declare class OrchestratorError extends Error {
    readonly code: string;
    readonly timestamp: number;
    readonly context?: Record<string, any>;
    readonly recoverable: boolean;
    readonly suggestions?: string[];
    constructor(message: string, code: string, recoverable?: boolean, context?: Record<string, any>, suggestions?: string[]);
    toJSON(): Record<string, any>;
}
/**
 * Task decomposition error
 */
export declare class DecompositionError extends OrchestratorError {
    constructor(message: string, context?: Record<string, any>, suggestions?: string[]);
}
/**
 * Circular dependency error
 */
export declare class CircularDependencyError extends DecompositionError {
    readonly cycle: string[];
    constructor(cycle: string[], context?: Record<string, any>);
}
/**
 * Task complexity error
 */
export declare class TaskComplexityError extends DecompositionError {
    readonly complexity: number;
    readonly threshold: number;
    constructor(complexity: number, threshold: number, taskId: string);
}
/**
 * Planning error
 */
export declare class PlanningError extends OrchestratorError {
    constructor(message: string, context?: Record<string, any>, suggestions?: string[]);
}
/**
 * Infeasible plan error
 */
export declare class InfeasiblePlanError extends PlanningError {
    readonly constraints: string[];
    readonly violations: string[];
    constructor(constraints: string[], violations: string[]);
}
/**
 * Optimization timeout error
 */
export declare class OptimizationTimeoutError extends PlanningError {
    readonly timeLimit: number;
    readonly iterations: number;
    constructor(timeLimit: number, iterations: number);
}
/**
 * Resource allocation error
 */
export declare class AllocationError extends OrchestratorError {
    constructor(message: string, context?: Record<string, any>, suggestions?: string[]);
}
/**
 * Insufficient resources error
 */
export declare class InsufficientResourcesError extends AllocationError {
    readonly requested: Record<string, number>;
    readonly available: Record<string, number>;
    constructor(requested: Record<string, number>, available: Record<string, number>);
}
/**
 * Resource contention error
 */
export declare class ResourceContentionError extends AllocationError {
    readonly resource: string;
    readonly contenders: string[];
    constructor(resource: string, contenders: string[]);
}
/**
 * Agent coordination error
 */
export declare class CoordinationError extends OrchestratorError {
    constructor(message: string, context?: Record<string, any>, suggestions?: string[]);
}
/**
 * Agent timeout error
 */
export declare class AgentTimeoutError extends CoordinationError {
    readonly agentId: string;
    readonly timeout: number;
    constructor(agentId: string, timeout: number);
}
/**
 * Agent communication error
 */
export declare class AgentCommunicationError extends CoordinationError {
    readonly sourceAgent: string;
    readonly targetAgent: string;
    readonly protocol: string;
    constructor(sourceAgent: string, targetAgent: string, protocol: string, message: string);
}
/**
 * Consensus failure error
 */
export declare class ConsensusFailureError extends CoordinationError {
    readonly participants: string[];
    readonly requiredQuorum: number;
    readonly actualVotes: number;
    constructor(participants: string[], requiredQuorum: number, actualVotes: number);
}
/**
 * Monitoring error
 */
export declare class MonitoringError extends OrchestratorError {
    constructor(message: string, context?: Record<string, any>, suggestions?: string[]);
}
/**
 * Metric collection error
 */
export declare class MetricCollectionError extends MonitoringError {
    readonly metric: string;
    readonly source: string;
    constructor(metric: string, source: string, reason: string);
}
/**
 * Alert delivery error
 */
export declare class AlertDeliveryError extends MonitoringError {
    readonly alertId: string;
    readonly channel: string;
    constructor(alertId: string, channel: string, reason: string);
}
/**
 * Recovery error
 */
export declare class RecoveryError extends OrchestratorError {
    constructor(message: string, context?: Record<string, any>, suggestions?: string[]);
}
/**
 * Checkpoint error
 */
export declare class CheckpointError extends RecoveryError {
    readonly checkpointId?: string;
    readonly operation: 'create' | 'restore' | 'validate';
    constructor(operation: 'create' | 'restore' | 'validate', reason: string, checkpointId?: string);
}
/**
 * Rollback error
 */
export declare class RollbackError extends RecoveryError {
    readonly taskId: string;
    readonly targetState: string;
    constructor(taskId: string, targetState: string, reason: string);
}
/**
 * Compensation error
 */
export declare class CompensationError extends RecoveryError {
    readonly action: string;
    readonly target: string;
    constructor(action: string, target: string, reason: string);
}
/**
 * Circuit breaker error
 */
export declare class CircuitBreakerError extends RecoveryError {
    readonly circuitName: string;
    readonly state: 'open' | 'half-open';
    constructor(circuitName: string, state: 'open' | 'half-open');
}
/**
 * Validation error
 */
export declare class ValidationError extends OrchestratorError {
    readonly field?: string;
    readonly value?: any;
    readonly constraints?: Record<string, any>;
    constructor(message: string, field?: string, value?: any, constraints?: Record<string, any>);
}
/**
 * Configuration error
 */
export declare class ConfigurationError extends OrchestratorError {
    readonly configKey: string;
    readonly configValue?: any;
    constructor(configKey: string, message: string, configValue?: any);
}
/**
 * State error
 */
export declare class StateError extends OrchestratorError {
    readonly currentState: string;
    readonly expectedState: string;
    readonly transition?: string;
    constructor(currentState: string, expectedState: string, transition?: string);
}
/**
 * Timeout error
 */
export declare class TimeoutError extends OrchestratorError {
    readonly operation: string;
    readonly timeout: number;
    constructor(operation: string, timeout: number);
}
/**
 * Concurrency error
 */
export declare class ConcurrencyError extends OrchestratorError {
    readonly resource: string;
    readonly conflicts: string[];
    constructor(resource: string, conflicts: string[]);
}
/**
 * Error aggregator for multiple errors
 */
export declare class AggregateError extends OrchestratorError {
    readonly errors: OrchestratorError[];
    constructor(errors: OrchestratorError[], message?: string);
    getErrorsByType<T extends OrchestratorError>(errorType: new (...args: any[]) => T): T[];
    hasErrorType<T extends OrchestratorError>(errorType: new (...args: any[]) => T): boolean;
}
//# sourceMappingURL=index.d.ts.map