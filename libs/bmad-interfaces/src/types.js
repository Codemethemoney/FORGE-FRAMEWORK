"use strict";
/**
 * @module @forge/bmad-interfaces/types
 * @fileoverview Core type definitions for B-Mad system
 * @description Shared types used across B-Mad components
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaskStatus = exports.MetricType = exports.BMadEventType = void 0;
/**
 * B-Mad event types for event-driven communication
 */
var BMadEventType;
(function (BMadEventType) {
    BMadEventType["TASK_CREATED"] = "task.created";
    BMadEventType["TASK_UPDATED"] = "task.updated";
    BMadEventType["TASK_DECOMPOSED"] = "task.decomposed";
    BMadEventType["TASK_MAPPED"] = "task.mapped";
    BMadEventType["TASK_VALIDATED"] = "task.validated";
    BMadEventType["TASK_EXECUTING"] = "task.executing";
    BMadEventType["TASK_COMPLETED"] = "task.completed";
    BMadEventType["TASK_FAILED"] = "task.failed";
    BMadEventType["TASK_CANCELLED"] = "task.cancelled";
    BMadEventType["CHECKPOINT_REACHED"] = "checkpoint.reached";
    BMadEventType["DEPENDENCY_RESOLVED"] = "dependency.resolved";
    BMadEventType["CYCLE_DETECTED"] = "cycle.detected";
    BMadEventType["PERFORMANCE_DEGRADED"] = "performance.degraded";
    BMadEventType["ERROR_OCCURRED"] = "error.occurred";
    BMadEventType["WARNING_RAISED"] = "warning.raised";
})(BMadEventType || (exports.BMadEventType = BMadEventType = {}));
/**
 * Metric types for performance monitoring
 */
var MetricType;
(function (MetricType) {
    MetricType["COUNTER"] = "counter";
    MetricType["GAUGE"] = "gauge";
    MetricType["HISTOGRAM"] = "histogram";
    MetricType["TIMER"] = "timer";
})(MetricType || (exports.MetricType = MetricType = {}));
/**
 * Task status for B-Mad operations
 */
var TaskStatus;
(function (TaskStatus) {
    TaskStatus["PENDING"] = "pending";
    TaskStatus["DECOMPOSING"] = "decomposing";
    TaskStatus["MAPPED"] = "mapped";
    TaskStatus["VALIDATING"] = "validating";
    TaskStatus["EXECUTING"] = "executing";
    TaskStatus["ASSEMBLING"] = "assembling";
    TaskStatus["DELIVERED"] = "delivered";
    TaskStatus["FAILED"] = "failed";
    TaskStatus["CANCELLED"] = "cancelled";
})(TaskStatus || (exports.TaskStatus = TaskStatus = {}));
//# sourceMappingURL=types.js.map