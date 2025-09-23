/**
 * Graph Visualization Components
 * @module bmad-reports/visualizations/graphs
 */

import {
  ReportVisualization,
  VisualizationType,
  VisualizationOptions,
  DependencyAnalysis
} from '../../types';
import { BMadExecution, BMadTask } from '@forge/bmad-core';

/**
 * Graph node interface
 */
interface GraphNode {
  id: string;
  label: string;
  level: number;
  type: string;
  status?: string;
  confidence?: number;
  metadata?: any;
}

/**
 * Graph edge interface
 */
interface GraphEdge {
  source: string;
  target: string;
  type: 'dependency' | 'parent-child' | 'validation' | 'data-flow';
  weight?: number;
  label?: string;
  metadata?: any;
}

/**
 * Graph generator for task and dependency visualization
 */
export class GraphGenerator {
  /**
   * Generate task hierarchy graph
   */
  generateTaskGraph(
    execution: BMadExecution,
    options?: VisualizationOptions
  ): ReportVisualization {
    const { nodes, edges } = this.buildTaskGraph(execution.rootTask, execution);
    
    return {
      type: VisualizationType.TASK_GRAPH,
      title: 'Task Hierarchy Graph',
      data: {
        type: 'hierarchical-graph',
        nodes: nodes.map(node => ({
          ...node,
          color: this.getNodeColor(node),
          size: this.getNodeSize(node),
          shape: this.getNodeShape(node.type),
          borderWidth: node.status === 'failed' ? 3 : 1,
          borderColor: node.status === 'failed' ? '#EF4444' : '#E5E7EB'
        })),
        edges: edges.map(edge => ({
          ...edge,
          color: this.getEdgeColor(edge),
          width: edge.weight || 1,
          dashes: edge.type === 'dependency',
          arrows: {
            to: { enabled: true, scaleFactor: 0.5 }
          }
        })),
        layout: {
          hierarchical: {
            enabled: true,
            levelSeparation: 150,
            nodeSpacing: 100,
            treeSpacing: 200,
            direction: options?.theme === 'horizontal' ? 'LR' : 'UD',
            sortMethod: 'directed'
          }
        }
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        physics: {
          enabled: options?.animations !== false,
          stabilization: {
            enabled: true,
            iterations: 100
          }
        },
        interaction: {
          hover: true,
          tooltipDelay: 200,
          navigationButtons: true,
          keyboard: true
        }
      },
      interactive: true
    };
  }

  /**
   * Generate dependency graph
   */
  generateDependencyGraph(
    dependencies: DependencyAnalysis,
    options?: VisualizationOptions
  ): ReportVisualization {
    const nodes = dependencies.dependencyGraph.map(dep => ({
      id: dep.id,
      label: dep.id,
      status: dep.status,
      criticalPath: dep.criticalPath,
      dependencies: dep.dependencies.length,
      dependents: dep.dependents.length
    }));

    const edges: GraphEdge[] = [];
    dependencies.dependencyGraph.forEach(dep => {
      dep.dependencies.forEach(targetId => {
        edges.push({
          source: dep.id,
          target: targetId,
          type: 'dependency',
          weight: dep.criticalPath ? 3 : 1
        });
      });
    });

    return {
      type: VisualizationType.DEPENDENCY_TREE,
      title: 'Dependency Graph',
      data: {
        type: 'network-graph',
        nodes: nodes.map(node => ({
          id: node.id,
          label: node.label,
          color: node.status === 'satisfied' ? '#10B981' :
                 node.status === 'failed' ? '#EF4444' : '#F59E0B',
          size: 20 + (node.dependencies + node.dependents) * 5,
          shape: node.criticalPath ? 'diamond' : 'dot',
          borderWidth: node.criticalPath ? 3 : 1,
          borderColor: node.criticalPath ? '#4F46E5' : '#E5E7EB',
          title: `Dependencies: ${node.dependencies}\nDependents: ${node.dependents}\nStatus: ${node.status}`
        })),
        edges: edges.map(edge => ({
          from: edge.source,
          to: edge.target,
          color: edge.weight > 1 ? '#4F46E5' : '#9CA3AF',
          width: edge.weight,
          arrows: 'to'
        })),
        physics: {
          solver: 'forceAtlas2Based',
          forceAtlas2Based: {
            gravitationalConstant: -50,
            centralGravity: 0.01,
            springLength: 100,
            springConstant: 0.08
          }
        }
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        nodes: {
          font: {
            size: 12,
            color: options?.theme === 'dark' ? '#F3F4F6' : '#1F2937'
          }
        },
        edges: {
          smooth: {
            type: 'continuous',
            roundness: 0.5
          }
        }
      },
      interactive: true
    };
  }

  /**
   * Generate data flow graph
   */
  generateDataFlowGraph(
    execution: BMadExecution,
    options?: VisualizationOptions
  ): ReportVisualization {
    const { nodes, edges } = this.buildDataFlowGraph(execution);
    
    return {
      type: VisualizationType.DEPENDENCY_TREE,
      title: 'Data Flow Graph',
      data: {
        type: 'flow-graph',
        nodes: nodes.map(node => ({
          id: node.id,
          label: node.label,
          type: node.type,
          position: this.calculateNodePosition(node, nodes, edges),
          style: {
            background: this.getFlowNodeColor(node.type),
            border: '2px solid #E5E7EB',
            borderRadius: node.type === 'process' ? '8px' : '50%',
            padding: '10px',
            fontSize: '12px'
          }
        })),
        edges: edges.map(edge => ({
          id: `${edge.source}-${edge.target}`,
          source: edge.source,
          target: edge.target,
          type: 'smoothstep',
          animated: edge.type === 'data-flow',
          style: {
            stroke: '#9CA3AF',
            strokeWidth: 2
          },
          markerEnd: {
            type: 'arrowclosed',
            color: '#9CA3AF'
          },
          label: edge.label,
          labelStyle: {
            fontSize: '10px',
            fill: '#6B7280'
          }
        }))
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        fitView: true,
        minZoom: 0.5,
        maxZoom: 2
      },
      interactive: true
    };
  }

  /**
   * Generate validation dependency graph
   */
  generateValidationGraph(
    validations: any[],
    options?: VisualizationOptions
  ): ReportVisualization {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    
    // Create nodes for each validation checkpoint
    const checkpointMap = new Map<string, any>();
    validations.forEach(v => {
      if (!checkpointMap.has(v.checkpointId)) {
        checkpointMap.set(v.checkpointId, {
          id: v.checkpointId,
          name: v.checkpointName,
          passed: 0,
          failed: 0,
          tasks: []
        });
      }
      
      const checkpoint = checkpointMap.get(v.checkpointId)!;
      if (v.passed) checkpoint.passed++;
      else checkpoint.failed++;
      checkpoint.tasks.push(v.taskId);
    });
    
    checkpointMap.forEach((checkpoint, id) => {
      nodes.push({
        id,
        label: checkpoint.name,
        level: 0,
        type: 'validation',
        metadata: {
          passRate: checkpoint.passed / (checkpoint.passed + checkpoint.failed),
          totalChecks: checkpoint.passed + checkpoint.failed
        }
      });
    });

    return {
      type: VisualizationType.VALIDATION_MATRIX,
      title: 'Validation Dependencies',
      data: {
        type: 'validation-graph',
        nodes: nodes.map(node => ({
          id: node.id,
          label: node.label,
          value: node.metadata.totalChecks,
          color: this.getValidationNodeColor(node.metadata.passRate),
          title: `Pass Rate: ${(node.metadata.passRate * 100).toFixed(1)}%\nTotal Checks: ${node.metadata.totalChecks}`
        })),
        edges: edges
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false
      },
      interactive: true
    };
  }

  /**
   * Build task graph from execution
   */
  private buildTaskGraph(
    rootTask: BMadTask,
    execution: BMadExecution
  ): { nodes: GraphNode[], edges: GraphEdge[] } {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    
    const processTask = (task: BMadTask, parentId?: string, level: number = 0) => {
      const result = execution.results.get(task.id);
      
      nodes.push({
        id: task.id,
        label: task.name,
        level,
        type: task.type || 'task',
        status: result?.status,
        confidence: result?.confidence,
        metadata: {
          complexity: task.complexity,
          estimatedTime: task.metadata?.estimatedTime,
          actualTime: result ? result.endTime - result.startTime : 0
        }
      });
      
      // Add parent-child edge
      if (parentId) {
        edges.push({
          source: parentId,
          target: task.id,
          type: 'parent-child'
        });
      }
      
      // Add dependency edges
      task.dependencies?.forEach(depId => {
        edges.push({
          source: depId,
          target: task.id,
          type: 'dependency'
        });
      });
      
      // Process children
      task.children?.forEach(child => {
        processTask(child, task.id, level + 1);
      });
    };
    
    processTask(rootTask);
    return { nodes, edges };
  }

  /**
   * Build data flow graph
   */
  private buildDataFlowGraph(execution: BMadExecution): {
    nodes: GraphNode[],
    edges: GraphEdge[]
  } {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const processedData = new Set<string>();
    
    // Add input node
    nodes.push({
      id: 'input',
      label: 'Input',
      level: 0,
      type: 'input'
    });
    
    // Process tasks and their data flow
    const processTask = (task: BMadTask, level: number = 1) => {
      const result = execution.results.get(task.id);
      
      // Add process node for task
      nodes.push({
        id: task.id,
        label: task.name,
        level,
        type: 'process'
      });
      
      // Add data flow edges
      if (level === 1) {
        edges.push({
          source: 'input',
          target: task.id,
          type: 'data-flow'
        });
      }
      
      // Add output data nodes
      result?.outputs?.forEach((output: any, index: number) => {
        const dataId = `data-${task.id}-${index}`;
        if (!processedData.has(dataId)) {
          nodes.push({
            id: dataId,
            label: `Output ${index + 1}`,
            level: level + 1,
            type: 'data'
          });
          edges.push({
            source: task.id,
            target: dataId,
            type: 'data-flow'
          });
          processedData.add(dataId);
        }
      });
      
      task.children?.forEach(child => processTask(child, level + 1));
    };
    
    processTask(execution.rootTask);
    
    // Add output node
    nodes.push({
      id: 'output',
      label: 'Output',
      level: Math.max(...nodes.map(n => n.level)) + 1,
      type: 'output'
    });
    
    return { nodes, edges };
  }

  /**
   * Calculate node position for layout
   */
  private calculateNodePosition(
    node: GraphNode,
    nodes: GraphNode[],
    edges: GraphEdge[]
  ): { x: number, y: number } {
    const levelNodes = nodes.filter(n => n.level === node.level);
    const nodeIndex = levelNodes.findIndex(n => n.id === node.id);
    const levelWidth = 200;
    const levelHeight = 100;
    
    return {
      x: node.level * levelWidth,
      y: nodeIndex * levelHeight - (levelNodes.length * levelHeight) / 2
    };
  }

  /**
   * Get node color based on status/type
   */
  private getNodeColor(node: GraphNode): string {
    if (node.status === 'completed') return '#10B981';
    if (node.status === 'failed') return '#EF4444';
    if (node.status === 'executing') return '#3B82F6';
    if (node.confidence && node.confidence < 0.5) return '#F59E0B';
    return '#9CA3AF';
  }

  /**
   * Get node size based on importance
   */
  private getNodeSize(node: GraphNode): number {
    const baseSize = 25;
    const levelBonus = Math.max(0, 3 - node.level) * 5;
    const confidenceBonus = (node.confidence || 0.5) * 10;
    return baseSize + levelBonus + confidenceBonus;
  }

  /**
   * Get node shape based on type
   */
  private getNodeShape(type: string): string {
    const shapeMap: Record<string, string> = {
      'root': 'hexagon',
      'composite': 'box',
      'atomic': 'ellipse',
      'validation': 'diamond',
      'data': 'database',
      'input': 'triangle',
      'output': 'triangleDown',
      'task': 'dot'
    };
    return shapeMap[type] || 'dot';
  }

  /**
   * Get edge color based on type
   */
  private getEdgeColor(edge: GraphEdge): string {
    if (edge.type === 'dependency') return '#4F46E5';
    if (edge.type === 'parent-child') return '#9CA3AF';
    if (edge.type === 'validation') return '#F59E0B';
    if (edge.type === 'data-flow') return '#3B82F6';
    return '#E5E7EB';
  }

  /**
   * Get flow node color
   */
  private getFlowNodeColor(type: string): string {
    const colorMap: Record<string, string> = {
      'input': '#10B981',
      'process': '#3B82F6',
      'data': '#F59E0B',
      'output': '#8B5CF6'
    };
    return colorMap[type] || '#9CA3AF';
  }

  /**
   * Get validation node color based on pass rate
   */
  private getValidationNodeColor(passRate: number): string {
    if (passRate >= 0.95) return '#10B981';
    if (passRate >= 0.8) return '#84CC16';
    if (passRate >= 0.6) return '#F59E0B';
    if (passRate >= 0.4) return '#FB923C';
    return '#EF4444';
  }
}

export default GraphGenerator;
