/**
 * @fileoverview Graph optimization algorithms for B-Mad task graphs
 * @module @forge/bmad-graph/optimization
 */

import { Graph } from 'graphlib';
import {
  GraphNode,
  GraphEdge,
  OptimizationConfig,
  OptimizationAlgorithm,
  OptimizationObjective,
  OptimizationConstraint,
  ConstraintOperator,
  Recommendation,
  RecommendationType
} from '../types';
import { GraphAlgorithms } from '../algorithms/graph-algorithms';
import { CriticalPathAnalysis } from '../algorithms/critical-path';

/**
 * Graph optimization result
 */
export interface OptimizationResult {
  algorithm: OptimizationAlgorithm;
  objective: OptimizationObjective;
  originalValue: number;
  optimizedValue: number;
  improvement: number;
  recommendations: Recommendation[];
  modifications: GraphModification[];
  executionTime: number;
}

/**
 * Graph modification record
 */
export interface GraphModification {
  type: 'add_edge' | 'remove_edge' | 'modify_node' | 'parallelize' | 'serialize';
  target: string | string[];
  details: any;
}

/**
 * Graph optimizer for task scheduling and resource allocation
 */
export class GraphOptimizer {
  private graph: Graph;
  private nodes: Map<string, GraphNode>;
  private edges: Map<string, GraphEdge>;
  private config: OptimizationConfig;

  constructor(
    graph: Graph,
    nodes: Map<string, GraphNode>,
    edges: Map<string, GraphEdge>,
    config?: Partial<OptimizationConfig>
  ) {
    this.graph = graph;
    this.nodes = nodes;
    this.edges = edges;
    this.config = {
      algorithm: OptimizationAlgorithm.GREEDY,
      objective: OptimizationObjective.MINIMIZE_TIME,
      constraints: [],
      parameters: {},
      ...config
    };
  }

  /**
   * Optimize the graph based on configuration
   */
  async optimize(): Promise<OptimizationResult> {
    const startTime = Date.now();
    const originalValue = this.evaluateObjective();
    
    let result: OptimizationResult;

    switch (this.config.algorithm) {
      case OptimizationAlgorithm.GREEDY:
        result = await this.greedyOptimization();
        break;
      case OptimizationAlgorithm.DYNAMIC:
        result = await this.dynamicProgrammingOptimization();
        break;
      case OptimizationAlgorithm.GENETIC:
        result = await this.geneticAlgorithmOptimization();
        break;
      case OptimizationAlgorithm.SIMULATED_ANNEALING:
        result = await this.simulatedAnnealingOptimization();
        break;
      case OptimizationAlgorithm.PARTICLE_SWARM:
        result = await this.particleSwarmOptimization();
        break;
      default:
        result = await this.greedyOptimization();
    }

    result.originalValue = originalValue;
    result.improvement = ((originalValue - result.optimizedValue) / originalValue) * 100;
    result.executionTime = Date.now() - startTime;

    return result;
  }

  /**
   * Greedy optimization algorithm
   */
  private async greedyOptimization(): Promise<OptimizationResult> {
    const recommendations: Recommendation[] = [];
    const modifications: GraphModification[] = [];

    switch (this.config.objective) {
      case OptimizationObjective.MINIMIZE_TIME:
        this.optimizeForTime(recommendations, modifications);
        break;
      case OptimizationObjective.MINIMIZE_COST:
        this.optimizeForCost(recommendations, modifications);
        break;
      case OptimizationObjective.MAXIMIZE_THROUGHPUT:
        this.optimizeForThroughput(recommendations, modifications);
        break;
      case OptimizationObjective.BALANCE_LOAD:
        this.optimizeForLoadBalance(recommendations, modifications);
        break;
      case OptimizationObjective.MINIMIZE_RISK:
        this.optimizeForRisk(recommendations, modifications);
        break;
    }

    const optimizedValue = this.evaluateObjective();

    return {
      algorithm: OptimizationAlgorithm.GREEDY,
      objective: this.config.objective,
      originalValue: 0,
      optimizedValue,
      improvement: 0,
      recommendations,
      modifications,
      executionTime: 0
    };
  }

  /**
   * Optimize for minimum execution time
   */
  private optimizeForTime(
    recommendations: Recommendation[],
    modifications: GraphModification[]
  ): void {
    // Find parallelization opportunities
    const levels = this.identifyParallelizableLevels();
    
    levels.forEach((nodes, level) => {
      if (nodes.length > 1) {
        const estimatedSpeedup = this.calculateSpeedup(nodes);
        
        recommendations.push({
          type: RecommendationType.PARALLELIZE,
          priority: estimatedSpeedup,
          description: `Parallelize ${nodes.length} tasks at level ${level}`,
          impact: estimatedSpeedup,
          effort: 0.3,
          implementation: `Execute tasks ${nodes.join(', ')} concurrently`
        });

        modifications.push({
          type: 'parallelize',
          target: nodes,
          details: { level, speedup: estimatedSpeedup }
        });
      }
    });

    // Identify long-running tasks for optimization
    this.nodes.forEach((node, nodeId) => {
      if (node.metadata.estimatedDuration > 5000) {
        recommendations.push({
          type: RecommendationType.OPTIMIZE,
          priority: node.metadata.estimatedDuration / 1000,
          description: `Optimize long-running task ${nodeId}`,
          impact: 0.5,
          effort: 0.7,
          implementation: 'Consider caching, parallelization, or algorithmic improvements'
        });

        // Check if task can be split
        if (node.task.complexity === 'high' as any) {
          recommendations.push({
            type: RecommendationType.SPLIT,
            priority: 0.6,
            description: `Split complex task ${nodeId} into subtasks`,
            impact: 0.4,
            effort: 0.5,
            implementation: 'Decompose into smaller, parallel subtasks'
          });
        }
      }
    });

    // Identify redundant paths
    const redundantPaths = this.findRedundantPaths();
    redundantPaths.forEach(path => {
      recommendations.push({
        type: RecommendationType.REMOVE,
        priority: 0.3,
        description: `Remove redundant path: ${path.join(' -> ')}`,
        impact: 0.2,
        effort: 0.1,
        implementation: 'Eliminate unnecessary dependencies'
      });
    });
  }

  /**
   * Optimize for minimum cost
   */
  private optimizeForCost(
    recommendations: Recommendation[],
    modifications: GraphModification[]
  ): void {
    // Find expensive nodes
    const expensiveNodes = Array.from(this.nodes.entries())
      .filter(([_, node]) => {
        const cost = this.calculateNodeCost(node);
        return cost > 1000; // Threshold
      })
      .sort((a, b) => {
        return this.calculateNodeCost(b[1]) - this.calculateNodeCost(a[1]);
      });

    expensiveNodes.forEach(([nodeId, node]) => {
      const cost = this.calculateNodeCost(node);
      
      recommendations.push({
        type: RecommendationType.OPTIMIZE,
        priority: cost / 100,
        description: `Reduce cost of expensive task ${nodeId} (cost: ${cost})`,
        impact: cost / 10000,
        effort: 0.5,
        implementation: 'Use cheaper resources or optimize implementation'
      });

      // Check for caching opportunities
      const repeatCount = this.countSimilarTasks(node);
      if (repeatCount > 1) {
        recommendations.push({
          type: RecommendationType.CACHE,
          priority: repeatCount * 0.5,
          description: `Cache results of ${nodeId} (${repeatCount} similar tasks)`,
          impact: (repeatCount - 1) * cost / 10000,
          effort: 0.3,
          implementation: 'Implement result caching to avoid redundant computation'
        });
      }
    });
  }

  /**
   * Optimize for maximum throughput
   */
  private optimizeForThroughput(
    recommendations: Recommendation[],
    modifications: GraphModification[]
  ): void {
    // Identify bottleneck nodes
    const bottlenecks = this.findBottleneckNodes();
    
    bottlenecks.forEach(nodeId => {
      const node = this.nodes.get(nodeId)!;
      
      recommendations.push({
        type: RecommendationType.OPTIMIZE,
        priority: node.inDegree + node.outDegree,
        description: `Optimize bottleneck node ${nodeId}`,
        impact: 0.7,
        effort: 0.6,
        implementation: 'Increase capacity or parallelize processing'
      });

      // Check if node can be replicated
      if (this.canReplicate(node)) {
        recommendations.push({
          type: RecommendationType.PARALLELIZE,
          priority: 0.8,
          description: `Replicate node ${nodeId} for parallel processing`,
          impact: 0.6,
          effort: 0.4,
          implementation: 'Create multiple instances to handle load'
        });
      }
    });

    // Optimize pipeline stages
    const pipelineStages = this.identifyPipelineStages();
    pipelineStages.forEach((stage, index) => {
      const throughput = this.calculateStageThroughput(stage);
      
      if (throughput < 0.5) {
        recommendations.push({
          type: RecommendationType.OPTIMIZE,
          priority: 1 - throughput,
          description: `Optimize pipeline stage ${index} (throughput: ${throughput})`,
          impact: 0.5,
          effort: 0.5,
          implementation: 'Balance stage processing or add buffers'
        });
      }
    });
  }

  /**
   * Optimize for load balance
   */
  private optimizeForLoadBalance(
    recommendations: Recommendation[],
    modifications: GraphModification[]
  ): void {
    // Calculate load distribution
    const loadDistribution = this.calculateLoadDistribution();
    const imbalance = this.calculateLoadImbalance(loadDistribution);

    if (imbalance > 0.3) {
      // Find overloaded and underloaded levels
      const overloaded = loadDistribution.filter(l => l.load > 0.8);
      const underloaded = loadDistribution.filter(l => l.load < 0.3);

      overloaded.forEach(level => {
        recommendations.push({
          type: RecommendationType.BALANCE_LOAD,
          priority: level.load,
          description: `Redistribute load from level ${level.level}`,
          impact: 0.5,
          effort: 0.4,
          implementation: 'Move tasks to less loaded levels'
        });
      });

      // Suggest task migration
      this.suggestTaskMigration(overloaded, underloaded, recommendations);
    }

    // Check for uneven parallelization
    const parallelGroups = this.identifyParallelGroups();
    parallelGroups.forEach(group => {
      const variance = this.calculateGroupVariance(group);
      
      if (variance > 0.5) {
        recommendations.push({
          type: RecommendationType.BALANCE_LOAD,
          priority: variance,
          description: `Balance parallel group with ${group.length} tasks`,
          impact: 0.4,
          effort: 0.3,
          implementation: 'Redistribute work evenly across parallel tasks'
        });
      }
    });
  }

  /**
   * Optimize for minimum risk
   */
  private optimizeForRisk(
    recommendations: Recommendation[],
    modifications: GraphModification[]
  ): void {
    // Identify high-risk nodes
    const highRiskNodes = Array.from(this.nodes.entries())
      .filter(([_, node]) => {
        const risk = this.calculateNodeRisk(node);
        return risk > 0.7;
      })
      .sort((a, b) => {
        return this.calculateNodeRisk(b[1]) - this.calculateNodeRisk(a[1]);
      });

    highRiskNodes.forEach(([nodeId, node]) => {
      const risk = this.calculateNodeRisk(node);
      
      // Add redundancy for critical high-risk nodes
      if (node.metadata.criticalPath && risk > 0.8) {
        recommendations.push({
          type: RecommendationType.ADD_REDUNDANCY,
          priority: risk,
          description: `Add redundancy for critical high-risk task ${nodeId}`,
          impact: risk * 0.7,
          effort: 0.6,
          implementation: 'Implement fallback or backup execution path'
        });
      }

      // Add validation checkpoints
      recommendations.push({
        type: RecommendationType.ADD_VALIDATION,
        priority: risk * 0.8,
        description: `Add validation checkpoint for ${nodeId}`,
        impact: risk * 0.5,
        effort: 0.3,
        implementation: 'Insert validation step to catch failures early'
      });
    });

    // Identify single points of failure
    const spofs = this.findSinglePointsOfFailure();
    spofs.forEach(nodeId => {
      recommendations.push({
        type: RecommendationType.ELIMINATE_SPOF,
        priority: 0.9,
        description: `Eliminate single point of failure at ${nodeId}`,
        impact: 0.8,
        effort: 0.7,
        implementation: 'Add alternative paths or redundancy'
      });
    });
  }

  /**
   * Dynamic programming optimization
   */
  private async dynamicProgrammingOptimization(): Promise<OptimizationResult> {
    // Implement dynamic programming approach for optimal task scheduling
    const dp = new Map<string, number>();
    const choices = new Map<string, string[]>();
    
    // Sort nodes topologically
    const sorted = GraphAlgorithms.topologicalSort(this.graph).path;
    
    // Initialize base cases
    sorted.forEach(nodeId => {
      const node = this.nodes.get(nodeId);
      if (!node) return;
      
      const predecessors = this.graph.predecessors(nodeId) || [];
      if (predecessors.length === 0) {
        dp.set(nodeId, node.metadata.estimatedDuration || 0);
        choices.set(nodeId, [nodeId]);
      }
    });

    // Fill DP table
    sorted.forEach(nodeId => {
      const node = this.nodes.get(nodeId);
      if (!node) return;
      
      const predecessors = this.graph.predecessors(nodeId) || [];
      if (predecessors.length > 0) {
        let minCost = Infinity;
        let bestChoice: string[] = [];
        
        // Try different scheduling options
        predecessors.forEach(predId => {
          const predCost = dp.get(predId) || 0;
          const totalCost = predCost + (node.metadata.estimatedDuration || 0);
          
          if (totalCost < minCost) {
            minCost = totalCost;
            bestChoice = [...(choices.get(predId) || []), nodeId];
          }
        });
        
        dp.set(nodeId, minCost);
        choices.set(nodeId, bestChoice);
      }
    });

    // Find optimal solution
    const endNodes = sorted.filter(nodeId => {
      const successors = this.graph.successors(nodeId) || [];
      return successors.length === 0;
    });

    let optimalCost = Infinity;
    let optimalPath: string[] = [];
    
    endNodes.forEach(nodeId => {
      const cost = dp.get(nodeId) || Infinity;
      if (cost < optimalCost) {
        optimalCost = cost;
        optimalPath = choices.get(nodeId) || [];
      }
    });

    return {
      algorithm: OptimizationAlgorithm.DYNAMIC,
      objective: this.config.objective,
      originalValue: 0,
      optimizedValue: optimalCost,
      improvement: 0,
      recommendations: [],
      modifications: [],
      executionTime: 0
    };
  }

  /**
   * Genetic algorithm optimization
   */
  private async geneticAlgorithmOptimization(): Promise<OptimizationResult> {
    const populationSize = this.config.parameters?.populationSize || 100;
    const generations = this.config.parameters?.generations || 100;
    const mutationRate = this.config.parameters?.mutationRate || 0.1;
    const crossoverRate = this.config.parameters?.crossoverRate || 0.7;

    // Initialize population
    let population = this.initializePopulation(populationSize);
    let bestSolution = population[0];
    let bestFitness = this.evaluateFitness(bestSolution);

    for (let gen = 0; gen < generations; gen++) {
      // Evaluate fitness
      const fitness = population.map(individual => this.evaluateFitness(individual));
      
      // Find best in generation
      const maxFitness = Math.max(...fitness);
      const bestIndex = fitness.indexOf(maxFitness);
      
      if (maxFitness > bestFitness) {
        bestFitness = maxFitness;
        bestSolution = population[bestIndex];
      }

      // Selection
      const selected = this.tournamentSelection(population, fitness);
      
      // Crossover
      const offspring = this.crossover(selected, crossoverRate);
      
      // Mutation
      const mutated = this.mutate(offspring, mutationRate);
      
      // Create new generation
      population = mutated;
    }

    // Convert best solution to modifications
    const modifications = this.solutionToModifications(bestSolution);
    const recommendations = this.generateGeneticRecommendations(bestSolution);

    return {
      algorithm: OptimizationAlgorithm.GENETIC,
      objective: this.config.objective,
      originalValue: 0,
      optimizedValue: 1 / bestFitness, // Inverse for minimization
      improvement: 0,
      recommendations,
      modifications,
      executionTime: 0
    };
  }

  /**
   * Simulated annealing optimization
   */
  private async simulatedAnnealingOptimization(): Promise<OptimizationResult> {
    const initialTemp = this.config.parameters?.initialTemperature || 1000;
    const coolingRate = this.config.parameters?.coolingRate || 0.95;
    const minTemp = this.config.parameters?.minTemperature || 0.001;
    const iterations = this.config.parameters?.iterations || 1000;

    let currentSolution = this.generateInitialSolution();
    let currentCost = this.evaluateSolution(currentSolution);
    let bestSolution = currentSolution;
    let bestCost = currentCost;
    let temperature = initialTemp;

    while (temperature > minTemp) {
      for (let i = 0; i < iterations; i++) {
        // Generate neighbor solution
        const neighbor = this.generateNeighbor(currentSolution);
        const neighborCost = this.evaluateSolution(neighbor);
        
        // Calculate acceptance probability
        const delta = neighborCost - currentCost;
        const acceptanceProbability = delta < 0 ? 1 : Math.exp(-delta / temperature);
        
        // Accept or reject
        if (Math.random() < acceptanceProbability) {
          currentSolution = neighbor;
          currentCost = neighborCost;
          
          if (currentCost < bestCost) {
            bestSolution = currentSolution;
            bestCost = currentCost;
          }
        }
      }
      
      // Cool down
      temperature *= coolingRate;
    }

    const modifications = this.solutionToModifications(bestSolution);
    const recommendations = this.generateAnnealingRecommendations(bestSolution);

    return {
      algorithm: OptimizationAlgorithm.SIMULATED_ANNEALING,
      objective: this.config.objective,
      originalValue: 0,
      optimizedValue: bestCost,
      improvement: 0,
      recommendations,
      modifications,
      executionTime: 0
    };
  }

  /**
   * Particle swarm optimization
   */
  private async particleSwarmOptimization(): Promise<OptimizationResult> {
    const swarmSize = this.config.parameters?.swarmSize || 50;
    const iterations = this.config.parameters?.iterations || 100;
    const inertia = this.config.parameters?.inertia || 0.7;
    const cognitive = this.config.parameters?.cognitive || 1.5;
    const social = this.config.parameters?.social || 1.5;

    // Initialize particles
    const particles = this.initializeParticles(swarmSize);
    let globalBest = particles[0].position;
    let globalBestFitness = this.evaluateSolution(globalBest);

    for (let iter = 0; iter < iterations; iter++) {
      particles.forEach(particle => {
        // Evaluate fitness
        const fitness = this.evaluateSolution(particle.position);
        
        // Update personal best
        if (fitness < particle.bestFitness) {
          particle.bestPosition = [...particle.position];
          particle.bestFitness = fitness;
        }
        
        // Update global best
        if (fitness < globalBestFitness) {
          globalBest = [...particle.position];
          globalBestFitness = fitness;
        }
        
        // Update velocity and position
        this.updateParticle(particle, globalBest, inertia, cognitive, social);
      });
    }

    const modifications = this.solutionToModifications(globalBest);
    const recommendations = this.generateSwarmRecommendations(globalBest);

    return {
      algorithm: OptimizationAlgorithm.PARTICLE_SWARM,
      objective: this.config.objective,
      originalValue: 0,
      optimizedValue: globalBestFitness,
      improvement: 0,
      recommendations,
      modifications,
      executionTime: 0
    };
  }

  // Helper methods

  private evaluateObjective(): number {
    switch (this.config.objective) {
      case OptimizationObjective.MINIMIZE_TIME:
        return this.calculateTotalTime();
      case OptimizationObjective.MINIMIZE_COST:
        return this.calculateTotalCost();
      case OptimizationObjective.MAXIMIZE_THROUGHPUT:
        return 1 / this.calculateThroughput();
      case OptimizationObjective.BALANCE_LOAD:
        return this.calculateLoadImbalance(this.calculateLoadDistribution());
      case OptimizationObjective.MINIMIZE_RISK:
        return this.calculateTotalRisk();
      default:
        return 0;
    }
  }

  private calculateTotalTime(): number {
    const cpa = new CriticalPathAnalysis(this.graph, this.nodes);
    const criticalPath = cpa.calculate();
    return criticalPath.duration;
  }

  private calculateTotalCost(): number {
    let totalCost = 0;
    this.nodes.forEach(node => {
      totalCost += this.calculateNodeCost(node);
    });
    return totalCost;
  }

  private calculateNodeCost(node: GraphNode): number {
    const resources = node.metadata.resourceRequirements;
    const duration = node.metadata.estimatedDuration || 0;
    
    // Simple cost model
    const cpuCost = (resources.cpu || 0) * 0.1;
    const memoryCost = (resources.memory || 0) * 0.05;
    const timeCost = duration * 0.001;
    
    return cpuCost + memoryCost + timeCost;
  }

  private calculateThroughput(): number {
    const totalDuration = this.calculateTotalTime();
    const nodeCount = this.nodes.size;
    return nodeCount / totalDuration;
  }

  private calculateTotalRisk(): number {
    let totalRisk = 0;
    this.nodes.forEach(node => {
      totalRisk += this.calculateNodeRisk(node);
    });
    return totalRisk / this.nodes.size;
  }

  private calculateNodeRisk(node: GraphNode): number {
    const risk = node.metadata.risk;
    return risk.impact * risk.probability;
  }

  private identifyParallelizableLevels(): Map<number, string[]> {
    const levels = new Map<number, string[]>();
    
    this.nodes.forEach((node, nodeId) => {
      const level = node.level || 0;
      if (!levels.has(level)) {
        levels.set(level, []);
      }
      
      // Check if node can be parallelized with others at same level
      const canParallelize = this.canParallelizeWithLevel(nodeId, level);
      if (canParallelize) {
        levels.get(level)!.push(nodeId);
      }
    });
    
    return levels;
  }

  private canParallelizeWithLevel(nodeId: string, level: number): boolean {
    // Check if node has dependencies on other nodes at same level
    const levelNodes = Array.from(this.nodes.entries())
      .filter(([_, n]) => n.level === level)
      .map(([id, _]) => id);
    
    const predecessors = this.graph.predecessors(nodeId) || [];
    const hasLevelDependency = predecessors.some(pred => levelNodes.includes(pred));
    
    return !hasLevelDependency;
  }

  private calculateSpeedup(nodes: string[]): number {
    // Amdahl's Law
    const parallelFraction = nodes.length / this.nodes.size;
    const speedup = 1 / (1 - parallelFraction + parallelFraction / nodes.length);
    return speedup;
  }

  private findRedundantPaths(): string[][] {
    const redundantPaths: string[][] = [];
    
    // Find nodes with multiple paths between them
    this.nodes.forEach((_, sourceId) => {
      this.nodes.forEach((_, targetId) => {
        if (sourceId !== targetId) {
          const paths = GraphAlgorithms.findAllPaths(this.graph, sourceId, targetId, 5);
          if (paths.length > 1) {
            // Check if paths are truly redundant
            const redundant = paths.slice(1).filter(path => {
              return this.isRedundantPath(path, paths[0]);
            });
            redundantPaths.push(...redundant);
          }
        }
      });
    });
    
    return redundantPaths;
  }

  private isRedundantPath(path1: string[], path2: string[]): boolean {
    // Simple check: paths with same start and end but different middle
    if (path1[0] === path2[0] && path1[path1.length - 1] === path2[path2.length - 1]) {
      // Check if one path subsumes the other
      const path1Set = new Set(path1);
      const path2Set = new Set(path2);
      
      return path1.every(node => path2Set.has(node)) || 
             path2.every(node => path1Set.has(node));
    }
    return false;
  }

  private countSimilarTasks(node: GraphNode): number {
    let count = 0;
    
    this.nodes.forEach(other => {
      if (this.areSimilarTasks(node, other)) {
        count++;
      }
    });
    
    return count;
  }

  private areSimilarTasks(node1: GraphNode, node2: GraphNode): boolean {
    // Check task similarity based on type and complexity
    return node1.task.type === node2.task.type &&
           node1.task.complexity === node2.task.complexity;
  }

  private findBottleneckNodes(): string[] {
    const bottlenecks: string[] = [];
    
    this.nodes.forEach((node, nodeId) => {
      // High fan-in or fan-out indicates bottleneck
      if (node.inDegree > 5 || node.outDegree > 5) {
        bottlenecks.push(nodeId);
      }
      
      // Long duration on critical path
      if (node.metadata.criticalPath && node.metadata.estimatedDuration > 5000) {
        bottlenecks.push(nodeId);
      }
    });
    
    return [...new Set(bottlenecks)];
  }

  private canReplicate(node: GraphNode): boolean {
    // Check if node is stateless and can be replicated
    return !node.task.stateful && node.task.idempotent;
  }

  private identifyPipelineStages(): string[][] {
    const stages: string[][] = [];
    const levels = new Map<number, string[]>();
    
    // Group nodes by level
    this.nodes.forEach((node, nodeId) => {
      const level = node.level || 0;
      if (!levels.has(level)) {
        levels.set(level, []);
      }
      levels.get(level)!.push(nodeId);
    });
    
    // Convert to array
    Array.from(levels.values()).forEach(level => {
      stages.push(level);
    });
    
    return stages;
  }

  private calculateStageThroughput(stage: string[]): number {
    // Calculate throughput as inverse of max duration in stage
    let maxDuration = 0;
    
    stage.forEach(nodeId => {
      const node = this.nodes.get(nodeId);
      if (node) {
        maxDuration = Math.max(maxDuration, node.metadata.estimatedDuration || 0);
      }
    });
    
    return maxDuration > 0 ? 1 / maxDuration : 0;
  }

  private calculateLoadDistribution(): Array<{ level: number; load: number }> {
    const distribution: Array<{ level: number; load: number }> = [];
    const levels = new Map<number, number>();
    
    // Calculate total work per level
    this.nodes.forEach(node => {
      const level = node.level || 0;
      const work = node.metadata.estimatedDuration || 0;
      levels.set(level, (levels.get(level) || 0) + work);
    });
    
    // Normalize
    const maxWork = Math.max(...Array.from(levels.values()));
    
    levels.forEach((work, level) => {
      distribution.push({
        level,
        load: maxWork > 0 ? work / maxWork : 0
      });
    });
    
    return distribution;
  }

  private calculateLoadImbalance(distribution: Array<{ level: number; load: number }>): number {
    if (distribution.length === 0) return 0;
    
    const loads = distribution.map(d => d.load);
    const mean = loads.reduce((sum, load) => sum + load, 0) / loads.length;
    const variance = loads.reduce((sum, load) => sum + Math.pow(load - mean, 2), 0) / loads.length;
    
    return Math.sqrt(variance);
  }

  private suggestTaskMigration(
    overloaded: Array<{ level: number; load: number }>,
    underloaded: Array<{ level: number; load: number }>,
    recommendations: Recommendation[]
  ): void {
    overloaded.forEach(over => {
      underloaded.forEach(under => {
        if (Math.abs(over.level - under.level) === 1) {
          recommendations.push({
            type: RecommendationType.MIGRATE,
            priority: over.load - under.load,
            description: `Migrate tasks from level ${over.level} to level ${under.level}`,
            impact: 0.4,
            effort: 0.5,
            implementation: 'Move independent tasks to balance load'
          });
        }
      });
    });
  }

  private identifyParallelGroups(): string[][] {
    const groups: string[][] = [];
    const visited = new Set<string>();
    
    this.nodes.forEach((node, nodeId) => {
      if (!visited.has(nodeId)) {
        const group = this.findParallelGroup(nodeId, visited);
        if (group.length > 1) {
          groups.push(group);
        }
      }
    });
    
    return groups;
  }

  private findParallelGroup(nodeId: string, visited: Set<string>): string[] {
    const group: string[] = [nodeId];
    visited.add(nodeId);
    
    const node = this.nodes.get(nodeId);
    if (!node) return group;
    
    // Find nodes at same level with no dependencies between them
    this.nodes.forEach((other, otherId) => {
      if (!visited.has(otherId) && other.level === node.level) {
        if (!this.graph.hasEdge(nodeId, otherId) && !this.graph.hasEdge(otherId, nodeId)) {
          group.push(otherId);
          visited.add(otherId);
        }
      }
    });
    
    return group;
  }

  private calculateGroupVariance(group: string[]): number {
    const durations = group.map(nodeId => {
      const node = this.nodes.get(nodeId);
      return node?.metadata.estimatedDuration || 0;
    });
    
    const mean = durations.reduce((sum, d) => sum + d, 0) / durations.length;
    const variance = durations.reduce((sum, d) => sum + Math.pow(d - mean, 2), 0) / durations.length;
    
    return Math.sqrt(variance) / mean; // Coefficient of variation
  }

  private findSinglePointsOfFailure(): string[] {
    const spofs: string[] = [];
    const articulations = GraphAlgorithms.findArticulationPoints(this.graph);
    
    articulations.forEach(nodeId => {
      const node = this.nodes.get(nodeId);
      if (node && node.metadata.criticalPath) {
        spofs.push(nodeId);
      }
    });
    
    return spofs;
  }

  // Genetic algorithm helpers
  
  private initializePopulation(size: number): any[] {
    const population: any[] = [];
    
    for (let i = 0; i < size; i++) {
      population.push(this.generateRandomSolution());
    }
    
    return population;
  }

  private generateRandomSolution(): any {
    // Represent solution as task ordering with parallelization flags
    const nodes = Array.from(this.nodes.keys());
    const solution = {
      ordering: this.shuffleArray([...nodes]),
      parallel: new Map<string, boolean>()
    };
    
    nodes.forEach(nodeId => {
      solution.parallel.set(nodeId, Math.random() > 0.5);
    });
    
    return solution;
  }

  private evaluateFitness(solution: any): number {
    // Evaluate based on objective
    // Lower is better for minimization objectives
    const value = this.evaluateSolution(solution);
    return 1 / (1 + value); // Convert to fitness (higher is better)
  }

  private evaluateSolution(solution: any): number {
    // Calculate objective value for given solution
    // This would involve simulating the execution with the given ordering
    return Math.random() * 1000; // Placeholder
  }

  private tournamentSelection(population: any[], fitness: number[]): any[] {
    const selected: any[] = [];
    const tournamentSize = 3;
    
    for (let i = 0; i < population.length; i++) {
      const tournament: number[] = [];
      
      for (let j = 0; j < tournamentSize; j++) {
        tournament.push(Math.floor(Math.random() * population.length));
      }
      
      const winner = tournament.reduce((best, current) => {
        return fitness[current] > fitness[best] ? current : best;
      });
      
      selected.push(population[winner]);
    }
    
    return selected;
  }

  private crossover(parents: any[], rate: number): any[] {
    const offspring: any[] = [];
    
    for (let i = 0; i < parents.length; i += 2) {
      if (Math.random() < rate && i + 1 < parents.length) {
        const [child1, child2] = this.performCrossover(parents[i], parents[i + 1]);
        offspring.push(child1, child2);
      } else {
        offspring.push(parents[i]);
        if (i + 1 < parents.length) {
          offspring.push(parents[i + 1]);
        }
      }
    }
    
    return offspring;
  }

  private performCrossover(parent1: any, parent2: any): [any, any] {
    // Order crossover for task ordering
    const point = Math.floor(Math.random() * parent1.ordering.length);
    
    const child1 = {
      ordering: [...parent1.ordering.slice(0, point)],
      parallel: new Map(parent1.parallel)
    };
    
    const child2 = {
      ordering: [...parent2.ordering.slice(0, point)],
      parallel: new Map(parent2.parallel)
    };
    
    // Fill remaining positions
    parent2.ordering.forEach((node: string) => {
      if (!child1.ordering.includes(node)) {
        child1.ordering.push(node);
      }
    });
    
    parent1.ordering.forEach((node: string) => {
      if (!child2.ordering.includes(node)) {
        child2.ordering.push(node);
      }
    });
    
    return [child1, child2];
  }

  private mutate(population: any[], rate: number): any[] {
    return population.map(individual => {
      if (Math.random() < rate) {
        return this.performMutation(individual);
      }
      return individual;
    });
  }

  private performMutation(individual: any): any {
    const mutated = {
      ordering: [...individual.ordering],
      parallel: new Map(individual.parallel)
    };
    
    // Swap mutation for ordering
    const i = Math.floor(Math.random() * mutated.ordering.length);
    const j = Math.floor(Math.random() * mutated.ordering.length);
    [mutated.ordering[i], mutated.ordering[j]] = [mutated.ordering[j], mutated.ordering[i]];
    
    // Flip mutation for parallelization
    const nodeToFlip = mutated.ordering[Math.floor(Math.random() * mutated.ordering.length)];
    mutated.parallel.set(nodeToFlip, !mutated.parallel.get(nodeToFlip));
    
    return mutated;
  }

  private solutionToModifications(solution: any): GraphModification[] {
    // Convert solution representation to graph modifications
    return [];
  }

  private generateGeneticRecommendations(solution: any): Recommendation[] {
    return [];
  }

  // Simulated annealing helpers
  
  private generateInitialSolution(): any {
    return this.generateRandomSolution();
  }

  private generateNeighbor(solution: any): any {
    return this.performMutation(solution);
  }

  private generateAnnealingRecommendations(solution: any): Recommendation[] {
    return [];
  }

  // Particle swarm helpers
  
  private initializeParticles(size: number): any[] {
    const particles: any[] = [];
    
    for (let i = 0; i < size; i++) {
      const position = this.generateRandomSolution();
      particles.push({
        position,
        velocity: this.generateRandomVelocity(),
        bestPosition: position,
        bestFitness: Infinity
      });
    }
    
    return particles;
  }

  private generateRandomVelocity(): any {
    // Velocity represents changes to the solution
    return {
      swaps: [],
      parallelChanges: []
    };
  }

  private updateParticle(
    particle: any,
    globalBest: any,
    inertia: number,
    cognitive: number,
    social: number
  ): void {
    // Update velocity and position based on PSO equations
    // This is a simplified version for discrete optimization
  }

  private generateSwarmRecommendations(solution: any): Recommendation[] {
    return [];
  }

  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    return shuffled;
  }
}

// Additional recommendation types
interface RecommendationType {
  ADD_REDUNDANCY: 'add_redundancy';
  ADD_VALIDATION: 'add_validation';
  ELIMINATE_SPOF: 'eliminate_spof';
  BALANCE_LOAD: 'balance_load';
  MIGRATE: 'migrate';
}
