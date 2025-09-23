/**
 * JSON Report Formatter
 * @module bmad-reports/formatters/json
 */

import { ValidationReport } from '../../types';

/**
 * JSON report formatter with various output styles
 */
export class JSONFormatter {
  /**
   * Format report to JSON
   */
  format(report: ValidationReport, options?: JSONFormatterOptions): string {
    const output = options?.style === 'compact' 
      ? this.formatCompact(report)
      : options?.style === 'flat'
      ? this.formatFlat(report)
      : this.formatFull(report);
    
    return JSON.stringify(
      output,
      options?.replacer,
      options?.indent ?? 2
    );
  }

  /**
   * Full JSON format with all details
   */
  private formatFull(report: ValidationReport): any {
    return {
      meta: {
        id: report.id,
        executionId: report.executionId,
        timestamp: report.timestamp,
        type: report.type,
        format: report.format,
        version: report.metadata.version,
        environment: report.metadata.environment
      },
      summary: {
        project: report.summary.projectName,
        status: report.summary.overallStatus,
        successRate: report.summary.successRate,
        duration: report.summary.duration,
        metrics: report.summary.keyMetrics,
        highlights: report.summary.highlights,
        concerns: report.summary.concerns,
        recommendations: report.summary.recommendations
      },
      technical: report.technical ? {
        taskBreakdown: this.formatTaskBreakdown(report.technical.taskBreakdown),
        validations: this.formatValidations(report.technical.validationDetails),
        performance: this.formatPerformance(report.technical.performanceAnalysis),
        errors: this.formatErrors(report.technical.errorAnalysis),
        dependencies: this.formatDependencies(report.technical.dependencies)
      } : null,
      sections: report.sections.map(section => ({
        id: section.id,
        title: section.title,
        type: section.type,
        severity: section.severity,
        content: section.content,
        metadata: section.metadata,
        subsections: section.subsections
      })),
      visualizations: report.visualizations.map(viz => ({
        type: viz.type,
        title: viz.title,
        data: viz.data,
        options: viz.options
      })),
      recommendations: report.recommendations.map(rec => ({
        id: rec.id,
        category: rec.category,
        title: rec.title,
        description: rec.description,
        impact: rec.impact,
        effort: rec.effort,
        priority: rec.priority,
        metrics: rec.metrics,
        steps: rec.steps,
        risks: rec.risks,
        dependencies: rec.dependencies
      })),
      confidence: {
        overall: report.confidence.score,
        factors: report.confidence.factors,
        breakdown: report.confidence.breakdown
      }
    };
  }

  /**
   * Compact JSON format with essential information
   */
  private formatCompact(report: ValidationReport): any {
    return {
      id: report.id,
      executionId: report.executionId,
      timestamp: report.timestamp,
      status: report.summary.overallStatus,
      successRate: report.summary.successRate,
      duration: report.summary.duration,
      metrics: {
        tasks: {
          total: report.summary.keyMetrics.tasksTotal,
          completed: report.summary.keyMetrics.tasksCompleted,
          failed: report.summary.keyMetrics.tasksFailed
        },
        validations: {
          passed: report.summary.keyMetrics.validationsPassed,
          failed: report.summary.keyMetrics.validationsFailed
        },
        confidence: report.summary.keyMetrics.averageConfidence
      },
      highlights: report.summary.highlights,
      concerns: report.summary.concerns,
      topRecommendations: report.recommendations
        .sort((a, b) => a.priority - b.priority)
        .slice(0, 3)
        .map(r => ({
          title: r.title,
          priority: r.priority,
          impact: r.impact
        }))
    };
  }

  /**
   * Flat JSON format for data analysis
   */
  private formatFlat(report: ValidationReport): any {
    const flat: Record<string, any> = {
      'report.id': report.id,
      'report.executionId': report.executionId,
      'report.timestamp': report.timestamp,
      'report.type': report.type,
      'report.format': report.format,
      
      'summary.project': report.summary.projectName,
      'summary.status': report.summary.overallStatus,
      'summary.successRate': report.summary.successRate,
      'summary.duration': report.summary.duration,
      
      'metrics.tasksTotal': report.summary.keyMetrics.tasksTotal,
      'metrics.tasksCompleted': report.summary.keyMetrics.tasksCompleted,
      'metrics.tasksFailed': report.summary.keyMetrics.tasksFailed,
      'metrics.validationsPassed': report.summary.keyMetrics.validationsPassed,
      'metrics.validationsFailed': report.summary.keyMetrics.validationsFailed,
      'metrics.averageConfidence': report.summary.keyMetrics.averageConfidence,
      'metrics.totalDuration': report.summary.keyMetrics.totalDuration,
      
      'highlights.count': report.summary.highlights.length,
      'concerns.count': report.summary.concerns.length,
      'recommendations.count': report.recommendations.length,
      
      'confidence.overall': report.confidence.score
    };
    
    // Add technical metrics if available
    if (report.technical) {
      flat['technical.tasksAnalyzed'] = report.technical.taskBreakdown.length;
      flat['technical.validationsPerformed'] = report.technical.validationDetails.length;
      flat['technical.totalErrors'] = report.technical.errorAnalysis.totalErrors;
      flat['technical.criticalErrors'] = report.technical.errorAnalysis.criticalErrors.length;
      flat['technical.bottlenecks'] = report.technical.performanceAnalysis.bottlenecks.length;
      flat['technical.dependencies'] = report.technical.dependencies.totalDependencies;
    }
    
    // Add indexed lists
    report.summary.highlights.forEach((h, i) => {
      flat[`highlights.${i}`] = h;
    });
    
    report.summary.concerns.forEach((c, i) => {
      flat[`concerns.${i}`] = c;
    });
    
    report.recommendations.forEach((r, i) => {
      flat[`recommendations.${i}.title`] = r.title;
      flat[`recommendations.${i}.priority`] = r.priority;
      flat[`recommendations.${i}.impact`] = r.impact;
      flat[`recommendations.${i}.effort`] = r.effort;
    });
    
    return flat;
  }

  /**
   * Format task breakdown
   */
  private formatTaskBreakdown(breakdown: any[]): any[] {
    return breakdown.map(task => ({
      id: task.taskId,
      name: task.taskName,
      level: task.level,
      status: task.status,
      duration: task.duration,
      confidence: task.confidence,
      validations: task.validations,
      errors: task.errors.length,
      children: task.childTasks.length
    }));
  }

  /**
   * Format validations
   */
  private formatValidations(validations: any[]): any[] {
    return validations.map(v => ({
      checkpoint: v.checkpointId,
      task: v.taskId,
      passed: v.passed,
      confidence: v.confidence,
      impact: v.impact,
      timestamp: v.timestamp,
      criteria: v.criteria.length
    }));
  }

  /**
   * Format performance analysis
   */
  private formatPerformance(performance: any): any {
    return {
      total: performance.totalDuration,
      phases: {
        decomposition: performance.decompositionTime,
        mapping: performance.mappingTime,
        validation: performance.validationTime,
        execution: performance.executionTime,
        aggregation: performance.aggregationTime,
        reporting: performance.reportingTime
      },
      bottlenecks: performance.bottlenecks.map((b: any) => ({
        component: b.component,
        duration: b.duration,
        percentage: b.percentage,
        impact: b.impact
      })),
      optimizations: performance.optimizationOpportunities.length,
      resources: {
        memory: {
          peak: performance.resourceUsage.peakMemory,
          average: performance.resourceUsage.averageMemory
        },
        cpu: {
          peak: performance.resourceUsage.cpuPeak,
          average: performance.resourceUsage.cpuAverage
        },
        network: performance.resourceUsage.networkCalls,
        disk: performance.resourceUsage.diskIO
      }
    };
  }

  /**
   * Format error analysis
   */
  private formatErrors(errors: any): any {
    return {
      total: errors.totalErrors,
      critical: errors.criticalErrors.length,
      recovered: errors.recoveredErrors.length,
      byType: errors.errorsByType,
      byComponent: errors.errorsByComponent,
      trends: errors.errorTrends
    };
  }

  /**
   * Format dependencies
   */
  private formatDependencies(deps: any): any {
    return {
      total: deps.totalDependencies,
      satisfied: deps.satisfiedDependencies,
      unsatisfied: deps.unsatisfiedDependencies,
      circular: deps.circularDependencies,
      criticalPath: deps.criticalPath,
      parallelization: deps.parallelizationOpportunities
    };
  }
}

/**
 * JSON formatter options
 */
export interface JSONFormatterOptions {
  style?: 'full' | 'compact' | 'flat';
  indent?: number | string;
  replacer?: (key: string, value: any) => any;
  includeNull?: boolean;
  includeUndefined?: boolean;
  dateFormat?: 'iso' | 'timestamp' | 'locale';
}

export default JSONFormatter;
