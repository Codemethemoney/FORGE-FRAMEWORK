/**
 * Data Pipeline Template
 * @module @forge/bmad-templates/templates/data
 * @version 1.0.0
 */

import { v4 as uuidv4 } from 'uuid';
import {
  BMadTemplate,
  TemplateDomain,
  TemplatePattern,
  TemplateQuestion,
  ContractTemplate,
  DecompositionStrategy
} from '../../types';

/**
 * Create ETL Pipeline template
 */
export function createETLPipelineTemplate(): BMadTemplate {
  const questions: TemplateQuestion[] = [
    {
      id: 'pipeline-type',
      category: 'architecture',
      question: 'Type of data pipeline?',
      type: 'select',
      options: ['Batch', 'Stream', 'Hybrid', 'Real-time'],
      required: true,
      default: 'Batch'
    },
    {
      id: 'orchestration',
      category: 'technology',
      question: 'Orchestration tool?',
      type: 'select',
      options: ['Apache Airflow', 'Prefect', 'Dagster', 'Luigi', 'Temporal', 'None'],
      required: true,
      default: 'Apache Airflow'
    },
    {
      id: 'data-sources',
      category: 'data',
      question: 'Number of data sources?',
      type: 'number',
      required: true,
      default: 3,
      validation: (value) => value > 0 && value <= 100
    },
    {
      id: 'source-types',
      category: 'data',
      question: 'Source data types?',
      type: 'multiselect',
      options: ['Database', 'API', 'Files', 'Stream', 'Queue', 'Webhook'],
      required: true,
      default: ['Database', 'API']
    },
    {
      id: 'transformation-complexity',
      category: 'processing',
      question: 'Transformation complexity?',
      type: 'select',
      options: ['Simple', 'Moderate', 'Complex', 'Very Complex'],
      required: true,
      default: 'Moderate'
    },
    {
      id: 'destination',
      category: 'data',
      question: 'Data destination?',
      type: 'select',
      options: [
        'Data Warehouse',
        'Data Lake',
        'Database',
        'API',
        'File Storage',
        'Message Queue'
      ],
      required: true,
      default: 'Data Warehouse'
    },
    {
      id: 'data-volume',
      category: 'scale',
      question: 'Daily data volume?',
      type: 'select',
      options: ['< 1GB', '1-10GB', '10-100GB', '100GB-1TB', '> 1TB'],
      required: true,
      default: '1-10GB'
    },
    {
      id: 'processing-engine',
      category: 'technology',
      question: 'Processing engine?',
      type: 'select',
      options: ['Spark', 'Flink', 'Beam', 'Pandas', 'Polars', 'Custom'],
      required: false,
      default: 'Spark'
    },
    {
      id: 'error-handling',
      category: 'reliability',
      question: 'Error handling strategy?',
      type: 'select',
      options: ['Retry', 'Dead Letter Queue', 'Alert Only', 'Circuit Breaker'],
      required: true,
      default: 'Retry'
    },
    {
      id: 'monitoring',
      category: 'observability',
      question: 'Enable monitoring and alerting?',
      type: 'boolean',
      required: true,
      default: true
    }
  ];

  const contracts: ContractTemplate[] = [
    {
      id: 'pipeline-extraction',
      name: 'Data Extraction',
      description: 'Extract data from sources',
      baseContract: {
        intent: 'Extract data from various sources',
        scope: {
          included: ['Connectors', 'Authentication', 'Data retrieval'],
          excluded: ['Transformation', 'Loading'],
          boundary: {
            maxComplexity: 2,
            maxDependencies: 5
          },
          estimatedLOC: 400
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    },
    {
      id: 'pipeline-transformation',
      name: 'Data Transformation',
      description: 'Transform and clean data',
      baseContract: {
        intent: 'Transform data according to business rules',
        scope: {
          included: ['Cleaning', 'Validation', 'Transformation'],
          excluded: ['Extraction', 'Loading'],
          boundary: {
            maxComplexity: 4,
            maxDependencies: 8
          },
          estimatedLOC: 1000
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    },
    {
      id: 'pipeline-loading',
      name: 'Data Loading',
      description: 'Load data to destination',
      baseContract: {
        intent: 'Load processed data to target system',
        scope: {
          included: ['Connection', 'Schema mapping', 'Loading'],
          excluded: ['Extraction', 'Transformation'],
          boundary: {
            maxComplexity: 2,
            maxDependencies: 3
          },
          estimatedLOC: 300
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    }
  ];

  const decompositionStrategy: DecompositionStrategy = {
    type: 'temporal',
    maxDepth: 3,
    parallelizable: true,
    rules: [
      {
        condition: (task) => task.metadata.dataSources > 5,
        action: 'parallelize',
        priority: 1
      },
      {
        condition: (task) => task.metadata.dataVolume === '> 1TB',
        action: 'split',
        subtaskTemplate: 'distributed-processing',
        priority: 2
      }
    ]
  };

  return {
    id: uuidv4(),
    name: 'ETL Data Pipeline',
    version: '1.0.0',
    domain: TemplateDomain.DATA_PIPELINE,
    pattern: TemplatePattern.PIPELINE,
    description: 'Extract, Transform, Load data pipeline',
    tags: ['etl', 'data', 'pipeline', 'batch', 'processing'],
    questions,
    contracts,
    validations: [],
    decompositionStrategy,
    avgExecutionTime: 3600,
    successRate: 0.91,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Create Stream Processing template
 */
export function createStreamProcessingTemplate(): BMadTemplate {
  return {
    id: uuidv4(),
    name: 'Stream Processing Pipeline',
    version: '1.0.0',
    domain: TemplateDomain.DATA_PIPELINE,
    pattern: TemplatePattern.EVENT_DRIVEN,
    description: 'Real-time stream processing pipeline',
    tags: ['streaming', 'real-time', 'kafka', 'event-driven'],
    questions: [
      {
        id: 'streaming-platform',
        category: 'technology',
        question: 'Streaming platform?',
        type: 'select',
        options: ['Kafka', 'Pulsar', 'Kinesis', 'Event Hubs', 'Pub/Sub'],
        required: true,
        default: 'Kafka'
      },
      {
        id: 'processing-framework',
        category: 'technology',
        question: 'Stream processing framework?',
        type: 'select',
        options: ['Kafka Streams', 'Flink', 'Spark Streaming', 'Storm', 'Samza'],
        required: true,
        default: 'Kafka Streams'
      },
      {
        id: 'windowing',
        category: 'processing',
        question: 'Windowing strategy?',
        type: 'select',
        options: ['Tumbling', 'Sliding', 'Session', 'None'],
        required: false,
        default: 'Tumbling'
      },
      {
        id: 'exactly-once',
        category: 'reliability',
        question: 'Require exactly-once processing?',
        type: 'boolean',
        required: true,
        default: false
      },
      {
        id: 'throughput',
        category: 'performance',
        question: 'Expected throughput (events/sec)?',
        type: 'select',
        options: ['< 1K', '1K-10K', '10K-100K', '100K-1M', '> 1M'],
        required: true,
        default: '1K-10K'
      }
    ],
    contracts: [],
    validations: [],
    decompositionStrategy: {
      type: 'functional',
      maxDepth: 2,
      parallelizable: true,
      rules: []
    },
    avgExecutionTime: 4200,
    successRate: 0.89,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Create Data Lake template
 */
export function createDataLakeTemplate(): BMadTemplate {
  return {
    id: uuidv4(),
    name: 'Data Lake Architecture',
    version: '1.0.0',
    domain: TemplateDomain.DATA_PIPELINE,
    pattern: TemplatePattern.REPOSITORY,
    description: 'Scalable data lake implementation',
    tags: ['data-lake', 'storage', 'analytics', 'big-data'],
    questions: [
      {
        id: 'storage-platform',
        category: 'infrastructure',
        question: 'Storage platform?',
        type: 'select',
        options: ['S3', 'Azure Data Lake', 'GCS', 'HDFS', 'MinIO'],
        required: true,
        default: 'S3'
      },
      {
        id: 'file-format',
        category: 'data',
        question: 'Primary file format?',
        type: 'select',
        options: ['Parquet', 'ORC', 'Avro', 'JSON', 'CSV'],
        required: true,
        default: 'Parquet'
      },
      {
        id: 'catalog',
        category: 'metadata',
        question: 'Data catalog solution?',
        type: 'select',
        options: ['AWS Glue', 'Apache Atlas', 'Databricks Unity', 'Custom'],
        required: false,
        default: 'AWS Glue'
      },
      {
        id: 'query-engine',
        category: 'analytics',
        question: 'Query engine?',
        type: 'select',
        options: ['Athena', 'Presto', 'Spark SQL', 'Trino', 'Dremio'],
        required: true,
        default: 'Athena'
      }
    ],
    contracts: [],
    validations: [],
    decompositionStrategy: {
      type: 'functional',
      maxDepth: 2,
      parallelizable: true,
      rules: []
    },
    avgExecutionTime: 5400,
    successRate: 0.87,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Export all data pipeline templates
 */
export const dataPipelineTemplates = [
  createETLPipelineTemplate(),
  createStreamProcessingTemplate(),
  createDataLakeTemplate()
];
