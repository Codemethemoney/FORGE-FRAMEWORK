/**
 * @fileoverview Task decomposition specific types
 * @module @forge/agent-orchestrator/types/decomposition
 * @version 1.0.0
 * @license MIT
 */
import type { Task } from '@forge/agent-tasks';
import type { AgentType } from '@forge/agent-core';
/**
 * B-Mad decomposition configuration
 */
export interface BMadConfig {
    /** Enable Break phase */
    enableBreak: boolean;
    /** Enable Make phase */
    enableMake: boolean;
    /** Enable Assemble phase */
    enableAssemble: boolean;
    /** Enable Deliver phase */
    enableDeliver: boolean;
    /** Maximum decomposition depth */
    maxDepth: number;
    /** Minimum task size for decomposition */
    minTaskSize: number;
    /** Parallel execution threshold */
    parallelThreshold: number;
    /** Optimization passes */
    optimizationPasses: number;
}
/**
 * B-Mad phases
 */
export declare enum BMadPhase {
    BREAK = "break",
    MAKE = "make",
    ASSEMBLE = "assemble",
    DELIVER = "deliver"
}
/**
 * B-Mad decomposition result
 */
export interface BMadDecomposition {
    /** Original task */
    originalTask: Task;
    /** Break phase result */
    breakResult: BreakResult;
    /** Make phase result */
    makeResult: MakeResult;
    /** Assemble phase result */
    assembleResult: AssembleResult;
    /** Deliver phase result */
    deliverResult: DeliverResult;
    /** Total subtasks created */
    totalSubtasks: number;
    /** Estimated completion time */
    estimatedTime: number;
    /** Decomposition score */
    score: number;
}
/**
 * Break phase result
 */
export interface BreakResult {
    /** Component tasks identified */
    components: ComponentTask[];
    /** Dependencies identified */
    dependencies: DependencyGraph;
    /** Complexity analysis */
    complexity: ComplexityAnalysis;
    /** Break strategy used */
    strategy: string;
    /** Phase duration */
    duration: number;
}
/**
 * Component task from break phase
 */
export interface ComponentTask {
    /** Component ID */
    id: string;
    /** Component name */
    name: string;
    /** Component type */
    type: ComponentType;
    /** Required inputs */
    inputs: InputSpec[];
    /** Expected outputs */
    outputs: OutputSpec[];
    /** Estimated complexity */
    complexity: number;
    /** Can be parallelized */
    parallelizable: boolean;
    /** Dependencies on other components */
    dependencies: string[];
    /** Required agent type */
    requiredAgent: AgentType;
}
/**
 * Component types
 */
export declare enum ComponentType {
    DATA_PROCESSING = "data-processing",
    COMPUTATION = "computation",
    IO_OPERATION = "io-operation",
    VALIDATION = "validation",
    TRANSFORMATION = "transformation",
    AGGREGATION = "aggregation",
    COORDINATION = "coordination"
}
/**
 * Input specification
 */
export interface InputSpec {
    /** Input name */
    name: string;
    /** Input type */
    type: string;
    /** Is required */
    required: boolean;
    /** Validation schema */
    schema?: object;
    /** Source component */
    source?: string;
}
/**
 * Output specification
 */
export interface OutputSpec {
    /** Output name */
    name: string;
    /** Output type */
    type: string;
    /** Validation schema */
    schema?: object;
    /** Target components */
    targets?: string[];
}
/**
 * Make phase result
 */
export interface MakeResult {
    /** Executable tasks created */
    tasks: ExecutableTask[];
    /** Execution order */
    executionOrder: ExecutionOrder;
    /** Resource requirements */
    resourceRequirements: ResourceEstimate[];
    /** Make strategy used */
    strategy: string;
    /** Phase duration */
    duration: number;
}
/**
 * Executable task from make phase
 */
export interface ExecutableTask {
    /** Task ID */
    id: string;
    /** Component ID */
    componentId: string;
    /** Execution instructions */
    instructions: ExecutionInstructions;
    /** Resource allocation */
    resources: ResourceAllocation;
    /** Timeout in ms */
    timeout: number;
    /** Retry policy */
    retryPolicy: RetryPolicy;
    /** Success criteria */
    successCriteria: SuccessCriteria;
}
/**
 * Execution instructions
 */
export interface ExecutionInstructions {
    /** Agent type required */
    agentType: AgentType;
    /** Execution command */
    command: string;
    /** Command parameters */
    parameters: Record<string, any>;
    /** Environment variables */
    environment?: Record<string, string>;
    /** Working directory */
    workingDirectory?: string;
}
/**
 * Resource allocation for task
 */
export interface ResourceAllocation {
    /** CPU allocation */
    cpu: number;
    /** Memory allocation in MB */
    memory: number;
    /** Disk allocation in MB */
    disk?: number;
    /** Network bandwidth in Mbps */
    network?: number;
    /** GPU allocation */
    gpu?: number;
}
/**
 * Retry policy
 */
export interface RetryPolicy {
    /** Maximum attempts */
    maxAttempts: number;
    /** Backoff strategy */
    backoffStrategy: BackoffStrategy;
    /** Initial delay in ms */
    initialDelay: number;
    /** Maximum delay in ms */
    maxDelay: number;
    /** Retry on specific errors */
    retryableErrors?: string[];
}
/**
 * Backoff strategies
 */
export declare enum BackoffStrategy {
    LINEAR = "linear",
    EXPONENTIAL = "exponential",
    FIBONACCI = "fibonacci",
    CONSTANT = "constant"
}
/**
 * Success criteria
 */
export interface SuccessCriteria {
    /** Expected output validation */
    outputValidation?: object;
    /** Performance thresholds */
    performanceThresholds?: PerformanceThreshold[];
    /** Custom validators */
    customValidators?: string[];
}
/**
 * Performance threshold
 */
export interface PerformanceThreshold {
    /** Metric name */
    metric: string;
    /** Threshold value */
    value: number;
    /** Comparison operator */
    operator: 'gt' | 'lt' | 'gte' | 'lte' | 'eq';
}
/**
 * Assemble phase result
 */
export interface AssembleResult {
    /** Assembly plan */
    assemblyPlan: AssemblyPlan;
    /** Integration points */
    integrationPoints: IntegrationPoint[];
    /** Validation steps */
    validationSteps: ValidationStep[];
    /** Assembly strategy used */
    strategy: string;
    /** Phase duration */
    duration: number;
}
/**
 * Assembly plan
 */
export interface AssemblyPlan {
    /** Assembly stages */
    stages: AssemblyStage[];
    /** Data flow between stages */
    dataFlow: DataFlowSpec[];
    /** Synchronization points */
    syncPoints: SyncPoint[];
    /** Assembly timeout */
    timeout: number;
}
/**
 * Assembly stage
 */
export interface AssemblyStage {
    /** Stage ID */
    id: string;
    /** Stage name */
    name: string;
    /** Tasks to complete */
    tasks: string[];
    /** Integration required */
    integration: boolean;
    /** Validation required */
    validation: boolean;
    /** Stage dependencies */
    dependencies: string[];
}
/**
 * Data flow specification
 */
export interface DataFlowSpec {
    /** Source task/stage */
    source: string;
    /** Target task/stage */
    target: string;
    /** Data transformation */
    transformation?: DataTransformation;
    /** Flow type */
    type: DataFlowType;
}
/**
 * Data flow types
 */
export declare enum DataFlowType {
    STREAM = "stream",
    BATCH = "batch",
    DIRECT = "direct",
    BUFFERED = "buffered"
}
/**
 * Data transformation
 */
export interface DataTransformation {
    /** Transformation type */
    type: string;
    /** Transformation function */
    function: string;
    /** Transformation parameters */
    parameters?: Record<string, any>;
}
/**
 * Integration point
 */
export interface IntegrationPoint {
    /** Point ID */
    id: string;
    /** Source components */
    sources: string[];
    /** Target component */
    target: string;
    /** Integration type */
    type: IntegrationType;
    /** Integration configuration */
    config: Record<string, any>;
}
/**
 * Integration types
 */
export declare enum IntegrationType {
    MERGE = "merge",
    JOIN = "join",
    AGGREGATE = "aggregate",
    TRANSFORM = "transform",
    FILTER = "filter"
}
/**
 * Validation step
 */
export interface ValidationStep {
    /** Step ID */
    id: string;
    /** Step name */
    name: string;
    /** Validation type */
    type: ValidationType;
    /** Target component/data */
    target: string;
    /** Validation rules */
    rules: ValidationRule[];
    /** Is critical */
    critical: boolean;
}
/**
 * Validation types
 */
export declare enum ValidationType {
    SCHEMA = "schema",
    BUSINESS_LOGIC = "business-logic",
    PERFORMANCE = "performance",
    SECURITY = "security",
    INTEGRITY = "integrity"
}
/**
 * Validation rule
 */
export interface ValidationRule {
    /** Rule name */
    name: string;
    /** Rule expression */
    expression: string;
    /** Error message */
    errorMessage: string;
    /** Severity */
    severity: 'error' | 'warning' | 'info';
}
/**
 * Synchronization point
 */
export interface SyncPoint {
    /** Sync ID */
    id: string;
    /** Tasks to synchronize */
    tasks: string[];
    /** Sync type */
    type: SyncType;
    /** Timeout for sync */
    timeout: number;
}
/**
 * Synchronization types
 */
export declare enum SyncType {
    BARRIER = "barrier",
    RENDEZVOUS = "rendezvous",
    MILESTONE = "milestone",
    CHECKPOINT = "checkpoint"
}
/**
 * Deliver phase result
 */
export interface DeliverResult {
    /** Delivery plan */
    deliveryPlan: DeliveryPlan;
    /** Output specifications */
    outputs: OutputSpecification[];
    /** Quality checks */
    qualityChecks: QualityCheck[];
    /** Delivery strategy used */
    strategy: string;
    /** Phase duration */
    duration: number;
}
/**
 * Delivery plan
 */
export interface DeliveryPlan {
    /** Delivery method */
    method: DeliveryMethod;
    /** Target destination */
    destination: string;
    /** Delivery schedule */
    schedule: DeliverySchedule;
    /** Rollback plan */
    rollbackPlan?: RollbackPlan;
}
/**
 * Delivery methods
 */
export declare enum DeliveryMethod {
    DIRECT = "direct",
    STAGED = "staged",
    INCREMENTAL = "incremental",
    BLUE_GREEN = "blue-green",
    CANARY = "canary"
}
/**
 * Delivery schedule
 */
export interface DeliverySchedule {
    /** Scheduled time */
    scheduledTime?: number;
    /** Delivery window */
    window?: TimeWindow;
    /** Delivery phases */
    phases?: DeliveryPhase[];
}
/**
 * Time window
 */
export interface TimeWindow {
    /** Start time */
    start: number;
    /** End time */
    end: number;
}
/**
 * Delivery phase
 */
export interface DeliveryPhase {
    /** Phase name */
    name: string;
    /** Phase percentage */
    percentage: number;
    /** Phase duration */
    duration: number;
    /** Validation required */
    validation: boolean;
}
/**
 * Output specification
 */
export interface OutputSpecification {
    /** Output name */
    name: string;
    /** Output format */
    format: string;
    /** Output location */
    location: string;
    /** Output validation */
    validation?: object;
    /** Output metadata */
    metadata: Record<string, any>;
}
/**
 * Quality check
 */
export interface QualityCheck {
    /** Check name */
    name: string;
    /** Check type */
    type: string;
    /** Target threshold */
    threshold: number;
    /** Is mandatory */
    mandatory: boolean;
    /** Check function */
    checkFunction: string;
}
/**
 * Rollback plan
 */
export interface RollbackPlan {
    /** Rollback trigger conditions */
    triggers: RollbackTrigger[];
    /** Rollback steps */
    steps: RollbackStep[];
    /** Rollback timeout */
    timeout: number;
    /** Notification settings */
    notifications?: NotificationSettings;
}
/**
 * Rollback trigger
 */
export interface RollbackTrigger {
    /** Trigger type */
    type: string;
    /** Trigger condition */
    condition: string;
    /** Trigger threshold */
    threshold?: number;
}
/**
 * Rollback step
 */
export interface RollbackStep {
    /** Step name */
    name: string;
    /** Step action */
    action: string;
    /** Step parameters */
    parameters?: Record<string, any>;
    /** Step timeout */
    timeout?: number;
}
/**
 * Notification settings
 */
export interface NotificationSettings {
    /** Notification channels */
    channels: string[];
    /** Recipients */
    recipients: string[];
    /** Message template */
    template: string;
}
/**
 * Dependency graph
 */
export interface DependencyGraph {
    /** Nodes in the graph */
    nodes: Map<string, GraphNode>;
    /** Edges in the graph */
    edges: GraphEdge[];
    /** Is acyclic */
    isAcyclic: boolean;
    /** Critical path */
    criticalPath: string[];
    /** Topological order */
    topologicalOrder: string[];
}
/**
 * Graph node
 */
export interface GraphNode {
    /** Node ID */
    id: string;
    /** Node type */
    type: string;
    /** Node weight */
    weight: number;
    /** Node metadata */
    metadata: Record<string, any>;
}
/**
 * Graph edge
 */
export interface GraphEdge {
    /** Source node */
    source: string;
    /** Target node */
    target: string;
    /** Edge weight */
    weight: number;
    /** Edge type */
    type: EdgeType;
}
/**
 * Edge types
 */
export declare enum EdgeType {
    DEPENDENCY = "dependency",
    DATA_FLOW = "data-flow",
    CONTROL_FLOW = "control-flow",
    TEMPORAL = "temporal"
}
/**
 * Complexity analysis
 */
export interface ComplexityAnalysis {
    /** Time complexity */
    timeComplexity: string;
    /** Space complexity */
    spaceComplexity: string;
    /** Cyclomatic complexity */
    cyclomaticComplexity: number;
    /** Cognitive complexity */
    cognitiveComplexity: number;
    /** Complexity score */
    score: number;
    /** Complexity factors */
    factors: ComplexityFactor[];
}
/**
 * Complexity factor
 */
export interface ComplexityFactor {
    /** Factor name */
    name: string;
    /** Factor value */
    value: number;
    /** Factor weight */
    weight: number;
    /** Factor impact */
    impact: 'high' | 'medium' | 'low';
}
/**
 * Execution order
 */
export interface ExecutionOrder {
    /** Sequential tasks */
    sequential: string[][];
    /** Parallel task groups */
    parallel: string[][];
    /** Mixed order specification */
    mixed?: MixedOrder[];
}
/**
 * Mixed order specification
 */
export interface MixedOrder {
    /** Order type */
    type: 'sequential' | 'parallel';
    /** Tasks in this order */
    tasks: string[];
    /** Dependencies */
    dependencies?: string[];
}
/**
 * Resource estimate
 */
export interface ResourceEstimate {
    /** Resource type */
    type: string;
    /** Estimated amount */
    amount: number;
    /** Peak usage */
    peak: number;
    /** Average usage */
    average: number;
    /** Duration needed */
    duration: number;
}
//# sourceMappingURL=decomposition.d.ts.map