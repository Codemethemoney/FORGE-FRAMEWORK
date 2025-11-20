"use strict";
/**
 * @fileoverview Task Management System Type Definitions
 * @module @forge/agent-tasks/types
 * @version 1.0.0
 *
 * Comprehensive type system for task orchestration, execution, and monitoring.
 * Provides strong typing for all task-related operations with full TypeScript support.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaskEventType = exports.TaskType = exports.TaskStatus = exports.TaskPriority = void 0;
exports.isTask = isTask;
exports.isTaskResult = isTaskResult;
exports.isTaskError = isTaskError;
/**
 * Task priority levels for queue management
 */
var TaskPriority;
(function (TaskPriority) {
    TaskPriority[TaskPriority["CRITICAL"] = 0] = "CRITICAL";
    TaskPriority[TaskPriority["HIGH"] = 1] = "HIGH";
    TaskPriority[TaskPriority["NORMAL"] = 2] = "NORMAL";
    TaskPriority[TaskPriority["LOW"] = 3] = "LOW";
    TaskPriority[TaskPriority["DEFERRED"] = 4] = "DEFERRED"; // Can be deferred until resources available
})(TaskPriority || (exports.TaskPriority = TaskPriority = {}));
/**
 * Task execution status
 */
var TaskStatus;
(function (TaskStatus) {
    TaskStatus["CREATED"] = "created";
    TaskStatus["QUEUED"] = "queued";
    TaskStatus["SCHEDULED"] = "scheduled";
    TaskStatus["RUNNING"] = "running";
    TaskStatus["PAUSED"] = "paused";
    TaskStatus["COMPLETED"] = "completed";
    TaskStatus["FAILED"] = "failed";
    TaskStatus["CANCELLED"] = "cancelled";
    TaskStatus["RETRYING"] = "retrying"; // Retrying after failure
})(TaskStatus || (exports.TaskStatus = TaskStatus = {}));
/**
 * Task types for different execution patterns
 */
var TaskType;
(function (TaskType) {
    TaskType["SEQUENTIAL"] = "sequential";
    TaskType["PARALLEL"] = "parallel";
    TaskType["BATCH"] = "batch";
    TaskType["PIPELINE"] = "pipeline";
    TaskType["RECURSIVE"] = "recursive";
    TaskType["COMPOSITE"] = "composite"; // Composite of multiple tasks
})(TaskType || (exports.TaskType = TaskType = {}));
// ============================================================================
// Event Types
// ============================================================================
/**
 * Task event types
 */
var TaskEventType;
(function (TaskEventType) {
    TaskEventType["CREATED"] = "task:created";
    TaskEventType["QUEUED"] = "task:queued";
    TaskEventType["SCHEDULED"] = "task:scheduled";
    TaskEventType["STARTED"] = "task:started";
    TaskEventType["PROGRESS"] = "task:progress";
    TaskEventType["PAUSED"] = "task:paused";
    TaskEventType["RESUMED"] = "task:resumed";
    TaskEventType["COMPLETED"] = "task:completed";
    TaskEventType["FAILED"] = "task:failed";
    TaskEventType["CANCELLED"] = "task:cancelled";
    TaskEventType["RETRYING"] = "task:retrying";
    TaskEventType["TIMEOUT"] = "task:timeout";
})(TaskEventType || (exports.TaskEventType = TaskEventType = {}));
// Export type guards
function isTask(obj) {
    return obj &&
        typeof obj === 'object' &&
        'metadata' in obj &&
        'context' in obj &&
        'options' in obj;
}
function isTaskResult(obj) {
    return obj &&
        typeof obj === 'object' &&
        'taskId' in obj &&
        'status' in obj;
}
function isTaskError(obj) {
    return obj &&
        typeof obj === 'object' &&
        'code' in obj &&
        'message' in obj;
}
//# sourceMappingURL=index.js.map