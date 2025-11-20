/**
 * @fileoverview Error classes for the Agent Orchestrator system
 * @module @forge/agent-orchestrator/errors
 * @version 1.0.0
 * @license MIT
 */
/**
 * Base error for all orchestrator errors
 */
export class OrchestratorError extends Error {
    code;
    timestamp;
    context;
    recoverable;
    suggestions;
    constructor(message, code, recoverable = false, context, suggestions) {
        super(message);
        this.name = 'OrchestratorError';
        this.code = code;
        this.timestamp = Date.now();
        this.recoverable = recoverable;
        this.context = context;
        this.suggestions = suggestions;
        Object.setPrototypeOf(this, OrchestratorError.prototype);
    }
    toJSON() {
        return {
            name: this.name,
            message: this.message,
            code: this.code,
            timestamp: this.timestamp,
            recoverable: this.recoverable,
            context: this.context,
            suggestions: this.suggestions,
            stack: this.stack,
        };
    }
}
/**
 * Task decomposition error
 */
export class DecompositionError extends OrchestratorError {
    constructor(message, context, suggestions) {
        super(message, 'DECOMPOSITION_ERROR', false, context, suggestions);
        this.name = 'DecompositionError';
        Object.setPrototypeOf(this, DecompositionError.prototype);
    }
}
/**
 * Circular dependency error
 */
export class CircularDependencyError extends DecompositionError {
    cycle;
    constructor(cycle, context) {
        const cycleStr = cycle.join(' -> ');
        super(`Circular dependency detected: ${cycleStr}`, context, [
            'Review task dependencies',
            'Break the circular reference',
            'Consider restructuring the task hierarchy',
        ]);
        this.name = 'CircularDependencyError';
        this.cycle = cycle;
        Object.setPrototypeOf(this, CircularDependencyError.prototype);
    }
}
/**
 * Task complexity error
 */
export class TaskComplexityError extends DecompositionError {
    complexity;
    threshold;
    constructor(complexity, threshold, taskId) {
        super(`Task ${taskId} complexity (${complexity}) exceeds threshold (${threshold})`, { taskId, complexity, threshold }, [
            'Further decompose the task',
            'Simplify task requirements',
            'Increase complexity threshold',
        ]);
        this.name = 'TaskComplexityError';
        this.complexity = complexity;
        this.threshold = threshold;
        Object.setPrototypeOf(this, TaskComplexityError.prototype);
    }
}
/**
 * Planning error
 */
export class PlanningError extends OrchestratorError {
    constructor(message, context, suggestions) {
        super(message, 'PLANNING_ERROR', true, context, suggestions);
        this.name = 'PlanningError';
        Object.setPrototypeOf(this, PlanningError.prototype);
    }
}
/**
 * Infeasible plan error
 */
export class InfeasiblePlanError extends PlanningError {
    constraints;
    violations;
    constructor(constraints, violations) {
        super(`Plan is infeasible due to constraint violations`, { constraints, violations }, [
            'Relax constraints',
            'Extend deadlines',
            'Increase resource allocation',
            'Reduce task scope',
        ]);
        this.name = 'InfeasiblePlanError';
        this.constraints = constraints;
        this.violations = violations;
        Object.setPrototypeOf(this, InfeasiblePlanError.prototype);
    }
}
/**
 * Optimization timeout error
 */
export class OptimizationTimeoutError extends PlanningError {
    timeLimit;
    iterations;
    constructor(timeLimit, iterations) {
        super(`Plan optimization timed out after ${timeLimit}ms and ${iterations} iterations`, { timeLimit, iterations }, [
            'Increase time limit',
            'Reduce optimization complexity',
            'Use simpler algorithm',
            'Accept suboptimal solution',
        ]);
        this.name = 'OptimizationTimeoutError';
        this.timeLimit = timeLimit;
        this.iterations = iterations;
        Object.setPrototypeOf(this, OptimizationTimeoutError.prototype);
    }
}
/**
 * Resource allocation error
 */
export class AllocationError extends OrchestratorError {
    constructor(message, context, suggestions) {
        super(message, 'ALLOCATION_ERROR', true, context, suggestions);
        this.name = 'AllocationError';
        Object.setPrototypeOf(this, AllocationError.prototype);
    }
}
/**
 * Insufficient resources error
 */
export class InsufficientResourcesError extends AllocationError {
    requested;
    available;
    constructor(requested, available) {
        const shortages = Object.entries(requested)
            .filter(([key, value]) => (available[key] || 0) < value)
            .map(([key, value]) => `${key}: ${value} requested, ${available[key] || 0} available`);
        super(`Insufficient resources: ${shortages.join(', ')}`, { requested, available }, [
            'Wait for resources to become available',
            'Request fewer resources',
            'Use resource preemption',
            'Scale up resource pools',
        ]);
        this.name = 'InsufficientResourcesError';
        this.requested = requested;
        this.available = available;
        Object.setPrototypeOf(this, InsufficientResourcesError.prototype);
    }
}
/**
 * Resource contention error
 */
export class ResourceContentionError extends AllocationError {
    resource;
    contenders;
    constructor(resource, contenders) {
        super(`Resource contention on ${resource} between tasks: ${contenders.join(', ')}`, { resource, contenders }, [
            'Use resource scheduling',
            'Implement priority-based allocation',
            'Enable resource sharing',
            'Stagger task execution',
        ]);
        this.name = 'ResourceContentionError';
        this.resource = resource;
        this.contenders = contenders;
        Object.setPrototypeOf(this, ResourceContentionError.prototype);
    }
}
/**
 * Agent coordination error
 */
export class CoordinationError extends OrchestratorError {
    constructor(message, context, suggestions) {
        super(message, 'COORDINATION_ERROR', true, context, suggestions);
        this.name = 'CoordinationError';
        Object.setPrototypeOf(this, CoordinationError.prototype);
    }
}
/**
 * Agent timeout error
 */
export class AgentTimeoutError extends CoordinationError {
    agentId;
    timeout;
    constructor(agentId, timeout) {
        super(`Agent ${agentId} did not respond within ${timeout}ms`, { agentId, timeout }, [
            'Increase timeout duration',
            'Check agent health',
            'Retry with backoff',
            'Use fallback agent',
        ]);
        this.name = 'AgentTimeoutError';
        this.agentId = agentId;
        this.timeout = timeout;
        Object.setPrototypeOf(this, AgentTimeoutError.prototype);
    }
}
/**
 * Agent communication error
 */
export class AgentCommunicationError extends CoordinationError {
    sourceAgent;
    targetAgent;
    protocol;
    constructor(sourceAgent, targetAgent, protocol, message) {
        super(`Communication failed between ${sourceAgent} and ${targetAgent} using ${protocol}: ${message}`, { sourceAgent, targetAgent, protocol }, [
            'Check network connectivity',
            'Verify protocol compatibility',
            'Use alternative communication channel',
            'Enable message retry',
        ]);
        this.name = 'AgentCommunicationError';
        this.sourceAgent = sourceAgent;
        this.targetAgent = targetAgent;
        this.protocol = protocol;
        Object.setPrototypeOf(this, AgentCommunicationError.prototype);
    }
}
/**
 * Consensus failure error
 */
export class ConsensusFailureError extends CoordinationError {
    participants;
    requiredQuorum;
    actualVotes;
    constructor(participants, requiredQuorum, actualVotes) {
        super(`Failed to reach consensus: ${actualVotes}/${requiredQuorum} votes`, { participants, requiredQuorum, actualVotes }, [
            'Retry consensus round',
            'Reduce quorum requirement',
            'Use fallback decision maker',
            'Implement timeout-based resolution',
        ]);
        this.name = 'ConsensusFailureError';
        this.participants = participants;
        this.requiredQuorum = requiredQuorum;
        this.actualVotes = actualVotes;
        Object.setPrototypeOf(this, ConsensusFailureError.prototype);
    }
}
/**
 * Monitoring error
 */
export class MonitoringError extends OrchestratorError {
    constructor(message, context, suggestions) {
        super(message, 'MONITORING_ERROR', true, context, suggestions);
        this.name = 'MonitoringError';
        Object.setPrototypeOf(this, MonitoringError.prototype);
    }
}
/**
 * Metric collection error
 */
export class MetricCollectionError extends MonitoringError {
    metric;
    source;
    constructor(metric, source, reason) {
        super(`Failed to collect metric ${metric} from ${source}: ${reason}`, { metric, source }, [
            'Check metric source availability',
            'Verify collection permissions',
            'Use cached values',
            'Enable metric buffering',
        ]);
        this.name = 'MetricCollectionError';
        this.metric = metric;
        this.source = source;
        Object.setPrototypeOf(this, MetricCollectionError.prototype);
    }
}
/**
 * Alert delivery error
 */
export class AlertDeliveryError extends MonitoringError {
    alertId;
    channel;
    constructor(alertId, channel, reason) {
        super(`Failed to deliver alert ${alertId} via ${channel}: ${reason}`, { alertId, channel }, [
            'Use alternative channel',
            'Queue alert for retry',
            'Check channel configuration',
            'Enable alert buffering',
        ]);
        this.name = 'AlertDeliveryError';
        this.alertId = alertId;
        this.channel = channel;
        Object.setPrototypeOf(this, AlertDeliveryError.prototype);
    }
}
/**
 * Recovery error
 */
export class RecoveryError extends OrchestratorError {
    constructor(message, context, suggestions) {
        super(message, 'RECOVERY_ERROR', false, context, suggestions);
        this.name = 'RecoveryError';
        Object.setPrototypeOf(this, RecoveryError.prototype);
    }
}
/**
 * Checkpoint error
 */
export class CheckpointError extends RecoveryError {
    checkpointId;
    operation;
    constructor(operation, reason, checkpointId) {
        super(`Checkpoint ${operation} failed: ${reason}`, { checkpointId, operation }, [
            'Verify checkpoint storage',
            'Check checkpoint integrity',
            'Use alternative checkpoint',
            'Recreate checkpoint',
        ]);
        this.name = 'CheckpointError';
        this.checkpointId = checkpointId;
        this.operation = operation;
        Object.setPrototypeOf(this, CheckpointError.prototype);
    }
}
/**
 * Rollback error
 */
export class RollbackError extends RecoveryError {
    taskId;
    targetState;
    constructor(taskId, targetState, reason) {
        super(`Failed to rollback task ${taskId} to state ${targetState}: ${reason}`, { taskId, targetState }, [
            'Try partial rollback',
            'Use compensation actions',
            'Accept current state',
            'Manual intervention required',
        ]);
        this.name = 'RollbackError';
        this.taskId = taskId;
        this.targetState = targetState;
        Object.setPrototypeOf(this, RollbackError.prototype);
    }
}
/**
 * Compensation error
 */
export class CompensationError extends RecoveryError {
    action;
    target;
    constructor(action, target, reason) {
        super(`Compensation action ${action} failed on ${target}: ${reason}`, { action, target }, [
            'Retry compensation',
            'Use alternative compensation',
            'Accept partial compensation',
            'Manual compensation required',
        ]);
        this.name = 'CompensationError';
        this.action = action;
        this.target = target;
        Object.setPrototypeOf(this, CompensationError.prototype);
    }
}
/**
 * Circuit breaker error
 */
export class CircuitBreakerError extends RecoveryError {
    circuitName;
    state;
    constructor(circuitName, state) {
        super(`Circuit breaker ${circuitName} is ${state}`, { circuitName, state }, [
            'Wait for circuit reset',
            'Use fallback service',
            'Check downstream health',
            'Manually reset circuit',
        ]);
        this.name = 'CircuitBreakerError';
        this.circuitName = circuitName;
        this.state = state;
        Object.setPrototypeOf(this, CircuitBreakerError.prototype);
    }
}
/**
 * Validation error
 */
export class ValidationError extends OrchestratorError {
    field;
    value;
    constraints;
    constructor(message, field, value, constraints) {
        super(message, 'VALIDATION_ERROR', false, { field, value, constraints }, [
            'Check input format',
            'Verify constraints',
            'Use default values',
            'Validate against schema',
        ]);
        this.name = 'ValidationError';
        this.field = field;
        this.value = value;
        this.constraints = constraints;
        Object.setPrototypeOf(this, ValidationError.prototype);
    }
}
/**
 * Configuration error
 */
export class ConfigurationError extends OrchestratorError {
    configKey;
    configValue;
    constructor(configKey, message, configValue) {
        super(`Configuration error for ${configKey}: ${message}`, { configKey, configValue }, [
            'Check configuration file',
            'Use default configuration',
            'Validate configuration schema',
            'Review configuration documentation',
        ]);
        this.name = 'ConfigurationError';
        this.configKey = configKey;
        this.configValue = configValue;
        Object.setPrototypeOf(this, ConfigurationError.prototype);
    }
}
/**
 * State error
 */
export class StateError extends OrchestratorError {
    currentState;
    expectedState;
    transition;
    constructor(currentState, expectedState, transition) {
        const message = transition
            ? `Invalid state transition ${transition} from ${currentState} (expected ${expectedState})`
            : `Invalid state: ${currentState} (expected ${expectedState})`;
        super(message, 'STATE_ERROR', false, { currentState, expectedState, transition }, [
            'Reset to valid state',
            'Force state transition',
            'Verify state machine',
            'Check transition conditions',
        ]);
        this.name = 'StateError';
        this.currentState = currentState;
        this.expectedState = expectedState;
        this.transition = transition;
        Object.setPrototypeOf(this, StateError.prototype);
    }
}
/**
 * Timeout error
 */
export class TimeoutError extends OrchestratorError {
    operation;
    timeout;
    constructor(operation, timeout) {
        super(`Operation ${operation} timed out after ${timeout}ms`, 'TIMEOUT_ERROR', true, { operation, timeout }, [
            'Increase timeout duration',
            'Optimize operation performance',
            'Use asynchronous processing',
            'Implement partial results',
        ]);
        this.name = 'TimeoutError';
        this.operation = operation;
        this.timeout = timeout;
        Object.setPrototypeOf(this, TimeoutError.prototype);
    }
}
/**
 * Concurrency error
 */
export class ConcurrencyError extends OrchestratorError {
    resource;
    conflicts;
    constructor(resource, conflicts) {
        super(`Concurrency conflict on ${resource}: ${conflicts.join(', ')}`, 'CONCURRENCY_ERROR', true, { resource, conflicts }, [
            'Use locking mechanism',
            'Implement optimistic concurrency',
            'Serialize access',
            'Use versioning',
        ]);
        this.name = 'ConcurrencyError';
        this.resource = resource;
        this.conflicts = conflicts;
        Object.setPrototypeOf(this, ConcurrencyError.prototype);
    }
}
/**
 * Error aggregator for multiple errors
 */
export class AggregateError extends OrchestratorError {
    errors;
    constructor(errors, message) {
        const errorMessage = message || `Multiple errors occurred: ${errors.length} errors`;
        const allRecoverable = errors.every(e => e.recoverable);
        const context = {
            errorCount: errors.length,
            errorTypes: [...new Set(errors.map(e => e.name))],
            errorCodes: errors.map(e => e.code),
        };
        super(errorMessage, 'AGGREGATE_ERROR', allRecoverable, context);
        this.name = 'AggregateError';
        this.errors = errors;
        Object.setPrototypeOf(this, AggregateError.prototype);
    }
    getErrorsByType(errorType) {
        return this.errors.filter(e => e instanceof errorType);
    }
    hasErrorType(errorType) {
        return this.errors.some(e => e instanceof errorType);
    }
}
//# sourceMappingURL=index.js.map