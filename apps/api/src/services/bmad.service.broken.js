/**
 * B-Mad Service
 *
 * Orchestrates B-Mad (Break-Model-Analyze-Deliver) workflow using real FORGE libraries.
 * This service bypasses the broken @forge/bmad-integration layer and uses
 * individual B-Mad components directly.
 *
 * Components used:
 * - @forge/bmad-decomposer: Task decomposition engine
 * - @forge/bmad-mapper: Task-to-contract mapping
 * - @forge/bmad-validator: Recursive validation
 * - @forge/bmad-aggregator: Result aggregation
 * - @forge/bmad-graph: Task graph management
 * - @forge/bmad-reports: Report generation
 */

import { DecompositionEngine } from '@forge/bmad-decomposer';
import { TaskContractMapper } from '@forge/bmad-mapper';
import { RecursiveValidator } from '@forge/bmad-validator';
import { AggregationEngine } from '@forge/bmad-aggregator';
import { GraphManager, createGraphFromTasks } from '@forge/bmad-graph';
import { ReportGenerator } from '@forge/bmad-reports';

class BMadService {
  constructor() {
    this.decomposer = null;
    this.mapper = null;
    this.validator = null;
    this.aggregator = null;
    this.graphManager = null;
    this.reporter = null;

    // Track active pipelines
    this.pipelines = new Map();

    // Track tasks and their decomposition results
    this.tasks = new Map();

    // Service state
    this.initialized = false;
    this.initPromise = null;
  }

  /**
   * Initialize B-Mad components
   */
  async initialize() {
    if (this.initialized) {
      return;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      console.log('[BMAD SERVICE] Initializing B-Mad components...');

      try {
        // Initialize decomposition engine
        this.decomposer = new DecompositionEngine({
          maxDepth: 10,
          maxBreadth: 100,
          atomicTaskSize: 100,
          parallelizationThreshold: 0.3,
          confidenceThreshold: 0.8,
          enableCaching: true,
          enableValidation: true
        });

        // Initialize task-contract mapper
        this.mapper = new TaskContractMapper({
          mode: 'adaptive',
          strategy: 'hybrid',
          maxDepth: 10,
          timeout: 30000,
          cache: true,
          validateOutput: true,
          traceability: true,
          optimization: true,
          learning: true
        });

        // Initialize recursive validator
        this.validator = new RecursiveValidator({
          maxDepth: 10,
          timeout: 30000,
          enableCheckpoints: true,
          enableConfidence: true,
          strictMode: false
        });

        // Initialize aggregation engine
        this.aggregator = new AggregationEngine({
          strategy: 'weighted',
          conflictResolution: 'automatic',
          maxDepth: 10,
          parallelism: 4,
          timeout: 30000,
          enableCaching: true,
          enableMetrics: true
        });

        // Initialize graph manager
        this.graphManager = new GraphManager('bmad-pipeline');

        // Initialize report generator
        this.reporter = new ReportGenerator('production');

        this.initialized = true;
        console.log('[BMAD SERVICE] Initialization complete');
      } catch (error) {
        console.error('[BMAD SERVICE] Initialization failed:', error);
        throw error;
      }
    })();

    return this.initPromise;
  }

  /**
   * Ensure service is initialized
   */
  async _ensureInitialized() {
    if (!this.initialized) {
      await this.initialize();
    }
  }

  /**
   * 1. DECOMPOSE: Break down a complex task into atomic units
   *
   * @param {Object} task - Task to decompose
   * @param {Object} options - Decomposition options
   * @returns {Object} Decomposition result with subtasks
   */
  async decompose(task, options = {}) {
    await this._ensureInitialized();

    console.log(`[BMAD SERVICE] Decomposing task: ${task.description || task.prompt || 'unnamed'}`);
    const startTime = Date.now();

    try {
      // Ensure task has required structure
      const bmadTask = this._ensureBMadTask(task);

      // Store original task
      this.tasks.set(bmadTask.id, {
        original: task,
        bmadTask,
        decomposed: null,
        mapped: null,
        validated: null,
        aggregated: null
      });

      // Decompose using DecompositionEngine
      const decompositionResult = await this.decomposer.decompose(bmadTask, {
        maxDepth: options.maxDepth || 10,
        validate: options.validate !== false
      });

      // Store decomposition result
      const taskData = this.tasks.get(bmadTask.id);
      taskData.decomposed = decompositionResult;

      // Create pipeline from decomposition
      const pipelineId = this._createPipeline(bmadTask.id, decompositionResult);

      const duration = Date.now() - startTime;

      return {
        success: true,
        taskId: bmadTask.id,
        pipelineId,
        subtasks: decompositionResult.atomicTasks,
        taskTree: decompositionResult.taskTree,
        dependencies: Array.from(decompositionResult.dependencies.entries()).map(([taskId, deps]) => ({
          taskId,
          dependsOn: Array.from(deps)
        })),
        executionOrder: decompositionResult.executionOrder,
        statistics: {
          totalTasks: decompositionResult.statistics.totalTasks,
          atomicTasks: decompositionResult.statistics.atomicTasks,
          maxDepth: decompositionResult.statistics.maxDepth,
          decompositionTime: decompositionResult.statistics.decompositionTime,
          confidence: decompositionResult.statistics.confidence
        },
        validation: decompositionResult.validation,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error('[BMAD SERVICE] Decomposition failed:', error);
      return {
        success: false,
        error: error.message,
        taskId: task.id,
        duration: `${Date.now() - startTime}ms`,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * 2. MAP DEPENDENCIES: Analyze task dependencies and execution graph
   *
   * @param {string} taskId - Task ID to analyze
   * @returns {Object} Dependency analysis with critical path
   */
  async mapDependencies(taskId) {
    await this._ensureInitialized();

    console.log(`[BMAD SERVICE] Mapping dependencies for task: ${taskId}`);
    const startTime = Date.now();

    try {
      const taskData = this.tasks.get(taskId);
      if (!taskData || !taskData.decomposed) {
        throw new Error(`Task ${taskId} not found or not decomposed`);
      }

      // Get pipeline
      const pipelineId = this._findPipelineByTaskId(taskId);
      const pipeline = this.pipelines.get(pipelineId);
      if (!pipeline) {
        throw new Error(`Pipeline not found for task ${taskId}`);
      }

      // Analyze graph
      const analysis = await pipeline.graphManager.analyzeGraph();

      // Get critical path
      const criticalPath = pipeline.graphManager.findCriticalPath();

      // Get graph statistics
      const statistics = pipeline.graphManager.getStatistics();

      const duration = Date.now() - startTime;

      return {
        success: true,
        taskId,
        pipelineId,
        dependencies: {
          graph: {
            nodes: statistics.nodeCount,
            edges: statistics.edgeCount,
            depth: statistics.depth,
            width: statistics.width
          },
          criticalPath: {
            tasks: criticalPath.nodes,
            duration: criticalPath.duration,
            slack: criticalPath.slack
          },
          bottlenecks: analysis.bottlenecks.map(b => ({
            taskId: b.nodeId,
            type: b.type,
            severity: b.severity,
            impact: b.impact,
            suggestion: b.suggestion
          })),
          parallelization: {
            factor: statistics.parallelizationFactor,
            opportunities: analysis.recommendations
              .filter(r => r.type === 'parallelize')
              .map(r => ({
                priority: r.priority,
                description: r.description,
                impact: r.impact,
                effort: r.effort
              }))
          }
        },
        analysis,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error('[BMAD SERVICE] Dependency mapping failed:', error);
      return {
        success: false,
        error: error.message,
        taskId,
        duration: `${Date.now() - startTime}ms`,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * 3. ASSEMBLE: Aggregate results from subtasks
   *
   * @param {string} taskId - Task ID to assemble
   * @returns {Object} Aggregated results
   */
  async assemble(taskId) {
    await this._ensureInitialized();

    console.log(`[BMAD SERVICE] Assembling results for task: ${taskId}`);
    const startTime = Date.now();

    try {
      const taskData = this.tasks.get(taskId);
      if (!taskData || !taskData.decomposed) {
        throw new Error(`Task ${taskId} not found or not decomposed`);
      }

      // Get subtask results
      // In a real implementation, these would come from actual task execution
      // For now, we'll use the decomposed atomic tasks
      const subtasks = taskData.decomposed.atomicTasks.map(atomic => ({
        ...taskData.bmadTask,
        id: atomic.id,
        name: atomic.name,
        description: atomic.description,
        type: atomic.type,
        confidence: atomic.confidence,
        result: {
          output: {
            status: 'completed',
            data: { atomicTaskId: atomic.id },
            confidence: atomic.confidence
          }
        },
        metadata: {
          ...taskData.bmadTask.metadata,
          atomicTaskId: atomic.id,
          weight: atomic.confidence
        }
      }));

      // Aggregate using AggregationEngine
      const aggregationResult = await this.aggregator.aggregate(subtasks, {
        strategy: 'weighted',
        conflictResolution: 'automatic'
      });

      // Store aggregation result
      taskData.aggregated = aggregationResult;

      const duration = Date.now() - startTime;

      return {
        success: true,
        taskId,
        aggregation: {
          status: aggregationResult.status,
          strategy: aggregationResult.strategy,
          confidence: aggregationResult.confidence,
          items: aggregationResult.items.length,
          conflicts: {
            detected: aggregationResult.conflicts.length,
            resolved: aggregationResult.resolvedConflicts.length,
            details: aggregationResult.conflicts.map(c => ({
              type: c.type,
              items: c.items,
              severity: c.severity
            }))
          },
          metrics: {
            totalItems: aggregationResult.metrics.totalItems,
            processedItems: aggregationResult.metrics.processedItems,
            averageConfidence: aggregationResult.metrics.averageConfidence,
            processingTime: aggregationResult.metrics.processingTime,
            qualityScore: aggregationResult.metrics.qualityScore,
            strategyEfficiency: aggregationResult.metrics.strategyEfficiency
          }
        },
        finalOutput: aggregationResult.finalOutput,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error('[BMAD SERVICE] Assembly failed:', error);
      return {
        success: false,
        error: error.message,
        taskId,
        duration: `${Date.now() - startTime}ms`,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * 4. DELIVER: Generate final delivery report
   *
   * @param {string} taskId - Task ID to deliver
   * @returns {Object} Delivery report
   */
  async deliver(taskId) {
    await this._ensureInitialized();

    console.log(`[BMAD SERVICE] Delivering results for task: ${taskId}`);
    const startTime = Date.now();

    try {
      const taskData = this.tasks.get(taskId);
      if (!taskData) {
        throw new Error(`Task ${taskId} not found`);
      }

      // Build execution summary for report
      const execution = {
        id: taskId,
        task: taskData.bmadTask,
        decomposition: taskData.decomposed,
        aggregation: taskData.aggregated,
        startTime: taskData.bmadTask.metadata.createdAt,
        endTime: Date.now(),
        duration: Date.now() - taskData.bmadTask.metadata.createdAt,
        status: taskData.aggregated ? taskData.aggregated.status : 'in-progress',
        confidence: taskData.aggregated ? taskData.aggregated.confidence : 0
      };

      // Generate report using ReportGenerator
      const report = await this.reporter.generate(execution, {
        type: 'comprehensive',
        format: 'json',
        includeVisualizations: false,
        includeRecommendations: true,
        includeTechnicalDetails: true
      });

      const duration = Date.now() - startTime;

      return {
        success: true,
        taskId,
        report: {
          id: report.id,
          type: report.type,
          format: report.format,
          executionSummary: {
            taskId: report.execution?.id || taskId,
            status: execution.status,
            confidence: execution.confidence,
            duration: `${execution.duration}ms`,
            subtasks: taskData.decomposed?.statistics.atomicTasks || 0
          },
          findings: report.findings || {
            passed: taskData.aggregated?.status === 'completed',
            errors: taskData.aggregated?.conflicts.length || 0,
            warnings: 0,
            suggestions: report.recommendations?.length || 0
          },
          recommendations: report.recommendations || [],
          metadata: report.metadata || {
            generatedAt: new Date().toISOString(),
            generator: 'bmad-service',
            version: '1.0.0'
          }
        },
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error('[BMAD SERVICE] Delivery failed:', error);
      return {
        success: false,
        error: error.message,
        taskId,
        duration: `${Date.now() - startTime}ms`,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * 5. GET PIPELINE: Get pipeline status and progress
   *
   * @param {string} pipelineId - Pipeline ID
   * @returns {Object} Pipeline status
   */
  async getPipeline(pipelineId) {
    await this._ensureInitialized();

    console.log(`[BMAD SERVICE] Getting pipeline status: ${pipelineId}`);
    const startTime = Date.now();

    try {
      const pipeline = this.pipelines.get(pipelineId);
      if (!pipeline) {
        throw new Error(`Pipeline ${pipelineId} not found`);
      }

      const taskData = this.tasks.get(pipeline.taskId);
      const statistics = pipeline.graphManager.getStatistics();
      const graph = pipeline.graphManager.getGraph();

      const duration = Date.now() - startTime;

      return {
        success: true,
        pipelineId,
        taskId: pipeline.taskId,
        status: pipeline.status,
        phases: {
          decompose: {
            completed: !!taskData.decomposed,
            statistics: taskData.decomposed?.statistics
          },
          map: {
            completed: pipeline.dependenciesMapped,
            graph: {
              nodes: statistics.nodeCount,
              edges: statistics.edgeCount,
              depth: statistics.depth
            }
          },
          assemble: {
            completed: !!taskData.aggregated,
            confidence: taskData.aggregated?.confidence
          },
          deliver: {
            completed: pipeline.delivered
          }
        },
        progress: {
          totalTasks: taskData.decomposed?.statistics.totalTasks || 0,
          completedTasks: pipeline.completedTasks,
          pendingTasks: (taskData.decomposed?.statistics.totalTasks || 0) - pipeline.completedTasks,
          percentage: taskData.decomposed?.statistics.totalTasks
            ? Math.round((pipeline.completedTasks / taskData.decomposed.statistics.totalTasks) * 100)
            : 0
        },
        metadata: {
          createdAt: pipeline.createdAt,
          updatedAt: pipeline.updatedAt,
          duration: `${Date.now() - new Date(pipeline.createdAt).getTime()}ms`
        },
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error('[BMAD SERVICE] Pipeline retrieval failed:', error);
      return {
        success: false,
        error: error.message,
        pipelineId,
        duration: `${Date.now() - startTime}ms`,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Helper: Ensure task has B-Mad structure
   */
  _ensureBMadTask(task) {
    const now = Date.now();

    return {
      id: task.id || `task-${now}`,
      name: task.name || 'Unnamed Task',
      description: task.description || task.prompt || 'No description',
      type: task.type || 'composite',
      complexity: task.complexity || 2, // moderate
      level: task.level || 0,
      dependencies: task.dependencies || [],
      children: task.children || [],
      status: task.status || 'pending',
      confidence: task.confidence || 0.8,
      metadata: {
        createdAt: now,
        updatedAt: now,
        createdBy: 'bmad-service',
        version: '1.0.0',
        tags: task.tags || [],
        priority: task.priority || 1,
        estimatedDuration: task.estimatedDuration || 1000,
        resourceRequirements: task.resourceRequirements || {
          cpu: 1,
          memory: 256,
          disk: 100,
          network: 10
        }
      }
    };
  }

  /**
   * Helper: Create pipeline from decomposition result
   */
  _createPipeline(taskId, decompositionResult) {
    const pipelineId = `pipeline-${taskId}-${Date.now()}`;

    // Create new graph manager for this pipeline
    const graphManager = new GraphManager(pipelineId);

    // Add nodes for each atomic task
    decompositionResult.atomicTasks.forEach(atomic => {
      graphManager.addNode({
        id: atomic.id,
        task: atomic,
        depth: atomic.depth,
        level: 0,
        inDegree: 0,
        outDegree: 0,
        metadata: {
          estimatedDuration: atomic.executionTime,
          criticalPath: false,
          slack: 0,
          resourceRequirements: {
            cpu: 1,
            memory: 128,
            disk: 10,
            network: 1
          },
          performance: {},
          risk: {
            level: 'low',
            factors: [],
            impact: 0,
            probability: 0
          }
        },
        status: 'pending'
      });
    });

    // Add edges for dependencies
    decompositionResult.dependencies.forEach((deps, taskId) => {
      deps.forEach(depId => {
        graphManager.addEdge(depId, taskId, {
          type: 'dependency',
          weight: 1,
          metadata: {
            strength: 'normal',
            transferCost: 0,
            latency: 0,
            reliability: 1,
            optional: false
          }
        });
      });
    });

    // Store pipeline
    this.pipelines.set(pipelineId, {
      id: pipelineId,
      taskId,
      graphManager,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      completedTasks: 0,
      dependenciesMapped: false,
      delivered: false
    });

    return pipelineId;
  }

  /**
   * Helper: Find pipeline by task ID
   */
  _findPipelineByTaskId(taskId) {
    for (const [pipelineId, pipeline] of this.pipelines.entries()) {
      if (pipeline.taskId === taskId) {
        return pipelineId;
      }
    }
    return null;
  }

  /**
   * Get service metrics
   */
  getMetrics() {
    return {
      pipelines: {
        total: this.pipelines.size,
        active: Array.from(this.pipelines.values()).filter(p => p.status === 'active').length
      },
      tasks: {
        total: this.tasks.size,
        decomposed: Array.from(this.tasks.values()).filter(t => t.decomposed).length,
        aggregated: Array.from(this.tasks.values()).filter(t => t.aggregated).length
      },
      components: {
        decomposer: this.decomposer ? this.decomposer.getStatistics() : null,
        mapper: this.mapper ? this.mapper.getStats() : null,
        aggregator: this.aggregator ? this.aggregator.getMetrics() : null
      }
    };
  }
}

// Export singleton instance
export default new BMadService();
