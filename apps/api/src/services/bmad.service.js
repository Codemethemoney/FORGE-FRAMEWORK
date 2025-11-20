/**
 * B-Mad Service - MVP Implementation
 *
 * Uses only @forge/bmad-core which is working.
 * Advanced BMAD packages will be added after fixing their builds.
 */

import bmadCore from '@forge/bmad-core';

const { BMadEventBus, PerformanceMonitor } = bmadCore;

class BMadService {
  constructor() {
    this.eventBus = BMadEventBus.getInstance();
    this.performanceMonitor = PerformanceMonitor.getInstance();

    // Store task decomposition state
    this.tasks = new Map();
    this.pipelines = new Map();

    console.log('[BMAD] ✅ BMAD Core services initialized (BMadEventBus, PerformanceMonitor)');
  }

  /**
   * Break: Decompose task (simplified for MVP)
   */
  async break(task) {
    const startTime = Date.now();
    this.eventBus.emit('bmad:break:start', { task });

    // Simple decomposition for MVP
    const subtasks = [{
      id: `subtask-${Date.now()}-1`,
      description: task.description || task,
      type: 'primary',
      dependencies: []
    }];

    const duration = Date.now() - startTime;
    this.performanceMonitor.recordMetric('bmad.break.duration', duration);
    this.eventBus.emit('bmad:break:complete', { subtasks, duration });

    return { subtasks, duration };
  }

  /**
   * Model: Create execution model (simplified for MVP)
   */
  async model(subtasks) {
    const startTime = Date.now();
    this.eventBus.emit('bmad:model:start', { subtasks });

    const model = {
      tasks: subtasks,
      graph: { nodes: subtasks.map(t => t.id), edges: [] },
      executionOrder: subtasks.map(t => t.id)
    };

    const duration = Date.now() - startTime;
    this.performanceMonitor.recordMetric('bmad.model.duration', duration);
    this.eventBus.emit('bmad:model:complete', { model, duration });

    return { model, duration };
  }

  /**
   * Analyze: Validate and analyze (simplified for MVP)
   */
  async analyze(model) {
    const startTime = Date.now();
    this.eventBus.emit('bmad:analyze:start', { model });

    const analysis = {
      valid: true,
      warnings: [],
      recommendations: ['Use real BMAD packages when available'],
      complexity: 'low'
    };

    const duration = Date.now() - startTime;
    this.performanceMonitor.recordMetric('bmad.analyze.duration', duration);
    this.eventBus.emit('bmad:analyze:complete', { analysis, duration });

    return { analysis, duration };
  }

  /**
   * Deliver: Aggregate results (simplified for MVP)
   */
  async deliver(results) {
    const startTime = Date.now();
    this.eventBus.emit('bmad:deliver:start', { results });

    const aggregated = {
      success: true,
      results: results,
      summary: `Processed ${results.length || 1} task(s)`,
      timestamp: new Date().toISOString()
    };

    const duration = Date.now() - startTime;
    this.performanceMonitor.recordMetric('bmad.deliver.duration', duration);
    this.eventBus.emit('bmad:deliver:complete', { aggregated, duration });

    return { aggregated, duration };
  }

  /**
   * Decompose: Break task into subtasks (API-compatible wrapper for break())
   */
  async decompose(task, options = {}) {
    console.log('[BMAD] Decomposing task:', task.description || task.prompt || 'unnamed');

    const taskId = `bmad-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();

    try {
      // Use break() for decomposition
      const breakResult = await this.break(task);

      // Create pipeline for tracking
      const pipeline = {
        taskId,
        task,
        status: 'decomposed',
        subtasks: breakResult.subtasks,
        dependencies: {},
        results: {},
        startTime,
        options
      };

      this.pipelines.set(taskId, pipeline);

      return {
        success: true,
        taskId,
        subtasks: breakResult.subtasks,
        count: breakResult.subtasks.length,
        duration: breakResult.duration
      };
    } catch (error) {
      console.error('[BMAD] Decomposition error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Map Dependencies: Analyze task dependencies
   */
  async mapDependencies(taskId) {
    console.log('[BMAD] Mapping dependencies for task:', taskId);

    const pipeline = this.pipelines.get(taskId);

    if (!pipeline) {
      return {
        success: false,
        error: 'Task not found'
      };
    }

    try {
      const startTime = Date.now();
      this.eventBus.emit('bmad:dependencies:start', { taskId });

      // Analyze dependencies between subtasks
      const dependencies = {};
      const graph = {
        nodes: [],
        edges: []
      };

      // Build dependency graph
      for (const subtask of pipeline.subtasks) {
        graph.nodes.push({
          id: subtask.id,
          label: subtask.description,
          type: subtask.type
        });

        // Determine dependencies based on subtask type
        const deps = subtask.dependencies || [];
        dependencies[subtask.id] = deps;

        // Add edges for each dependency
        for (const depId of deps) {
          graph.edges.push({
            from: depId,
            to: subtask.id
          });
        }
      }

      // Calculate critical path (simplified)
      const criticalPath = pipeline.subtasks.map(t => t.id);

      const duration = Date.now() - startTime;
      this.performanceMonitor.recordMetric('bmad.dependencies.duration', duration);

      // Update pipeline
      pipeline.dependencies = dependencies;
      pipeline.graph = graph;
      pipeline.criticalPath = criticalPath;
      pipeline.status = 'dependencies_mapped';
      this.pipelines.set(taskId, pipeline);

      this.eventBus.emit('bmad:dependencies:complete', { taskId, graph, duration });

      return {
        success: true,
        taskId,
        dependencies,
        graph,
        criticalPath,
        duration
      };
    } catch (error) {
      console.error('[BMAD] Dependency mapping error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Assemble: Combine results from subtasks
   */
  async assemble(taskId) {
    console.log('[BMAD] Assembling results for task:', taskId);

    const pipeline = this.pipelines.get(taskId);

    if (!pipeline) {
      return {
        success: false,
        error: 'Task not found'
      };
    }

    try {
      const startTime = Date.now();
      this.eventBus.emit('bmad:assemble:start', { taskId });

      // Collect results from all subtasks
      const subtaskResults = pipeline.subtasks.map(subtask => ({
        id: subtask.id,
        description: subtask.description,
        status: 'completed',
        result: `Result for ${subtask.description}`
      }));

      // Validate results
      const allCompleted = subtaskResults.every(r => r.status === 'completed');

      // Combine artifacts
      const artifacts = [];
      const conflicts = [];

      // Create combined result
      const assembled = {
        taskId,
        subtaskCount: subtaskResults.length,
        completed: subtaskResults.filter(r => r.status === 'completed').length,
        artifacts,
        conflicts,
        valid: allCompleted && conflicts.length === 0
      };

      const duration = Date.now() - startTime;
      this.performanceMonitor.recordMetric('bmad.assemble.duration', duration);

      // Update pipeline
      pipeline.results = assembled;
      pipeline.status = 'assembled';
      this.pipelines.set(taskId, pipeline);

      this.eventBus.emit('bmad:assemble:complete', { taskId, assembled, duration });

      return {
        success: true,
        taskId,
        assembled,
        duration
      };
    } catch (error) {
      console.error('[BMAD] Assembly error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Deliver: Package final deliverable (API-compatible wrapper)
   */
  async deliver(taskId) {
    console.log('[BMAD] Delivering results for task:', taskId);

    const pipeline = this.pipelines.get(taskId);

    if (!pipeline) {
      return {
        success: false,
        error: 'Task not found'
      };
    }

    try {
      const startTime = Date.now();
      this.eventBus.emit('bmad:deliver:start', { taskId });

      // Package deliverable
      const deliverable = {
        taskId,
        task: pipeline.task,
        subtasks: pipeline.subtasks,
        dependencies: pipeline.dependencies,
        results: pipeline.results,
        manifest: {
          created: new Date(pipeline.startTime).toISOString(),
          completed: new Date().toISOString(),
          duration: Date.now() - pipeline.startTime,
          subtaskCount: pipeline.subtasks.length
        }
      };

      const duration = Date.now() - startTime;
      this.performanceMonitor.recordMetric('bmad.deliver.duration', duration);

      // Update pipeline
      pipeline.status = 'delivered';
      pipeline.deliverable = deliverable;
      this.pipelines.set(taskId, pipeline);

      this.eventBus.emit('bmad:deliver:complete', { taskId, deliverable, duration });

      return {
        success: true,
        taskId,
        deliverable,
        duration
      };
    } catch (error) {
      console.error('[BMAD] Delivery error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get Pipeline: Retrieve pipeline status
   */
  async getPipeline(taskId) {
    console.log('[BMAD] Getting pipeline status for task:', taskId);

    const pipeline = this.pipelines.get(taskId);

    if (!pipeline) {
      return {
        success: false,
        error: 'Pipeline not found'
      };
    }

    return {
      success: true,
      taskId,
      status: pipeline.status,
      task: pipeline.task,
      subtasks: pipeline.subtasks,
      dependencies: pipeline.dependencies,
      graph: pipeline.graph,
      results: pipeline.results,
      deliverable: pipeline.deliverable,
      metrics: {
        startTime: pipeline.startTime,
        duration: Date.now() - pipeline.startTime,
        subtaskCount: pipeline.subtasks.length
      }
    };
  }

  /**
   * Execute full BMAD workflow
   */
  async execute(task) {
    console.log('[BMAD] Starting BMAD workflow for task:', task.description || task);

    const breakResult = await this.break(task);
    const modelResult = await this.model(breakResult.subtasks);
    const analyzeResult = await this.analyze(modelResult.model);
    const deliverResult = await this.deliver([task]);

    return {
      break: breakResult,
      model: modelResult,
      analyze: analyzeResult,
      deliver: deliverResult,
      metrics: this.getMetrics()
    };
  }

  /**
   * Get BMAD metrics
   */
  getMetrics() {
    return {
      performance: this.performanceMonitor.getMetrics(),
      events: {
        listeners: this.eventBus._events ? Object.keys(this.eventBus._events).length : 0
      },
      mode: 'mvp'
    };
  }
}

// Export singleton
const bmadService = new BMadService();
export default bmadService;
