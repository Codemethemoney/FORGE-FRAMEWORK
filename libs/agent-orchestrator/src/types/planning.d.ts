/**
 * @fileoverview Execution planning specific types
 * @module @forge/agent-orchestrator/types/planning
 * @version 1.0.0
 * @license MIT
 */
import type { TaskPriority } from '@forge/agent-tasks';
/**
 * Planning optimizer configuration
 */
export interface PlanningOptimizerConfig {
    /** Optimization algorithm */
    algorithm: OptimizationAlgorithm;
    /** Maximum iterations */
    maxIterations: number;
    /** Convergence threshold */
    convergenceThreshold: number;
    /** Time limit in ms */
    timeLimit: number;
    /** Enable heuristics */
    enableHeuristics: boolean;
    /** Parallel optimization */
    parallelOptimization: boolean;
}
/**
 * Optimization algorithms
 */
export declare enum OptimizationAlgorithm {
    GENETIC = "genetic",
    SIMULATED_ANNEALING = "simulated-annealing",
    ANT_COLONY = "ant-colony",
    PARTICLE_SWARM = "particle-swarm",
    TABU_SEARCH = "tabu-search",
    HILL_CLIMBING = "hill-climbing",
    GREEDY = "greedy"
}
/**
 * Plan optimization result
 */
export interface PlanOptimizationResult {
    /** Original plan */
    originalPlan: ExecutionPlanSpec;
    /** Optimized plan */
    optimizedPlan: ExecutionPlanSpec;
    /** Improvement metrics */
    improvements: ImprovementMetrics;
    /** Optimization iterations */
    iterations: number;
    /** Optimization duration */
    duration: number;
}
/**
 * Execution plan specification
 */
export interface ExecutionPlanSpec {
    /** Plan ID */
    id: string;
    /** Plan stages */
    stages: PlanStage[];
    /** Critical path */
    criticalPath: CriticalPath;
    /** Resource schedule */
    resourceSchedule: ResourceSchedule;
    /** Plan metrics */
    metrics: PlanMetrics;
}
/**
 * Plan stage
 */
export interface PlanStage {
    /** Stage ID */
    id: string;
    /** Stage number */
    number: number;
    /** Tasks in stage */
    tasks: PlannedTask[];
    /** Stage duration */
    duration: number;
    /** Stage dependencies */
    dependencies: string[];
    /** Parallelism level */
    parallelism: number;
    /** Stage constraints */
    constraints: StageConstraints;
}
/**
 * Planned task
 */
export interface PlannedTask {
    /** Task ID */
    taskId: string;
    /** Scheduled start time */
    startTime: number;
    /** Scheduled end time */
    endTime: number;
    /** Assigned resources */
    resources: AssignedResources;
    /** Task priority */
    priority: TaskPriority;
    /** Predecessors */
    predecessors: string[];
    /** Successors */
    successors: string[];
    /** Slack time */
    slack: number;
}
/**
 * Assigned resources
 */
export interface AssignedResources {
    /** Agent ID */
    agentId?: string;
    /** CPU cores */
    cpu: number;
    /** Memory in MB */
    memory: number;
    /** Other resources */
    other?: Record<string, number>;
}
/**
 * Stage constraints
 */
export interface StageConstraints {
    /** Maximum duration */
    maxDuration?: number;
    /** Minimum duration */
    minDuration?: number;
    /** Required resources */
    requiredResources?: string[];
    /** Excluded time windows */
    excludedWindows?: TimeWindow[];
}
/**
 * Time window
 */
export interface TimeWindow {
    /** Start time */
    start: number;
    /** End time */
    end: number;
    /** Reason for exclusion */
    reason?: string;
}
/**
 * Critical path information
 */
export interface CriticalPath {
    /** Tasks on critical path */
    tasks: string[];
    /** Total duration */
    duration: number;
    /** Critical path slack */
    slack: number;
    /** Bottlenecks identified */
    bottlenecks: Bottleneck[];
}
/**
 * Bottleneck information
 */
export interface Bottleneck {
    /** Task causing bottleneck */
    taskId: string;
    /** Bottleneck type */
    type: BottleneckType;
    /** Impact on schedule */
    impact: number;
    /** Suggested mitigation */
    mitigation?: string;
}
/**
 * Bottleneck types
 */
export declare enum BottleneckType {
    RESOURCE = "resource",
    DEPENDENCY = "dependency",
    DURATION = "duration",
    CONCURRENCY = "concurrency"
}
/**
 * Resource schedule
 */
export interface ResourceSchedule {
    /** Resource allocations over time */
    allocations: ResourceAllocationTimeline[];
    /** Resource utilization */
    utilization: ResourceUtilization;
    /** Resource conflicts */
    conflicts: ResourceConflict[];
}
/**
 * Resource allocation timeline
 */
export interface ResourceAllocationTimeline {
    /** Resource ID */
    resourceId: string;
    /** Timeline entries */
    timeline: TimelineEntry[];
    /** Peak usage */
    peakUsage: number;
    /** Average usage */
    avgUsage: number;
}
/**
 * Timeline entry
 */
export interface TimelineEntry {
    /** Start time */
    startTime: number;
    /** End time */
    endTime: number;
    /** Task using resource */
    taskId: string;
    /** Amount used */
    amount: number;
}
/**
 * Resource utilization
 */
export interface ResourceUtilization {
    /** Overall utilization percentage */
    overall: number;
    /** Per-resource utilization */
    perResource: Map<string, number>;
    /** Utilization over time */
    timeline: UtilizationPoint[];
}
/**
 * Utilization point
 */
export interface UtilizationPoint {
    /** Time */
    time: number;
    /** Utilization percentage */
    utilization: number;
    /** Active tasks */
    activeTasks: number;
}
/**
 * Resource conflict
 */
export interface ResourceConflict {
    /** Resource ID */
    resourceId: string;
    /** Conflicting tasks */
    tasks: string[];
    /** Conflict time */
    time: number;
    /** Over-allocation amount */
    overAllocation: number;
    /** Resolution strategy */
    resolution?: ConflictResolution;
}
/**
 * Conflict resolution
 */
export interface ConflictResolution {
    /** Resolution type */
    type: ResolutionType;
    /** Resolution details */
    details: string;
    /** Impact on schedule */
    scheduleImpact: number;
}
/**
 * Resolution types
 */
export declare enum ResolutionType {
    DELAY = "delay",
    SPLIT = "split",
    REASSIGN = "reassign",
    REDUCE = "reduce",
    PREEMPT = "preempt"
}
/**
 * Plan metrics
 */
export interface PlanMetrics {
    /** Makespan (total duration) */
    makespan: number;
    /** Resource efficiency */
    resourceEfficiency: number;
    /** Parallelization ratio */
    parallelizationRatio: number;
    /** Load balance score */
    loadBalance: number;
    /** Schedule flexibility */
    flexibility: number;
    /** Risk score */
    riskScore: number;
}
/**
 * Improvement metrics
 */
export interface ImprovementMetrics {
    /** Makespan improvement */
    makespanImprovement: number;
    /** Resource improvement */
    resourceImprovement: number;
    /** Cost improvement */
    costImprovement: number;
    /** Risk reduction */
    riskReduction: number;
}
/**
 * Planning constraints
 */
export interface PlanningConstraints {
    /** Deadline constraint */
    deadline?: number;
    /** Budget constraint */
    budget?: number;
    /** Resource constraints */
    resources: ResourceConstraints;
    /** Dependency constraints */
    dependencies: DependencyConstraints;
    /** Quality constraints */
    quality: QualityConstraints;
}
/**
 * Resource constraints
 */
export interface ResourceConstraints {
    /** Maximum CPU cores */
    maxCpu?: number;
    /** Maximum memory in MB */
    maxMemory?: number;
    /** Maximum agents */
    maxAgents?: number;
    /** Resource availability windows */
    availability?: ResourceAvailability[];
}
/**
 * Resource availability
 */
export interface ResourceAvailability {
    /** Resource ID */
    resourceId: string;
    /** Available windows */
    windows: TimeWindow[];
    /** Capacity during windows */
    capacity: number;
}
/**
 * Dependency constraints
 */
export interface DependencyConstraints {
    /** Hard dependencies */
    hard: HardDependency[];
    /** Soft dependencies */
    soft: SoftDependency[];
    /** Precedence constraints */
    precedence: PrecedenceConstraint[];
}
/**
 * Hard dependency
 */
export interface HardDependency {
    /** Source task */
    source: string;
    /** Target task */
    target: string;
    /** Lag time */
    lag?: number;
}
/**
 * Soft dependency
 */
export interface SoftDependency {
    /** Source task */
    source: string;
    /** Target task */
    target: string;
    /** Preference weight */
    weight: number;
    /** Penalty for violation */
    penalty?: number;
}
/**
 * Precedence constraint
 */
export interface PrecedenceConstraint {
    /** Task groups */
    groups: string[][];
    /** Constraint type */
    type: PrecedenceType;
}
/**
 * Precedence types
 */
export declare enum PrecedenceType {
    STRICT = "strict",
    RELAXED = "relaxed",
    PREFERENTIAL = "preferential"
}
/**
 * Quality constraints
 */
export interface QualityConstraints {
    /** Minimum success rate */
    minSuccessRate?: number;
    /** Maximum error rate */
    maxErrorRate?: number;
    /** Performance requirements */
    performance?: PerformanceRequirements;
}
/**
 * Performance requirements
 */
export interface PerformanceRequirements {
    /** Maximum latency in ms */
    maxLatency?: number;
    /** Minimum throughput */
    minThroughput?: number;
    /** Response time percentiles */
    percentiles?: PercentileRequirement[];
}
/**
 * Percentile requirement
 */
export interface PercentileRequirement {
    /** Percentile (e.g., 95, 99) */
    percentile: number;
    /** Maximum value */
    maxValue: number;
}
/**
 * Planning heuristic
 */
export interface PlanningHeuristic {
    /** Heuristic name */
    name: string;
    /** Heuristic function */
    evaluate: (plan: ExecutionPlanSpec) => number;
    /** Weight in optimization */
    weight: number;
}
/**
 * Schedule visualization data
 */
export interface ScheduleVisualization {
    /** Gantt chart data */
    gantt: GanttData;
    /** Resource chart data */
    resourceChart: ResourceChartData;
    /** Network diagram data */
    networkDiagram: NetworkDiagramData;
}
/**
 * Gantt chart data
 */
export interface GanttData {
    /** Tasks for Gantt */
    tasks: GanttTask[];
    /** Milestones */
    milestones: Milestone[];
    /** Dependencies */
    dependencies: GanttDependency[];
}
/**
 * Gantt task
 */
export interface GanttTask {
    /** Task ID */
    id: string;
    /** Task name */
    name: string;
    /** Start date */
    start: number;
    /** End date */
    end: number;
    /** Progress percentage */
    progress: number;
    /** Task color */
    color?: string;
    /** Task group */
    group?: string;
}
/**
 * Milestone
 */
export interface Milestone {
    /** Milestone ID */
    id: string;
    /** Milestone name */
    name: string;
    /** Milestone date */
    date: number;
    /** Is critical */
    critical: boolean;
}
/**
 * Gantt dependency
 */
export interface GanttDependency {
    /** Source task */
    source: string;
    /** Target task */
    target: string;
    /** Dependency type */
    type: GanttDependencyType;
}
/**
 * Gantt dependency types
 */
export declare enum GanttDependencyType {
    FINISH_TO_START = "FS",
    START_TO_START = "SS",
    FINISH_TO_FINISH = "FF",
    START_TO_FINISH = "SF"
}
/**
 * Resource chart data
 */
export interface ResourceChartData {
    /** Resource usage series */
    series: ResourceSeries[];
    /** Time axis */
    timeAxis: number[];
    /** Resource limits */
    limits: ResourceLimit[];
}
/**
 * Resource series
 */
export interface ResourceSeries {
    /** Resource name */
    name: string;
    /** Usage data points */
    data: number[];
    /** Series color */
    color?: string;
}
/**
 * Resource limit
 */
export interface ResourceLimit {
    /** Resource name */
    resource: string;
    /** Limit value */
    limit: number;
    /** Limit type */
    type: 'hard' | 'soft';
}
/**
 * Network diagram data
 */
export interface NetworkDiagramData {
    /** Nodes */
    nodes: NetworkNode[];
    /** Edges */
    edges: NetworkEdge[];
    /** Layout type */
    layout: NetworkLayout;
}
/**
 * Network node
 */
export interface NetworkNode {
    /** Node ID */
    id: string;
    /** Node label */
    label: string;
    /** Node type */
    type: string;
    /** Position */
    position?: {
        x: number;
        y: number;
    };
    /** Node metadata */
    metadata?: Record<string, any>;
}
/**
 * Network edge
 */
export interface NetworkEdge {
    /** Source node */
    source: string;
    /** Target node */
    target: string;
    /** Edge label */
    label?: string;
    /** Edge weight */
    weight?: number;
    /** Edge style */
    style?: string;
}
/**
 * Network layout types
 */
export declare enum NetworkLayout {
    HIERARCHICAL = "hierarchical",
    FORCE_DIRECTED = "force-directed",
    CIRCULAR = "circular",
    GRID = "grid",
    TREE = "tree"
}
/**
 * Schedule analysis
 */
export interface ScheduleAnalysis {
    /** Schedule feasibility */
    feasible: boolean;
    /** Issues identified */
    issues: ScheduleIssue[];
    /** Optimization opportunities */
    opportunities: OptimizationOpportunity[];
    /** Risk assessment */
    risks: ScheduleRisk[];
    /** Recommendations */
    recommendations: string[];
}
/**
 * Schedule issue
 */
export interface ScheduleIssue {
    /** Issue type */
    type: string;
    /** Issue severity */
    severity: 'critical' | 'major' | 'minor';
    /** Issue description */
    description: string;
    /** Affected tasks */
    affectedTasks: string[];
    /** Suggested fix */
    suggestedFix?: string;
}
/**
 * Optimization opportunity
 */
export interface OptimizationOpportunity {
    /** Opportunity type */
    type: string;
    /** Potential improvement */
    improvement: number;
    /** Implementation effort */
    effort: 'low' | 'medium' | 'high';
    /** Description */
    description: string;
}
/**
 * Schedule risk
 */
export interface ScheduleRisk {
    /** Risk ID */
    id: string;
    /** Risk description */
    description: string;
    /** Probability (0-1) */
    probability: number;
    /** Impact (0-1) */
    impact: number;
    /** Risk score */
    score: number;
    /** Mitigation strategy */
    mitigation?: string;
}
//# sourceMappingURL=planning.d.ts.map