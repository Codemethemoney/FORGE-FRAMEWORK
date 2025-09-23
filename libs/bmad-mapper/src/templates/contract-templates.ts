/**
 * @fileoverview Contract Templates for B-Mad Mapper
 * @module @forge/bmad-mapper/templates
 */

import { MappingTemplate, ContractTemplate, TransformationRule } from '../types/mapper.types';

/**
 * Base contract template for standard US-A contracts
 */
export const BaseContractTemplate: ContractTemplate = {
  id: 'base-contract-template',
  name: 'Base US-A Contract Template',
  version: '1.0.0',
  category: 'base',
  
  structure: {
    header: {
      contractId: { type: 'string', required: true },
      version: { type: 'string', required: true },
      timestamp: { type: 'string', required: true },
      type: { type: 'string', required: true }
    },
    
    metadata: {
      author: { type: 'string', required: true },
      organization: { type: 'string', required: false },
      tags: { type: 'array', items: 'string', required: false },
      priority: { type: 'number', min: 1, max: 10, required: false }
    },
    
    requirements: {
      functional: { type: 'array', items: 'object', required: true },
      nonFunctional: { type: 'array', items: 'object', required: false },
      constraints: { type: 'array', items: 'object', required: false }
    },
    
    deliverables: {
      items: { type: 'array', items: 'object', required: true },
      milestones: { type: 'array', items: 'object', required: false },
      timeline: { type: 'object', required: false }
    },
    
    validation: {
      criteria: { type: 'array', items: 'object', required: true },
      methods: { type: 'array', items: 'string', required: false },
      thresholds: { type: 'object', required: false }
    }
  },
  
  mappingRules: [
    {
      source: 'requirements.functional',
      target: 'tasks',
      transform: 'expandFunctionalRequirements'
    },
    {
      source: 'deliverables.items',
      target: 'outputs',
      transform: 'mapDeliverables'
    },
    {
      source: 'validation.criteria',
      target: 'acceptanceCriteria',
      transform: 'convertValidationCriteria'
    }
  ],
  
  validationRules: {
    'header.contractId': {
      pattern: '^USA-[A-Z]{3}-\\d{6}$',
      message: 'Contract ID must follow USA-XXX-NNNNNN format'
    },
    'header.version': {
      pattern: '^\\d+\\.\\d+\\.\\d+$',
      message: 'Version must follow semantic versioning'
    },
    'requirements.functional': {
      minItems: 1,
      message: 'At least one functional requirement is required'
    }
  }
};

/**
 * Feature development contract template
 */
export const FeatureContractTemplate: ContractTemplate = {
  id: 'feature-contract-template',
  name: 'Feature Development Contract Template',
  version: '1.0.0',
  category: 'development',
  extends: 'base-contract-template',
  
  structure: {
    feature: {
      name: { type: 'string', required: true },
      description: { type: 'string', required: true },
      epic: { type: 'string', required: false },
      userStories: { type: 'array', items: 'object', required: true },
      acceptanceCriteria: { type: 'array', items: 'object', required: true }
    },
    
    technical: {
      architecture: { type: 'object', required: true },
      dependencies: { type: 'array', items: 'string', required: false },
      apiChanges: { type: 'array', items: 'object', required: false },
      databaseChanges: { type: 'array', items: 'object', required: false }
    },
    
    testing: {
      unitTests: { type: 'array', items: 'object', required: true },
      integrationTests: { type: 'array', items: 'object', required: false },
      e2eTests: { type: 'array', items: 'object', required: false },
      performanceTests: { type: 'array', items: 'object', required: false }
    },
    
    deployment: {
      environments: { type: 'array', items: 'string', required: true },
      rolloutStrategy: { type: 'string', required: true },
      rollbackPlan: { type: 'object', required: true },
      monitoring: { type: 'object', required: false }
    }
  },
  
  mappingRules: [
    {
      source: 'feature.userStories',
      target: 'tasks.development',
      transform: 'expandUserStories'
    },
    {
      source: 'testing',
      target: 'tasks.testing',
      transform: 'generateTestTasks'
    },
    {
      source: 'deployment',
      target: 'tasks.deployment',
      transform: 'createDeploymentTasks'
    }
  ],
  
  transformations: {
    expandUserStories: (stories: any[]) => {
      return stories.map(story => ({
        id: `task-${story.id}`,
        title: story.title,
        description: story.description,
        type: 'development',
        estimation: story.points * 4, // Convert story points to hours
        assignee: story.assignee || 'unassigned',
        dependencies: story.dependencies || []
      }));
    },
    
    generateTestTasks: (testing: any) => {
      const tasks = [];
      
      if (testing.unitTests) {
        tasks.push(...testing.unitTests.map((test: any) => ({
          id: `test-unit-${test.id}`,
          title: `Unit Test: ${test.component}`,
          type: 'unit-test',
          estimation: 2
        })));
      }
      
      if (testing.integrationTests) {
        tasks.push(...testing.integrationTests.map((test: any) => ({
          id: `test-integration-${test.id}`,
          title: `Integration Test: ${test.scenario}`,
          type: 'integration-test',
          estimation: 4
        })));
      }
      
      return tasks;
    }
  }
};

/**
 * Bug fix contract template
 */
export const BugfixContractTemplate: ContractTemplate = {
  id: 'bugfix-contract-template',
  name: 'Bug Fix Contract Template',
  version: '1.0.0',
  category: 'maintenance',
  extends: 'base-contract-template',
  
  structure: {
    issue: {
      id: { type: 'string', required: true },
      title: { type: 'string', required: true },
      description: { type: 'string', required: true },
      severity: { type: 'string', enum: ['critical', 'high', 'medium', 'low'], required: true },
      priority: { type: 'number', min: 1, max: 10, required: true },
      reporter: { type: 'string', required: true },
      dateReported: { type: 'string', required: true }
    },
    
    reproduction: {
      steps: { type: 'array', items: 'string', required: true },
      environment: { type: 'object', required: true },
      expectedBehavior: { type: 'string', required: true },
      actualBehavior: { type: 'string', required: true },
      frequency: { type: 'string', enum: ['always', 'often', 'sometimes', 'rarely'], required: true }
    },
    
    analysis: {
      rootCause: { type: 'string', required: false },
      affectedComponents: { type: 'array', items: 'string', required: true },
      impact: { type: 'object', required: true },
      proposedSolution: { type: 'string', required: false }
    },
    
    resolution: {
      approach: { type: 'string', required: true },
      changes: { type: 'array', items: 'object', required: true },
      testing: { type: 'object', required: true },
      verification: { type: 'object', required: true }
    }
  },
  
  mappingRules: [
    {
      source: 'issue',
      target: 'metadata',
      transform: 'mapIssueToMetadata'
    },
    {
      source: 'analysis.affectedComponents',
      target: 'scope.components',
      transform: 'identityTransform'
    },
    {
      source: 'resolution.changes',
      target: 'tasks',
      transform: 'generateFixTasks'
    }
  ],
  
  validationRules: {
    'issue.severity': {
      validator: (value: string, contract: any) => {
        if (value === 'critical' && contract.issue.priority < 8) {
          return 'Critical issues must have priority >= 8';
        }
        return true;
      }
    }
  }
};

/**
 * Infrastructure contract template
 */
export const InfrastructureContractTemplate: ContractTemplate = {
  id: 'infrastructure-contract-template',
  name: 'Infrastructure Contract Template',
  version: '1.0.0',
  category: 'infrastructure',
  extends: 'base-contract-template',
  
  structure: {
    infrastructure: {
      type: { type: 'string', enum: ['cloud', 'on-premise', 'hybrid'], required: true },
      provider: { type: 'string', required: true },
      region: { type: 'string', required: false },
      environment: { type: 'string', enum: ['dev', 'test', 'staging', 'prod'], required: true }
    },
    
    resources: {
      compute: { type: 'array', items: 'object', required: false },
      storage: { type: 'array', items: 'object', required: false },
      network: { type: 'array', items: 'object', required: false },
      database: { type: 'array', items: 'object', required: false },
      services: { type: 'array', items: 'object', required: false }
    },
    
    configuration: {
      terraform: { type: 'object', required: false },
      ansible: { type: 'object', required: false },
      kubernetes: { type: 'object', required: false },
      docker: { type: 'object', required: false }
    },
    
    security: {
      compliance: { type: 'array', items: 'string', required: true },
      encryption: { type: 'object', required: true },
      networking: { type: 'object', required: true },
      access: { type: 'object', required: true },
      monitoring: { type: 'object', required: true }
    },
    
    scaling: {
      auto: { type: 'boolean', required: true },
      min: { type: 'number', required: true },
      max: { type: 'number', required: true },
      metrics: { type: 'array', items: 'object', required: true }
    }
  },
  
  mappingRules: [
    {
      source: 'resources',
      target: 'infrastructure.resources',
      transform: 'normalizeResources'
    },
    {
      source: 'configuration',
      target: 'deployment.configs',
      transform: 'generateDeploymentConfigs'
    },
    {
      source: 'security',
      target: 'compliance.requirements',
      transform: 'mapSecurityRequirements'
    }
  ]
};

/**
 * Data pipeline contract template
 */
export const DataPipelineContractTemplate: ContractTemplate = {
  id: 'data-pipeline-contract-template',
  name: 'Data Pipeline Contract Template',
  version: '1.0.0',
  category: 'data',
  extends: 'base-contract-template',
  
  structure: {
    pipeline: {
      name: { type: 'string', required: true },
      description: { type: 'string', required: true },
      type: { type: 'string', enum: ['batch', 'stream', 'hybrid'], required: true },
      schedule: { type: 'string', required: false }
    },
    
    sources: {
      inputs: { type: 'array', items: 'object', required: true },
      formats: { type: 'array', items: 'string', required: true },
      validation: { type: 'object', required: true }
    },
    
    transformations: {
      steps: { type: 'array', items: 'object', required: true },
      rules: { type: 'array', items: 'object', required: false },
      quality: { type: 'object', required: true }
    },
    
    destinations: {
      outputs: { type: 'array', items: 'object', required: true },
      formats: { type: 'array', items: 'string', required: true },
      partitioning: { type: 'object', required: false }
    },
    
    monitoring: {
      metrics: { type: 'array', items: 'object', required: true },
      alerts: { type: 'array', items: 'object', required: true },
      sla: { type: 'object', required: true }
    }
  },
  
  mappingRules: [
    {
      source: 'transformations.steps',
      target: 'tasks.etl',
      transform: 'generateETLTasks'
    },
    {
      source: 'monitoring.metrics',
      target: 'validation.metrics',
      transform: 'mapMonitoringMetrics'
    }
  ]
};

/**
 * API contract template
 */
export const APIContractTemplate: ContractTemplate = {
  id: 'api-contract-template',
  name: 'API Contract Template',
  version: '1.0.0',
  category: 'api',
  extends: 'base-contract-template',
  
  structure: {
    api: {
      name: { type: 'string', required: true },
      version: { type: 'string', required: true },
      basePath: { type: 'string', required: true },
      protocol: { type: 'string', enum: ['REST', 'GraphQL', 'gRPC'], required: true }
    },
    
    endpoints: {
      items: { type: 'array', items: 'object', required: true },
      authentication: { type: 'object', required: true },
      rateLimit: { type: 'object', required: false }
    },
    
    schemas: {
      request: { type: 'object', required: true },
      response: { type: 'object', required: true },
      errors: { type: 'object', required: true }
    },
    
    documentation: {
      openapi: { type: 'object', required: false },
      examples: { type: 'array', items: 'object', required: true },
      changelog: { type: 'array', items: 'object', required: false }
    },
    
    testing: {
      unit: { type: 'array', items: 'object', required: true },
      integration: { type: 'array', items: 'object', required: true },
      contract: { type: 'array', items: 'object', required: true },
      performance: { type: 'array', items: 'object', required: false }
    }
  },
  
  mappingRules: [
    {
      source: 'endpoints.items',
      target: 'implementation.endpoints',
      transform: 'generateEndpointImplementation'
    },
    {
      source: 'schemas',
      target: 'validation.schemas',
      transform: 'generateValidationSchemas'
    }
  ]
};

/**
 * Machine Learning contract template
 */
export const MLContractTemplate: ContractTemplate = {
  id: 'ml-contract-template',
  name: 'Machine Learning Contract Template',
  version: '1.0.0',
  category: 'ml',
  extends: 'base-contract-template',
  
  structure: {
    model: {
      name: { type: 'string', required: true },
      type: { type: 'string', required: true },
      framework: { type: 'string', required: true },
      version: { type: 'string', required: true }
    },
    
    data: {
      training: { type: 'object', required: true },
      validation: { type: 'object', required: true },
      test: { type: 'object', required: false },
      preprocessing: { type: 'array', items: 'object', required: true }
    },
    
    training: {
      algorithm: { type: 'string', required: true },
      hyperparameters: { type: 'object', required: true },
      optimization: { type: 'object', required: true },
      resources: { type: 'object', required: true }
    },
    
    evaluation: {
      metrics: { type: 'array', items: 'object', required: true },
      thresholds: { type: 'object', required: true },
      validation: { type: 'object', required: true }
    },
    
    deployment: {
      serving: { type: 'object', required: true },
      monitoring: { type: 'object', required: true },
      retraining: { type: 'object', required: false }
    }
  },
  
  mappingRules: [
    {
      source: 'training',
      target: 'tasks.training',
      transform: 'generateTrainingTasks'
    },
    {
      source: 'evaluation.metrics',
      target: 'validation.metrics',
      transform: 'mapEvaluationMetrics'
    }
  ]
};

/**
 * Template registry with all available templates
 */
export const ContractTemplateRegistry = new Map<string, ContractTemplate>([
  [BaseContractTemplate.id, BaseContractTemplate],
  [FeatureContractTemplate.id, FeatureContractTemplate],
  [BugfixContractTemplate.id, BugfixContractTemplate],
  [InfrastructureContractTemplate.id, InfrastructureContractTemplate],
  [DataPipelineContractTemplate.id, DataPipelineContractTemplate],
  [APIContractTemplate.id, APIContractTemplate],
  [MLContractTemplate.id, MLContractTemplate]
]);

/**
 * Get contract template by ID
 */
export function getContractTemplate(templateId: string): ContractTemplate | undefined {
  return ContractTemplateRegistry.get(templateId);
}

/**
 * List all available contract templates
 */
export function listContractTemplates(): ContractTemplate[] {
  return Array.from(ContractTemplateRegistry.values());
}

/**
 * Register a custom contract template
 */
export function registerContractTemplate(template: ContractTemplate): void {
  if (ContractTemplateRegistry.has(template.id)) {
    throw new Error(`Template with ID ${template.id} already exists`);
  }
  ContractTemplateRegistry.set(template.id, template);
}

/**
 * Extend an existing contract template
 */
export function extendContractTemplate(
  baseTemplateId: string,
  extensions: Partial<ContractTemplate>
): ContractTemplate {
  const baseTemplate = getContractTemplate(baseTemplateId);
  if (!baseTemplate) {
    throw new Error(`Base template ${baseTemplateId} not found`);
  }
  
  const extendedTemplate: ContractTemplate = {
    ...baseTemplate,
    ...extensions,
    id: extensions.id || `${baseTemplate.id}-extended`,
    extends: baseTemplateId,
    structure: {
      ...baseTemplate.structure,
      ...extensions.structure
    },
    mappingRules: [
      ...(baseTemplate.mappingRules || []),
      ...(extensions.mappingRules || [])
    ],
    validationRules: {
      ...baseTemplate.validationRules,
      ...extensions.validationRules
    }
  };
  
  return extendedTemplate;
}

/**
 * Default transformation functions
 */
export const DefaultTransformations = {
  identityTransform: (value: any) => value,
  
  expandFunctionalRequirements: (requirements: any[]) => {
    return requirements.map((req, index) => ({
      id: `task-req-${index}`,
      title: req.title || req.name,
      description: req.description,
      type: 'requirement',
      priority: req.priority || 'medium',
      estimation: req.estimation || 8
    }));
  },
  
  mapDeliverables: (deliverables: any[]) => {
    return deliverables.map(deliverable => ({
      id: deliverable.id,
      name: deliverable.name,
      type: deliverable.type || 'artifact',
      dueDate: deliverable.dueDate,
      owner: deliverable.owner || 'unassigned'
    }));
  },
  
  convertValidationCriteria: (criteria: any[]) => {
    return criteria.map(criterion => ({
      id: criterion.id,
      description: criterion.description,
      type: criterion.type || 'acceptance',
      testable: criterion.testable !== false,
      measurable: criterion.measurable || false
    }));
  },
  
  normalizeResources: (resources: any) => {
    const normalized: any[] = [];
    
    Object.entries(resources).forEach(([type, items]) => {
      if (Array.isArray(items)) {
        items.forEach(item => {
          normalized.push({
            ...item,
            resourceType: type
          });
        });
      }
    });
    
    return normalized;
  },
  
  generateDeploymentConfigs: (configuration: any) => {
    const configs: any[] = [];
    
    Object.entries(configuration).forEach(([tool, config]) => {
      if (config) {
        configs.push({
          tool,
          config,
          type: 'infrastructure-as-code'
        });
      }
    });
    
    return configs;
  },
  
  mapSecurityRequirements: (security: any) => {
    return {
      compliance: security.compliance || [],
      encryption: {
        atRest: security.encryption?.atRest || true,
        inTransit: security.encryption?.inTransit || true
      },
      access: {
        authentication: security.access?.authentication || 'required',
        authorization: security.access?.authorization || 'rbac'
      },
      monitoring: {
        enabled: security.monitoring?.enabled !== false,
        retention: security.monitoring?.retention || 90
      }
    };
  }
};
