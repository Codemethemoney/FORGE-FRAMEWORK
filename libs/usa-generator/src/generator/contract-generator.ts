/**
 * Contract Generator
 * Generates US-A contracts from natural language input
 */

import {
  USAContract,
  USAContractMetadata,
  USAContractIntent,
  USAContractScope,
  USAContractAcceptanceCriteria,
  USAContractCompliance,
  USAContractExecution,
  USAContractGenerationRequest,
  generateContractId,
  calculateContractHash,
} from '@forge/usa-contracts';

import {
  NLParser,
  NLParseResult,
  ParsedIntent,
  ExtractedEntity,
  ExtractedMetric,
  ExtractedRequirement,
} from '../parser/nl-parser';

/**
 * Contract generation options
 */
export interface GeneratorOptions {
  /** Author information */
  author: {
    name: string;
    email?: string;
    tcodeUri?: string;
  };
  /** Default priority if not specified */
  defaultPriority?: USAContractMetadata['priority'];
  /** Default status */
  defaultStatus?: USAContractMetadata['status'];
  /** Project type for compliance rules */
  projectType?: 'api' | 'library' | 'application' | 'service';
  /** Framework being used */
  framework?: string;
  /** Add default compliance rules */
  addDefaultCompliance?: boolean;
  /** Add default execution config */
  addDefaultExecution?: boolean;
  /** Confidence threshold for including extracted data */
  confidenceThreshold?: number;
  /** Custom templates */
  templates?: {
    compliance?: Partial<USAContractCompliance>;
    execution?: Partial<USAContractExecution>;
  };
}

/**
 * Generation result with confidence scores
 */
export interface GenerationResult {
  contract: USAContract;
  confidence: {
    overall: number;
    intent: number;
    scope: number;
    criteria: number;
  };
  warnings: string[];
  suggestions: string[];
  parseResult: NLParseResult;
}

/**
 * Contract Generator Class
 */
export class ContractGenerator {
  private nlParser: NLParser;
  private options: Required<GeneratorOptions>;
  
  // Default compliance rules by project type
  private defaultCompliance: Record<string, Partial<USAContractCompliance>> = {
    api: {
      coverage: {
        statements: 90,
        branches: 85,
        functions: 90,
        lines: 90,
      },
      security: {
        auditEnabled: true,
        maxCritical: 0,
        maxHigh: 0,
        owaspEnabled: true,
        secretScanEnabled: true,
      },
      performance: {
        maxLatency: 200,
        maxBuildTime: 180,
      },
    },
    library: {
      coverage: {
        statements: 95,
        branches: 90,
        functions: 95,
        lines: 95,
      },
      security: {
        auditEnabled: true,
        maxCritical: 0,
        maxHigh: 0,
      },
      license: {
        allowed: ['MIT', 'Apache-2.0', 'BSD-3-Clause'],
        forbidden: ['GPL-3.0', 'AGPL-3.0'],
        checkTransitive: true,
      },
    },
    application: {
      coverage: {
        statements: 85,
        branches: 80,
        functions: 85,
        lines: 85,
      },
      security: {
        auditEnabled: true,
        maxCritical: 0,
        maxHigh: 2,
        owaspEnabled: true,
      },
      performance: {
        maxBuildTime: 300,
        maxBundleSize: 5000000,
      },
    },
    service: {
      coverage: {
        statements: 90,
        branches: 85,
        functions: 90,
        lines: 90,
      },
      security: {
        auditEnabled: true,
        maxCritical: 0,
        maxHigh: 0,
        secretScanEnabled: true,
      },
      performance: {
        maxLatency: 500,
        maxMemoryUsage: 512,
      },
    },
  };
  
  // Default execution config
  private defaultExecution: USAContractExecution = {
    environment: {
      nodeVersion: '>=18.0.0',
    },
    rollback: {
      enabled: true,
      triggers: ['test-failure', 'build-failure', 'compliance-violation'],
      strategy: 'git-revert',
    },
    timeout: {
      total: 600,
      test: 120,
      build: 300,
    },
  };
  
  constructor(options: GeneratorOptions) {
    this.options = {
      author: options.author,
      defaultPriority: options.defaultPriority ?? 'medium',
      defaultStatus: options.defaultStatus ?? 'draft',
      projectType: options.projectType ?? 'application',
      framework: options.framework,
      addDefaultCompliance: options.addDefaultCompliance ?? true,
      addDefaultExecution: options.addDefaultExecution ?? true,
      confidenceThreshold: options.confidenceThreshold ?? 0.5,
      templates: options.templates ?? {},
    };
    
    // Initialize NL parser with domain vocabulary
    this.nlParser = new NLParser({
      extractDates: true,
      analyzeSentiment: true,
      extractTechnicalTerms: true,
      minConfidence: this.options.confidenceThreshold,
      domainVocabulary: this.getDomainVocabulary(),
    });
  }
  
  /**
   * Generate contract from natural language
   */
  public async generate(input: string | USAContractGenerationRequest): Promise<GenerationResult> {
    const text = typeof input === 'string' ? input : input.description;
    const context = typeof input === 'string' ? undefined : input.context;
    const hints = typeof input === 'string' ? undefined : input.hints;
    
    // Parse natural language
    const parseResult = this.nlParser.parse(text);
    
    // Generate contract components
    const metadata = this.generateMetadata(parseResult, hints?.priority);
    const intent = this.generateIntent(parseResult);
    const scope = this.generateScope(parseResult, hints?.scope);
    const acceptanceCriteria = this.generateAcceptanceCriteria(parseResult);
    const compliance = this.generateCompliance(parseResult, context, hints?.compliance);
    const execution = this.generateExecution(parseResult);
    
    // Calculate confidence scores
    const confidence = this.calculateConfidence(parseResult, intent, scope, acceptanceCriteria);
    
    // Generate warnings and suggestions
    const warnings = this.generateWarnings(parseResult, confidence);
    const suggestions = this.generateSuggestions(parseResult, confidence);
    
    // Create contract
    const contract: USAContract = {
      metadata,
      intent,
      scope,
      acceptanceCriteria,
    };
    
    // Add optional sections if generated
    if (compliance && Object.keys(compliance).length > 0) {
      contract.compliance = compliance;
    }
    if (execution && Object.keys(execution).length > 0) {
      contract.execution = execution;
    }
    
    // Add content hash
    contract.metadata.contentHash = calculateContractHash(contract);
    
    return {
      contract,
      confidence,
      warnings,
      suggestions,
      parseResult,
    };
  }
  
  /**
   * Generate metadata section
   */
  private generateMetadata(
    parseResult: NLParseResult,
    priorityHint?: USAContractMetadata['priority']
  ): USAContractMetadata {
    // Extract tags from technical terms and keywords
    const tags = [...new Set([
      ...parseResult.technicalTerms.slice(0, 5),
      ...parseResult.keywords.slice(0, 5),
    ])].map(tag => tag.toLowerCase().replace(/\s+/g, '-'));
    
    // Determine priority based on sentiment and keywords
    let priority = priorityHint || this.options.defaultPriority;
    if (!priorityHint) {
      const text = parseResult.intents.map(i => i.text).join(' ').toLowerCase();
      if (text.includes('critical') || text.includes('urgent') || text.includes('asap')) {
        priority = 'critical';
      } else if (text.includes('important') || text.includes('high priority')) {
        priority = 'high';
      } else if (text.includes('low priority') || text.includes('nice to have')) {
        priority = 'low';
      }
    }
    
    return {
      id: generateContractId(),
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      author: this.options.author,
      status: this.options.defaultStatus,
      priority,
      tags: tags.length > 0 ? tags : undefined,
    };
  }
  
  /**
   * Generate intent section
   */
  private generateIntent(parseResult: NLParseResult): USAContractIntent {
    const problemIntents = parseResult.intents.filter(i => i.type === 'problem');
    const solutionIntents = parseResult.intents.filter(i => i.type === 'solution');
    
    // Generate problem statement
    const problemSummary = this.generateProblemSummary(problemIntents, parseResult);
    const problemDescription = this.generateProblemDescription(problemIntents, parseResult);
    
    // Generate solution statement
    const solutionSummary = this.generateSolutionSummary(solutionIntents, parseResult);
    const solutionApproach = this.generateSolutionApproach(solutionIntents, parseResult);
    const expectedOutcome = this.generateExpectedOutcome(solutionIntents, parseResult);
    
    // Extract affected entities
    const affectedEntities = parseResult.entities
      .filter(e => e.type === 'system' || e.type === 'component')
      .map(e => e.value)
      .slice(0, 10);
    
    // Convert metrics to intent metrics
    const metrics = parseResult.metrics.map(m => ({
      name: m.name,
      current: m.current,
      target: m.target || 'Improved',
      unit: m.unit,
      measurement: `Monitor ${m.name.toLowerCase()}`,
    }));
    
    return {
      problem: {
        summary: problemSummary,
        description: problemDescription,
        currentState: this.extractCurrentState(parseResult),
        impact: this.extractImpact(parseResult),
        affectedEntities: affectedEntities.length > 0 ? affectedEntities : undefined,
      },
      solution: {
        summary: solutionSummary,
        approach: solutionApproach,
        expectedOutcome,
        alternatives: this.extractAlternatives(parseResult),
        rationale: this.generateRationale(parseResult),
      },
      metrics: metrics.length > 0 ? metrics : undefined,
    };
  }
  
  /**
   * Generate problem summary
   */
  private generateProblemSummary(problemIntents: ParsedIntent[], parseResult: NLParseResult): string {
    if (problemIntents.length > 0) {
      // Use the highest confidence problem intent
      const bestIntent = problemIntents.sort((a, b) => b.confidence - a.confidence)[0];
      const summary = bestIntent.text;
      
      // Ensure it's not too long
      if (summary.length > 200) {
        return summary.substring(0, 197) + '...';
      }
      return summary;
    }
    
    // Fallback: generate from summary
    if (parseResult.summary && parseResult.summary.length >= 10) {
      const summary = parseResult.summary.split('.')[0];
      if (summary.length >= 10 && summary.length <= 200) {
        return summary;
      }
    }
    
    // Default fallback
    return 'System improvement needed based on requirements analysis';
  }
  
  /**
   * Generate problem description
   */
  private generateProblemDescription(problemIntents: ParsedIntent[], parseResult: NLParseResult): string {
    const descriptions: string[] = [];
    
    // Add problem intents
    problemIntents.forEach(intent => {
      if (intent.confidence > this.options.confidenceThreshold) {
        descriptions.push(intent.text);
      }
    });
    
    // Add negative sentiment sentences
    parseResult.intents
      .filter(i => i.sentiment === 'negative')
      .forEach(i => {
        if (!descriptions.includes(i.text)) {
          descriptions.push(i.text);
        }
      });
    
    // Combine and limit length
    let description = descriptions.join(' ');
    if (description.length < 20) {
      description = parseResult.summary || 'Detailed analysis shows areas for improvement in the system.';
    }
    
    if (description.length > 2000) {
      description = description.substring(0, 1997) + '...';
    }
    
    return description;
  }
  
  /**
   * Generate solution summary
   */
  private generateSolutionSummary(solutionIntents: ParsedIntent[], parseResult: NLParseResult): string {
    if (solutionIntents.length > 0) {
      const bestIntent = solutionIntents.sort((a, b) => b.confidence - a.confidence)[0];
      const summary = bestIntent.text;
      
      if (summary.length > 200) {
        return summary.substring(0, 197) + '...';
      }
      return summary;
    }
    
    // Generate based on technical terms
    const techs = parseResult.technicalTerms.slice(0, 3).join(', ');
    if (techs) {
      return `Implement solution using ${techs}`;
    }
    
    return 'Implement comprehensive solution to address identified issues';
  }
  
  /**
   * Generate solution approach
   */
  private generateSolutionApproach(solutionIntents: ParsedIntent[], parseResult: NLParseResult): string {
    const approaches: string[] = [];
    
    // Add solution intents
    solutionIntents.forEach(intent => {
      if (intent.confidence > this.options.confidenceThreshold) {
        approaches.push(intent.text);
      }
    });
    
    // Add positive sentiment sentences
    parseResult.intents
      .filter(i => i.sentiment === 'positive')
      .forEach(i => {
        if (!approaches.includes(i.text)) {
          approaches.push(i.text);
        }
      });
    
    // Add requirement implementations
    parseResult.requirements
      .filter(r => r.type === 'functional')
      .forEach(r => {
        approaches.push(`Implement: ${r.text}`);
      });
    
    let approach = approaches.join(' ');
    if (approach.length < 20) {
      approach = `Systematic implementation of improvements including ${parseResult.technicalTerms.join(', ') || 'modern best practices'}`;
    }
    
    if (approach.length > 2000) {
      approach = approach.substring(0, 1997) + '...';
    }
    
    return approach;
  }
  
  /**
   * Generate expected outcome
   */
  private generateExpectedOutcome(solutionIntents: ParsedIntent[], parseResult: NLParseResult): string {
    // Look for metrics improvements
    if (parseResult.metrics.length > 0) {
      const improvements = parseResult.metrics.map(m => {
        if (m.comparison === 'increase') {
          return `${m.name} increased to ${m.target}${m.unit || ''}`;
        } else if (m.comparison === 'decrease') {
          return `${m.name} reduced to ${m.target}${m.unit || ''}`;
        } else {
          return `${m.name} at ${m.target}${m.unit || ''}`;
        }
      });
      
      return `System performance improved with ${improvements.join(', ')}`;
    }
    
    // Look for positive outcomes in intents
    const positiveIntents = parseResult.intents.filter(i => i.sentiment === 'positive');
    if (positiveIntents.length > 0) {
      return positiveIntents[0].text;
    }
    
    // Default based on problem count
    const problemCount = parseResult.intents.filter(i => i.type === 'problem').length;
    return `All ${problemCount || 'identified'} issues resolved and system stability improved`;
  }
  
  /**
   * Extract current state
   */
  private extractCurrentState(parseResult: NLParseResult): string | undefined {
    // Look for sentences describing current situation
    const currentStateKeywords = ['currently', 'now', 'existing', 'present', 'today'];
    const relevantIntents = parseResult.intents.filter(i => 
      currentStateKeywords.some(keyword => i.text.toLowerCase().includes(keyword))
    );
    
    if (relevantIntents.length > 0) {
      return relevantIntents.map(i => i.text).join(' ');
    }
    
    return undefined;
  }
  
  /**
   * Extract impact
   */
  private extractImpact(parseResult: NLParseResult): string | undefined {
    // Look for impact keywords
    const impactKeywords = ['impact', 'affects', 'causes', 'results in', 'leads to'];
    const relevantIntents = parseResult.intents.filter(i => 
      impactKeywords.some(keyword => i.text.toLowerCase().includes(keyword))
    );
    
    if (relevantIntents.length > 0) {
      return relevantIntents.map(i => i.text).join(' ');
    }
    
    // Generate based on problem severity
    if (parseResult.sentiment.label === 'negative') {
      return 'Significant negative impact on system performance and user experience';
    }
    
    return undefined;
  }
  
  /**
   * Extract alternatives
   */
  private extractAlternatives(parseResult: NLParseResult): string[] | undefined {
    const alternatives: string[] = [];
    
    // Look for alternative keywords
    const altKeywords = ['alternatively', 'or', 'another option', 'could also'];
    parseResult.intents.forEach(intent => {
      if (altKeywords.some(keyword => intent.text.toLowerCase().includes(keyword))) {
        alternatives.push(intent.text);
      }
    });
    
    return alternatives.length > 0 ? alternatives : undefined;
  }
  
  /**
   * Generate rationale
   */
  private generateRationale(parseResult: NLParseResult): string | undefined {
    // Look for rationale keywords
    const rationaleKeywords = ['because', 'since', 'as', 'due to', 'reason'];
    const relevantIntents = parseResult.intents.filter(i => 
      rationaleKeywords.some(keyword => i.text.toLowerCase().includes(keyword))
    );
    
    if (relevantIntents.length > 0) {
      return relevantIntents.map(i => i.text).join(' ');
    }
    
    // Generate based on technical choices
    if (parseResult.technicalTerms.length > 0) {
      return `Chosen approach leverages ${parseResult.technicalTerms.slice(0, 3).join(', ')} for optimal results`;
    }
    
    return undefined;
  }
  
  /**
   * Generate scope section
   */
  private generateScope(
    parseResult: NLParseResult,
    hints?: Partial<USAContractScope>
  ): USAContractScope {
    const scope: USAContractScope = {
      included: {},
    };
    
    // Use hints if provided
    if (hints?.included) {
      scope.included = { ...hints.included };
    }
    
    // Extract files
    const files = parseResult.entities
      .filter(e => e.type === 'file')
      .map(e => e.value)
      .filter(f => !f.includes('*')); // Exclude patterns
    
    if (files.length > 0) {
      scope.included.files = [...(scope.included.files || []), ...files];
    }
    
    // Extract directories
    const directories = parseResult.entities
      .filter(e => e.type === 'directory')
      .map(e => e.value.endsWith('/') ? e.value : `${e.value}/`);
    
    if (directories.length > 0) {
      scope.included.directories = [...(scope.included.directories || []), ...directories];
    }
    
    // Extract patterns
    const patterns = this.nlParser.extractFilePatterns(
      parseResult.intents.map(i => i.text).join(' ')
    );
    
    if (patterns.length > 0) {
      scope.included.patterns = [...(scope.included.patterns || []), ...patterns];
    }
    
    // Extract technologies as languages
    const languages = this.mapTechnologiesToLanguages(parseResult.technicalTerms);
    if (languages.length > 0) {
      scope.included.languages = languages;
    }
    
    // Extract extensions from file entities
    const extensions = new Set<string>();
    parseResult.entities
      .filter(e => e.type === 'file')
      .forEach(e => {
        const match = e.value.match(/\.[a-z]+$/i);
        if (match) {
          extensions.add(match[0].toLowerCase());
        }
      });
    
    if (extensions.size > 0) {
      scope.included.extensions = Array.from(extensions);
    }
    
    // Set default scope if empty
    if (Object.keys(scope.included).length === 0) {
      scope.included = {
        directories: ['src/'],
        patterns: ['*.ts', '*.tsx'],
        languages: ['typescript'],
      };
    }
    
    // Add excluded if mentioned
    const excludeKeywords = ['exclude', 'except', 'ignore', 'skip'];
    const hasExclusions = parseResult.intents.some(i => 
      excludeKeywords.some(k => i.text.toLowerCase().includes(k))
    );
    
    if (hasExclusions) {
      scope.excluded = {
        directories: ['node_modules/', 'dist/', 'coverage/'],
        patterns: ['*.test.ts', '*.spec.ts'],
      };
    }
    
    return scope;
  }
  
  /**
   * Map technologies to languages
   */
  private mapTechnologiesToLanguages(technologies: string[]): USAContractScope['included']['languages'] {
    const languageMap: Record<string, string> = {
      'react': 'typescript',
      'vue': 'javascript',
      'angular': 'typescript',
      'node.js': 'javascript',
      'nodejs': 'javascript',
      'typescript': 'typescript',
      'javascript': 'javascript',
      'python': 'python',
      'go': 'go',
      'rust': 'rust',
      'java': 'java',
      'c#': 'csharp',
      'c++': 'cpp',
    };
    
    const languages = new Set<string>();
    technologies.forEach(tech => {
      const lang = languageMap[tech.toLowerCase()];
      if (lang) {
        languages.add(lang);
      }
    });
    
    return Array.from(languages) as USAContractScope['included']['languages'];
  }
  
  /**
   * Generate acceptance criteria
   */
  private generateAcceptanceCriteria(parseResult: NLParseResult): USAContractAcceptanceCriteria[] {
    const criteria: USAContractAcceptanceCriteria[] = [];
    
    // Convert requirements to criteria
    parseResult.requirements
      .filter(r => r.testable)
      .forEach((req, index) => {
        criteria.push({
          id: `requirement-${index + 1}`,
          description: req.text.length > 500 ? req.text.substring(0, 497) + '...' : req.text,
          type: 'automated',
          validation: {
            command: this.generateTestCommand(req),
            expected: req.priority === 'must' ? 'PASS' : undefined,
          },
          required: req.priority === 'must' || req.priority === 'should',
          weight: req.priority === 'must' ? 40 : req.priority === 'should' ? 30 : 20,
        });
      });
    
    // Convert metrics to criteria
    parseResult.metrics.forEach((metric, index) => {
      criteria.push({
        id: `metric-${index + 1}`,
        description: `${metric.name} ${metric.comparison || 'achieves'} ${metric.target}${metric.unit || ''}`,
        type: 'automated',
        validation: {
          command: 'npm run test:metrics',
          expected: metric.target,
          tolerance: typeof metric.target === 'number' ? metric.target * 0.05 : undefined,
        },
        required: true,
        weight: 30,
      });
    });
    
    // Extract additional criteria from text
    const extractedCriteria = this.nlParser.extractAcceptanceCriteria(
      parseResult.intents.map(i => i.text).join(' ')
    );
    
    extractedCriteria.forEach((criterion, index) => {
      if (!criteria.some(c => c.description === criterion)) {
        criteria.push({
          id: `extracted-${index + 1}`,
          description: criterion.length > 500 ? criterion.substring(0, 497) + '...' : criterion,
          type: 'automated',
          validation: {
            command: 'npm test',
          },
          required: criterion.toLowerCase().includes('must'),
        });
      }
    });
    
    // Add default criteria if none found
    if (criteria.length === 0) {
      criteria.push({
        id: 'default-1',
        description: 'All tests must pass',
        type: 'automated',
        validation: {
          command: 'npm test',
          expected: 'PASS',
        },
        required: true,
      });
      
      criteria.push({
        id: 'default-2',
        description: 'Code coverage meets minimum threshold',
        type: 'automated',
        validation: {
          command: 'npm run test:coverage',
          expected: 90,
          tolerance: 5,
        },
        required: true,
      });
    }
    
    return criteria;
  }
  
  /**
   * Generate test command for requirement
   */
  private generateTestCommand(requirement: ExtractedRequirement): string {
    const text = requirement.text.toLowerCase();
    
    if (text.includes('performance')) {
      return 'npm run test:performance';
    } else if (text.includes('security')) {
      return 'npm run test:security';
    } else if (text.includes('integration')) {
      return 'npm run test:integration';
    } else if (text.includes('e2e') || text.includes('end-to-end')) {
      return 'npm run test:e2e';
    } else if (text.includes('unit')) {
      return 'npm run test:unit';
    }
    
    return 'npm test';
  }
  
  /**
   * Generate compliance section
   */
  private generateCompliance(
    parseResult: NLParseResult,
    context?: USAContractGenerationRequest['context'],
    hints?: Partial<USAContractCompliance>
  ): USAContractCompliance | undefined {
    if (!this.options.addDefaultCompliance && !hints) {
      return undefined;
    }
    
    // Start with hints or defaults
    let compliance: USAContractCompliance = hints || {};
    
    if (this.options.addDefaultCompliance) {
      const projectType = context?.projectType || this.options.projectType;
      const defaults = this.defaultCompliance[projectType];
      compliance = { ...defaults, ...compliance };
    }
    
    // Override with templates if provided
    if (this.options.templates.compliance) {
      compliance = { ...compliance, ...this.options.templates.compliance };
    }
    
    // Adjust based on extracted requirements
    parseResult.requirements.forEach(req => {
      const text = req.text.toLowerCase();
      
      // Coverage requirements
      const coverageMatch = text.match(/(\d+)\s*%?\s*(?:code\s+)?coverage/);
      if (coverageMatch && compliance.coverage) {
        const target = parseInt(coverageMatch[1], 10);
        compliance.coverage.statements = target;
        compliance.coverage.branches = Math.max(target - 5, 0);
        compliance.coverage.functions = target;
        compliance.coverage.lines = target;
      }
      
      // Security requirements
      if (text.includes('security') || text.includes('vulnerability')) {
        if (!compliance.security) {
          compliance.security = {};
        }
        compliance.security.auditEnabled = true;
        if (text.includes('critical')) {
          compliance.security.maxCritical = 0;
        }
        if (text.includes('owasp')) {
          compliance.security.owaspEnabled = true;
        }
      }
      
      // Performance requirements
      const latencyMatch = text.match(/(?:latency|response time).*?(\d+)\s*(ms|milliseconds?|seconds?)/);
      if (latencyMatch && compliance.performance) {
        let latency = parseInt(latencyMatch[1], 10);
        if (latencyMatch[2].startsWith('s')) {
          latency *= 1000; // Convert seconds to ms
        }
        compliance.performance.maxLatency = latency;
      }
    });
    
    return Object.keys(compliance).length > 0 ? compliance : undefined;
  }
  
  /**
   * Generate execution section
   */
  private generateExecution(parseResult: NLParseResult): USAContractExecution | undefined {
    if (!this.options.addDefaultExecution && !this.options.templates.execution) {
      return undefined;
    }
    
    let execution: USAContractExecution = this.options.addDefaultExecution 
      ? { ...this.defaultExecution }
      : {};
    
    // Override with templates
    if (this.options.templates.execution) {
      execution = { ...execution, ...this.options.templates.execution };
    }
    
    // Adjust based on technologies mentioned
    const techs = parseResult.technicalTerms.map(t => t.toLowerCase());
    
    if (techs.includes('node.js') || techs.includes('nodejs')) {
      if (!execution.environment) {
        execution.environment = {};
      }
      execution.environment.nodeVersion = '>=18.0.0';
    }
    
    if (techs.includes('docker') || techs.includes('kubernetes')) {
      if (!execution.environment) {
        execution.environment = {};
      }
      execution.environment.variables = {
        ...execution.environment.variables,
        DOCKER_ENV: 'true',
      };
    }
    
    // Adjust timeouts based on project size hints
    const hasLargeScope = parseResult.entities.filter(e => e.type === 'file').length > 20 ||
                          parseResult.entities.filter(e => e.type === 'directory').length > 5;
    
    if (hasLargeScope && execution.timeout) {
      execution.timeout.total = (execution.timeout.total || 600) * 1.5;
      execution.timeout.build = (execution.timeout.build || 300) * 1.5;
    }
    
    return Object.keys(execution).length > 0 ? execution : undefined;
  }
  
  /**
   * Calculate confidence scores
   */
  private calculateConfidence(
    parseResult: NLParseResult,
    intent: USAContractIntent,
    scope: USAContractScope,
    criteria: USAContractAcceptanceCriteria[]
  ): GenerationResult['confidence'] {
    // Intent confidence
    const problemIntents = parseResult.intents.filter(i => i.type === 'problem');
    const solutionIntents = parseResult.intents.filter(i => i.type === 'solution');
    const intentConfidence = (
      (problemIntents.length > 0 ? 0.5 : 0) +
      (solutionIntents.length > 0 ? 0.5 : 0) +
      (parseResult.metrics.length > 0 ? 0.2 : 0)
    ) / 1.2;
    
    // Scope confidence
    const hasFiles = scope.included.files && scope.included.files.length > 0;
    const hasDirectories = scope.included.directories && scope.included.directories.length > 0;
    const hasPatterns = scope.included.patterns && scope.included.patterns.length > 0;
    const scopeConfidence = (
      (hasFiles ? 0.4 : 0) +
      (hasDirectories ? 0.3 : 0) +
      (hasPatterns ? 0.3 : 0)
    );
    
    // Criteria confidence
    const testableRequirements = parseResult.requirements.filter(r => r.testable);
    const criteriaConfidence = Math.min(
      (criteria.length * 0.2) + (testableRequirements.length * 0.3),
      1.0
    );
    
    // Overall confidence
    const overallConfidence = (intentConfidence + scopeConfidence + criteriaConfidence) / 3;
    
    return {
      overall: Math.round(overallConfidence * 100) / 100,
      intent: Math.round(intentConfidence * 100) / 100,
      scope: Math.round(scopeConfidence * 100) / 100,
      criteria: Math.round(criteriaConfidence * 100) / 100,
    };
  }
  
  /**
   * Generate warnings
   */
  private generateWarnings(
    parseResult: NLParseResult,
    confidence: GenerationResult['confidence']
  ): string[] {
    const warnings: string[] = [];
    
    if (confidence.intent < 0.5) {
      warnings.push('Low confidence in problem/solution extraction. Consider providing more detail.');
    }
    
    if (confidence.scope < 0.3) {
      warnings.push('Scope boundaries are unclear. Specify files and directories explicitly.');
    }
    
    if (confidence.criteria < 0.4) {
      warnings.push('Few testable requirements found. Add specific acceptance criteria.');
    }
    
    if (parseResult.intents.length === 0) {
      warnings.push('No clear intents detected. Describe the problem and solution more explicitly.');
    }
    
    if (parseResult.metrics.length === 0) {
      warnings.push('No metrics found. Consider adding measurable success criteria.');
    }
    
    if (parseResult.sentiment.label === 'negative' && parseResult.sentiment.score < -0.5) {
      warnings.push('Highly negative sentiment detected. Ensure solution addresses all concerns.');
    }
    
    return warnings;
  }
  
  /**
   * Generate suggestions
   */
  private generateSuggestions(
    parseResult: NLParseResult,
    confidence: GenerationResult['confidence']
  ): string[] {
    const suggestions: string[] = [];
    
    if (parseResult.intents.filter(i => i.type === 'problem').length === 0) {
      suggestions.push('Add a clear problem statement starting with "The problem is..." or "The issue is..."');
    }
    
    if (parseResult.intents.filter(i => i.type === 'solution').length === 0) {
      suggestions.push('Add a solution description starting with "To solve this..." or "The solution is..."');
    }
    
    if (parseResult.metrics.length === 0) {
      suggestions.push('Include metrics like "improve performance by 50%" or "reduce latency to 100ms"');
    }
    
    if (parseResult.entities.filter(e => e.type === 'file' || e.type === 'directory').length === 0) {
      suggestions.push('Specify files or directories to include, e.g., "include all files in src/"');
    }
    
    if (parseResult.requirements.filter(r => r.testable).length < 3) {
      suggestions.push('Add more specific requirements using "must", "should", or "shall"');
    }
    
    if (!parseResult.dates || parseResult.dates.length === 0) {
      suggestions.push('Consider adding timeline or deadline information');
    }
    
    return suggestions;
  }
  
  /**
   * Get domain vocabulary
   */
  private getDomainVocabulary(): string[] {
    const vocab = [
      'contract', 'validation', 'compliance', 'acceptance criteria',
      'scope', 'intent', 'metadata', 'execution', 'rollback',
      'coverage', 'security', 'performance', 'latency', 'throughput',
      'test', 'unit test', 'integration test', 'e2e test',
      'typescript', 'javascript', 'api', 'service', 'component',
      'requirement', 'specification', 'implementation', 'deployment',
    ];
    
    if (this.options.framework) {
      vocab.push(this.options.framework.toLowerCase());
    }
    
    return vocab;
  }
  
  /**
   * Refine generated contract with additional context
   */
  public refine(
    contract: USAContract,
    additionalContext: string
  ): USAContract {
    // Parse additional context
    const parseResult = this.nlParser.parse(additionalContext);
    
    // Update intent if new information found
    const newProblemIntents = parseResult.intents.filter(i => i.type === 'problem');
    if (newProblemIntents.length > 0 && newProblemIntents[0].confidence > 0.7) {
      contract.intent.problem.description += ' ' + newProblemIntents[0].text;
    }
    
    const newSolutionIntents = parseResult.intents.filter(i => i.type === 'solution');
    if (newSolutionIntents.length > 0 && newSolutionIntents[0].confidence > 0.7) {
      contract.intent.solution.approach += ' ' + newSolutionIntents[0].text;
    }
    
    // Add new metrics
    if (parseResult.metrics.length > 0) {
      if (!contract.intent.metrics) {
        contract.intent.metrics = [];
      }
      parseResult.metrics.forEach(m => {
        if (!contract.intent.metrics!.some(em => em.name === m.name)) {
          contract.intent.metrics!.push({
            name: m.name,
            current: m.current,
            target: m.target || 'Improved',
            unit: m.unit,
            measurement: `Monitor ${m.name.toLowerCase()}`,
          });
        }
      });
    }
    
    // Add new entities to scope
    const newFiles = parseResult.entities.filter(e => e.type === 'file').map(e => e.value);
    if (newFiles.length > 0) {
      if (!contract.scope.included.files) {
        contract.scope.included.files = [];
      }
      newFiles.forEach(f => {
        if (!contract.scope.included.files!.includes(f)) {
          contract.scope.included.files!.push(f);
        }
      });
    }
    
    // Recalculate hash
    contract.metadata.contentHash = calculateContractHash(contract);
    
    return contract;
  }
}
