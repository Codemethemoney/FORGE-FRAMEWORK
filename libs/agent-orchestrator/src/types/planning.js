/**
 * @fileoverview Execution planning specific types
 * @module @forge/agent-orchestrator/types/planning
 * @version 1.0.0
 * @license MIT
 */
/**
 * Optimization algorithms
 */
export var OptimizationAlgorithm;
(function (OptimizationAlgorithm) {
    OptimizationAlgorithm["GENETIC"] = "genetic";
    OptimizationAlgorithm["SIMULATED_ANNEALING"] = "simulated-annealing";
    OptimizationAlgorithm["ANT_COLONY"] = "ant-colony";
    OptimizationAlgorithm["PARTICLE_SWARM"] = "particle-swarm";
    OptimizationAlgorithm["TABU_SEARCH"] = "tabu-search";
    OptimizationAlgorithm["HILL_CLIMBING"] = "hill-climbing";
    OptimizationAlgorithm["GREEDY"] = "greedy";
})(OptimizationAlgorithm || (OptimizationAlgorithm = {}));
/**
 * Bottleneck types
 */
export var BottleneckType;
(function (BottleneckType) {
    BottleneckType["RESOURCE"] = "resource";
    BottleneckType["DEPENDENCY"] = "dependency";
    BottleneckType["DURATION"] = "duration";
    BottleneckType["CONCURRENCY"] = "concurrency";
})(BottleneckType || (BottleneckType = {}));
/**
 * Resolution types
 */
export var ResolutionType;
(function (ResolutionType) {
    ResolutionType["DELAY"] = "delay";
    ResolutionType["SPLIT"] = "split";
    ResolutionType["REASSIGN"] = "reassign";
    ResolutionType["REDUCE"] = "reduce";
    ResolutionType["PREEMPT"] = "preempt";
})(ResolutionType || (ResolutionType = {}));
/**
 * Precedence types
 */
export var PrecedenceType;
(function (PrecedenceType) {
    PrecedenceType["STRICT"] = "strict";
    PrecedenceType["RELAXED"] = "relaxed";
    PrecedenceType["PREFERENTIAL"] = "preferential";
})(PrecedenceType || (PrecedenceType = {}));
/**
 * Gantt dependency types
 */
export var GanttDependencyType;
(function (GanttDependencyType) {
    GanttDependencyType["FINISH_TO_START"] = "FS";
    GanttDependencyType["START_TO_START"] = "SS";
    GanttDependencyType["FINISH_TO_FINISH"] = "FF";
    GanttDependencyType["START_TO_FINISH"] = "SF";
})(GanttDependencyType || (GanttDependencyType = {}));
/**
 * Network layout types
 */
export var NetworkLayout;
(function (NetworkLayout) {
    NetworkLayout["HIERARCHICAL"] = "hierarchical";
    NetworkLayout["FORCE_DIRECTED"] = "force-directed";
    NetworkLayout["CIRCULAR"] = "circular";
    NetworkLayout["GRID"] = "grid";
    NetworkLayout["TREE"] = "tree";
})(NetworkLayout || (NetworkLayout = {}));
//# sourceMappingURL=planning.js.map