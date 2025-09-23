/**
 * Template Matcher
 * Matches natural language to common contract patterns
 */

import { USAContract, USAContractIntent, USAContractScope, USAContractAcceptanceCriteria } from '@forge/usa-contracts';

/**
 * Contract template pattern
 */
export interface ContractTemplate {
  id: string;
  name: string;
  description: string;
  category: 'feature' | 'bugfix' | 'refactor' | 'performance' | 'security' | 'infrastructure';
  keywords: string[];
  patterns: RegExp[];
  template: {
    intent?: Partial<USAContractIntent>;
    scope?: Partial<USAContractScope>;
    criteria?: Partial<USAContractAcceptanceCriteria>[];
    compliance?: any;
    execution?: any;
  };
  confidence: number;
  examples: string[];
}

/**
 * Template match result
 */
export interface TemplateMatch {
  template: ContractTemplate;
  score: number;
  matches: {
    keywords: string[];
    patterns: string[];
  };
}

/**
 * Template Matcher Class
 * Provides pattern matching for common contract types
 */
export class TemplateMatcher {
  private templates: Map<string, ContractTemplate> = new Map();
  
  constructor() {
    this.initializeTemplates();
  }
  
  /**
   * Initialize built-in templates
   */
  private initializeTemplates(): void {
    // API Feature Template
    this.addTemplate({
      id: 'api-feature',
      name: 'API Feature Implementation',
      description: 'Template for new API endpoints or features',
      category: 'feature',
      keywords: ['api', 'endpoint', 'rest', 'graphql', 'route', 'http', 'request', 'response'],
      patterns: [
        /add\s+(?:new\s+)?(?:api|endpoint|route)/i,
        /implement\s+(?:rest|graphql|http)\s+(?:api|endpoint)/i,
        /create\s+(?:a\s+)?(?:new\s+)?(?:api|endpoint)/i,
      ],
      template: {
        intent: {
          problem: {
            summary: 'New API endpoint needed for functionality',
            description: 'The system requires a new API endpoint to handle specific business logic and data operations',
          },
          solution: {
            summary: 'Implement RESTful API endpoint with proper validation',
            approach: 'Create a new API endpoint following REST principles with request validation, error handling, and proper response formatting',
            expectedOutcome: 'Fully functional API endpoint with documentation and tests',
          },
        },
        scope: {
          included: {
            directories: ['src/api/', 'src/controllers/', 'src/routes/'],
            patterns: ['*.controller.ts', '*.route.ts', '*.test.ts'],
            languages: ['typescript'],
          },
        },
        criteria: [
          {
            id: 'api-validation',
            description: 'API endpoint validates all input parameters',
            type: 'automated',
            validation: { command: 'npm run test:api:validation' },
            required: true,
          },
          {
            id: 'api-response',
            description: 'API returns correct response codes and formats',
            type: 'automated',
            validation: { command: 'npm run test:api:response' },
            required: true,
          },
        ],
      },
      confidence: 0.85,
      examples: [
        'Add new REST API endpoint for user management',
        'Implement GraphQL query for fetching products',
        'Create API route for authentication',
      ],
    });
    
    // Performance Optimization Template
    this.addTemplate({
      id: 'performance-optimization',
      name: 'Performance Optimization',
      description: 'Template for performance improvement tasks',
      category: 'performance',
      keywords: ['performance', 'optimize', 'speed', 'slow', 'latency', 'throughput', 'cache', 'memory'],
      patterns: [
        /improve\s+performance/i,
        /optimize\s+(?:the\s+)?(?:system|application|code)/i,
        /reduce\s+(?:latency|response\s+time|load\s+time)/i,
        /increase\s+(?:speed|throughput)/i,
      ],
      template: {
        intent: {
          problem: {
            summary: 'System performance degradation affecting user experience',
            description: 'The application is experiencing performance issues including high latency and slow response times',
          },
          solution: {
            summary: 'Optimize performance through caching and algorithm improvements',
            approach: 'Implement caching strategies, optimize database queries, and improve algorithm efficiency',
            expectedOutcome: 'Significant performance improvement with reduced latency and increased throughput',
          },
          metrics: [
            {
              name: 'Response Time',
              current: '1000ms',
              target: 200,
              unit: 'ms',
              measurement: 'Performance monitoring tools',
            },
            {
              name: 'Throughput',
              current: 100,
              target: 1000,
              unit: 'requests/second',
              measurement: 'Load testing',
            },
          ],
        },
        compliance: {
          performance: {
            maxLatency: 200,
            maxMemoryUsage: 512,
          },
        },
      },
      confidence: 0.9,
      examples: [
        'Improve application performance',
        'Optimize database queries for better speed',
        'Reduce API response time',
      ],
    });
    
    // Bug Fix Template
    this.addTemplate({
      id: 'bugfix',
      name: 'Bug Fix',
      description: 'Template for bug fixes and issue resolutions',
      category: 'bugfix',
      keywords: ['bug', 'fix', 'issue', 'error', 'crash', 'broken', 'fail', 'problem'],
      patterns: [
        /fix\s+(?:the\s+)?(?:bug|issue|error|problem)/i,
        /resolve\s+(?:the\s+)?(?:bug|issue|error)/i,
        /(?:app|system|application)\s+(?:crashes|fails|breaks)/i,
      ],
      template: {
        intent: {
          problem: {
            summary: 'Critical bug affecting system stability',
            description: 'A bug in the system is causing unexpected behavior and potential data integrity issues',
            impact: 'Users experiencing errors and system instability',
          },
          solution: {
            summary: 'Identify and fix the root cause of the bug',
            approach: 'Debug the issue, identify root cause, implement fix with proper error handling',
            expectedOutcome: 'Bug resolved with no regression in functionality',
          },
        },
        criteria: [
          {
            id: 'bug-fixed',
            description: 'Bug is fixed and no longer reproducible',
            type: 'automated',
            validation: { command: 'npm run test:regression' },
            required: true,
          },
          {
            id: 'no-regression',
            description: 'No new bugs introduced by the fix',
            type: 'automated',
            validation: { command: 'npm run test:suite' },
            required: true,
          },
        ],
      },
      confidence: 0.9,
      examples: [
        'Fix memory leak in indexing system',
        'Resolve authentication error',
        'Fix crash when processing large files',
      ],
    });
    
    // Security Enhancement Template
    this.addTemplate({
      id: 'security-enhancement',
      name: 'Security Enhancement',
      description: 'Template for security improvements',
      category: 'security',
      keywords: ['security', 'vulnerability', 'authentication', 'authorization', 'encryption', 'oauth', 'jwt', 'ssl'],
      patterns: [
        /improve\s+security/i,
        /fix\s+(?:security\s+)?vulnerability/i,
        /implement\s+(?:authentication|authorization|encryption)/i,
        /add\s+(?:oauth|jwt|ssl|tls)/i,
      ],
      template: {
        intent: {
          problem: {
            summary: 'Security vulnerabilities need to be addressed',
            description: 'The system has identified security vulnerabilities that could potentially be exploited',
            impact: 'Potential data breach or unauthorized access',
          },
          solution: {
            summary: 'Implement security best practices and fixes',
            approach: 'Apply security patches, implement proper authentication/authorization, and add encryption where needed',
            expectedOutcome: 'System secured against known vulnerabilities',
          },
        },
        compliance: {
          security: {
            auditEnabled: true,
            maxCritical: 0,
            maxHigh: 0,
            owaspEnabled: true,
            secretScanEnabled: true,
          },
        },
        criteria: [
          {
            id: 'security-scan',
            description: 'Security scan passes with no critical vulnerabilities',
            type: 'automated',
            validation: { command: 'npm run security:scan' },
            required: true,
          },
        ],
      },
      confidence: 0.95,
      examples: [
        'Improve application security',
        'Fix SQL injection vulnerability',
        'Implement OAuth authentication',
      ],
    });
    
    // Refactoring Template
    this.addTemplate({
      id: 'refactor',
      name: 'Code Refactoring',
      description: 'Template for code refactoring tasks',
      category: 'refactor',
      keywords: ['refactor', 'restructure', 'reorganize', 'cleanup', 'improve code', 'technical debt'],
      patterns: [
        /refactor\s+(?:the\s+)?(?:code|module|component)/i,
        /clean\s*up\s+(?:the\s+)?code/i,
        /improve\s+code\s+(?:quality|structure)/i,
        /reduce\s+technical\s+debt/i,
      ],
      template: {
        intent: {
          problem: {
            summary: 'Code quality and maintainability issues',
            description: 'The codebase has accumulated technical debt and needs restructuring for better maintainability',
          },
          solution: {
            summary: 'Refactor code for improved structure and maintainability',
            approach: 'Restructure code following SOLID principles, improve naming, extract reusable components',
            expectedOutcome: 'Cleaner, more maintainable codebase with improved test coverage',
          },
        },
        criteria: [
          {
            id: 'code-quality',
            description: 'Code quality metrics improved',
            type: 'automated',
            validation: { command: 'npm run lint' },
            required: true,
          },
          {
            id: 'test-coverage',
            description: 'Test coverage maintained or improved',
            type: 'automated',
            validation: { 
              command: 'npm run test:coverage',
              expected: 90,
            },
            required: true,
          },
        ],
      },
      confidence: 0.85,
      examples: [
        'Refactor authentication module',
        'Clean up legacy code',
        'Improve code structure',
      ],
    });
    
    // Infrastructure Template
    this.addTemplate({
      id: 'infrastructure',
      name: 'Infrastructure Setup',
      description: 'Template for infrastructure and deployment tasks',
      category: 'infrastructure',
      keywords: ['docker', 'kubernetes', 'ci/cd', 'deployment', 'infrastructure', 'pipeline', 'aws', 'cloud'],
      patterns: [
        /set\s*up\s+(?:docker|kubernetes|ci\/cd|deployment)/i,
        /implement\s+(?:ci\/cd|continuous\s+integration|deployment\s+pipeline)/i,
        /deploy\s+to\s+(?:aws|azure|gcp|cloud)/i,
      ],
      template: {
        intent: {
          problem: {
            summary: 'Infrastructure setup needed for deployment',
            description: 'The application requires infrastructure setup for reliable deployment and scaling',
          },
          solution: {
            summary: 'Implement containerization and CI/CD pipeline',
            approach: 'Set up Docker containers, configure CI/CD pipeline, and implement automated deployment',
            expectedOutcome: 'Fully automated deployment pipeline with containerized application',
          },
        },
        scope: {
          included: {
            files: ['Dockerfile', 'docker-compose.yml', '.github/workflows/ci.yml'],
            directories: ['.github/', 'deploy/', 'scripts/'],
          },
        },
      },
      confidence: 0.8,
      examples: [
        'Set up Docker for the application',
        'Implement CI/CD pipeline',
        'Deploy to AWS',
      ],
    });
  }
  
  /**
   * Add a template
   */
  public addTemplate(template: ContractTemplate): void {
    this.templates.set(template.id, template);
  }
  
  /**
   * Find matching templates
   */
  public findMatches(text: string, threshold = 0.5): TemplateMatch[] {
    const matches: TemplateMatch[] = [];
    const textLower = text.toLowerCase();
    
    this.templates.forEach(template => {
      const score = this.calculateMatchScore(textLower, template);
      
      if (score >= threshold) {
        const matchedKeywords = template.keywords.filter(k => textLower.includes(k));
        const matchedPatterns = template.patterns
          .filter(p => p.test(text))
          .map(p => p.source);
        
        matches.push({
          template,
          score,
          matches: {
            keywords: matchedKeywords,
            patterns: matchedPatterns,
          },
        });
      }
    });
    
    // Sort by score descending
    matches.sort((a, b) => b.score - a.score);
    
    return matches;
  }
  
  /**
   * Calculate match score
   */
  private calculateMatchScore(text: string, template: ContractTemplate): number {
    let score = 0;
    let maxScore = 0;
    
    // Check keywords (40% weight)
    const keywordMatches = template.keywords.filter(k => text.includes(k)).length;
    score += (keywordMatches / template.keywords.length) * 0.4;
    maxScore += 0.4;
    
    // Check patterns (40% weight)
    const patternMatches = template.patterns.filter(p => p.test(text)).length;
    if (template.patterns.length > 0) {
      score += (patternMatches / template.patterns.length) * 0.4;
      maxScore += 0.4;
    }
    
    // Check examples similarity (20% weight)
    let exampleSimilarity = 0;
    template.examples.forEach(example => {
      const similarity = this.calculateSimilarity(text, example.toLowerCase());
      exampleSimilarity = Math.max(exampleSimilarity, similarity);
    });
    score += exampleSimilarity * 0.2;
    maxScore += 0.2;
    
    // Apply template confidence
    score *= template.confidence;
    
    return maxScore > 0 ? score / maxScore : 0;
  }
  
  /**
   * Calculate text similarity using simple token overlap
   */
  private calculateSimilarity(text1: string, text2: string): number {
    const tokens1 = new Set(text1.split(/\s+/));
    const tokens2 = new Set(text2.split(/\s+/));
    
    let overlap = 0;
    tokens1.forEach(token => {
      if (tokens2.has(token)) {
        overlap++;
      }
    });
    
    const union = new Set([...tokens1, ...tokens2]);
    return union.size > 0 ? overlap / union.size : 0;
  }
  
  /**
   * Get best matching template
   */
  public getBestMatch(text: string): TemplateMatch | null {
    const matches = this.findMatches(text);
    return matches.length > 0 ? matches[0] : null;
  }
  
  /**
   * Get template by ID
   */
  public getTemplate(id: string): ContractTemplate | undefined {
    return this.templates.get(id);
  }
  
  /**
   * Get all templates
   */
  public getAllTemplates(): ContractTemplate[] {
    return Array.from(this.templates.values());
  }
  
  /**
   * Get templates by category
   */
  public getTemplatesByCategory(category: ContractTemplate['category']): ContractTemplate[] {
    return Array.from(this.templates.values()).filter(t => t.category === category);
  }
  
  /**
   * Apply template to partial contract
   */
  public applyTemplate(
    template: ContractTemplate,
    existingContract?: Partial<USAContract>
  ): Partial<USAContract> {
    const contract: Partial<USAContract> = existingContract || {};
    
    // Apply intent
    if (template.template.intent) {
      contract.intent = {
        ...contract.intent,
        ...template.template.intent,
        problem: {
          ...contract.intent?.problem,
          ...template.template.intent.problem,
        } as any,
        solution: {
          ...contract.intent?.solution,
          ...template.template.intent.solution,
        } as any,
      };
    }
    
    // Apply scope
    if (template.template.scope) {
      contract.scope = {
        ...contract.scope,
        ...template.template.scope,
        included: {
          ...contract.scope?.included,
          ...template.template.scope.included,
        },
      };
    }
    
    // Apply criteria
    if (template.template.criteria) {
      if (!contract.acceptanceCriteria) {
        contract.acceptanceCriteria = [];
      }
      contract.acceptanceCriteria.push(...template.template.criteria as USAContractAcceptanceCriteria[]);
    }
    
    // Apply compliance
    if (template.template.compliance) {
      contract.compliance = {
        ...contract.compliance,
        ...template.template.compliance,
      };
    }
    
    // Apply execution
    if (template.template.execution) {
      contract.execution = {
        ...contract.execution,
        ...template.template.execution,
      };
    }
    
    return contract;
  }
}
