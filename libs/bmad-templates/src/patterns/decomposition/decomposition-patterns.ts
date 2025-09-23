/**
 * @fileoverview Decomposition Patterns for B-MAD Templates
 * @module @forge/bmad-templates/patterns/decomposition
 */

import type { BMadTask, TaskType, ComplexityLevel } from '../../types';

/**
 * Decomposition pattern interface
 */
export interface DecompositionPattern {
  id: string;
  name: string;
  description: string;
  applicability: (task: BMadTask) => boolean;
  decompose: (task: BMadTask) => BMadTask[];
  maxDepth?: number;
  minComplexity?: ComplexityLevel;
}

/**
 * Functional decomposition pattern
 * Breaks down tasks by functionality/features
 */
export class FunctionalDecompositionPattern implements DecompositionPattern {
  id = 'functional-decomposition';
  name = 'Functional Decomposition';
  description = 'Break down by features and capabilities';
  
  applicability(task: BMadTask): boolean {
    return task.type === 'composite' && 
           task.metadata?.domain === 'application';
  }
  
  decompose(task: BMadTask): BMadTask[] {
    const subtasks: BMadTask[] = [];
    const functions = this.identifyFunctions(task);
    
    functions.forEach((func, index) => {
      subtasks.push({
        id: `${task.id}-func-${index}`,
        parentId: task.id,
        name: func.name,
        description: func.description,
        type: 'atomic' as TaskType,
        level: task.level + 1,
        complexity: this.assessComplexity(func),
        dependencies: func.dependencies || [],
        metadata: {
          ...task.metadata,
          function: func.type,
          depth: (task.metadata?.depth || 0) + 1
        }
      });
    });
    
    return subtasks;
  }
  
  private identifyFunctions(task: BMadTask): any[] {
    // Extract functions from task description and requirements
    const functions = [];
    
    // Common application functions
    const commonFunctions = [
      { name: 'Authentication', type: 'auth', description: 'User authentication and authorization' },
      { name: 'Data Management', type: 'data', description: 'CRUD operations and data handling' },
      { name: 'Business Logic', type: 'logic', description: 'Core business rules and workflows' },
      { name: 'User Interface', type: 'ui', description: 'User interaction and presentation' },
      { name: 'Integration', type: 'integration', description: 'External service connections' }
    ];
    
    // Filter based on task requirements
    return commonFunctions.filter(func => 
      this.taskRequiresFunction(task, func.type)
    );
  }
  
  private taskRequiresFunction(task: BMadTask, funcType: string): boolean {
    const description = (task.description || '').toLowerCase();
    const requirements = task.metadata?.requirements || {};
    
    const keywords: Record<string, string[]> = {
      auth: ['login', 'authentication', 'user', 'permission', 'security'],
      data: ['database', 'storage', 'crud', 'model', 'schema'],
      logic: ['process', 'workflow', 'rule', 'calculate', 'algorithm'],
      ui: ['interface', 'screen', 'page', 'component', 'display'],
      integration: ['api', 'service', 'external', 'webhook', 'integration']
    };
    
    return keywords[funcType]?.some(keyword => 
      description.includes(keyword) || 
      Object.values(requirements).some(req => 
        req.toString().toLowerCase().includes(keyword)
      )
    ) || false;
  }
  
  private assessComplexity(func: any): ComplexityLevel {
    const complexityMap: Record<string, ComplexityLevel> = {
      auth: 'moderate' as ComplexityLevel,
      data: 'moderate' as ComplexityLevel,
      logic: 'complex' as ComplexityLevel,
      ui: 'simple' as ComplexityLevel,
      integration: 'moderate' as ComplexityLevel
    };
    
    return complexityMap[func.type] || ('simple' as ComplexityLevel);
  }
}

/**
 * Temporal decomposition pattern
 * Breaks down tasks by time phases
 */
export class TemporalDecompositionPattern implements DecompositionPattern {
  id = 'temporal-decomposition';
  name = 'Temporal Decomposition';
  description = 'Break down by time phases and sequences';
  
  applicability(task: BMadTask): boolean {
    return task.metadata?.timeline !== undefined ||
           task.metadata?.phases !== undefined;
  }
  
  decompose(task: BMadTask): BMadTask[] {
    const phases = this.identifyPhases(task);
    const subtasks: BMadTask[] = [];
    
    phases.forEach((phase, index) => {
      const dependencies = index > 0 
        ? [`${task.id}-phase-${index - 1}`]
        : [];
      
      subtasks.push({
        id: `${task.id}-phase-${index}`,
        parentId: task.id,
        name: `${task.name} - ${phase.name}`,
        description: phase.description,
        type: 'composite' as TaskType,
        level: task.level + 1,
        complexity: 'moderate' as ComplexityLevel,
        dependencies,
        metadata: {
          ...task.metadata,
          phase: phase.name,
          duration: phase.duration,
          order: index
        }
      });
    });
    
    return subtasks;
  }
  
  private identifyPhases(task: BMadTask): any[] {
    if (task.metadata?.phases) {
      return task.metadata.phases;
    }
    
    // Default phases for projects
    return [
      { name: 'Planning', duration: '1 week', description: 'Requirements and design' },
      { name: 'Development', duration: '2 weeks', description: 'Implementation' },
      { name: 'Testing', duration: '1 week', description: 'Quality assurance' },
      { name: 'Deployment', duration: '2 days', description: 'Release to production' }
    ];
  }
}

/**
 * Data-driven decomposition pattern
 * Breaks down tasks by data flow and dependencies
 */
export class DataDrivenDecompositionPattern implements DecompositionPattern {
  id = 'data-driven-decomposition';
  name = 'Data-Driven Decomposition';
  description = 'Break down by data flow and transformations';
  
  applicability(task: BMadTask): boolean {
    return task.metadata?.domain === 'data-pipeline' ||
           task.type === 'data-processing';
  }
  
  decompose(task: BMadTask): BMadTask[] {
    const stages = this.identifyDataStages(task);
    const subtasks: BMadTask[] = [];
    
    stages.forEach((stage, index) => {
      const dependencies = index > 0 
        ? [`${task.id}-${stages[index - 1].type}`]
        : [];
      
      subtasks.push({
        id: `${task.id}-${stage.type}`,
        parentId: task.id,
        name: `${stage.name}`,
        description: stage.description,
        type: 'atomic' as TaskType,
        level: task.level + 1,
        complexity: stage.complexity as ComplexityLevel,
        dependencies,
        metadata: {
          ...task.metadata,
          dataStage: stage.type,
          inputFormat: stage.input,
          outputFormat: stage.output
        }
      });
    });
    
    return subtasks;
  }
  
  private identifyDataStages(task: BMadTask): any[] {
    const stages = [];
    
    // Always start with extraction
    stages.push({
      type: 'extract',
      name: 'Data Extraction',
      description: 'Extract data from sources',
      complexity: 'simple',
      input: 'various',
      output: 'raw'
    });
    
    // Add validation if quality is important
    if (task.metadata?.quality) {
      stages.push({
        type: 'validate',
        name: 'Data Validation',
        description: 'Validate and clean data',
        complexity: 'moderate',
        input: 'raw',
        output: 'validated'
      });
    }
    
    // Always have transformation
    stages.push({
      type: 'transform',
      name: 'Data Transformation',
      description: 'Transform and enrich data',
      complexity: 'complex',
      input: 'validated',
      output: 'transformed'
    });
    
    // Always end with loading
    stages.push({
      type: 'load',
      name: 'Data Loading',
      description: 'Load data to destination',
      complexity: 'simple',
      input: 'transformed',
      output: 'loaded'
    });
    
    return stages;
  }
}

/**
 * Domain-specific decomposition pattern
 * Breaks down tasks using domain patterns
 */
export class DomainSpecificDecompositionPattern implements DecompositionPattern {
  id = 'domain-specific-decomposition';
  name = 'Domain-Specific Decomposition';
  description = 'Break down using domain-specific patterns';
  
  private domainPatterns: Map<string, (task: BMadTask) => BMadTask[]>;
  
  constructor() {
    this.domainPatterns = new Map();
    this.registerDomainPatterns();
  }
  
  applicability(task: BMadTask): boolean {
    return task.metadata?.domain !== undefined &&
           this.domainPatterns.has(task.metadata.domain);
  }
  
  decompose(task: BMadTask): BMadTask[] {
    const domain = task.metadata?.domain;
    if (!domain) return [];
    
    const pattern = this.domainPatterns.get(domain);
    return pattern ? pattern(task) : [];
  }
  
  private registerDomainPatterns(): void {
    // E-commerce domain
    this.domainPatterns.set('e-commerce', (task) => [
      this.createSubtask(task, 'Product Catalog', 'Manage products and inventory'),
      this.createSubtask(task, 'Shopping Cart', 'Cart and checkout functionality'),
      this.createSubtask(task, 'Payment Processing', 'Handle payments securely'),
      this.createSubtask(task, 'Order Management', 'Track and fulfill orders'),
      this.createSubtask(task, 'Customer Support', 'Handle customer inquiries')
    ]);
    
    // Healthcare domain
    this.domainPatterns.set('healthcare', (task) => [
      this.createSubtask(task, 'Patient Records', 'Manage patient information'),
      this.createSubtask(task, 'Appointments', 'Schedule and manage appointments'),
      this.createSubtask(task, 'Clinical Data', 'Handle medical data and reports'),
      this.createSubtask(task, 'Compliance', 'Ensure HIPAA compliance'),
      this.createSubtask(task, 'Billing', 'Insurance and payment processing')
    ]);
    
    // Finance domain
    this.domainPatterns.set('finance', (task) => [
      this.createSubtask(task, 'Account Management', 'User accounts and profiles'),
      this.createSubtask(task, 'Transaction Processing', 'Handle financial transactions'),
      this.createSubtask(task, 'Risk Assessment', 'Evaluate and manage risk'),
      this.createSubtask(task, 'Compliance', 'Regulatory compliance and reporting'),
      this.createSubtask(task, 'Analytics', 'Financial analytics and insights')
    ]);
  }
  
  private createSubtask(parent: BMadTask, name: string, description: string): BMadTask {
    return {
      id: `${parent.id}-${name.toLowerCase().replace(/\s+/g, '-')}`,
      parentId: parent.id,
      name,
      description,
      type: 'composite' as TaskType,
      level: parent.level + 1,
      complexity: 'moderate' as ComplexityLevel,
      dependencies: [],
      metadata: {
        ...parent.metadata,
        component: name
      }
    };
  }
}

/**
 * Risk-based decomposition pattern
 * Isolates high-risk components
 */
export class RiskBasedDecompositionPattern implements DecompositionPattern {
  id = 'risk-based-decomposition';
  name = 'Risk-Based Decomposition';
  description = 'Isolate and prioritize high-risk components';
  
  applicability(task: BMadTask): boolean {
    return task.metadata?.risks !== undefined ||
           task.complexity === 'complex' ||
           task.metadata?.critical === true;
  }
  
  decompose(task: BMadTask): BMadTask[] {
    const riskAreas = this.identifyRiskAreas(task);
    const subtasks: BMadTask[] = [];
    
    // Create isolated tasks for high-risk areas
    riskAreas.forEach((risk, index) => {
      if (risk.level === 'high' || risk.level === 'critical') {
        subtasks.push({
          id: `${task.id}-risk-${index}`,
          parentId: task.id,
          name: `Handle ${risk.area}`,
          description: `Isolated handling of ${risk.description}`,
          type: 'atomic' as TaskType,
          level: task.level + 1,
          complexity: 'complex' as ComplexityLevel,
          dependencies: [], // Minimal dependencies for isolation
          metadata: {
            ...task.metadata,
            riskLevel: risk.level,
            riskArea: risk.area,
            mitigation: risk.mitigation,
            isolated: true
          }
        });
      }
    });
    
    // Add normal tasks for low-risk areas
    riskAreas.forEach((risk, index) => {
      if (risk.level === 'low' || risk.level === 'medium') {
        subtasks.push({
          id: `${task.id}-normal-${index}`,
          parentId: task.id,
          name: `Implement ${risk.area}`,
          description: risk.description,
          type: 'atomic' as TaskType,
          level: task.level + 1,
          complexity: 'simple' as ComplexityLevel,
          dependencies: [],
          metadata: {
            ...task.metadata,
            riskLevel: risk.level,
            riskArea: risk.area
          }
        });
      }
    });
    
    return subtasks;
  }
  
  private identifyRiskAreas(task: BMadTask): any[] {
    if (task.metadata?.risks) {
      return task.metadata.risks;
    }
    
    // Identify common risk areas
    const riskAreas = [];
    
    // Security risks
    if (this.hasSecurityConcerns(task)) {
      riskAreas.push({
        area: 'Security',
        level: 'high',
        description: 'Security-critical functionality',
        mitigation: 'Implement with security best practices'
      });
    }
    
    // Performance risks
    if (this.hasPerformanceConcerns(task)) {
      riskAreas.push({
        area: 'Performance',
        level: 'medium',
        description: 'Performance-critical operations',
        mitigation: 'Optimize and benchmark'
      });
    }
    
    // Integration risks
    if (this.hasIntegrationConcerns(task)) {
      riskAreas.push({
        area: 'Integration',
        level: 'medium',
        description: 'External service dependencies',
        mitigation: 'Implement fallbacks and error handling'
      });
    }
    
    // Data risks
    if (this.hasDataConcerns(task)) {
      riskAreas.push({
        area: 'Data',
        level: 'high',
        description: 'Data integrity and consistency',
        mitigation: 'Implement transactions and validation'
      });
    }
    
    return riskAreas;
  }
  
  private hasSecurityConcerns(task: BMadTask): boolean {
    const keywords = ['auth', 'security', 'password', 'token', 'encrypt'];
    return this.hasKeywords(task, keywords);
  }
  
  private hasPerformanceConcerns(task: BMadTask): boolean {
    const keywords = ['performance', 'scale', 'optimize', 'cache', 'load'];
    return this.hasKeywords(task, keywords);
  }
  
  private hasIntegrationConcerns(task: BMadTask): boolean {
    const keywords = ['api', 'integration', 'external', 'third-party', 'service'];
    return this.hasKeywords(task, keywords);
  }
  
  private hasDataConcerns(task: BMadTask): boolean {
    const keywords = ['database', 'transaction', 'consistency', 'migration', 'backup'];
    return this.hasKeywords(task, keywords);
  }
  
  private hasKeywords(task: BMadTask, keywords: string[]): boolean {
    const text = `${task.name} ${task.description}`.toLowerCase();
    return keywords.some(keyword => text.includes(keyword));
  }
}

/**
 * Pattern registry
 */
export class DecompositionPatternRegistry {
  private patterns: Map<string, DecompositionPattern> = new Map();
  
  constructor() {
    this.registerDefaultPatterns();
  }
  
  private registerDefaultPatterns(): void {
    this.register(new FunctionalDecompositionPattern());
    this.register(new TemporalDecompositionPattern());
    this.register(new DataDrivenDecompositionPattern());
    this.register(new DomainSpecificDecompositionPattern());
    this.register(new RiskBasedDecompositionPattern());
  }
  
  register(pattern: DecompositionPattern): void {
    this.patterns.set(pattern.id, pattern);
  }
  
  get(id: string): DecompositionPattern | undefined {
    return this.patterns.get(id);
  }
  
  findApplicable(task: BMadTask): DecompositionPattern[] {
    return Array.from(this.patterns.values())
      .filter(pattern => pattern.applicability(task));
  }
  
  getAll(): DecompositionPattern[] {
    return Array.from(this.patterns.values());
  }
}

// Export patterns and registry
export {
  FunctionalDecompositionPattern,
  TemporalDecompositionPattern,
  DataDrivenDecompositionPattern,
  DomainSpecificDecompositionPattern,
  RiskBasedDecompositionPattern,
  DecompositionPatternRegistry
};
