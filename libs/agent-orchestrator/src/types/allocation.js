/**
 * @fileoverview Resource allocation specific types
 * @module @forge/agent-orchestrator/types/allocation
 * @version 1.0.0
 * @license MIT
 */
/**
 * Allocation strategy types
 */
export var AllocationStrategyType;
(function (AllocationStrategyType) {
    AllocationStrategyType["BEST_FIT"] = "best-fit";
    AllocationStrategyType["WORST_FIT"] = "worst-fit";
    AllocationStrategyType["FIRST_FIT"] = "first-fit";
    AllocationStrategyType["NEXT_FIT"] = "next-fit";
    AllocationStrategyType["RANDOM_FIT"] = "random-fit";
    AllocationStrategyType["ROUND_ROBIN"] = "round-robin";
    AllocationStrategyType["WEIGHTED"] = "weighted";
    AllocationStrategyType["PRIORITY"] = "priority";
    AllocationStrategyType["FAIR_SHARE"] = "fair-share";
    AllocationStrategyType["BINPACK"] = "binpack";
})(AllocationStrategyType || (AllocationStrategyType = {}));
/**
 * Pool types
 */
export var PoolType;
(function (PoolType) {
    PoolType["COMPUTE"] = "compute";
    PoolType["MEMORY"] = "memory";
    PoolType["STORAGE"] = "storage";
    PoolType["NETWORK"] = "network";
    PoolType["AGENT"] = "agent";
    PoolType["CUSTOM"] = "custom";
})(PoolType || (PoolType = {}));
/**
 * Affinity strength
 */
export var AffinityStrength;
(function (AffinityStrength) {
    AffinityStrength["REQUIRED"] = "required";
    AffinityStrength["PREFERRED"] = "preferred";
    AffinityStrength["WEAK"] = "weak";
})(AffinityStrength || (AffinityStrength = {}));
/**
 * Isolation levels
 */
export var IsolationLevel;
(function (IsolationLevel) {
    IsolationLevel["NONE"] = "none";
    IsolationLevel["SOFT"] = "soft";
    IsolationLevel["HARD"] = "hard";
    IsolationLevel["DEDICATED"] = "dedicated";
})(IsolationLevel || (IsolationLevel = {}));
/**
 * Cost preference
 */
export var CostPreference;
(function (CostPreference) {
    CostPreference["MINIMIZE"] = "minimize";
    CostPreference["BALANCED"] = "balanced";
    CostPreference["PERFORMANCE_FIRST"] = "performance-first";
})(CostPreference || (CostPreference = {}));
/**
 * Performance preference
 */
export var PerformancePreference;
(function (PerformancePreference) {
    PerformancePreference["LATENCY"] = "latency";
    PerformancePreference["THROUGHPUT"] = "throughput";
    PerformancePreference["RELIABILITY"] = "reliability";
    PerformancePreference["BALANCED"] = "balanced";
})(PerformancePreference || (PerformancePreference = {}));
/**
 * Allocation states
 */
export var AllocationState;
(function (AllocationState) {
    AllocationState["PENDING"] = "pending";
    AllocationState["ALLOCATED"] = "allocated";
    AllocationState["ACTIVE"] = "active";
    AllocationState["RELEASING"] = "releasing";
    AllocationState["RELEASED"] = "released";
    AllocationState["FAILED"] = "failed";
    AllocationState["PREEMPTED"] = "preempted";
})(AllocationState || (AllocationState = {}));
/**
 * Optimization goal types
 */
export var OptimizationGoalType;
(function (OptimizationGoalType) {
    OptimizationGoalType["MAXIMIZE_UTILIZATION"] = "maximize-utilization";
    OptimizationGoalType["MINIMIZE_COST"] = "minimize-cost";
    OptimizationGoalType["BALANCE_LOAD"] = "balance-load";
    OptimizationGoalType["MINIMIZE_FRAGMENTATION"] = "minimize-fragmentation";
    OptimizationGoalType["MAXIMIZE_THROUGHPUT"] = "maximize-throughput";
    OptimizationGoalType["MINIMIZE_LATENCY"] = "minimize-latency";
})(OptimizationGoalType || (OptimizationGoalType = {}));
//# sourceMappingURL=allocation.js.map