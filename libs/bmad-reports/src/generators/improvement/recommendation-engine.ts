/**
 * Recommendation Engine for Improvement Suggestions
 * @module bmad-reports/generators/improvement
 */

import { v4 as uuidv4 } from 'uuid';
import {
  ImprovementRecommendation,
  ExecutiveSummary,
  TechnicalReport,
  PerformanceAnalysis,
  ErrorAnalysis,
  DependencyAnalysis
} from '../../types';
import { BMadExecution } from '@forge/bmad-core';

/**
 * Recommendation engine that generates improvement suggestions
 */
export class RecommendationEngine {
  private readonly thresholds = {
    lowConfidence: 0.7,
    highErrorRate: 0.1,
    slowPerformance: 5000,
    highComplexity: 10,
    lowSuccessRate: 0.9
  };

  /**
   * Generate recommendations based on execution analysis
   */
  async generateRecommendations(
    execution: BMadExecution,
    summary: ExecutiveSummary,
    technical?: TechnicalReport
  ): Promise<ImprovementRecommendation[]> {
    const recommendations: ImprovementRecommendation[] = [];
    
    // Analyze different aspects and generate recommendations
    recommendations.push(...this.analyzePerformance(summary, technical));
    recommendations.push(...this.analyzeQuality(summary, technical));
    recommendations.push(...this.analyzeErrors(technical));
    recommendations.push(...this.analyzeDependencies(technical));
    recommendations.push(...this.analyzeConfidence(summary, execution));
    recommendations.push(...this.analyzeArchitecture(execution, technical));
    recommendations.push(...this.analyzeProcess(summary, technical));
    
    // Sort by priority and remove duplicates
    return this.prioritizeAndDeduplicate(recommendations);
  }

  /**
   * Analyze performance and generate recommendations
   */
  private analyzePerformance(
    summary: ExecutiveSummary,
    technical?: TechnicalReport
  ): ImprovementRecommendation[] {
    const recommendations: ImprovementRecommendation[] = [];
    
    if (!technical) return recommendations;
    
    const perf = technical.performanceAnalysis;
    
    // Check for performance bottlenecks
    if (perf.totalDuration > this.thresholds.slowPerformance) {
      const slowestPhase = this.findSlowestPhase(perf);
      
      recommendations.push({
        id: `rec-perf-${uuidv4()}`,
        category: 'performance',
        title: `Optimize ${slowestPhase.name} Phase`,
        description: `The ${slowestPhase.name} phase is taking ${slowestPhase.duration}ms, which is ${slowestPhase.percentage.toFixed(1)}% of total execution time. Optimizing this phase could significantly improve overall performance.`,
        impact: 'high',
        effort: 'medium',
        priority: 2,
        metrics: {
          currentValue: slowestPhase.duration,
          targetValue: slowestPhase.duration * 0.5,
          improvement: 50
        },
        steps: [
          `Profile the ${slowestPhase.name} implementation to identify hotspots`,
          'Consider caching intermediate results',
          'Implement parallel processing where possible',
          'Optimize algorithms and data structures',
          'Review and minimize I/O operations'
        ],
        risks: [
          'Optimization might increase code complexity',
          'Cache invalidation issues if caching is implemented'
        ],
        dependencies: []
      });
    }
    
    // Check for parallelization opportunities
    if (technical.dependencies.parallelizationOpportunities > 3) {
      recommendations.push({
        id: `rec-perf-parallel-${uuidv4()}`,
        category: 'performance',
        title: 'Implement Parallel Task Execution',
        description: `${technical.dependencies.parallelizationOpportunities} tasks can be executed in parallel. Implementing concurrent execution could reduce total execution time by up to 40%.`,
        impact: 'high',
        effort: 'high',
        priority: 3,
        metrics: {
          currentValue: perf.totalDuration,
          targetValue: perf.totalDuration * 0.6,
          improvement: 40
        },
        steps: [
          'Identify independent task groups',
          'Implement worker pool or thread pool',
          'Add task queue management',
          'Implement proper synchronization',
          'Test for race conditions and deadlocks'
        ],
        risks: [
          'Increased complexity in error handling',
          'Potential race conditions',
          'Higher memory usage'
        ],
        dependencies: ['task-queue-system']
      });
    }
    
    // Check for resource usage
    if (perf.resourceUsage.peakMemory > 512 * 1024 * 1024) { // 512MB
      recommendations.push({
        id: `rec-perf-memory-${uuidv4()}`,
        category: 'performance',
        title: 'Optimize Memory Usage',
        description: `Peak memory usage reached ${(perf.resourceUsage.peakMemory / 1024 / 1024).toFixed(0)}MB. Implementing memory optimization techniques could reduce usage by 30-40%.`,
        impact: 'medium',
        effort: 'medium',
        priority: 5,
        metrics: {
          currentValue: perf.resourceUsage.peakMemory,
          targetValue: perf.resourceUsage.peakMemory * 0.6,
          improvement: 40
        },
        steps: [
          'Profile memory usage patterns',
          'Implement object pooling for frequently created objects',
          'Use streaming for large data processing',
          'Clear unused references promptly',
          'Optimize data structures for memory efficiency'
        ],
        risks: [
          'Potential performance trade-offs',
          'Increased code complexity'
        ],
        dependencies: []
      });
    }
    
    return recommendations;
  }

  /**
   * Analyze quality and generate recommendations
   */
  private analyzeQuality(
    summary: ExecutiveSummary,
    technical?: TechnicalReport
  ): ImprovementRecommendation[] {
    const recommendations: ImprovementRecommendation[] = [];
    
    // Check success rate
    if (summary.successRate < this.thresholds.lowSuccessRate) {
      recommendations.push({
        id: `rec-quality-success-${uuidv4()}`,
        category: 'quality',
        title: 'Improve Task Success Rate',
        description: `Current success rate is ${(summary.successRate * 100).toFixed(1)}%, below the target of ${(this.thresholds.lowSuccessRate * 100)}%. Improving task reliability and error handling could increase success rate.`,
        impact: 'high',
        effort: 'medium',
        priority: 1,
        metrics: {
          currentValue: summary.successRate * 100,
          targetValue: this.thresholds.lowSuccessRate * 100,
          improvement: ((this.thresholds.lowSuccessRate - summary.successRate) / summary.successRate) * 100
        },
        steps: [
          'Analyze failed tasks to identify common patterns',
          'Implement retry logic with exponential backoff',
          'Add comprehensive error handling',
          'Improve input validation',
          'Add circuit breakers for external dependencies'
        ],
        risks: [
          'Retry logic might increase total execution time',
          'Over-aggressive retries could mask underlying issues'
        ],
        dependencies: []
      });
    }
    
    // Check validation failures
    const validationFailureRate = summary.keyMetrics.validationsFailed / 
      (summary.keyMetrics.validationsPassed + summary.keyMetrics.validationsFailed);
    
    if (validationFailureRate > 0.05) {
      recommendations.push({
        id: `rec-quality-validation-${uuidv4()}`,
        category: 'quality',
        title: 'Strengthen Validation Criteria',
        description: `${(validationFailureRate * 100).toFixed(1)}% of validations are failing. Reviewing and improving validation criteria could prevent issues earlier in the pipeline.`,
        impact: 'medium',
        effort: 'low',
        priority: 4,
        metrics: {
          currentValue: validationFailureRate * 100,
          targetValue: 2,
          improvement: ((validationFailureRate * 100 - 2) / (validationFailureRate * 100)) * 100
        },
        steps: [
          'Review failing validation patterns',
          'Update validation rules based on common failures',
          'Add pre-validation checks',
          'Implement progressive validation',
          'Add validation result caching'
        ],
        risks: [
          'Stricter validations might reject valid inputs',
          'May require updating existing test cases'
        ],
        dependencies: []
      });
    }
    
    return recommendations;
  }

  /**
   * Analyze errors and generate recommendations
   */
  private analyzeErrors(technical?: TechnicalReport): ImprovementRecommendation[] {
    const recommendations: ImprovementRecommendation[] = [];
    
    if (!technical) return recommendations;
    
    const errors = technical.errorAnalysis;
    
    // Check for critical errors
    if (errors.criticalErrors.length > 0) {
      recommendations.push({
        id: `rec-error-critical-${uuidv4()}`,
        category: 'quality',
        title: 'Address Critical Errors',
        description: `${errors.criticalErrors.length} critical errors detected. These must be resolved to ensure system stability.`,
        impact: 'high',
        effort: 'high',
        priority: 1,
        metrics: {
          currentValue: errors.criticalErrors.length,
          targetValue: 0,
          improvement: 100
        },
        steps: [
          'Investigate root cause of each critical error',
          'Implement fixes with comprehensive testing',
          'Add monitoring for critical error patterns',
          'Implement graceful degradation strategies',
          'Add automated alerting for critical errors'
        ],
        risks: [
          'Fixes might introduce new issues',
          'May require significant refactoring'
        ],
        dependencies: []
      });
    }
    
    // Check error rate
    const errorRate = errors.totalErrors / technical.taskBreakdown.length;
    if (errorRate > this.thresholds.highErrorRate) {
      recommendations.push({
        id: `rec-error-rate-${uuidv4()}`,
        category: 'quality',
        title: 'Reduce Overall Error Rate',
        description: `Error rate is ${(errorRate * 100).toFixed(1)}%, which is above acceptable threshold. Implementing better error prevention could improve reliability.`,
        impact: 'medium',
        effort: 'medium',
        priority: 3,
        metrics: {
          currentValue: errorRate * 100,
          targetValue: this.thresholds.highErrorRate * 100,
          improvement: ((errorRate - this.thresholds.highErrorRate) / errorRate) * 100
        },
        steps: [
          'Categorize errors by type and frequency',
          'Implement defensive programming practices',
          'Add comprehensive input validation',
          'Improve error recovery mechanisms',
          'Add unit tests for error scenarios'
        ],
        risks: [
          'Additional validation might impact performance',
          'Over-defensive coding could reduce flexibility'
        ],
        dependencies: []
      });
    }
    
    return recommendations;
  }

  /**
   * Analyze dependencies and generate recommendations
   */
  private analyzeDependencies(technical?: TechnicalReport): ImprovementRecommendation[] {
    const recommendations: ImprovementRecommendation[] = [];
    
    if (!technical) return recommendations;
    
    const deps = technical.dependencies;
    
    // Check for circular dependencies
    if (deps.circularDependencies.length > 0) {
      recommendations.push({
        id: `rec-deps-circular-${uuidv4()}`,
        category: 'architecture',
        title: 'Resolve Circular Dependencies',
        description: `${deps.circularDependencies.length} circular dependencies detected. These can cause deadlocks and make the system harder to maintain.`,
        impact: 'high',
        effort: 'high',
        priority: 2,
        metrics: {
          currentValue: deps.circularDependencies.length,
          targetValue: 0,
          improvement: 100
        },
        steps: [
          'Map out dependency graph',
          'Identify circular dependency patterns',
          'Refactor to use dependency injection',
          'Consider using event-driven architecture',
          'Implement dependency inversion principle'
        ],
        risks: [
          'Refactoring might break existing functionality',
          'May require significant architectural changes'
        ],
        dependencies: []
      });
    }
    
    // Check for unsatisfied dependencies
    if (deps.unsatisfiedDependencies > 0) {
      recommendations.push({
        id: `rec-deps-unsatisfied-${uuidv4()}`,
        category: 'architecture',
        title: 'Satisfy Missing Dependencies',
        description: `${deps.unsatisfiedDependencies} dependencies are not satisfied. This could lead to runtime failures.`,
        impact: 'high',
        effort: 'low',
        priority: 1,
        metrics: {
          currentValue: deps.unsatisfiedDependencies,
          targetValue: 0,
          improvement: 100
        },
        steps: [
          'Identify missing dependencies',
          'Install or implement required components',
          'Update dependency configuration',
          'Add dependency validation at startup',
          'Document dependency requirements'
        ],
        risks: [
          'New dependencies might introduce conflicts',
          'Version compatibility issues'
        ],
        dependencies: []
      });
    }
    
    return recommendations;
  }

  /**
   * Analyze confidence scores and generate recommendations
   */
  private analyzeConfidence(
    summary: ExecutiveSummary,
    execution: BMadExecution
  ): ImprovementRecommendation[] {
    const recommendations: ImprovementRecommendation[] = [];
    
    // Check average confidence
    if (summary.keyMetrics.averageConfidence < this.thresholds.lowConfidence) {
      recommendations.push({
        id: `rec-conf-average-${uuidv4()}`,
        category: 'quality',
        title: 'Improve Task Confidence Scores',
        description: `Average confidence is ${(summary.keyMetrics.averageConfidence * 100).toFixed(1)}%, below the threshold of ${(this.thresholds.lowConfidence * 100)}%. Improving task clarity and validation could increase confidence.`,
        impact: 'medium',
        effort: 'medium',
        priority: 4,
        metrics: {
          currentValue: summary.keyMetrics.averageConfidence * 100,
          targetValue: this.thresholds.lowConfidence * 100,
          improvement: ((this.thresholds.lowConfidence - summary.keyMetrics.averageConfidence) / summary.keyMetrics.averageConfidence) * 100
        },
        steps: [
          'Review low-confidence tasks',
          'Improve task decomposition granularity',
          'Add more comprehensive validation checks',
          'Enhance task documentation',
          'Implement confidence boosting strategies'
        ],
        risks: [
          'Over-decomposition might increase complexity',
          'Additional validations might slow execution'
        ],
        dependencies: []
      });
    }
    
    return recommendations;
  }

  /**
   * Analyze architecture and generate recommendations
   */
  private analyzeArchitecture(
    execution: BMadExecution,
    technical?: TechnicalReport
  ): ImprovementRecommendation[] {
    const recommendations: ImprovementRecommendation[] = [];
    
    // Check task complexity
    const avgComplexity = this.calculateAverageComplexity(execution);
    if (avgComplexity > this.thresholds.highComplexity) {
      recommendations.push({
        id: `rec-arch-complexity-${uuidv4()}`,
        category: 'architecture',
        title: 'Reduce Task Complexity',
        description: `Average task complexity is ${avgComplexity.toFixed(1)}, which is high. Breaking down complex tasks could improve maintainability and reliability.`,
        impact: 'medium',
        effort: 'high',
        priority: 5,
        metrics: {
          currentValue: avgComplexity,
          targetValue: this.thresholds.highComplexity,
          improvement: ((avgComplexity - this.thresholds.highComplexity) / avgComplexity) * 100
        },
        steps: [
          'Identify high-complexity tasks',
          'Apply single responsibility principle',
          'Decompose into smaller, focused tasks',
          'Extract common patterns into utilities',
          'Implement abstraction layers'
        ],
        risks: [
          'Over-decomposition might increase overhead',
          'May require significant refactoring'
        ],
        dependencies: []
      });
    }
    
    return recommendations;
  }

  /**
   * Analyze process and generate recommendations
   */
  private analyzeProcess(
    summary: ExecutiveSummary,
    technical?: TechnicalReport
  ): ImprovementRecommendation[] {
    const recommendations: ImprovementRecommendation[] = [];
    
    // Check for missing documentation
    if (!technical?.execution.metadata?.documentation) {
      recommendations.push({
        id: `rec-proc-docs-${uuidv4()}`,
        category: 'process',
        title: 'Improve Documentation Coverage',
        description: 'Documentation coverage appears to be insufficient. Comprehensive documentation improves maintainability and onboarding.',
        impact: 'low',
        effort: 'low',
        priority: 7,
        metrics: {
          currentValue: 0,
          targetValue: 80,
          improvement: 100
        },
        steps: [
          'Document all public APIs',
          'Add inline code comments',
          'Create architecture documentation',
          'Write user guides and tutorials',
          'Maintain changelog and release notes'
        ],
        risks: [
          'Documentation might become outdated',
          'Time investment for initial documentation'
        ],
        dependencies: []
      });
    }
    
    // Check for monitoring gaps
    if (!technical?.execution.metadata?.monitoring) {
      recommendations.push({
        id: `rec-proc-monitoring-${uuidv4()}`,
        category: 'process',
        title: 'Implement Comprehensive Monitoring',
        description: 'No monitoring configuration detected. Adding monitoring improves observability and helps identify issues proactively.',
        impact: 'medium',
        effort: 'medium',
        priority: 6,
        metrics: {
          currentValue: 0,
          targetValue: 100,
          improvement: 100
        },
        steps: [
          'Define key performance indicators',
          'Implement metrics collection',
          'Set up alerting thresholds',
          'Create monitoring dashboards',
          'Implement distributed tracing'
        ],
        risks: [
          'Monitoring overhead might impact performance',
          'Alert fatigue if not properly configured'
        ],
        dependencies: ['monitoring-infrastructure']
      });
    }
    
    return recommendations;
  }

  /**
   * Find slowest phase in performance analysis
   */
  private findSlowestPhase(perf: PerformanceAnalysis): any {
    const phases = [
      { name: 'decomposition', duration: perf.decompositionTime },
      { name: 'mapping', duration: perf.mappingTime },
      { name: 'validation', duration: perf.validationTime },
      { name: 'execution', duration: perf.executionTime },
      { name: 'aggregation', duration: perf.aggregationTime },
      { name: 'reporting', duration: perf.reportingTime }
    ];
    
    const slowest = phases.reduce((max, phase) => 
      phase.duration > max.duration ? phase : max
    );
    
    return {
      ...slowest,
      percentage: (slowest.duration / perf.totalDuration) * 100
    };
  }

  /**
   * Calculate average task complexity
   */
  private calculateAverageComplexity(execution: BMadExecution): number {
    let totalComplexity = 0;
    let taskCount = 0;
    
    const processTask = (task: any) => {
      if (task.complexity) {
        // Convert complexity enum to numeric value
        const complexityMap: Record<string, number> = {
          'TRIVIAL': 1,
          'SIMPLE': 3,
          'MODERATE': 5,
          'COMPLEX': 8,
          'EPIC': 13
        };
        totalComplexity += complexityMap[task.complexity] || 5;
        taskCount++;
      }
      task.children?.forEach(processTask);
    };
    
    processTask(execution.rootTask);
    
    return taskCount > 0 ? totalComplexity / taskCount : 0;
  }

  /**
   * Prioritize and deduplicate recommendations
   */
  private prioritizeAndDeduplicate(
    recommendations: ImprovementRecommendation[]
  ): ImprovementRecommendation[] {
    // Remove duplicates based on title similarity
    const unique = new Map<string, ImprovementRecommendation>();
    
    recommendations.forEach(rec => {
      const key = rec.title.toLowerCase().replace(/\s+/g, '-');
      if (!unique.has(key) || rec.priority < unique.get(key)!.priority) {
        unique.set(key, rec);
      }
    });
    
    // Sort by priority (lower number = higher priority)
    return Array.from(unique.values()).sort((a, b) => a.priority - b.priority);
  }
}

export default RecommendationEngine;
