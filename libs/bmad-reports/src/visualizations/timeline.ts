/**
 * Timeline Visualization Component
 * @module bmad-reports/visualizations/timeline
 */

import {
  ReportVisualization,
  VisualizationType,
  VisualizationOptions,
  TaskBreakdown
} from '../../types';
import { BMadExecution, BMadTask, BMadResult } from '@forge/bmad-core';

/**
 * Timeline event interface
 */
interface TimelineEvent {
  id: string;
  taskId: string;
  taskName: string;
  startTime: number;
  endTime: number;
  duration: number;
  level: number;
  status: string;
  type: 'task' | 'validation' | 'error' | 'milestone';
  color?: string;
  details?: any;
}

/**
 * Timeline generator for execution visualization
 */
export class TimelineGenerator {
  /**
   * Generate execution timeline
   */
  generateExecutionTimeline(
    execution: BMadExecution,
    options?: VisualizationOptions
  ): ReportVisualization {
    const events = this.extractTimelineEvents(execution);
    const ganttData = this.convertToGanttFormat(events, execution.startTime);
    
    return {
      type: VisualizationType.TIMELINE,
      title: 'Execution Timeline',
      data: {
        type: 'gantt',
        startTime: execution.startTime,
        endTime: execution.endTime,
        events: ganttData,
        lanes: this.createSwimLanes(events),
        milestones: this.extractMilestones(execution),
        criticalPath: this.identifyCriticalPath(execution)
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        zoom: {
          enabled: true,
          mode: 'x'
        },
        pan: {
          enabled: true,
          mode: 'x'
        },
        scales: {
          x: {
            type: 'time',
            time: {
              displayFormats: {
                millisecond: 'HH:mm:ss.SSS',
                second: 'HH:mm:ss',
                minute: 'HH:mm',
                hour: 'HH:mm'
              }
            },
            title: {
              display: true,
              text: 'Time'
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
   * Generate validation timeline
   */
  generateValidationTimeline(
    validations: any[],
    options?: VisualizationOptions
  ): ReportVisualization {
    const validationEvents = validations.map((v, index) => ({
      id: `validation-${index}`,
      timestamp: v.timestamp,
      name: v.checkpointName,
      passed: v.passed,
      impact: v.impact,
      taskId: v.taskId
    }));

    return {
      type: VisualizationType.TIMELINE,
      title: 'Validation Timeline',
      data: {
        type: 'timeline',
        events: validationEvents,
        annotations: this.createValidationAnnotations(validationEvents)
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
                const event = context.raw;
                return [
                  `Checkpoint: ${event.name}`,
                  `Status: ${event.passed ? 'Passed' : 'Failed'}`,
                  `Impact: ${event.impact}`,
                  `Task: ${event.taskId}`
                ];
              }
            }
          }
        }
      },
      interactive: true
    };
  }

  /**
   * Generate parallel execution timeline
   */
  generateParallelTimeline(
    execution: BMadExecution,
    options?: VisualizationOptions
  ): ReportVisualization {
    const parallelTasks = this.identifyParallelTasks(execution);
    
    return {
      type: VisualizationType.TIMELINE,
      title: 'Parallel Execution Timeline',
      data: {
        type: 'parallel-timeline',
        tracks: parallelTasks.map(group => ({
          id: `track-${group.id}`,
          name: `Parallel Group ${group.id}`,
          tasks: group.tasks.map(task => ({
            id: task.id,
            name: task.name,
            startTime: task.startTime,
            endTime: task.endTime,
            status: task.status,
            color: this.getStatusColor(task.status)
          }))
        })),
        connections: this.extractDependencyConnections(execution)
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        showConnections: true,
        trackHeight: 40,
        taskPadding: 4
      },
      interactive: true
    };
  }

  /**
   * Generate milestone timeline
   */
  generateMilestoneTimeline(
    milestones: any[],
    options?: VisualizationOptions
  ): ReportVisualization {
    return {
      type: VisualizationType.TIMELINE,
      title: 'Project Milestones',
      data: {
        type: 'milestone',
        milestones: milestones.map(m => ({
          id: m.id,
          name: m.name,
          timestamp: m.timestamp,
          achieved: m.achieved,
          icon: m.achieved ? '✓' : '○',
          color: m.achieved ? '#10B981' : '#9CA3AF',
          description: m.description
        })),
        currentTime: Date.now()
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        orientation: 'horizontal',
        showLabels: true,
        showTooltips: options?.showTooltips !== false
      },
      interactive: true
    };
  }

  /**
   * Extract timeline events from execution
   */
  private extractTimelineEvents(execution: BMadExecution): TimelineEvent[] {
    const events: TimelineEvent[] = [];
    
    const processTask = (task: BMadTask, level: number = 0) => {
      const result = execution.results.get(task.id);
      
      if (result) {
        events.push({
          id: `task-${task.id}`,
          taskId: task.id,
          taskName: task.name,
          startTime: result.startTime,
          endTime: result.endTime,
          duration: result.endTime - result.startTime,
          level,
          status: result.status,
          type: 'task',
          color: this.getStatusColor(result.status),
          details: {
            confidence: result.confidence,
            validations: result.validations?.length || 0,
            errors: result.errors?.length || 0
          }
        });

        // Add validation events
        result.validations?.forEach(v => {
          events.push({
            id: `validation-${v.checkpointId}-${task.id}`,
            taskId: task.id,
            taskName: `Validation: ${v.checkpointId}`,
            startTime: v.timestamp,
            endTime: v.timestamp + 100, // Validation duration
            duration: 100,
            level: level + 1,
            status: v.passed ? 'passed' : 'failed',
            type: 'validation',
            color: v.passed ? '#10B981' : '#EF4444'
          });
        });

        // Add error events
        result.errors?.forEach((error, index) => {
          events.push({
            id: `error-${task.id}-${index}`,
            taskId: task.id,
            taskName: `Error: ${error.message}`,
            startTime: result.startTime,
            endTime: result.startTime,
            duration: 0,
            level,
            status: 'error',
            type: 'error',
            color: '#EF4444'
          });
        });
      }
      
      task.children?.forEach(child => processTask(child, level + 1));
    };
    
    processTask(execution.rootTask);
    return events;
  }

  /**
   * Convert events to Gantt chart format
   */
  private convertToGanttFormat(events: TimelineEvent[], baseTime: number): any[] {
    return events
      .filter(e => e.type === 'task')
      .map(event => ({
        id: event.id,
        taskName: event.taskName,
        start: event.startTime - baseTime,
        duration: event.duration,
        percentComplete: event.status === 'completed' ? 100 : 
                        event.status === 'failed' ? 0 : 50,
        dependencies: [],
        level: event.level,
        color: event.color,
        details: event.details
      }));
  }

  /**
   * Create swim lanes for timeline
   */
  private createSwimLanes(events: TimelineEvent[]): any[] {
    const lanes = new Map<number, any>();
    
    events.forEach(event => {
      if (!lanes.has(event.level)) {
        lanes.set(event.level, {
          id: `lane-${event.level}`,
          name: `Level ${event.level}`,
          events: []
        });
      }
      lanes.get(event.level)!.events.push(event);
    });
    
    return Array.from(lanes.values());
  }

  /**
   * Extract milestones from execution
   */
  private extractMilestones(execution: BMadExecution): any[] {
    const milestones = [];
    
    // Add phase completion milestones
    const phases = ['decomposition', 'mapping', 'validation', 'execution', 'aggregation'];
    phases.forEach((phase, index) => {
      milestones.push({
        id: `milestone-${phase}`,
        name: `${phase.charAt(0).toUpperCase() + phase.slice(1)} Complete`,
        timestamp: execution.startTime + (index + 1) * 1000,
        achieved: true,
        phase
      });
    });
    
    return milestones;
  }

  /**
   * Identify critical path through execution
   */
  private identifyCriticalPath(execution: BMadExecution): string[] {
    const criticalPath: string[] = [];
    const taskMap = new Map<string, any>();
    
    // Build task dependency map
    const buildTaskMap = (task: BMadTask) => {
      const result = execution.results.get(task.id);
      taskMap.set(task.id, {
        task,
        result,
        dependencies: task.dependencies || [],
        duration: result ? result.endTime - result.startTime : 0
      });
      task.children?.forEach(buildTaskMap);
    };
    
    buildTaskMap(execution.rootTask);
    
    // Find longest path (simplified critical path)
    const findLongestPath = (taskId: string, visited: Set<string> = new Set()): number => {
      if (visited.has(taskId)) return 0;
      visited.add(taskId);
      
      const taskInfo = taskMap.get(taskId);
      if (!taskInfo) return 0;
      
      let maxChildDuration = 0;
      taskInfo.task.children?.forEach((child: BMadTask) => {
        const childDuration = findLongestPath(child.id, visited);
        maxChildDuration = Math.max(maxChildDuration, childDuration);
      });
      
      return taskInfo.duration + maxChildDuration;
    };
    
    // Start from root and find critical path
    findLongestPath(execution.rootTask.id);
    
    return criticalPath;
  }

  /**
   * Identify parallel tasks
   */
  private identifyParallelTasks(execution: BMadExecution): any[] {
    const parallelGroups: any[] = [];
    const processed = new Set<string>();
    
    const findParallelGroup = (tasks: BMadTask[]) => {
      const group = {
        id: parallelGroups.length + 1,
        tasks: [] as any[]
      };
      
      tasks.forEach(task => {
        if (!processed.has(task.id)) {
          const result = execution.results.get(task.id);
          if (result) {
            group.tasks.push({
              id: task.id,
              name: task.name,
              startTime: result.startTime,
              endTime: result.endTime,
              status: result.status
            });
            processed.add(task.id);
          }
        }
      });
      
      if (group.tasks.length > 1) {
        parallelGroups.push(group);
      }
    };
    
    // Find tasks that can run in parallel (same level, no dependencies)
    const processLevel = (task: BMadTask) => {
      if (task.children && task.children.length > 1) {
        const independentTasks = task.children.filter(child => 
          !child.dependencies || child.dependencies.length === 0
        );
        if (independentTasks.length > 1) {
          findParallelGroup(independentTasks);
        }
        task.children.forEach(processLevel);
      }
    };
    
    processLevel(execution.rootTask);
    return parallelGroups;
  }

  /**
   * Extract dependency connections
   */
  private extractDependencyConnections(execution: BMadExecution): any[] {
    const connections: any[] = [];
    
    const processTask = (task: BMadTask) => {
      if (task.dependencies) {
        task.dependencies.forEach(depId => {
          connections.push({
            from: depId,
            to: task.id,
            type: 'dependency'
          });
        });
      }
      task.children?.forEach(processTask);
    };
    
    processTask(execution.rootTask);
    return connections;
  }

  /**
   * Create validation annotations
   */
  private createValidationAnnotations(events: any[]): any[] {
    return events
      .filter(e => !e.passed)
      .map(e => ({
        type: 'line',
        mode: 'vertical',
        scaleID: 'x',
        value: e.timestamp,
        borderColor: '#EF4444',
        borderWidth: 2,
        borderDash: [5, 5],
        label: {
          content: `Failed: ${e.name}`,
          enabled: true,
          position: 'top'
        }
      }));
  }

  /**
   * Get status color
   */
  private getStatusColor(status: string): string {
    const colorMap: Record<string, string> = {
      'completed': '#10B981',
      'success': '#10B981',
      'passed': '#10B981',
      'executing': '#3B82F6',
      'pending': '#9CA3AF',
      'failed': '#EF4444',
      'error': '#EF4444',
      'warning': '#F59E0B'
    };
    return colorMap[status] || '#9CA3AF';
  }
}

export default TimelineGenerator;
