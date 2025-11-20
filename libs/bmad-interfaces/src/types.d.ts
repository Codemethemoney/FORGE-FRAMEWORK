/**
 * @module @forge/bmad-interfaces/types
 * @fileoverview Core type definitions for B-Mad system
 * @description Shared types used across B-Mad components
 */
/**
 * B-Mad event types for event-driven communication
 */
export declare enum BMadEventType {
    TASK_CREATED = "task.created",
    TASK_UPDATED = "task.updated",
    TASK_DECOMPOSED = "task.decomposed",
    TASK_MAPPED = "task.mapped",
    TASK_VALIDATED = "task.validated",
    TASK_EXECUTING = "task.executing",
    TASK_COMPLETED = "task.completed",
    TASK_FAILED = "task.failed",
    TASK_CANCELLED = "task.cancelled",
    CHECKPOINT_REACHED = "checkpoint.reached",
    DEPENDENCY_RESOLVED = "dependency.resolved",
    CYCLE_DETECTED = "cycle.detected",
    PERFORMANCE_DEGRADED = "performance.degraded",
    ERROR_OCCURRED = "error.occurred",
    WARNING_RAISED = "warning.raised"
}
/**
 * B-Mad event payload
 */
export interface BMadEvent<T = any> {
    id: string;
    type: BMadEventType;
    timestamp: number;
    source: string;
    taskId?: string;
    payload: T;
    metadata?: Record<string, any>;
}
/**
 * Metric types for performance monitoring
 */
export declare enum MetricType {
    COUNTER = "counter",
    GAUGE = "gauge",
    HISTOGRAM = "histogram",
    TIMER = "timer"
}
/**
 * Performance metric data
 */
export interface PerformanceMetric {
    name: string;
    value: number;
    type: MetricType;
    timestamp: number;
    tags?: Record<string, string>;
}
/**
 * Task status for B-Mad operations
 */
export declare enum TaskStatus {
    PENDING = "pending",
    DECOMPOSING = "decomposing",
    MAPPED = "mapped",
    VALIDATING = "validating",
    EXECUTING = "executing",
    ASSEMBLING = "assembling",
    DELIVERED = "delivered",
    FAILED = "failed",
    CANCELLED = "cancelled"
}
//# sourceMappingURL=types.d.ts.map