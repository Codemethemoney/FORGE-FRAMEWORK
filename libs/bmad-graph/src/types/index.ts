/**
 * @fileoverview Core type definitions for B-Mad Graph Management System
 * @module @forge/bmad-graph/types
 */

import { BMadTask, TaskStatus, TaskComplexity } from '@forge/bmad-core';

/**
 * Graph node representing a B-Mad task
 */
export interface GraphNode {
  id: string;
  task: BMadTask;
  depth: number;
  level: number;
  inDegree: number;
  outDegree: number;
  metadata: NodeMetadata;
  status: NodeStatus;
  position?: NodePosition;
}

/**
 * Graph edge representing task dependency
 */
export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: EdgeType;
  weight: number;
  metadata: EdgeMetadata;
  constraints?: EdgeConstraints;
}

/**
 * Node metadata for graph analysis
 */
export interface NodeMetadata {
  startTime?: number;
  endTime?: number;
  duration?: number;
  estimatedDuration: number;
  actualDuration?: number;
  criticalPath: boolean;
  slack: number;
  resourceRequirements: ResourceRequirements;
  performance: PerformanceMetrics;
  risk: RiskAssessment;
}

/**
 * Edge metadata for dependency analysis
 */
export interface EdgeMetadata {
  strength: DependencyStrength;
  transferCost: number;
  latency: number;
  bandwidth?: number;
  reliability: number;
  optional: boolean;
}

/**
 * Edge constraints for validation
 */
export interface EdgeConstraints {
  minDelay?: number;
  maxDelay?: number;
  condition?: string;
  validation?: (source: GraphNode, target: GraphNode) => boolean;
}

/**
 * Node status in graph execution
 */
export enum NodeStatus {
  PENDING = 'pending',
  READY = 'ready',
  EXECUTING = 'executing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  SKIPPED = 'skipped',
  BLOCKED = 'blocked'
}

/**
 * Edge type classification
 */
export enum EdgeType {
  DEPENDENCY = 'dependency',
  SEQUENCE = 'sequence',
  PARALLEL = 'parallel',
  OPTIONAL = 'optional',
  CONDITIONAL = 'conditional',
  RESOURCE = 'resource'
}

/**
 * Dependency strength levels
 */
export enum DependencyStrength {
  WEAK = 'weak',
  NORMAL = 'normal',
  STRONG = 'strong',
  CRITICAL = 'critical'
}

/**
 * Node position for visualization
 */
export interface NodePosition {
  x: number;
  y: number;
  z?: number;
  layer?: number;
  cluster?: string;
}

/**
 * Resource requirements for task execution
 */
export interface ResourceRequirements {
  cpu?: number;
  memory?: number;
  disk?: number;
  network?: number;
  custom?: Record<string, number>;
}

/**
 * Performance metrics for node execution
 */
export interface PerformanceMetrics {
  throughput?: number;
  latency?: number;
  errorRate?: number;
  successRate?: number;
  retryCount?: number;
}

/**
 * Risk assessment for task execution
 */
export interface RiskAssessment {
  level: RiskLevel;
  factors: RiskFactor[];
  mitigation?: string[];
  impact: number;
  probability: number;
}

/**
 * Risk level classification
 */
export enum RiskLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

/**
 * Risk factor definition
 */
export interface RiskFactor {
  type: string;
  description: string;
  severity: number;
  likelihood: number;
}

/**
 * Graph structure definition
 */
export interface TaskGraph {
  id: string;
  name: string;
  nodes: Map<string, GraphNode>;
  edges: Map<string, GraphEdge>;
  metadata: GraphMetadata;
  statistics: GraphStatistics;
}

/**
 * Graph metadata
 */
export interface GraphMetadata {
  createdAt: number;
  updatedAt: number;
  version: string;
  author?: string;
  description?: string;
  tags?: string[];
  config?: GraphConfig;
}

/**
 * Graph configuration
 */
export interface GraphConfig {
  maxDepth?: number;
  maxWidth?: number;
  parallelism?: number;
  optimization?: OptimizationConfig;
  visualization?: VisualizationConfig;
  execution?: ExecutionConfig;
}

/**
 * Optimization configuration
 */
export interface OptimizationConfig {
  algorithm: OptimizationAlgorithm;
  objective: OptimizationObjective;
  constraints?: OptimizationConstraint[];
  parameters?: Record<string, any>;
}

/**
 * Optimization algorithms
 */
export enum OptimizationAlgorithm {
  GREEDY = 'greedy',
  DYNAMIC = 'dynamic',
  GENETIC = 'genetic',
  SIMULATED_ANNEALING = 'simulated_annealing',
  PARTICLE_SWARM = 'particle_swarm'
}

/**
 * Optimization objectives
 */
export enum OptimizationObjective {
  MINIMIZE_TIME = 'minimize_time',
  MINIMIZE_COST = 'minimize_cost',
  MAXIMIZE_THROUGHPUT = 'maximize_throughput',
  BALANCE_LOAD = 'balance_load',
  MINIMIZE_RISK = 'minimize_risk'
}

/**
 * Optimization constraint
 */
export interface OptimizationConstraint {
  type: string;
  value: any;
  operator: ConstraintOperator;
}

/**
 * Constraint operators
 */
export enum ConstraintOperator {
  EQUALS = '=',
  NOT_EQUALS = '!=',
  LESS_THAN = '<',
  LESS_THAN_OR_EQUAL = '<=',
  GREATER_THAN = '>',
  GREATER_THAN_OR_EQUAL = '>='
}

/**
 * Visualization configuration
 */
export interface VisualizationConfig {
  layout: GraphLayout;
  renderer: GraphRenderer;
  interactive: boolean;
  animations: boolean;
  theme?: VisualizationTheme;
}

/**
 * Graph layout algorithms
 */
export enum GraphLayout {
  HIERARCHICAL = 'hierarchical',
  FORCE_DIRECTED = 'force_directed',
  CIRCULAR = 'circular',
  TREE = 'tree',
  DAGRE = 'dagre',
  CUSTOM = 'custom'
}

/**
 * Graph rendering engines
 */
export enum GraphRenderer {
  SVG = 'svg',
  CANVAS = 'canvas',
  WEBGL = 'webgl',
  ASCII = 'ascii',
  GRAPHVIZ = 'graphviz'
}

/**
 * Visualization theme
 */
export interface VisualizationTheme {
  nodeColors?: Record<string, string>;
  edgeColors?: Record<string, string>;
  fontSize?: number;
  fontFamily?: string;
  backgroundColor?: string;
}

/**
 * Execution configuration
 */
export interface ExecutionConfig {
  mode: ExecutionMode;
  parallelism: number;
  timeout?: number;
  retryPolicy?: RetryPolicy;
  errorHandling?: ErrorHandling;
}

/**
 * Execution modes
 */
export enum ExecutionMode {
  SEQUENTIAL = 'sequential',
  PARALLEL = 'parallel',
  HYBRID = 'hybrid',
  DISTRIBUTED = 'distributed'
}

/**
 * Retry policy configuration
 */
export interface RetryPolicy {
  maxRetries: number;
  backoff: BackoffStrategy;
  retryableErrors?: string[];
}

/**
 * Backoff strategies
 */
export enum BackoffStrategy {
  CONSTANT = 'constant',
  LINEAR = 'linear',
  EXPONENTIAL = 'exponential',
  JITTER = 'jitter'
}

/**
 * Error handling strategy
 */
export enum ErrorHandling {
  FAIL_FAST = 'fail_fast',
  CONTINUE = 'continue',
  RETRY = 'retry',
  COMPENSATE = 'compensate'
}

/**
 * Graph statistics
 */
export interface GraphStatistics {
  nodeCount: number;
  edgeCount: number;
  depth: number;
  width: number;
  density: number;
  averageDegree: number;
  criticalPathLength: number;
  parallelizationFactor: number;
  complexity: GraphComplexity;
}

/**
 * Graph complexity metrics
 */
export interface GraphComplexity {
  cyclomatic: number;
  cognitive: number;
  structural: number;
  dataFlow: number;
}

/**
 * Graph traversal result
 */
export interface TraversalResult {
  path: string[];
  visited: Set<string>;
  order: TraversalOrder;
  metadata?: Record<string, any>;
}

/**
 * Traversal order types
 */
export enum TraversalOrder {
  TOPOLOGICAL = 'topological',
  DEPTH_FIRST = 'depth_first',
  BREADTH_FIRST = 'breadth_first',
  RANDOM = 'random'
}

/**
 * Graph analysis result
 */
export interface GraphAnalysis {
  criticalPath: CriticalPath;
  bottlenecks: Bottleneck[];
  cycles: Cycle[];
  components: Component[];
  recommendations: Recommendation[];
}

/**
 * Critical path information
 */
export interface CriticalPath {
  nodes: string[];
  edges: string[];
  duration: number;
  slack: number;
}

/**
 * Bottleneck identification
 */
export interface Bottleneck {
  nodeId: string;
  type: BottleneckType;
  severity: number;
  impact: number;
  suggestion?: string;
}

/**
 * Bottleneck types
 */
export enum BottleneckType {
  RESOURCE = 'resource',
  DEPENDENCY = 'dependency',
  PERFORMANCE = 'performance',
  CAPACITY = 'capacity'
}

/**
 * Cycle detection result
 */
export interface Cycle {
  nodes: string[];
  edges: string[];
  type: CycleType;
}

/**
 * Cycle types
 */
export enum CycleType {
  SIMPLE = 'simple',
  COMPLEX = 'complex',
  SELF_LOOP = 'self_loop'
}

/**
 * Graph component (connected subgraph)
 */
export interface Component {
  id: string;
  nodes: string[];
  edges: string[];
  type: ComponentType;
}

/**
 * Component types
 */
export enum ComponentType {
  STRONGLY_CONNECTED = 'strongly_connected',
  WEAKLY_CONNECTED = 'weakly_connected',
  ISOLATED = 'isolated'
}

/**
 * Optimization recommendation
 */
export interface Recommendation {
  type: RecommendationType;
  priority: number;
  description: string;
  impact: number;
  effort: number;
  implementation?: string;
}

/**
 * Recommendation types
 */
export enum RecommendationType {
  PARALLELIZE = 'parallelize',
  CACHE = 'cache',
  OPTIMIZE = 'optimize',
  REMOVE = 'remove',
  MERGE = 'merge',
  SPLIT = 'split'
}

/**
 * Graph operation events
 */
export enum GraphEvent {
  NODE_ADDED = 'node:added',
  NODE_REMOVED = 'node:removed',
  NODE_UPDATED = 'node:updated',
  EDGE_ADDED = 'edge:added',
  EDGE_REMOVED = 'edge:removed',
  EDGE_UPDATED = 'edge:updated',
  GRAPH_CLEARED = 'graph:cleared',
  GRAPH_ANALYZED = 'graph:analyzed',
  GRAPH_OPTIMIZED = 'graph:optimized'
}

/**
 * Graph operation result
 */
export interface GraphOperationResult<T = any> {
  success: boolean;
  data?: T;
  error?: Error;
  timestamp: number;
  duration: number;
}
