/**
 * Chart Visualization Components
 * @module bmad-reports/visualizations/charts
 */

import {
  ReportVisualization,
  VisualizationType,
  VisualizationOptions,
  ExecutiveSummary,
  TechnicalReport,
  PerformanceAnalysis
} from '../../types';
import { BMadExecution, BMadTask } from '@forge/bmad-core';

/**
 * Chart generator for various chart types
 */
export class ChartGenerator {
  /**
   * Generate confidence chart
   */
  generateConfidenceChart(
    execution: BMadExecution,
    options?: VisualizationOptions
  ): ReportVisualization {
    const confidenceData = this.extractConfidenceData(execution);
    
    return {
      type: VisualizationType.CONFIDENCE_CHART,
      title: 'Confidence Score Distribution',
      data: {
        type: 'line',
        labels: confidenceData.labels,
        datasets: [{
          label: 'Confidence Score',
          data: confidenceData.scores,
          borderColor: options?.colors?.[0] || '#4F46E5',
          backgroundColor: options?.colors?.[0] ? `${options.colors[0]}20` : '#4F46E520',
          tension: 0.4,
          fill: true
        }],
        annotations: {
          threshold: {
            type: 'line',
            yMin: 0.7,
            yMax: 0.7,
            borderColor: '#EF4444',
            borderWidth: 2,
            borderDash: [5, 5],
            label: {
              content: 'Minimum Confidence Threshold',
              enabled: true
            }
          }
        }
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: options?.showLegend !== false
          },
          tooltip: {
            enabled: options?.showTooltips !== false,
            callbacks: {
              label: (context: any) => {
                return `Confidence: ${(context.parsed.y * 100).toFixed(1)}%`;
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            max: 1,
            ticks: {
              callback: (value: number) => `${(value * 100).toFixed(0)}%`
            }
          }
        }
      },
      interactive: options?.animations !== false
    };
  }

  /**
   * Generate performance chart
   */
  generatePerformanceChart(
    performance: PerformanceAnalysis,
    options?: VisualizationOptions
  ): ReportVisualization {
    const phases = [
      'Decomposition',
      'Mapping',
      'Validation',
      'Execution',
      'Aggregation',
      'Reporting'
    ];
    
    const times = [
      performance.decompositionTime,
      performance.mappingTime,
      performance.validationTime,
      performance.executionTime,
      performance.aggregationTime,
      performance.reportingTime
    ];

    return {
      type: VisualizationType.PERFORMANCE_CHART,
      title: 'Performance Breakdown',
      data: {
        type: 'bar',
        labels: phases,
        datasets: [{
          label: 'Duration (ms)',
          data: times,
          backgroundColor: options?.colors || [
            '#4F46E5',
            '#7C3AED',
            '#EC4899',
            '#F59E0B',
            '#10B981',
            '#3B82F6'
          ],
          borderWidth: 1,
          borderColor: '#E5E7EB'
        }]
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false
          },
          tooltip: {
            enabled: options?.showTooltips !== false,
            callbacks: {
              label: (context: any) => {
                const percentage = ((context.raw / performance.totalDuration) * 100).toFixed(1);
                return `${context.raw}ms (${percentage}%)`;
              }
            }
          },
          datalabels: {
            display: true,
            anchor: 'end',
            align: 'top',
            formatter: (value: number) => {
              const percentage = ((value / performance.totalDuration) * 100).toFixed(1);
              return `${value}ms\n${percentage}%`;
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: 'Time (ms)'
            }
          }
        }
      },
      interactive: true
    };
  }

  /**
   * Generate metrics dashboard
   */
  generateMetricsDashboard(
    summary: ExecutiveSummary,
    options?: VisualizationOptions
  ): ReportVisualization {
    const metrics = summary.keyMetrics;
    
    return {
      type: VisualizationType.METRICS_DASHBOARD,
      title: 'Key Metrics Dashboard',
      data: {
        type: 'radar',
        labels: [
          'Task Completion',
          'Validation Success',
          'Confidence Score',
          'Performance',
          'Quality'
        ],
        datasets: [{
          label: 'Current Execution',
          data: [
            (metrics.tasksCompleted / metrics.tasksTotal) * 100,
            (metrics.validationsPassed / (metrics.validationsPassed + metrics.validationsFailed)) * 100,
            metrics.averageConfidence * 100,
            Math.max(0, 100 - (metrics.totalDuration / 10000) * 100), // Normalized performance
            summary.successRate * 100
          ],
          backgroundColor: options?.colors?.[0] ? `${options.colors[0]}40` : '#4F46E540',
          borderColor: options?.colors?.[0] || '#4F46E5',
          borderWidth: 2,
          pointBackgroundColor: options?.colors?.[0] || '#4F46E5',
          pointBorderColor: '#fff',
          pointBorderWidth: 2,
          pointRadius: 4
        }]
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: options?.showLegend !== false
          },
          tooltip: {
            enabled: options?.showTooltips !== false,
            callbacks: {
              label: (context: any) => {
                return `${context.label}: ${context.parsed.r.toFixed(1)}%`;
              }
            }
          }
        },
        scales: {
          r: {
            beginAtZero: true,
            max: 100,
            ticks: {
              stepSize: 20,
              callback: (value: number) => `${value}%`
            }
          }
        }
      },
      interactive: true
    };
  }

  /**
   * Generate validation matrix heatmap
   */
  generateValidationMatrix(
    validations: any[],
    options?: VisualizationOptions
  ): ReportVisualization {
    const matrix = this.createValidationMatrix(validations);
    
    return {
      type: VisualizationType.VALIDATION_MATRIX,
      title: 'Validation Results Matrix',
      data: {
        type: 'heatmap',
        labels: {
          x: matrix.checkpoints,
          y: matrix.tasks
        },
        datasets: [{
          data: matrix.data,
          backgroundColor: (context: any) => {
            const value = context.dataset.data[context.dataIndex];
            if (value === 1) return '#10B981'; // Green for pass
            if (value === 0) return '#EF4444'; // Red for fail
            return '#9CA3AF'; // Gray for N/A
          },
          borderWidth: 1,
          borderColor: '#E5E7EB'
        }]
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false
          },
          tooltip: {
            enabled: options?.showTooltips !== false,
            callbacks: {
              label: (context: any) => {
                const value = context.raw;
                if (value === 1) return 'Passed';
                if (value === 0) return 'Failed';
                return 'Not Applicable';
              }
            }
          }
        },
        scales: {
          x: {
            type: 'category',
            title: {
              display: true,
              text: 'Validation Checkpoints'
            }
          },
          y: {
            type: 'category',
            title: {
              display: true,
              text: 'Tasks'
            }
          }
        }
      },
      interactive: true
    };
  }

  /**
   * Generate resource usage chart
   */
  generateResourceChart(
    resourceUsage: any,
    options?: VisualizationOptions
  ): ReportVisualization {
    return {
      type: VisualizationType.PERFORMANCE_CHART,
      title: 'Resource Usage',
      data: {
        type: 'doughnut',
        labels: ['Memory', 'CPU', 'Network', 'Disk I/O'],
        datasets: [{
          data: [
            resourceUsage.averageMemory,
            resourceUsage.cpuAverage,
            resourceUsage.networkCalls,
            resourceUsage.diskIO
          ],
          backgroundColor: options?.colors || [
            '#4F46E5',
            '#7C3AED',
            '#EC4899',
            '#F59E0B'
          ],
          borderWidth: 2,
          borderColor: '#fff'
        }]
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: options?.showLegend !== false,
            position: 'bottom'
          },
          tooltip: {
            enabled: options?.showTooltips !== false
          }
        },
        cutout: '60%'
      },
      interactive: true
    };
  }

  /**
   * Generate error distribution chart
   */
  generateErrorChart(
    errorAnalysis: any,
    options?: VisualizationOptions
  ): ReportVisualization {
    const errorTypes = Object.keys(errorAnalysis.errorsByType);
    const errorCounts = Object.values(errorAnalysis.errorsByType) as number[];

    return {
      type: VisualizationType.PERFORMANCE_CHART,
      title: 'Error Distribution',
      data: {
        type: 'pie',
        labels: errorTypes,
        datasets: [{
          data: errorCounts,
          backgroundColor: options?.colors || [
            '#EF4444',
            '#F59E0B',
            '#FBBF24',
            '#FCD34D',
            '#FDE68A'
          ],
          borderWidth: 2,
          borderColor: '#fff'
        }]
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: options?.showLegend !== false,
            position: 'right'
          },
          tooltip: {
            enabled: options?.showTooltips !== false,
            callbacks: {
              label: (context: any) => {
                const total = errorAnalysis.totalErrors;
                const percentage = ((context.parsed / total) * 100).toFixed(1);
                return `${context.label}: ${context.parsed} (${percentage}%)`;
              }
            }
          }
        }
      },
      interactive: true
    };
  }

  /**
   * Extract confidence data from execution
   */
  private extractConfidenceData(execution: BMadExecution): any {
    const labels: string[] = [];
    const scores: number[] = [];
    
    const processTask = (task: BMadTask, path: string = '') => {
      const taskPath = path ? `${path}/${task.name}` : task.name;
      const result = execution.results.get(task.id);
      
      if (result?.confidence !== undefined) {
        labels.push(taskPath);
        scores.push(result.confidence);
      }
      
      task.children?.forEach(child => processTask(child, taskPath));
    };
    
    processTask(execution.rootTask);
    
    return { labels, scores };
  }

  /**
   * Create validation matrix data
   */
  private createValidationMatrix(validations: any[]): any {
    // Group validations by task and checkpoint
    const taskSet = new Set<string>();
    const checkpointSet = new Set<string>();
    const results = new Map<string, number>();
    
    validations.forEach(v => {
      taskSet.add(v.taskId);
      checkpointSet.add(v.checkpointId);
      const key = `${v.taskId}-${v.checkpointId}`;
      results.set(key, v.passed ? 1 : 0);
    });
    
    const tasks = Array.from(taskSet);
    const checkpoints = Array.from(checkpointSet);
    const data: number[] = [];
    
    tasks.forEach(task => {
      checkpoints.forEach(checkpoint => {
        const key = `${task}-${checkpoint}`;
        data.push(results.get(key) ?? -1);
      });
    });
    
    return {
      tasks,
      checkpoints,
      data
    };
  }
}

export default ChartGenerator;
