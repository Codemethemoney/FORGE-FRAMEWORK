/**
 * B-Mad (Break-down, Map, Assemble, Deliver) Core Types
 * @module bmad-core/types
 * @description Core type definitions for the B-Mad task decomposition system
 */
import { USAContract } from '@forge/usa-contracts';
/**
 * Task complexity levels for decomposition decision making
 */
export declare enum ComplexityLevel {
    TRIVIAL = 0,// < 10 lines, single operation
    SIMPLE = 1,// < 50 lines, few operations
    MODERATE = 2,// < 200 lines, multiple components
    COMPLEX = 3,// < 1000 lines, system integration
    VERY_COMPLEX = 4
}
/**
 * Types of tasks in the B-Mad system
 */
export declare enum TaskType {
    ATOMIC = "atomic",// Cannot be decomposed further
    COMPOSITE = "composite",// Contains subtasks
    PARALLEL = "parallel",// Can be executed concurrently
    SEQUENTIAL = "sequential",// Must be executed in order
    CONDITIONAL = "conditional",// Execution depends on conditions
    ITERATIVE = "iterative"
}
/**
 * Task lifecycle states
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
/**
 * Validation checkpoint result
 */
export interface ValidationCheckpoint {
    id: string;
    timestamp: number;
    validator: string;
    passed: boolean;
    confidence: number;
    errors: ValidationError[];
    warnings: ValidationWarning[];
    metrics: ValidationMetrics;
}
/**
 * Validation error details
 */
export interface ValidationError {
    code: string;
    message: string;
    severity: 'critical' | 'high' | 'medium' | 'low';
    path?: string;
    suggestion?: string;
}
/**
 * Validation warning details
 */
export interface ValidationWarning {
    code: string;
    message: string;
    path?: string;
    impact?: string;
}
/**
 * Validation metrics
 */
export interface ValidationMetrics {
    coveragePercent: number;
    complexityScore: number;
    performanceScore: number;
    securityScore: number;
    maintainabilityScore: number;
}
/**
 * B-Mad task metadata
 */
export interface BMadMetadata {
    createdAt: number;
    updatedAt: number;
    createdBy: string;
    version: string;
    tags: string[];
    priority: number;
    estimatedDuration: number;
    actualDuration?: number;
    resourceRequirements: ResourceRequirements;
    performanceMetrics?: PerformanceMetrics;
}
/**
 * Resource requirements for task execution
 */
export interface ResourceRequirements {
    cpu: number;
    memory: number;
    disk: number;
    network: number;
    gpu?: number;
}
/**
 * Performance metrics collection
 */
export interface PerformanceMetrics {
    startTime: number;
    endTime?: number;
    cpuUsage: number[];
    memoryUsage: number[];
    ioOperations: number;
    networkCalls: number;
    cacheHits: number;
    cacheMisses: number;
    errorCount: number;
}
/**
 * Core B-Mad task interface
 */
export interface BMadTask {
    id: string;
    parentId?: string;
    level: number;
    type: TaskType;
    complexity: ComplexityLevel;
    dependencies: string[];
    children: BMadTask[];
    contract?: USAContract;
    validation?: ValidationCheckpoint;
    metadata: BMadMetadata;
    status: TaskStatus;
    confidence: number;
    name: string;
    description: string;
    input?: any;
    expectedOutput?: any;
    constraints?: TaskConstraints;
    executionContext?: ExecutionContext;
    result?: TaskResult;
}
/**
 * Task constraints
 */
export interface TaskConstraints {
    maxExecutionTime: number;
    maxRetries: number;
    requiredConfidence: number;
    allowPartialCompletion: boolean;
    strictDependencies: boolean;
}
/**
 * Execution context for tasks
 */
export interface ExecutionContext {
    environment: 'development' | 'staging' | 'production';
    variables: Map<string, any>;
    secrets: Map<string, string>;
    feature_flags: Map<string, boolean>;
    trace_id: string;
}
/**
 * Task execution result
 */
export interface TaskResult {
    success: boolean;
    output?: any;
    errors?: Error[];
    warnings?: string[];
    artifacts?: TaskArtifact[];
    metrics: PerformanceMetrics;
}
/**
 * Task artifact produced during execution
 */
export interface TaskArtifact {
    id: string;
    type: 'code' | 'data' | 'config' | 'document' | 'test';
    name: string;
    path: string;
    size: number;
    hash: string;
    metadata?: Record<string, any>;
}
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
 * Recursion control configuration
 */
export interface RecursionConfig {
    maxDepth: number;
    maxBreadth: number;
    timeoutMs: number;
    memoryLimitMB: number;
    allowInfiniteRecursion: boolean;
}
/**
 * Graph node for dependency tracking
 */
export interface DependencyNode {
    taskId: string;
    dependencies: Set<string>;
    dependents: Set<string>;
    weight: number;
    criticalPath: boolean;
}
/**
 * Circular dependency detection result
 */
export interface CircularDependencyResult {
    hasCircularDependency: boolean;
    cycles: string[][];
    affectedTasks: Set<string>;
    suggestion?: string;
}
//# sourceMappingURL=bmad.types.d.ts.map