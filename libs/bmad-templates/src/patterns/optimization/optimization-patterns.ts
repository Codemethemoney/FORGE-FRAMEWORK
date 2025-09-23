/**
 * @fileoverview Optimization Patterns for B-MAD Templates
 * @module @forge/bmad-templates/patterns/optimization
 */

import type { BMadTask, BMadResult, ComplexityLevel } from '../../types';

/**
 * Optimization result interface
 */
export interface OptimizationResult {
  optimized: boolean;
  improvements: Improvement[];
  metrics: OptimizationMetrics;
  suggestions: string[];
  newConfiguration?: any;
}

/**
 * Improvement detail
 */
export interface Improvement {
  type: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  before: number;
  after: number;
  unit: string;
}

/**
 * Optimization metrics
 */
export interface OptimizationMetrics {
  performanceGain: number; // Percentage
  resourceReduction: number; // Percentage
  complexityReduction: number; // Percentage
  costSavings: number; // Percentage
  qualityImprovement: number; // Percentage
}

/**
 * Optimization pattern interface
 */
export interface OptimizationPattern {
  id: string;
  name: string;
  description: string;
  optimize: (task: BMadTask, result?: BMadResult) => OptimizationResult;
  applicability: (task: BMadTask) => boolean;
  priority?: number;
}

/**
 * Performance optimization pattern
 * Optimizes for speed and efficiency
 */
export class PerformanceOptimizationPattern implements OptimizationPattern {
  id = 'performance-optimization';
  name = 'Performance Optimization';
  description = 'Optimize for speed and efficiency';
  priority = 1;
  
  applicability(task: BMadTask): boolean {
    return task.metadata?.performance !== undefined ||
           task.complexity === 'complex' ||
           task.metadata?.optimize === 'performance';
  }
  
  optimize(task: BMadTask, result?: BMadResult): OptimizationResult {
    const improvements: Improvement[] = [];
    const suggestions: string[] = [];
    const newConfig: any = { ...task.metadata };
    
    // Analyze current performance
    const currentPerf = result?.metrics || task.metadata?.estimatedMetrics || {};
    
    // Apply caching optimization
    if (!task.metadata?.cache?.enabled) {
      improvements.push({
        type: 'caching',
        description: 'Enable result caching',
        impact: 'high',
        before: currentPerf.duration || 1000,
        after: (currentPerf.duration || 1000) * 0.3,
        unit: 'ms'
      });
      newConfig.cache = { enabled: true, ttl: 3600 };
      suggestions.push('Implement LRU cache with appropriate TTL');
    }
    
    // Apply parallelization
    if (this.canParallelize(task)) {
      improvements.push({
        type: 'parallelization',
        description: 'Enable parallel execution',
        impact: 'high',
        before: currentPerf.duration || 1000,
        after: (currentPerf.duration || 1000) * 0.4,
        unit: 'ms'
      });
      newConfig.parallel = { enabled: true, maxWorkers: 4 };
      suggestions.push('Use worker threads or process pools');
    }
    
    // Apply lazy loading
    if (task.metadata?.resources?.length > 5) {
      improvements.push({
        type: 'lazy-loading',
        description: 'Implement lazy resource loading',
        impact: 'medium',
        before: currentPerf.startupTime || 500,
        after: (currentPerf.startupTime || 500) * 0.5,
        unit: 'ms'
      });
      newConfig.lazyLoad = true;
      suggestions.push('Load resources on-demand');
    }
    
    // Apply indexing
    if (this.needsIndexing(task)) {
      improvements.push({
        type: 'indexing',
        description: 'Add database/search indexes',
        impact: 'high',
        before: currentPerf.queryTime || 200,
        after: (currentPerf.queryTime || 200) * 0.1,
        unit: 'ms'
      });
      newConfig.indexes = this.suggestIndexes(task);
      suggestions.push('Create indexes on frequently queried fields');
    }
    
    // Apply batching
    if (task.metadata?.operations?.count > 100) {
      improvements.push({
        type: 'batching',
        description: 'Batch operations',
        impact: 'medium',
        before: currentPerf.operationTime || 50,
        after: (currentPerf.operationTime || 50) * 0.3,
        unit: 'ms/op'
      });
      newConfig.batching = { enabled: true, size: 100 };
      suggestions.push('Process operations in batches');
    }
    
    // Calculate metrics
    const metrics = this.calculateMetrics(improvements);
    
    return {
      optimized: improvements.length > 0,
      improvements,
      metrics,
      suggestions,
      newConfiguration: improvements.length > 0 ? newConfig : undefined
    };
  }
  
  private canParallelize(task: BMadTask): boolean {
    return !task.dependencies || 
           task.dependencies.length === 0 ||
           task.metadata?.parallelizable === true;
  }
  
  private needsIndexing(task: BMadTask): boolean {
    const keywords = ['search', 'query', 'filter', 'find', 'lookup'];
    const text = `${task.name} ${task.description}`.toLowerCase();
    return keywords.some(kw => text.includes(kw));
  }
  
  private suggestIndexes(task: BMadTask): string[] {
    const indexes = [];
    
    if (task.metadata?.queries) {
      // Extract fields from queries
      indexes.push(...task.metadata.queries.map((q: any) => q.field));
    }
    
    // Common index suggestions
    indexes.push('id', 'timestamp', 'status');
    
    return [...new Set(indexes)];
  }
  
  private calculateMetrics(improvements: Improvement[]): OptimizationMetrics {
    let performanceGain = 0;
    let resourceReduction = 0;
    
    improvements.forEach(imp => {
      const reduction = ((imp.before - imp.after) / imp.before) * 100;
      if (imp.type === 'caching' || imp.type === 'parallelization') {
        performanceGain += reduction * 0.5;
      }
      if (imp.type === 'lazy-loading' || imp.type === 'batching') {
        resourceReduction += reduction * 0.3;
      }
    });
    
    return {
      performanceGain: Math.min(performanceGain, 90),
      resourceReduction: Math.min(resourceReduction, 50),
      complexityReduction: 0,
      costSavings: Math.min((performanceGain + resourceReduction) * 0.3, 40),
      qualityImprovement: 10
    };
  }
}

/**
 * Resource optimization pattern
 * Minimizes resource consumption
 */
export class ResourceOptimizationPattern implements OptimizationPattern {
  id = 'resource-optimization';
  name = 'Resource Optimization';
  description = 'Minimize resource consumption';
  priority = 2;
  
  applicability(task: BMadTask): boolean {
    return task.metadata?.resources !== undefined ||
           task.metadata?.optimize === 'resources' ||
           task.metadata?.constraints?.memory !== undefined;
  }
  
  optimize(task: BMadTask, result?: BMadResult): OptimizationResult {
    const improvements: Improvement[] = [];
    const suggestions: string[] = [];
    const newConfig: any = { ...task.metadata };
    
    const currentResources = result?.metrics || task.metadata?.estimatedMetrics || {};
    
    // Memory optimization
    if (currentResources.memory > 100) { // MB
      improvements.push({
        type: 'memory-optimization',
        description: 'Reduce memory footprint',
        impact: 'high',
        before: currentResources.memory,
        after: currentResources.memory * 0.6,
        unit: 'MB'
      });
      newConfig.memory = { 
        limit: currentResources.memory * 0.6,
        gc: 'aggressive'
      };
      suggestions.push('Use memory-efficient data structures');
      suggestions.push('Implement object pooling');
    }
    
    // CPU optimization
    if (currentResources.cpu > 50) { // percentage
      improvements.push({
        type: 'cpu-optimization',
        description: 'Reduce CPU usage',
        impact: 'medium',
        before: currentResources.cpu,
        after: currentResources.cpu * 0.7,
        unit: '%'
      });
      newConfig.cpu = {
        throttle: true,
        maxUsage: 70
      };
      suggestions.push('Optimize algorithms');
      suggestions.push('Use CPU profiling to find hotspots');
    }
    
    // Network optimization
    if (currentResources.network) {
      improvements.push({
        type: 'network-optimization',
        description: 'Reduce network usage',
        impact: 'medium',
        before: currentResources.network,
        after: currentResources.network * 0.5,
        unit: 'KB/s'
      });
      newConfig.network = {
        compression: true,
        batching: true,
        caching: true
      };
      suggestions.push('Enable compression');
      suggestions.push('Batch network requests');
    }
    
    // Storage optimization
    if (currentResources.storage > 100) { // MB
      improvements.push({
        type: 'storage-optimization',
        description: 'Reduce storage usage',
        impact: 'low',
        before: currentResources.storage,
        after: currentResources.storage * 0.7,
        unit: 'MB'
      });
      newConfig.storage = {
        compression: true,
        deduplication: true,
        retention: '30d'
      };
      suggestions.push('Implement data compression');
      suggestions.push('Remove duplicate data');
    }
    
    const metrics = this.calculateMetrics(improvements, currentResources);
    
    return {
      optimized: improvements.length > 0,
      improvements,
      metrics,
      suggestions,
      newConfiguration: improvements.length > 0 ? newConfig : undefined
    };
  }
  
  private calculateMetrics(improvements: Improvement[], current: any): OptimizationMetrics {
    let resourceReduction = 0;
    
    improvements.forEach(imp => {
      const reduction = ((imp.before - imp.after) / imp.before) * 100;
      resourceReduction += reduction * 0.25;
    });
    
    const costSavings = resourceReduction * 0.8; // Resources directly impact cost
    
    return {
      performanceGain: 5, // Minimal performance impact
      resourceReduction: Math.min(resourceReduction, 60),
      complexityReduction: 0,
      costSavings: Math.min(costSavings, 50),
      qualityImprovement: 5
    };
  }
}

/**
 * Complexity optimization pattern
 * Reduces task complexity
 */
export class ComplexityOptimizationPattern implements OptimizationPattern {
  id = 'complexity-optimization';
  name = 'Complexity Optimization';
  description = 'Reduce task and code complexity';
  priority = 3;
  
  applicability(task: BMadTask): boolean {
    return task.complexity === 'complex' ||
           task.metadata?.optimize === 'complexity' ||
           (task.children && task.children.length > 10);
  }
  
  optimize(task: BMadTask, result?: BMadResult): OptimizationResult {
    const improvements: Improvement[] = [];
    const suggestions: string[] = [];
    const newConfig: any = { ...task.metadata };
    
    // Simplify task structure
    if (task.children && task.children.length > 10) {
      improvements.push({
        type: 'task-restructuring',
        description: 'Simplify task hierarchy',
        impact: 'high',
        before: task.children.length,
        after: Math.ceil(task.children.length * 0.6),
        unit: 'subtasks'
      });
      suggestions.push('Group related subtasks');
      suggestions.push('Remove redundant tasks');
    }
    
    // Reduce dependencies
    if (task.dependencies && task.dependencies.length > 5) {
      improvements.push({
        type: 'dependency-reduction',
        description: 'Reduce task dependencies',
        impact: 'medium',
        before: task.dependencies.length,
        after: Math.min(3, task.dependencies.length),
        unit: 'dependencies'
      });
      suggestions.push('Decouple tightly coupled components');
      suggestions.push('Use dependency injection');
    }
    
    // Simplify logic
    if (task.metadata?.cyclomaticComplexity > 10) {
      improvements.push({
        type: 'logic-simplification',
        description: 'Reduce cyclomatic complexity',
        impact: 'high',
        before: task.metadata.cyclomaticComplexity,
        after: 8,
        unit: 'complexity'
      });
      suggestions.push('Extract methods');
      suggestions.push('Use early returns');
      suggestions.push('Replace conditionals with polymorphism');
    }
    
    // Modularization
    if (!task.metadata?.modular) {
      improvements.push({
        type: 'modularization',
        description: 'Break into modules',
        impact: 'medium',
        before: 1,
        after: 5,
        unit: 'modules'
      });
      newConfig.modular = true;
      newConfig.modules = this.suggestModules(task);
      suggestions.push('Apply single responsibility principle');
      suggestions.push('Create reusable components');
    }
    
    // Abstraction
    if (task.metadata?.duplication > 20) { // percentage
      improvements.push({
        type: 'abstraction',
        description: 'Remove code duplication',
        impact: 'medium',
        before: task.metadata.duplication,
        after: 5,
        unit: '%'
      });
      suggestions.push('Extract common functionality');
      suggestions.push('Use design patterns');
    }
    
    const metrics = this.calculateMetrics(improvements);
    
    return {
      optimized: improvements.length > 0,
      improvements,
      metrics,
      suggestions,
      newConfiguration: improvements.length > 0 ? newConfig : undefined
    };
  }
  
  private suggestModules(task: BMadTask): string[] {
    const modules = [];
    
    // Common module patterns
    if (task.metadata?.domain === 'web-app') {
      modules.push('auth', 'api', 'ui', 'data', 'utils');
    } else if (task.metadata?.domain === 'api-service') {
      modules.push('routes', 'controllers', 'services', 'models', 'middleware');
    } else {
      modules.push('core', 'features', 'shared', 'utils', 'tests');
    }
    
    return modules;
  }
  
  private calculateMetrics(improvements: Improvement[]): OptimizationMetrics {
    let complexityReduction = 0;
    
    improvements.forEach(imp => {
      if (imp.type === 'task-restructuring' || imp.type === 'logic-simplification') {
        complexityReduction += 20;
      } else {
        complexityReduction += 10;
      }
    });
    
    return {
      performanceGain: 10,
      resourceReduction: 5,
      complexityReduction: Math.min(complexityReduction, 70),
      costSavings: 15, // Reduced maintenance cost
      qualityImprovement: 25 // Better maintainability
    };
  }
}

/**
 * Cost optimization pattern
 * Reduces operational costs
 */
export class CostOptimizationPattern implements OptimizationPattern {
  id = 'cost-optimization';
  name = 'Cost Optimization';
  description = 'Reduce operational and development costs';
  priority = 4;
  
  applicability(task: BMadTask): boolean {
    return task.metadata?.optimize === 'cost' ||
           task.metadata?.budget !== undefined ||
           task.metadata?.cloud !== undefined;
  }
  
  optimize(task: BMadTask, result?: BMadResult): OptimizationResult {
    const improvements: Improvement[] = [];
    const suggestions: string[] = [];
    const newConfig: any = { ...task.metadata };
    
    const currentCost = task.metadata?.estimatedCost || 100;
    
    // Cloud optimization
    if (task.metadata?.cloud) {
      improvements.push({
        type: 'cloud-optimization',
        description: 'Optimize cloud resource usage',
        impact: 'high',
        before: currentCost,
        after: currentCost * 0.6,
        unit: '$/month'
      });
      newConfig.cloud = {
        ...task.metadata.cloud,
        autoScaling: true,
        spotInstances: true,
        reserved: true
      };
      suggestions.push('Use spot/preemptible instances');
      suggestions.push('Right-size instances');
      suggestions.push('Use reserved capacity');
    }
    
    // Storage optimization
    if (task.metadata?.storage?.cost > 10) {
      improvements.push({
        type: 'storage-tiering',
        description: 'Implement storage tiering',
        impact: 'medium',
        before: task.metadata.storage.cost,
        after: task.metadata.storage.cost * 0.5,
        unit: '$/month'
      });
      newConfig.storage = {
        tiering: true,
        archival: '90d',
        compression: true
      };
      suggestions.push('Move cold data to cheaper storage');
      suggestions.push('Implement data lifecycle policies');
    }
    
    // Compute optimization
    if (task.metadata?.compute?.always_on) {
      improvements.push({
        type: 'serverless',
        description: 'Move to serverless architecture',
        impact: 'high',
        before: currentCost * 0.4,
        after: currentCost * 0.1,
        unit: '$/month'
      });
      newConfig.compute = {
        serverless: true,
        payPerUse: true
      };
      suggestions.push('Use serverless functions');
      suggestions.push('Implement auto-shutdown');
    }
    
    // Development cost
    if (task.metadata?.development?.hours > 100) {
      improvements.push({
        type: 'automation',
        description: 'Automate repetitive tasks',
        impact: 'medium',
        before: task.metadata.development.hours,
        after: task.metadata.development.hours * 0.7,
        unit: 'hours'
      });
      suggestions.push('Implement CI/CD automation');
      suggestions.push('Use code generation');
      suggestions.push('Automate testing');
    }
    
    // License optimization
    if (task.metadata?.licenses?.cost > 50) {
      improvements.push({
        type: 'license-optimization',
        description: 'Optimize software licenses',
        impact: 'low',
        before: task.metadata.licenses.cost,
        after: task.metadata.licenses.cost * 0.8,
        unit: '$/month'
      });
      suggestions.push('Review and consolidate licenses');
      suggestions.push('Consider open-source alternatives');
    }
    
    const metrics = this.calculateMetrics(improvements, currentCost);
    
    return {
      optimized: improvements.length > 0,
      improvements,
      metrics,
      suggestions,
      newConfiguration: improvements.length > 0 ? newConfig : undefined
    };
  }
  
  private calculateMetrics(improvements: Improvement[], currentCost: number): OptimizationMetrics {
    let totalSavings = 0;
    
    improvements.forEach(imp => {
      if (imp.unit.includes('$')) {
        totalSavings += imp.before - imp.after;
      }
    });
    
    const costSavings = (totalSavings / currentCost) * 100;
    
    return {
      performanceGain: 0,
      resourceReduction: 20,
      complexityReduction: 10,
      costSavings: Math.min(costSavings, 60),
      qualityImprovement: 5
    };
  }
}

/**
 * Quality optimization pattern
 * Improves code and output quality
 */
export class QualityOptimizationPattern implements OptimizationPattern {
  id = 'quality-optimization';
  name = 'Quality Optimization';
  description = 'Improve code and output quality';
  priority = 5;
  
  applicability(task: BMadTask): boolean {
    return task.metadata?.optimize === 'quality' ||
           task.metadata?.quality !== undefined ||
           result?.confidence < 0.8;
  }
  
  optimize(task: BMadTask, result?: BMadResult): OptimizationResult {
    const improvements: Improvement[] = [];
    const suggestions: string[] = [];
    const newConfig: any = { ...task.metadata };
    
    const currentQuality = result?.confidence || task.metadata?.quality?.score || 0.5;
    
    // Test coverage
    if (!task.metadata?.testing?.coverage || task.metadata.testing.coverage < 80) {
      const currentCoverage = task.metadata?.testing?.coverage || 30;
      improvements.push({
        type: 'test-coverage',
        description: 'Increase test coverage',
        impact: 'high',
        before: currentCoverage,
        after: 85,
        unit: '%'
      });
      newConfig.testing = {
        coverage: 85,
        unit: true,
        integration: true,
        e2e: true
      };
      suggestions.push('Add unit tests for all functions');
      suggestions.push('Implement integration tests');
      suggestions.push('Add end-to-end test scenarios');
    }
    
    // Code review
    if (!task.metadata?.quality?.codeReview) {
      improvements.push({
        type: 'code-review',
        description: 'Implement code review process',
        impact: 'medium',
        before: 0,
        after: 100,
        unit: '% reviewed'
      });
      newConfig.quality = {
        ...newConfig.quality,
        codeReview: true,
        reviewers: 2
      };
      suggestions.push('Require peer review for all changes');
      suggestions.push('Use automated review tools');
    }
    
    // Documentation
    if (!task.metadata?.documentation?.coverage || task.metadata.documentation.coverage < 70) {
      const currentDocs = task.metadata?.documentation?.coverage || 20;
      improvements.push({
        type: 'documentation',
        description: 'Improve documentation',
        impact: 'medium',
        before: currentDocs,
        after: 80,
        unit: '%'
      });
      newConfig.documentation = {
        coverage: 80,
        api: true,
        guides: true,
        examples: true
      };
      suggestions.push('Document all public APIs');
      suggestions.push('Add usage examples');
      suggestions.push('Create user guides');
    }
    
    // Error handling
    if (!task.metadata?.quality?.errorHandling) {
      improvements.push({
        type: 'error-handling',
        description: 'Improve error handling',
        impact: 'high',
        before: 30,
        after: 90,
        unit: '% coverage'
      });
      newConfig.quality = {
        ...newConfig.quality,
        errorHandling: true,
        errorRecovery: true
      };
      suggestions.push('Add comprehensive error handling');
      suggestions.push('Implement graceful degradation');
      suggestions.push('Add error recovery mechanisms');
    }
    
    // Monitoring
    if (!task.metadata?.monitoring) {
      improvements.push({
        type: 'monitoring',
        description: 'Add monitoring and observability',
        impact: 'medium',
        before: 0,
        after: 100,
        unit: '% coverage'
      });
      newConfig.monitoring = {
        metrics: true,
        logging: true,
        tracing: true,
        alerting: true
      };
      suggestions.push('Add performance metrics');
      suggestions.push('Implement structured logging');
      suggestions.push('Add distributed tracing');
    }
    
    const metrics = this.calculateMetrics(improvements, currentQuality);
    
    return {
      optimized: improvements.length > 0,
      improvements,
      metrics,
      suggestions,
      newConfiguration: improvements.length > 0 ? newConfig : undefined
    };
  }
  
  private calculateMetrics(improvements: Improvement[], currentQuality: number): OptimizationMetrics {
    let qualityImprovement = 0;
    
    improvements.forEach(imp => {
      if (imp.type === 'test-coverage' || imp.type === 'error-handling') {
        qualityImprovement += 20;
      } else {
        qualityImprovement += 10;
      }
    });
    
    return {
      performanceGain: 5,
      resourceReduction: 0,
      complexityReduction: 5,
      costSavings: -5, // Quality improvements may increase cost
      qualityImprovement: Math.min(qualityImprovement, 80)
    };
  }
}

/**
 * Optimization pattern registry
 */
export class OptimizationPatternRegistry {
  private patterns: Map<string, OptimizationPattern> = new Map();
  
  constructor() {
    this.registerDefaultPatterns();
  }
  
  private registerDefaultPatterns(): void {
    this.register(new PerformanceOptimizationPattern());
    this.register(new ResourceOptimizationPattern());
    this.register(new ComplexityOptimizationPattern());
    this.register(new CostOptimizationPattern());
    this.register(new QualityOptimizationPattern());
  }
  
  register(pattern: OptimizationPattern): void {
    this.patterns.set(pattern.id, pattern);
  }
  
  get(id: string): OptimizationPattern | undefined {
    return this.patterns.get(id);
  }
  
  findApplicable(task: BMadTask): OptimizationPattern[] {
    return Array.from(this.patterns.values())
      .filter(pattern => pattern.applicability(task))
      .sort((a, b) => (b.priority || 0) - (a.priority || 0));
  }
  
  optimizeAll(task: BMadTask, result?: BMadResult): OptimizationResult[] {
    const applicable = this.findApplicable(task);
    return applicable.map(pattern => pattern.optimize(task, result));
  }
  
  selectBest(task: BMadTask): OptimizationPattern | undefined {
    const goal = task.metadata?.optimize;
    
    if (goal) {
      return this.patterns.get(`${goal}-optimization`);
    }
    
    // Default priority order
    const applicable = this.findApplicable(task);
    return applicable[0];
  }
  
  getAll(): OptimizationPattern[] {
    return Array.from(this.patterns.values());
  }
}

// Export patterns and registry
export {
  PerformanceOptimizationPattern,
  ResourceOptimizationPattern,
  ComplexityOptimizationPattern,
  CostOptimizationPattern,
  QualityOptimizationPattern,
  OptimizationPatternRegistry
};
