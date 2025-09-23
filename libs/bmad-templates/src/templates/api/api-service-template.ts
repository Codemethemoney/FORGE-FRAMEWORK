/**
 * API Service Template
 * @module @forge/bmad-templates/templates/api
 * @version 1.0.0
 */

import { v4 as uuidv4 } from 'uuid';
import {
  BMadTemplate,
  TemplateDomain,
  TemplatePattern,
  TemplateQuestion,
  ContractTemplate,
  ValidationRule,
  DecompositionStrategy
} from '../../types';

/**
 * Create REST API template
 */
export function createRESTAPITemplate(): BMadTemplate {
  const questions: TemplateQuestion[] = [
    {
      id: 'framework',
      category: 'technology',
      question: 'Which backend framework?',
      type: 'select',
      options: ['Express', 'Fastify', 'Nest.js', 'Koa', 'Hapi', 'Django', 'FastAPI', 'Spring Boot'],
      required: true,
      default: 'Express'
    },
    {
      id: 'database',
      category: 'infrastructure',
      question: 'Which database system?',
      type: 'select',
      options: ['PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'DynamoDB', 'Cassandra'],
      required: true,
      default: 'PostgreSQL'
    },
    {
      id: 'auth-method',
      category: 'security',
      question: 'Authentication method?',
      type: 'select',
      options: ['JWT', 'OAuth2', 'API Key', 'Basic Auth', 'None'],
      required: true,
      default: 'JWT'
    },
    {
      id: 'rate-limiting',
      category: 'security',
      question: 'Enable rate limiting?',
      type: 'boolean',
      required: true,
      default: true
    },
    {
      id: 'caching',
      category: 'performance',
      question: 'Caching strategy?',
      type: 'select',
      options: ['Redis', 'Memcached', 'In-Memory', 'None'],
      required: false,
      default: 'Redis'
    },
    {
      id: 'api-versioning',
      category: 'design',
      question: 'API versioning strategy?',
      type: 'select',
      options: ['URL Path', 'Header', 'Query Parameter', 'None'],
      required: true,
      default: 'URL Path'
    },
    {
      id: 'endpoints-count',
      category: 'structure',
      question: 'Approximate number of endpoints?',
      type: 'number',
      required: false,
      default: 10,
      validation: (value) => value > 0 && value <= 1000
    },
    {
      id: 'documentation',
      category: 'quality',
      question: 'API documentation tool?',
      type: 'select',
      options: ['OpenAPI/Swagger', 'Postman', 'API Blueprint', 'None'],
      required: true,
      default: 'OpenAPI/Swagger'
    },
    {
      id: 'monitoring',
      category: 'observability',
      question: 'Monitoring solution?',
      type: 'select',
      options: ['Prometheus', 'DataDog', 'New Relic', 'CloudWatch', 'None'],
      required: false,
      default: 'Prometheus'
    },
    {
      id: 'deployment',
      category: 'infrastructure',
      question: 'Deployment target?',
      type: 'select',
      options: ['Docker', 'Kubernetes', 'AWS Lambda', 'Cloud Run', 'Traditional Server'],
      required: true,
      default: 'Docker'
    }
  ];

  const contracts: ContractTemplate[] = [
    {
      id: 'api-setup',
      name: 'API Service Setup',
      description: 'Initial API service configuration',
      baseContract: {
        intent: 'Set up REST API service',
        scope: {
          included: ['Server setup', 'Routing', 'Middleware'],
          excluded: ['Business logic', 'Database migrations'],
          boundary: {
            maxComplexity: 2,
            maxDependencies: 8
          },
          estimatedLOC: 300
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    },
    {
      id: 'api-endpoints',
      name: 'API Endpoints',
      description: 'REST API endpoint implementation',
      baseContract: {
        intent: 'Implement API endpoints',
        scope: {
          included: ['Routes', 'Controllers', 'Validation'],
          excluded: ['Authentication', 'Caching'],
          boundary: {
            maxComplexity: 3,
            maxDependencies: 12
          },
          estimatedLOC: 1500
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    },
    {
      id: 'api-database',
      name: 'Database Layer',
      description: 'Database models and queries',
      baseContract: {
        intent: 'Implement database layer',
        scope: {
          included: ['Models', 'Migrations', 'Queries'],
          excluded: ['Caching', 'Replication'],
          boundary: {
            maxComplexity: 3,
            maxDependencies: 5
          },
          estimatedLOC: 800
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    }
  ];

  const decompositionStrategy: DecompositionStrategy = {
    type: 'functional',
    maxDepth: 3,
    parallelizable: true,
    rules: [
      {
        condition: (task) => task.metadata.endpointCount > 20,
        action: 'parallelize',
        priority: 1
      },
      {
        condition: (task) => task.metadata.hasAuth === true,
        action: 'split',
        subtaskTemplate: 'auth-middleware',
        priority: 2
      }
    ]
  };

  return {
    id: uuidv4(),
    name: 'REST API Service',
    version: '1.0.0',
    domain: TemplateDomain.API_SERVICE,
    pattern: TemplatePattern.MICROSERVICES,
    description: 'RESTful API service with CRUD operations',
    tags: ['api', 'rest', 'backend', 'microservice'],
    questions,
    contracts,
    validations: [],
    decompositionStrategy,
    avgExecutionTime: 2400,
    successRate: 0.94,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Create GraphQL API template
 */
export function createGraphQLAPITemplate(): BMadTemplate {
  const baseTemplate = createRESTAPITemplate();
  
  return {
    ...baseTemplate,
    id: uuidv4(),
    name: 'GraphQL API Service',
    description: 'GraphQL API with schema-first design',
    tags: ['api', 'graphql', 'backend', 'schema'],
    questions: [
      {
        id: 'graphql-server',
        category: 'technology',
        question: 'Which GraphQL server?',
        type: 'select',
        options: ['Apollo Server', 'GraphQL Yoga', 'Mercurius', 'Express GraphQL'],
        required: true,
        default: 'Apollo Server'
      },
      {
        id: 'subscriptions',
        category: 'features',
        question: 'Enable GraphQL subscriptions?',
        type: 'boolean',
        required: false,
        default: false
      },
      {
        id: 'federation',
        category: 'architecture',
        question: 'Use GraphQL Federation?',
        type: 'boolean',
        required: false,
        default: false
      },
      ...baseTemplate.questions.filter(q => 
        !['api-versioning'].includes(q.id)
      )
    ]
  };
}

/**
 * Create WebSocket API template
 */
export function createWebSocketAPITemplate(): BMadTemplate {
  return {
    id: uuidv4(),
    name: 'WebSocket API Service',
    version: '1.0.0',
    domain: TemplateDomain.API_SERVICE,
    pattern: TemplatePattern.EVENT_DRIVEN,
    description: 'Real-time WebSocket API service',
    tags: ['api', 'websocket', 'real-time', 'events'],
    questions: [
      {
        id: 'ws-framework',
        category: 'technology',
        question: 'Which WebSocket framework?',
        type: 'select',
        options: ['Socket.io', 'ws', 'uWebSockets', 'SignalR'],
        required: true,
        default: 'Socket.io'
      },
      {
        id: 'scaling',
        category: 'infrastructure',
        question: 'Scaling strategy?',
        type: 'select',
        options: ['Redis Adapter', 'RabbitMQ', 'Kafka', 'None'],
        required: false,
        default: 'Redis Adapter'
      },
      {
        id: 'rooms',
        category: 'features',
        question: 'Enable rooms/channels?',
        type: 'boolean',
        required: true,
        default: true
      }
    ],
    contracts: [],
    validations: [],
    decompositionStrategy: {
      type: 'functional',
      maxDepth: 2,
      parallelizable: false,
      rules: []
    },
    avgExecutionTime: 1800,
    successRate: 0.91,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Create gRPC API template
 */
export function createGRPCAPITemplate(): BMadTemplate {
  return {
    id: uuidv4(),
    name: 'gRPC API Service',
    version: '1.0.0',
    domain: TemplateDomain.API_SERVICE,
    pattern: TemplatePattern.MICROSERVICES,
    description: 'High-performance gRPC service',
    tags: ['api', 'grpc', 'protobuf', 'microservice'],
    questions: [
      {
        id: 'proto-version',
        category: 'technology',
        question: 'Protocol Buffers version?',
        type: 'select',
        options: ['proto3', 'proto2'],
        required: true,
        default: 'proto3'
      },
      {
        id: 'streaming',
        category: 'features',
        question: 'Streaming type?',
        type: 'select',
        options: ['None', 'Server Streaming', 'Client Streaming', 'Bidirectional'],
        required: false,
        default: 'None'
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
    avgExecutionTime: 2000,
    successRate: 0.93,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Export all API templates
 */
export const apiTemplates = [
  createRESTAPITemplate(),
  createGraphQLAPITemplate(),
  createWebSocketAPITemplate(),
  createGRPCAPITemplate()
];
