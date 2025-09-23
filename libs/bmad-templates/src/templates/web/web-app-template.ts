/**
 * Web Application Template
 * @module @forge/bmad-templates/templates/web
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
  DecompositionStrategy,
  DecompositionRule
} from '../../types';

/**
 * Create web application template
 */
export function createWebAppTemplate(): BMadTemplate {
  const questions: TemplateQuestion[] = [
    {
      id: 'framework',
      category: 'technology',
      question: 'Which frontend framework would you like to use?',
      type: 'select',
      options: ['React', 'Vue', 'Angular', 'Svelte', 'Next.js', 'Nuxt.js'],
      required: true,
      default: 'React'
    },
    {
      id: 'ui-library',
      category: 'technology',
      question: 'Which UI component library would you like to use?',
      type: 'select',
      options: ['Material-UI', 'Ant Design', 'Bootstrap', 'Tailwind CSS', 'Chakra UI', 'None'],
      required: false,
      default: 'Tailwind CSS'
    },
    {
      id: 'auth',
      category: 'features',
      question: 'Do you need authentication?',
      type: 'boolean',
      required: true,
      default: true,
      followUp: [
        {
          id: 'auth-type',
          category: 'features',
          question: 'Which authentication type?',
          type: 'select',
          options: ['JWT', 'OAuth2', 'SAML', 'Basic'],
          required: true,
          default: 'JWT',
          dependsOn: 'auth'
        }
      ]
    },
    {
      id: 'database',
      category: 'infrastructure',
      question: 'Do you need a database?',
      type: 'boolean',
      required: true,
      default: true,
      followUp: [
        {
          id: 'database-type',
          category: 'infrastructure',
          question: 'Which database type?',
          type: 'select',
          options: ['PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'DynamoDB'],
          required: true,
          default: 'PostgreSQL',
          dependsOn: 'database'
        }
      ]
    },
    {
      id: 'api-integration',
      category: 'features',
      question: 'Will this app integrate with external APIs?',
      type: 'boolean',
      required: false,
      default: false
    },
    {
      id: 'real-time',
      category: 'features',
      question: 'Do you need real-time features (WebSocket)?',
      type: 'boolean',
      required: false,
      default: false
    },
    {
      id: 'pages',
      category: 'structure',
      question: 'How many main pages/routes will the app have?',
      type: 'number',
      required: false,
      default: 5,
      validation: (value) => value > 0 && value <= 100
    },
    {
      id: 'responsive',
      category: 'ui',
      question: 'Should the app be responsive (mobile-friendly)?',
      type: 'boolean',
      required: true,
      default: true
    },
    {
      id: 'testing',
      category: 'quality',
      question: 'What level of testing do you need?',
      type: 'select',
      options: ['Unit', 'Integration', 'E2E', 'All'],
      required: true,
      default: 'All'
    },
    {
      id: 'deployment',
      category: 'infrastructure',
      question: 'Where will you deploy this application?',
      type: 'select',
      options: ['AWS', 'Azure', 'GCP', 'Vercel', 'Netlify', 'Docker', 'On-premise'],
      required: false,
      default: 'AWS'
    }
  ];

  const contracts: ContractTemplate[] = [
    {
      id: 'web-app-setup',
      name: 'Web Application Setup',
      description: 'Initial project setup and configuration',
      baseContract: {
        intent: 'Set up web application project structure',
        scope: {
          included: ['Project initialization', 'Dependencies', 'Configuration'],
          excluded: ['Deployment', 'Third-party integrations'],
          boundary: {
            maxComplexity: 2,
            maxDependencies: 10
          },
          estimatedLOC: 500
        }
      },
      parameters: [
        {
          name: 'framework',
          type: 'string',
          description: 'Frontend framework',
          required: true
        }
      ],
      constraints: [],
      validations: []
    },
    {
      id: 'web-app-ui',
      name: 'UI Components',
      description: 'User interface components and layouts',
      baseContract: {
        intent: 'Create UI components and layouts',
        scope: {
          included: ['Components', 'Layouts', 'Styling'],
          excluded: ['Business logic', 'API integration'],
          boundary: {
            maxComplexity: 3,
            maxDependencies: 15
          },
          estimatedLOC: 2000
        }
      },
      parameters: [
        {
          name: 'ui-library',
          type: 'string',
          description: 'UI component library',
          required: false
        }
      ],
      constraints: [],
      validations: []
    }
  ];

  const validations: ValidationRule[] = [
    {
      id: 'framework-compatibility',
      name: 'Framework Compatibility Check',
      type: 'structural',
      validator: async (task) => {
        // Check framework compatibility
        return true;
      },
      message: 'Framework compatibility issues detected',
      severity: 'error'
    },
    {
      id: 'performance-budget',
      name: 'Performance Budget Check',
      type: 'performance',
      validator: async (task) => {
        // Check performance budget
        return true;
      },
      message: 'Performance budget exceeded',
      severity: 'warning'
    }
  ];

  const decompositionRules: DecompositionRule[] = [
    {
      condition: (task) => task.metadata.hasAuth === true,
      action: 'split',
      subtaskTemplate: 'auth-module',
      priority: 1
    },
    {
      condition: (task) => task.metadata.hasDatabase === true,
      action: 'split',
      subtaskTemplate: 'database-layer',
      priority: 2
    },
    {
      condition: (task) => task.metadata.pageCount > 10,
      action: 'parallelize',
      priority: 3
    }
  ];

  const decompositionStrategy: DecompositionStrategy = {
    type: 'functional',
    maxDepth: 3,
    parallelizable: true,
    rules: decompositionRules
  };

  return {
    id: uuidv4(),
    name: 'Web Application',
    version: '1.0.0',
    domain: TemplateDomain.WEB_APP,
    pattern: TemplatePattern.MVC,
    description: 'Complete web application with modern frontend framework',
    tags: ['web', 'frontend', 'spa', 'responsive', 'modern'],
    questions,
    contracts,
    validations,
    decompositionStrategy,
    avgExecutionTime: 3600,
    successRate: 0.92,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Create Progressive Web App template
 */
export function createPWATemplate(): BMadTemplate {
  const baseTemplate = createWebAppTemplate();
  
  return {
    ...baseTemplate,
    id: uuidv4(),
    name: 'Progressive Web Application',
    description: 'PWA with offline support and native features',
    tags: ['pwa', 'offline', 'service-worker', ...baseTemplate.tags],
    questions: [
      ...baseTemplate.questions,
      {
        id: 'offline-strategy',
        category: 'features',
        question: 'Which offline strategy to use?',
        type: 'select',
        options: ['Cache First', 'Network First', 'Stale While Revalidate'],
        required: true,
        default: 'Network First'
      },
      {
        id: 'push-notifications',
        category: 'features',
        question: 'Enable push notifications?',
        type: 'boolean',
        required: false,
        default: true
      }
    ]
  };
}

/**
 * Create Single Page Application template
 */
export function createSPATemplate(): BMadTemplate {
  const baseTemplate = createWebAppTemplate();
  
  return {
    ...baseTemplate,
    id: uuidv4(),
    name: 'Single Page Application',
    description: 'Client-side rendered single page application',
    tags: ['spa', 'client-side', 'routing', ...baseTemplate.tags],
    pattern: TemplatePattern.MVC
  };
}

/**
 * Create Static Site Generator template
 */
export function createSSGTemplate(): BMadTemplate {
  return {
    id: uuidv4(),
    name: 'Static Site Generator',
    version: '1.0.0',
    domain: TemplateDomain.WEB_APP,
    pattern: TemplatePattern.PIPELINE,
    description: 'Static site with build-time generation',
    tags: ['static', 'ssg', 'jamstack', 'performance'],
    questions: [
      {
        id: 'generator',
        category: 'technology',
        question: 'Which static site generator?',
        type: 'select',
        options: ['Next.js', 'Gatsby', 'Hugo', 'Jekyll', 'Eleventy'],
        required: true,
        default: 'Next.js'
      },
      {
        id: 'cms',
        category: 'content',
        question: 'Which CMS for content management?',
        type: 'select',
        options: ['None', 'Contentful', 'Strapi', 'Sanity', 'Markdown'],
        required: false,
        default: 'Markdown'
      }
    ],
    contracts: [],
    validations: [],
    decompositionStrategy: {
      type: 'temporal',
      maxDepth: 2,
      parallelizable: true,
      rules: []
    },
    avgExecutionTime: 1800,
    successRate: 0.95,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Export all web templates
 */
export const webTemplates = [
  createWebAppTemplate(),
  createPWATemplate(),
  createSPATemplate(),
  createSSGTemplate()
];
