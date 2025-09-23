/**
 * @fileoverview Infrastructure Templates for B-MAD
 * @module @forge/bmad-templates/templates/infrastructure
 */

import type { BMadTemplate, BMadTask, Domain, QuestionTemplate } from '../../types';

/**
 * Cloud Infrastructure Template
 */
export const cloudInfrastructureTemplate: BMadTemplate = {
  id: 'cloud-infrastructure',
  name: 'Cloud Infrastructure Setup',
  domain: 'infrastructure' as Domain,
  description: 'Template for cloud infrastructure deployment',
  version: '1.0.0',
  
  questions: [
    {
      id: 'cloud-provider',
      text: 'Which cloud provider?',
      type: 'choice',
      options: ['AWS', 'Azure', 'GCP', 'Multi-cloud'],
      required: true
    },
    {
      id: 'environment',
      text: 'What environment?',
      type: 'choice',
      options: ['Development', 'Staging', 'Production'],
      required: true
    },
    {
      id: 'scale',
      text: 'Expected scale?',
      type: 'choice',
      options: ['Small (<100 users)', 'Medium (<10K users)', 'Large (>10K users)'],
      required: true
    },
    {
      id: 'high-availability',
      text: 'Require high availability?',
      type: 'boolean',
      required: false
    },
    {
      id: 'regions',
      text: 'Deployment regions?',
      type: 'multiple',
      options: ['us-east', 'us-west', 'eu-west', 'ap-southeast'],
      required: true
    },
    {
      id: 'budget',
      text: 'Monthly budget (USD)?',
      type: 'number',
      validation: { min: 0, max: 1000000 },
      required: false
    }
  ],
  
  pattern: {
    decomposition: [
      {
        id: 'network',
        name: 'Network Configuration',
        type: 'composite',
        children: [
          { id: 'vpc', name: 'VPC Setup' },
          { id: 'subnets', name: 'Subnet Configuration' },
          { id: 'security-groups', name: 'Security Groups' },
          { id: 'load-balancer', name: 'Load Balancer' }
        ]
      },
      {
        id: 'compute',
        name: 'Compute Resources',
        type: 'composite',
        children: [
          { id: 'instances', name: 'Instance Configuration' },
          { id: 'auto-scaling', name: 'Auto-scaling Rules' },
          { id: 'containers', name: 'Container Orchestration' }
        ]
      },
      {
        id: 'storage',
        name: 'Storage Configuration',
        type: 'composite',
        children: [
          { id: 'block-storage', name: 'Block Storage' },
          { id: 'object-storage', name: 'Object Storage' },
          { id: 'database', name: 'Database Setup' }
        ]
      },
      {
        id: 'security',
        name: 'Security Configuration',
        type: 'composite',
        children: [
          { id: 'iam', name: 'Identity & Access Management' },
          { id: 'encryption', name: 'Encryption Setup' },
          { id: 'compliance', name: 'Compliance Configuration' }
        ]
      }
    ],
    
    contracts: [
      {
        id: 'infrastructure-setup',
        type: 'infrastructure',
        requirements: ['terraform', 'cloud-cli', 'kubectl'],
        validation: ['deployment-test', 'security-scan', 'cost-analysis']
      }
    ],
    
    validations: [
      { type: 'infrastructure-as-code', required: true },
      { type: 'security-compliance', required: true },
      { type: 'cost-optimization', required: false },
      { type: 'disaster-recovery', required: true }
    ]
  },
  
  metadata: {
    estimatedTime: '2-4 weeks',
    requiredSkills: ['Cloud Architecture', 'DevOps', 'Security'],
    tags: ['infrastructure', 'cloud', 'devops'],
    compliance: ['SOC2', 'ISO27001', 'GDPR']
  }
};

/**
 * Kubernetes Cluster Template
 */
export const kubernetesTemplate: BMadTemplate = {
  id: 'kubernetes-cluster',
  name: 'Kubernetes Cluster Setup',
  domain: 'infrastructure' as Domain,
  description: 'Template for Kubernetes cluster deployment',
  version: '1.0.0',
  
  questions: [
    {
      id: 'cluster-type',
      text: 'Cluster type?',
      type: 'choice',
      options: ['Managed (EKS/GKE/AKS)', 'Self-managed', 'Hybrid'],
      required: true
    },
    {
      id: 'node-count',
      text: 'Initial node count?',
      type: 'number',
      validation: { min: 1, max: 100 },
      required: true
    },
    {
      id: 'node-type',
      text: 'Node instance type?',
      type: 'text',
      validation: { pattern: '^[a-z0-9\\.]+$' },
      required: true
    },
    {
      id: 'networking',
      text: 'Network plugin?',
      type: 'choice',
      options: ['Calico', 'Flannel', 'Cilium', 'AWS VPC CNI'],
      required: true
    },
    {
      id: 'ingress',
      text: 'Ingress controller?',
      type: 'choice',
      options: ['NGINX', 'Traefik', 'HAProxy', 'AWS ALB'],
      required: true
    },
    {
      id: 'monitoring',
      text: 'Enable monitoring stack?',
      type: 'boolean',
      required: false
    }
  ],
  
  pattern: {
    decomposition: [
      {
        id: 'cluster-setup',
        name: 'Cluster Configuration',
        type: 'composite',
        children: [
          { id: 'control-plane', name: 'Control Plane Setup' },
          { id: 'worker-nodes', name: 'Worker Nodes Configuration' },
          { id: 'networking', name: 'Network Configuration' }
        ]
      },
      {
        id: 'core-services',
        name: 'Core Services',
        type: 'composite',
        children: [
          { id: 'dns', name: 'CoreDNS Configuration' },
          { id: 'ingress', name: 'Ingress Controller' },
          { id: 'cert-manager', name: 'Certificate Management' }
        ]
      },
      {
        id: 'observability',
        name: 'Observability Stack',
        type: 'composite',
        children: [
          { id: 'prometheus', name: 'Prometheus Setup' },
          { id: 'grafana', name: 'Grafana Dashboards' },
          { id: 'logging', name: 'Centralized Logging' }
        ]
      },
      {
        id: 'security',
        name: 'Security Configuration',
        type: 'composite',
        children: [
          { id: 'rbac', name: 'RBAC Configuration' },
          { id: 'network-policies', name: 'Network Policies' },
          { id: 'pod-security', name: 'Pod Security Standards' }
        ]
      }
    ],
    
    contracts: [
      {
        id: 'k8s-deployment',
        type: 'deployment',
        requirements: ['kubectl', 'helm', 'kustomize'],
        validation: ['cluster-health', 'pod-readiness', 'service-connectivity']
      }
    ],
    
    validations: [
      { type: 'cluster-health-check', required: true },
      { type: 'network-connectivity', required: true },
      { type: 'resource-limits', required: true },
      { type: 'backup-recovery', required: true }
    ]
  },
  
  metadata: {
    estimatedTime: '1-2 weeks',
    requiredSkills: ['Kubernetes', 'Container Orchestration', 'Cloud Native'],
    tags: ['kubernetes', 'containers', 'orchestration'],
    compliance: ['CIS Kubernetes Benchmark']
  }
};

/**
 * CI/CD Pipeline Template
 */
export const cicdPipelineTemplate: BMadTemplate = {
  id: 'cicd-pipeline',
  name: 'CI/CD Pipeline Setup',
  domain: 'infrastructure' as Domain,
  description: 'Template for continuous integration and deployment pipeline',
  version: '1.0.0',
  
  questions: [
    {
      id: 'ci-platform',
      text: 'CI/CD platform?',
      type: 'choice',
      options: ['GitHub Actions', 'GitLab CI', 'Jenkins', 'CircleCI', 'Azure DevOps'],
      required: true
    },
    {
      id: 'source-control',
      text: 'Source control system?',
      type: 'choice',
      options: ['GitHub', 'GitLab', 'Bitbucket', 'Azure Repos'],
      required: true
    },
    {
      id: 'deployment-strategy',
      text: 'Deployment strategy?',
      type: 'choice',
      options: ['Blue-Green', 'Canary', 'Rolling', 'Recreate'],
      required: true
    },
    {
      id: 'environments',
      text: 'Target environments?',
      type: 'multiple',
      options: ['Development', 'Staging', 'Production', 'DR'],
      required: true
    },
    {
      id: 'testing-levels',
      text: 'Testing levels?',
      type: 'multiple',
      options: ['Unit', 'Integration', 'E2E', 'Performance', 'Security'],
      required: true
    },
    {
      id: 'artifacts',
      text: 'Artifact storage?',
      type: 'choice',
      options: ['Docker Registry', 'NPM', 'Maven', 'S3', 'Artifactory'],
      required: true
    }
  ],
  
  pattern: {
    decomposition: [
      {
        id: 'source-integration',
        name: 'Source Control Integration',
        type: 'composite',
        children: [
          { id: 'webhooks', name: 'Webhook Configuration' },
          { id: 'branch-protection', name: 'Branch Protection Rules' },
          { id: 'pr-automation', name: 'PR Automation' }
        ]
      },
      {
        id: 'build-stage',
        name: 'Build Stage',
        type: 'composite',
        children: [
          { id: 'dependency-install', name: 'Dependency Installation' },
          { id: 'compilation', name: 'Code Compilation' },
          { id: 'artifact-creation', name: 'Artifact Creation' }
        ]
      },
      {
        id: 'test-stage',
        name: 'Test Stage',
        type: 'composite',
        children: [
          { id: 'unit-tests', name: 'Unit Test Execution' },
          { id: 'integration-tests', name: 'Integration Tests' },
          { id: 'quality-gates', name: 'Quality Gates' }
        ]
      },
      {
        id: 'deploy-stage',
        name: 'Deployment Stage',
        type: 'composite',
        children: [
          { id: 'environment-prep', name: 'Environment Preparation' },
          { id: 'deployment', name: 'Application Deployment' },
          { id: 'smoke-tests', name: 'Smoke Tests' },
          { id: 'rollback-plan', name: 'Rollback Configuration' }
        ]
      }
    ],
    
    contracts: [
      {
        id: 'pipeline-setup',
        type: 'automation',
        requirements: ['pipeline-as-code', 'secrets-management', 'notifications'],
        validation: ['pipeline-execution', 'artifact-generation', 'deployment-verification']
      }
    ],
    
    validations: [
      { type: 'pipeline-syntax', required: true },
      { type: 'security-scanning', required: true },
      { type: 'deployment-verification', required: true },
      { type: 'rollback-testing', required: true }
    ]
  },
  
  metadata: {
    estimatedTime: '1-2 weeks',
    requiredSkills: ['DevOps', 'CI/CD', 'Automation'],
    tags: ['cicd', 'automation', 'deployment'],
    compliance: ['Change Management', 'Audit Trail']
  }
};

/**
 * Monitoring Stack Template
 */
export const monitoringStackTemplate: BMadTemplate = {
  id: 'monitoring-stack',
  name: 'Monitoring and Observability Stack',
  domain: 'infrastructure' as Domain,
  description: 'Template for comprehensive monitoring and observability',
  version: '1.0.0',
  
  questions: [
    {
      id: 'metrics-backend',
      text: 'Metrics backend?',
      type: 'choice',
      options: ['Prometheus', 'Datadog', 'New Relic', 'CloudWatch', 'Azure Monitor'],
      required: true
    },
    {
      id: 'logging-backend',
      text: 'Logging backend?',
      type: 'choice',
      options: ['ELK Stack', 'Splunk', 'CloudWatch Logs', 'Datadog Logs', 'Loki'],
      required: true
    },
    {
      id: 'tracing-backend',
      text: 'Tracing backend?',
      type: 'choice',
      options: ['Jaeger', 'Zipkin', 'AWS X-Ray', 'Datadog APM', 'New Relic APM'],
      required: true
    },
    {
      id: 'alerting',
      text: 'Alerting channels?',
      type: 'multiple',
      options: ['Email', 'Slack', 'PagerDuty', 'OpsGenie', 'SMS'],
      required: true
    },
    {
      id: 'retention',
      text: 'Data retention (days)?',
      type: 'number',
      validation: { min: 7, max: 365 },
      required: true
    }
  ],
  
  pattern: {
    decomposition: [
      {
        id: 'metrics',
        name: 'Metrics Collection',
        type: 'composite',
        children: [
          { id: 'collectors', name: 'Metric Collectors' },
          { id: 'exporters', name: 'Metric Exporters' },
          { id: 'aggregation', name: 'Metric Aggregation' }
        ]
      },
      {
        id: 'logging',
        name: 'Centralized Logging',
        type: 'composite',
        children: [
          { id: 'log-agents', name: 'Log Collection Agents' },
          { id: 'log-pipeline', name: 'Log Processing Pipeline' },
          { id: 'log-storage', name: 'Log Storage Configuration' }
        ]
      },
      {
        id: 'tracing',
        name: 'Distributed Tracing',
        type: 'composite',
        children: [
          { id: 'instrumentation', name: 'Application Instrumentation' },
          { id: 'trace-collection', name: 'Trace Collection' },
          { id: 'trace-analysis', name: 'Trace Analysis' }
        ]
      },
      {
        id: 'visualization',
        name: 'Dashboards and Alerts',
        type: 'composite',
        children: [
          { id: 'dashboards', name: 'Dashboard Creation' },
          { id: 'alert-rules', name: 'Alert Rule Configuration' },
          { id: 'runbooks', name: 'Runbook Integration' }
        ]
      }
    ],
    
    contracts: [
      {
        id: 'monitoring-setup',
        type: 'observability',
        requirements: ['metrics-collection', 'log-aggregation', 'trace-sampling'],
        validation: ['data-flow-test', 'alert-test', 'dashboard-verification']
      }
    ],
    
    validations: [
      { type: 'metric-collection', required: true },
      { type: 'log-ingestion', required: true },
      { type: 'trace-sampling', required: true },
      { type: 'alert-delivery', required: true }
    ]
  },
  
  metadata: {
    estimatedTime: '2-3 weeks',
    requiredSkills: ['Monitoring', 'Observability', 'SRE'],
    tags: ['monitoring', 'observability', 'alerting'],
    compliance: ['Data Retention Policies', 'Privacy Regulations']
  }
};

// Export all infrastructure templates
export const infrastructureTemplates = [
  cloudInfrastructureTemplate,
  kubernetesTemplate,
  cicdPipelineTemplate,
  monitoringStackTemplate
];

export default infrastructureTemplates;
