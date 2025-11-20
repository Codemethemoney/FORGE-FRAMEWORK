/**
 * @fileoverview Resource allocation specific types
 * @module @forge/agent-orchestrator/types/allocation
 * @version 1.0.0
 * @license MIT
 */
/**
 * Resource allocator configuration
 */
export interface ResourceAllocatorConfig {
    /** Allocation strategy */
    strategy: AllocationStrategyType;
    /** Enable preemption */
    enablePreemption: boolean;
    /** Enable overcommit */
    enableOvercommit: boolean;
    /** Overcommit ratio */
    overcommitRatio: number;
    /** Resource pools */
    pools: ResourcePool[];
    /** Allocation timeout */
    timeout: number;
    /** Retry attempts */
    retryAttempts: number;
}
/**
 * Allocation strategy types
 */
export declare enum AllocationStrategyType {
    BEST_FIT = "best-fit",
    WORST_FIT = "worst-fit",
    FIRST_FIT = "first-fit",
    NEXT_FIT = "next-fit",
    RANDOM_FIT = "random-fit",
    ROUND_ROBIN = "round-robin",
    WEIGHTED = "weighted",
    PRIORITY = "priority",
    FAIR_SHARE = "fair-share",
    BINPACK = "binpack"
}
/**
 * Resource pool
 */
export interface ResourcePool {
    /** Pool ID */
    id: string;
    /** Pool name */
    name: string;
    /** Pool type */
    type: PoolType;
    /** Total capacity */
    capacity: ResourceCapacity;
    /** Available capacity */
    available: ResourceCapacity;
    /** Reserved capacity */
    reserved: ResourceCapacity;
    /** Pool metadata */
    metadata: PoolMetadata;
}
/**
 * Pool types
 */
export declare enum PoolType {
    COMPUTE = "compute",
    MEMORY = "memory",
    STORAGE = "storage",
    NETWORK = "network",
    AGENT = "agent",
    CUSTOM = "custom"
}
/**
 * Resource capacity
 */
export interface ResourceCapacity {
    /** CPU cores */
    cpu?: number;
    /** Memory in MB */
    memory?: number;
    /** Storage in GB */
    storage?: number;
    /** Network bandwidth in Mbps */
    network?: number;
    /** GPU units */
    gpu?: number;
    /** Custom resources */
    custom?: Map<string, number>;
}
/**
 * Pool metadata
 */
export interface PoolMetadata {
    /** Pool location */
    location?: string;
    /** Pool tier */
    tier?: 'premium' | 'standard' | 'economy';
    /** Pool tags */
    tags?: string[];
    /** Pool constraints */
    constraints?: PoolConstraints;
    /** Pool statistics */
    statistics?: PoolStatistics;
}
/**
 * Pool constraints
 */
export interface PoolConstraints {
    /** Maximum allocations */
    maxAllocations?: number;
    /** Minimum allocation size */
    minAllocationSize?: ResourceCapacity;
    /** Maximum allocation size */
    maxAllocationSize?: ResourceCapacity;
    /** Allowed task types */
    allowedTaskTypes?: string[];
    /** Maintenance windows */
    maintenanceWindows?: MaintenanceWindow[];
}
/**
 * Maintenance window
 */
export interface MaintenanceWindow {
    /** Start time */
    start: number;
    /** End time */
    end: number;
    /** Recurring schedule */
    recurring?: RecurringSchedule;
}
/**
 * Recurring schedule
 */
export interface RecurringSchedule {
    /** Schedule type */
    type: 'daily' | 'weekly' | 'monthly';
    /** Schedule pattern */
    pattern: string;
    /** Timezone */
    timezone?: string;
}
/**
 * Pool statistics
 */
export interface PoolStatistics {
    /** Total allocations */
    totalAllocations: number;
    /** Active allocations */
    activeAllocations: number;
    /** Average utilization */
    avgUtilization: number;
    /** Peak utilization */
    peakUtilization: number;
    /** Allocation success rate */
    successRate: number;
    /** Average allocation time */
    avgAllocationTime: number;
}
/**
 * Allocation request
 */
export interface AllocationRequest {
    /** Request ID */
    id: string;
    /** Task ID */
    taskId: string;
    /** Requested resources */
    resources: ResourceRequirements;
    /** Priority */
    priority: number;
    /** Duration in ms */
    duration: number;
    /** Constraints */
    constraints?: AllocationConstraints;
    /** Preferences */
    preferences?: AllocationPreferences;
}
/**
 * Resource requirements
 */
export interface ResourceRequirements {
    /** Minimum requirements */
    minimum: ResourceCapacity;
    /** Optimal requirements */
    optimal?: ResourceCapacity;
    /** Maximum requirements */
    maximum?: ResourceCapacity;
    /** Resource affinity */
    affinity?: ResourceAffinity[];
    /** Resource anti-affinity */
    antiAffinity?: ResourceAntiAffinity[];
}
/**
 * Resource affinity
 */
export interface ResourceAffinity {
    /** Resource type */
    type: string;
    /** Resource ID or tag */
    target: string;
    /** Affinity strength */
    strength: AffinityStrength;
}
/**
 * Resource anti-affinity
 */
export interface ResourceAntiAffinity {
    /** Resource type */
    type: string;
    /** Resource ID or tag */
    target: string;
    /** Anti-affinity strength */
    strength: AffinityStrength;
}
/**
 * Affinity strength
 */
export declare enum AffinityStrength {
    REQUIRED = "required",
    PREFERRED = "preferred",
    WEAK = "weak"
}
/**
 * Allocation constraints
 */
export interface AllocationConstraints {
    /** Pool constraints */
    pools?: string[];
    /** Location constraints */
    locations?: string[];
    /** Tier constraints */
    tiers?: string[];
    /** Colocation constraints */
    colocation?: ColocationConstraint[];
    /** Isolation requirements */
    isolation?: IsolationRequirement[];
}
/**
 * Colocation constraint
 */
export interface ColocationConstraint {
    /** Task to colocate with */
    taskId: string;
    /** Constraint type */
    type: 'same-pool' | 'same-node' | 'same-rack';
}
/**
 * Isolation requirement
 */
export interface IsolationRequirement {
    /** Isolation level */
    level: IsolationLevel;
    /** Tasks to isolate from */
    fromTasks?: string[];
    /** Resource types to isolate */
    resourceTypes?: string[];
}
/**
 * Isolation levels
 */
export declare enum IsolationLevel {
    NONE = "none",
    SOFT = "soft",
    HARD = "hard",
    DEDICATED = "dedicated"
}
/**
 * Allocation preferences
 */
export interface AllocationPreferences {
    /** Preferred pools */
    preferredPools?: string[];
    /** Preferred locations */
    preferredLocations?: string[];
    /** Cost preference */
    costPreference?: CostPreference;
    /** Performance preference */
    performancePreference?: PerformancePreference;
}
/**
 * Cost preference
 */
export declare enum CostPreference {
    MINIMIZE = "minimize",
    BALANCED = "balanced",
    PERFORMANCE_FIRST = "performance-first"
}
/**
 * Performance preference
 */
export declare enum PerformancePreference {
    LATENCY = "latency",
    THROUGHPUT = "throughput",
    RELIABILITY = "reliability",
    BALANCED = "balanced"
}
/**
 * Allocation result
 */
export interface AllocationResult {
    /** Request ID */
    requestId: string;
    /** Success status */
    success: boolean;
    /** Allocated resources */
    allocation?: ResourceAllocation;
    /** Failure reason */
    failureReason?: string;
    /** Allocation time */
    allocationTime: number;
    /** Allocation score */
    score?: number;
}
/**
 * Resource allocation
 */
export interface ResourceAllocation {
    /** Allocation ID */
    id: string;
    /** Task ID */
    taskId: string;
    /** Allocated from pool */
    poolId: string;
    /** Allocated resources */
    resources: AllocatedResources;
    /** Allocation start time */
    startTime: number;
    /** Allocation end time */
    endTime?: number;
    /** Allocation state */
    state: AllocationState;
    /** Allocation metadata */
    metadata: AllocationMetadata;
}
/**
 * Allocated resources
 */
export interface AllocatedResources {
    /** CPU cores allocated */
    cpu?: number;
    /** Memory allocated in MB */
    memory?: number;
    /** Storage allocated in GB */
    storage?: number;
    /** Network bandwidth in Mbps */
    network?: number;
    /** GPU units allocated */
    gpu?: number;
    /** Custom resources */
    custom?: Map<string, number>;
    /** Resource handles */
    handles?: ResourceHandle[];
}
/**
 * Resource handle
 */
export interface ResourceHandle {
    /** Handle ID */
    id: string;
    /** Resource type */
    type: string;
    /** Resource identifier */
    identifier: string;
    /** Access credentials */
    credentials?: Record<string, any>;
}
/**
 * Allocation states
 */
export declare enum AllocationState {
    PENDING = "pending",
    ALLOCATED = "allocated",
    ACTIVE = "active",
    RELEASING = "releasing",
    RELEASED = "released",
    FAILED = "failed",
    PREEMPTED = "preempted"
}
/**
 * Allocation metadata
 */
export interface AllocationMetadata {
    /** Allocation version */
    version: number;
    /** Created by */
    createdBy: string;
    /** Last modified */
    lastModified: number;
    /** Allocation tags */
    tags?: string[];
    /** Cost information */
    cost?: CostInfo;
    /** Performance metrics */
    performance?: AllocationPerformance;
}
/**
 * Cost information
 */
export interface CostInfo {
    /** Hourly rate */
    hourlyRate: number;
    /** Total cost */
    totalCost: number;
    /** Currency */
    currency: string;
    /** Cost breakdown */
    breakdown?: CostBreakdown[];
}
/**
 * Cost breakdown
 */
export interface CostBreakdown {
    /** Resource type */
    resource: string;
    /** Amount */
    amount: number;
    /** Unit cost */
    unitCost: number;
    /** Total cost */
    totalCost: number;
}
/**
 * Allocation performance
 */
export interface AllocationPerformance {
    /** Utilization percentage */
    utilization: number;
    /** Efficiency score */
    efficiency: number;
    /** Performance score */
    performanceScore: number;
    /** SLA compliance */
    slaCompliance: boolean;
}
/**
 * Allocation manager state
 */
export interface AllocationManagerState {
    /** Active allocations */
    allocations: Map<string, ResourceAllocation>;
    /** Pending requests */
    pendingRequests: AllocationRequest[];
    /** Resource pools */
    pools: Map<string, ResourcePool>;
    /** Allocation history */
    history: AllocationHistory[];
    /** Manager statistics */
    statistics: AllocationStatistics;
}
/**
 * Allocation history
 */
export interface AllocationHistory {
    /** Allocation ID */
    allocationId: string;
    /** Task ID */
    taskId: string;
    /** Pool ID */
    poolId: string;
    /** Start time */
    startTime: number;
    /** End time */
    endTime: number;
    /** Resources used */
    resources: ResourceCapacity;
    /** Final state */
    finalState: AllocationState;
    /** Performance metrics */
    performance?: AllocationPerformance;
}
/**
 * Allocation statistics
 */
export interface AllocationStatistics {
    /** Total allocations */
    totalAllocations: number;
    /** Active allocations */
    activeAllocations: number;
    /** Failed allocations */
    failedAllocations: number;
    /** Average allocation time */
    avgAllocationTime: number;
    /** Resource utilization */
    resourceUtilization: Map<string, number>;
    /** Success rate */
    successRate: number;
    /** Preemption rate */
    preemptionRate: number;
}
/**
 * Resource optimizer
 */
export interface ResourceOptimizer {
    /** Optimization goals */
    goals: OptimizationGoal[];
    /** Constraints */
    constraints: OptimizationConstraints;
    /** Current state */
    currentState: ResourceOptimizerState;
    /** Optimization history */
    history: OptimizationHistory[];
}
/**
 * Optimization goal
 */
export interface OptimizationGoal {
    /** Goal type */
    type: OptimizationGoalType;
    /** Goal weight */
    weight: number;
    /** Target value */
    target?: number;
}
/**
 * Optimization goal types
 */
export declare enum OptimizationGoalType {
    MAXIMIZE_UTILIZATION = "maximize-utilization",
    MINIMIZE_COST = "minimize-cost",
    BALANCE_LOAD = "balance-load",
    MINIMIZE_FRAGMENTATION = "minimize-fragmentation",
    MAXIMIZE_THROUGHPUT = "maximize-throughput",
    MINIMIZE_LATENCY = "minimize-latency"
}
/**
 * Optimization constraints
 */
export interface OptimizationConstraints {
    /** Budget limit */
    budgetLimit?: number;
    /** SLA requirements */
    slaRequirements?: SLARequirement[];
    /** Resource limits */
    resourceLimits?: ResourceCapacity;
}
/**
 * SLA requirement
 */
export interface SLARequirement {
    /** Metric name */
    metric: string;
    /** Target value */
    target: number;
    /** Tolerance */
    tolerance?: number;
}
/**
 * Resource optimizer state
 */
export interface ResourceOptimizerState {
    /** Current allocation efficiency */
    efficiency: number;
    /** Current cost */
    cost: number;
    /** Current utilization */
    utilization: Map<string, number>;
    /** Optimization suggestions */
    suggestions: OptimizationSuggestion[];
}
/**
 * Optimization suggestion
 */
export interface OptimizationSuggestion {
    /** Suggestion type */
    type: string;
    /** Description */
    description: string;
    /** Expected improvement */
    expectedImprovement: number;
    /** Implementation effort */
    effort: 'low' | 'medium' | 'high';
    /** Actions to take */
    actions: OptimizationAction[];
}
/**
 * Optimization action
 */
export interface OptimizationAction {
    /** Action type */
    type: 'reallocate' | 'resize' | 'migrate' | 'consolidate';
    /** Target allocation */
    target: string;
    /** Action parameters */
    parameters: Record<string, any>;
}
/**
 * Optimization history
 */
export interface OptimizationHistory {
    /** Timestamp */
    timestamp: number;
    /** Optimization performed */
    optimization: string;
    /** Before state */
    before: ResourceOptimizerState;
    /** After state */
    after: ResourceOptimizerState;
    /** Improvement achieved */
    improvement: number;
}
/**
 * Resource monitor
 */
export interface ResourceMonitor {
    /** Monitoring interval */
    interval: number;
    /** Metrics to collect */
    metrics: ResourceMetric[];
    /** Alert rules */
    alertRules: ResourceAlertRule[];
    /** Current readings */
    currentReadings: Map<string, number>;
}
/**
 * Resource metric
 */
export interface ResourceMetric {
    /** Metric name */
    name: string;
    /** Resource type */
    resourceType: string;
    /** Collection method */
    method: 'gauge' | 'counter' | 'histogram';
    /** Unit */
    unit: string;
}
/**
 * Resource alert rule
 */
export interface ResourceAlertRule {
    /** Rule name */
    name: string;
    /** Metric to monitor */
    metric: string;
    /** Threshold */
    threshold: number;
    /** Operator */
    operator: 'gt' | 'lt' | 'gte' | 'lte' | 'eq';
    /** Duration before alert */
    duration: number;
    /** Alert severity */
    severity: 'info' | 'warning' | 'critical';
    /** Alert actions */
    actions: AlertAction[];
}
/**
 * Alert action
 */
export interface AlertAction {
    /** Action type */
    type: 'notify' | 'scale' | 'rebalance' | 'throttle';
    /** Action parameters */
    parameters: Record<string, any>;
}
//# sourceMappingURL=allocation.d.ts.map