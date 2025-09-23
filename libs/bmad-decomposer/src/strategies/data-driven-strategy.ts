/**
 * Data-Driven Decomposition Strategy
 * @module bmad-decomposer/strategies/data-driven
 * @description Breaks down tasks by data dependencies and flow
 */

import { v4 as uuidv4 } from 'uuid';
import {
  BMadTask,
  ComplexityLevel,
  TaskType,
  TaskStatus
} from '@forge/bmad-core';
import { DecompositionStrategy, DataPartition } from '../types/decomposition.types';

/**
 * Data-driven decomposition strategy implementation
 */
export class DataDrivenDecompositionStrategy implements DecompositionStrategy {
  name = 'data-driven';
  maxDepth = 4;

  /**
   * Check if task can be decomposed by data
   */
  canDecompose(task: BMadTask): boolean {
    return this.hasDataProcessing(task) &&
           task.type !== TaskType.ATOMIC &&
           task.level < this.maxDepth;
  }

  /**
   * Decompose task based on data flow and dependencies
   */
  async decompose(task: BMadTask): Promise<BMadTask[]> {
    const partitions = this.identifyDataPartitions(task);
    
    if (partitions.length === 0) {
      return [this.markAsAtomic(task)];
    }

    return this.createDataSubtasks(task, partitions);
  }

  /**
   * Estimate task complexity based on data volume
   */
  estimateComplexity(task: BMadTask): ComplexityLevel {
    const dataVolume = this.estimateDataVolume(task);
    
    if (dataVolume < 100) return ComplexityLevel.TRIVIAL;     // < 100 records
    if (dataVolume < 1000) return ComplexityLevel.SIMPLE;     // < 1K records
    if (dataVolume < 10000) return ComplexityLevel.MODERATE;  // < 10K records
    if (dataVolume < 100000) return ComplexityLevel.COMPLEX;  // < 100K records
    return ComplexityLevel.VERY_COMPLEX;                       // > 100K records
  }

  /**
   * Identify data partitions in task
   */
  private identifyDataPartitions(task: BMadTask): DataPartition[] {
    const partitions: DataPartition[] = [];
    const description = task.description.toLowerCase();

    // Check for explicit data sources
    if (description.includes('database') || description.includes('db')) {
      partitions.push(...this.createDatabasePartitions(task));
    }
    
    if (description.includes('api') || description.includes('service')) {
      partitions.push(...this.createAPIPartitions(task));
    }
    
    if (description.includes('file') || description.includes('csv') || description.includes('json')) {
      partitions.push(...this.createFilePartitions(task));
    }
    
    if (description.includes('stream') || description.includes('real-time')) {
      partitions.push(...this.createStreamPartitions(task));
    }

    // If no specific data sources found, create generic data flow
    if (partitions.length === 0) {
      partitions.push(...this.createGenericDataFlow(task));
    }

    return partitions;
  }

  /**
   * Create database-related partitions
   */
  private createDatabasePartitions(task: BMadTask): DataPartition[] {
    return [
      {
        id: `db-read-${uuidv4().substring(0, 8)}`,
        name: 'Database Read Operations',
        dataSource: 'database',
        size: this.estimateDataVolume(task) * 0.3,
        processingStrategy: 'batch',
        dependencies: [],
        estimatedTime: 1800
      },
      {
        id: `db-transform-${uuidv4().substring(0, 8)}`,
        name: 'Data Transformation',
        dataSource: 'memory',
        size: this.estimateDataVolume(task) * 0.3,
        processingStrategy: 'parallel',
        dependencies: ['db-read'],
        estimatedTime: 2400
      },
      {
        id: `db-write-${uuidv4().substring(0, 8)}`,
        name: 'Database Write Operations',
        dataSource: 'database',
        size: this.estimateDataVolume(task) * 0.4,
        processingStrategy: 'batch',
        dependencies: ['db-transform'],
        estimatedTime: 1800
      }
    ];
  }

  /**
   * Create API-related partitions
   */
  private createAPIPartitions(task: BMadTask): DataPartition[] {
    return [
      {
        id: `api-fetch-${uuidv4().substring(0, 8)}`,
        name: 'API Data Fetching',
        dataSource: 'api',
        size: this.estimateDataVolume(task) * 0.2,
        processingStrategy: 'parallel',
        dependencies: [],
        estimatedTime: 2400
      },
      {
        id: `api-aggregate-${uuidv4().substring(0, 8)}`,
        name: 'Data Aggregation',
        dataSource: 'memory',
        size: this.estimateDataVolume(task) * 0.3,
        processingStrategy: 'batch',
        dependencies: ['api-fetch'],
        estimatedTime: 1800
      },
      {
        id: `api-sync-${uuidv4().substring(0, 8)}`,
        name: 'Data Synchronization',
        dataSource: 'api',
        size: this.estimateDataVolume(task) * 0.5,
        processingStrategy: 'batch',
        dependencies: ['api-aggregate'],
        estimatedTime: 3000
      }
    ];
  }

  /**
   * Create file-based partitions
   */
  private createFilePartitions(task: BMadTask): DataPartition[] {
    return [
      {
        id: `file-read-${uuidv4().substring(0, 8)}`,
        name: 'File Reading & Parsing',
        dataSource: 'filesystem',
        size: this.estimateDataVolume(task) * 0.25,
        processingStrategy: 'batch',
        dependencies: [],
        estimatedTime: 1200
      },
      {
        id: `file-validate-${uuidv4().substring(0, 8)}`,
        name: 'Data Validation',
        dataSource: 'memory',
        size: this.estimateDataVolume(task) * 0.25,
        processingStrategy: 'parallel',
        dependencies: ['file-read'],
        estimatedTime: 900
      },
      {
        id: `file-process-${uuidv4().substring(0, 8)}`,
        name: 'File Processing',
        dataSource: 'memory',
        size: this.estimateDataVolume(task) * 0.35,
        processingStrategy: 'batch',
        dependencies: ['file-validate'],
        estimatedTime: 2100
      },
      {
        id: `file-output-${uuidv4().substring(0, 8)}`,
        name: 'Output Generation',
        dataSource: 'filesystem',
        size: this.estimateDataVolume(task) * 0.15,
        processingStrategy: 'batch',
        dependencies: ['file-process'],
        estimatedTime: 900
      }
    ];
  }

  /**
   * Create stream processing partitions
   */
  private createStreamPartitions(task: BMadTask): DataPartition[] {
    return [
      {
        id: `stream-ingest-${uuidv4().substring(0, 8)}`,
        name: 'Stream Ingestion',
        dataSource: 'stream',
        size: this.estimateDataVolume(task) * 0.3,
        processingStrategy: 'stream',
        dependencies: [],
        estimatedTime: 3600
      },
      {
        id: `stream-process-${uuidv4().substring(0, 8)}`,
        name: 'Stream Processing',
        dataSource: 'memory',
        size: this.estimateDataVolume(task) * 0.4,
        processingStrategy: 'stream',
        dependencies: ['stream-ingest'],
        estimatedTime: 3600
      },
      {
        id: `stream-sink-${uuidv4().substring(0, 8)}`,
        name: 'Stream Output',
        dataSource: 'stream',
        size: this.estimateDataVolume(task) * 0.3,
        processingStrategy: 'stream',
        dependencies: ['stream-process'],
        estimatedTime: 2400
      }
    ];
  }

  /**
   * Create generic data flow partitions
   */
  private createGenericDataFlow(task: BMadTask): DataPartition[] {
    return [
      {
        id: `input-${uuidv4().substring(0, 8)}`,
        name: 'Data Input',
        dataSource: 'generic',
        size: this.estimateDataVolume(task) * 0.2,
        processingStrategy: 'batch',
        dependencies: [],
        estimatedTime: 1200
      },
      {
        id: `process-${uuidv4().substring(0, 8)}`,
        name: 'Data Processing',
        dataSource: 'memory',
        size: this.estimateDataVolume(task) * 0.5,
        processingStrategy: 'parallel',
        dependencies: ['input'],
        estimatedTime: 3600
      },
      {
        id: `output-${uuidv4().substring(0, 8)}`,
        name: 'Data Output',
        dataSource: 'generic',
        size: this.estimateDataVolume(task) * 0.3,
        processingStrategy: 'batch',
        dependencies: ['process'],
        estimatedTime: 1800
      }
    ];
  }

  /**
   * Create data-oriented subtasks
   */
  private createDataSubtasks(parent: BMadTask, partitions: DataPartition[]): BMadTask[] {
    const subtasks: BMadTask[] = [];
    const partitionIdMap = new Map<string, string>();

    for (const partition of partitions) {
      const subtaskId = uuidv4();
      partitionIdMap.set(partition.id.split('-')[0] + '-' + partition.id.split('-')[1], subtaskId);

      const dependencies = partition.dependencies.map(dep => {
        const key = dep.split('-').slice(0, 2).join('-');
        return partitionIdMap.get(key) || '';
      }).filter(id => id);

      const subtask: BMadTask = {
        id: subtaskId,
        parentId: parent.id,
        level: parent.level + 1,
        type: partition.processingStrategy === 'parallel' ? TaskType.PARALLEL : TaskType.SEQUENTIAL,
        name: partition.name,
        description: `Process ${partition.size} records from ${partition.dataSource}`,
        complexity: this.estimatePartitionComplexity(partition),
        dependencies,
        children: [],
        metadata: {
          ...parent.metadata,
          estimatedDuration: partition.estimatedTime,
          tags: [
            ...parent.metadata.tags,
            'data-driven-decomposition',
            `source-${partition.dataSource}`,
            `strategy-${partition.processingStrategy}`
          ]
        },
        status: TaskStatus.PENDING,
        confidence: 0.85 * parent.confidence,
        input: {
          dataSource: partition.dataSource,
          size: partition.size,
          strategy: partition.processingStrategy
        },
        expectedOutput: {
          processedRecords: partition.size,
          format: this.getOutputFormat(partition)
        }
      };

      subtasks.push(subtask);
    }

    return subtasks;
  }

  /**
   * Check if task has data processing
   */
  private hasDataProcessing(task: BMadTask): boolean {
    const dataKeywords = [
      'data', 'database', 'api', 'file', 'csv', 'json', 'xml',
      'stream', 'batch', 'etl', 'transform', 'process', 'migrate',
      'sync', 'import', 'export', 'load', 'extract'
    ];
    
    const description = task.description.toLowerCase();
    return dataKeywords.some(kw => description.includes(kw));
  }

  /**
   * Estimate data volume from task
   */
  private estimateDataVolume(task: BMadTask): number {
    const description = task.description.toLowerCase();
    
    // Look for explicit size indicators
    const sizeMatches = description.match(/(\d+)[k|m|b]?\s*(records?|rows?|items?|entries)/i);
    if (sizeMatches) {
      let size = parseInt(sizeMatches[1]);
      if (description.includes('k')) size *= 1000;
      if (description.includes('m')) size *= 1000000;
      if (description.includes('b')) size *= 1000000000;
      return size;
    }

    // Estimate based on task duration
    const duration = task.metadata.estimatedDuration || 3600;
    return Math.floor(duration / 10); // Rough estimate: 10 seconds per 1 record
  }

  /**
   * Estimate partition complexity
   */
  private estimatePartitionComplexity(partition: DataPartition): ComplexityLevel {
    if (partition.size < 100) return ComplexityLevel.TRIVIAL;
    if (partition.size < 1000) return ComplexityLevel.SIMPLE;
    if (partition.size < 10000) return ComplexityLevel.MODERATE;
    if (partition.size < 100000) return ComplexityLevel.COMPLEX;
    return ComplexityLevel.VERY_COMPLEX;
  }

  /**
   * Get output format for partition
   */
  private getOutputFormat(partition: DataPartition): string {
    const formatMap: Record<string, string> = {
      'database': 'sql',
      'api': 'json',
      'filesystem': 'file',
      'stream': 'stream',
      'memory': 'object',
      'generic': 'data'
    };

    return formatMap[partition.dataSource] || 'data';
  }

  /**
   * Mark task as atomic
   */
  private markAsAtomic(task: BMadTask): BMadTask {
    return {
      ...task,
      type: TaskType.ATOMIC,
      children: []
    };
  }
}
