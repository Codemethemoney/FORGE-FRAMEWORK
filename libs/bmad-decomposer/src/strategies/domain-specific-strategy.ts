/**
 * Domain-Specific Decomposition Strategy
 * @module bmad-decomposer/strategies/domain-specific
 * @description Uses domain patterns for specialized decomposition
 */

import { v4 as uuidv4 } from 'uuid';
import {
  BMadTask,
  ComplexityLevel,
  TaskType,
  TaskStatus
} from '@forge/bmad-core';
import { DecompositionStrategy, DomainPattern } from '../types/decomposition.types';

/**
 * Domain-specific decomposition strategy implementation
 */
export class DomainSpecificDecompositionStrategy implements DecompositionStrategy {
  name = 'domain-specific';
  maxDepth = 4;
  private domainPatterns: Map<string, DomainPattern[]> = new Map();

  constructor() {
    this.registerDefaultPatterns();
  }

  /**
   * Check if task matches any domain pattern
   */
  canDecompose(task: BMadTask): boolean {
    const domain = this.identifyDomain(task);
    return domain !== null &&
           task.type !== TaskType.ATOMIC &&
           task.level < this.maxDepth;
  }

  /**
   * Decompose task using domain patterns
   */
  async decompose(task: BMadTask): Promise<BMadTask[]> {
    const domain = this.identifyDomain(task);
    
    if (!domain) {
      return [this.markAsAtomic(task)];
    }

    const pattern = this.selectBestPattern(task, domain);
    
    if (!pattern) {
      return [this.markAsAtomic(task)];
    }

    return pattern.decompose(task);
  }

  /**
   * Estimate complexity based on domain
   */
  estimateComplexity(task: BMadTask): ComplexityLevel {
    const domain = this.identifyDomain(task);
    
    if (!domain) {
      return ComplexityLevel.MODERATE;
    }

    // Domain-specific complexity estimation
    const domainComplexity: Record<string, ComplexityLevel> = {
      'web-app': ComplexityLevel.MODERATE,
      'api-service': ComplexityLevel.MODERATE,
      'data-pipeline': ComplexityLevel.COMPLEX,
      'ml-model': ComplexityLevel.VERY_COMPLEX,
      'mobile-app': ComplexityLevel.COMPLEX,
      'microservice': ComplexityLevel.MODERATE,
      'blockchain': ComplexityLevel.VERY_COMPLEX,
      'iot-system': ComplexityLevel.COMPLEX,
      'game-engine': ComplexityLevel.VERY_COMPLEX,
      'devops': ComplexityLevel.MODERATE
    };

    return domainComplexity[domain] || ComplexityLevel.MODERATE;
  }

  /**
   * Register default domain patterns
   */
  private registerDefaultPatterns(): void {
    // Web Application patterns
    this.registerPattern('web-app', {
      id: 'mvc-pattern',
      domain: 'web-app',
      pattern: 'Model-View-Controller',
      applicability: (task) => this.containsKeywords(task, ['web', 'app', 'frontend', 'ui']),
      decompose: (task) => this.decomposeWebApp(task),
      confidence: 0.85
    });

    // API Service patterns
    this.registerPattern('api-service', {
      id: 'rest-api-pattern',
      domain: 'api-service',
      pattern: 'RESTful API',
      applicability: (task) => this.containsKeywords(task, ['api', 'rest', 'endpoint', 'service']),
      decompose: (task) => this.decomposeAPIService(task),
      confidence: 0.85
    });

    // Data Pipeline patterns
    this.registerPattern('data-pipeline', {
      id: 'etl-pattern',
      domain: 'data-pipeline',
      pattern: 'Extract-Transform-Load',
      applicability: (task) => this.containsKeywords(task, ['data', 'pipeline', 'etl', 'batch']),
      decompose: (task) => this.decomposeDataPipeline(task),
      confidence: 0.9
    });

    // Machine Learning patterns
    this.registerPattern('ml-model', {
      id: 'ml-pipeline-pattern',
      domain: 'ml-model',
      pattern: 'ML Pipeline',
      applicability: (task) => this.containsKeywords(task, ['machine learning', 'ml', 'model', 'training']),
      decompose: (task) => this.decomposeMLModel(task),
      confidence: 0.8
    });

    // Mobile App patterns
    this.registerPattern('mobile-app', {
      id: 'mobile-mvvm-pattern',
      domain: 'mobile-app',
      pattern: 'Model-View-ViewModel',
      applicability: (task) => this.containsKeywords(task, ['mobile', 'ios', 'android', 'app']),
      decompose: (task) => this.decomposeMobileApp(task),
      confidence: 0.85
    });

    // Microservice patterns
    this.registerPattern('microservice', {
      id: 'microservice-pattern',
      domain: 'microservice',
      pattern: 'Microservice Architecture',
      applicability: (task) => this.containsKeywords(task, ['microservice', 'service', 'distributed']),
      decompose: (task) => this.decomposeMicroservice(task),
      confidence: 0.85
    });

    // Blockchain patterns
    this.registerPattern('blockchain', {
      id: 'blockchain-pattern',
      domain: 'blockchain',
      pattern: 'Smart Contract',
      applicability: (task) => this.containsKeywords(task, ['blockchain', 'smart contract', 'dapp', 'web3']),
      decompose: (task) => this.decomposeBlockchain(task),
      confidence: 0.75
    });

    // IoT patterns
    this.registerPattern('iot-system', {
      id: 'iot-pattern',
      domain: 'iot-system',
      pattern: 'Edge-Cloud Architecture',
      applicability: (task) => this.containsKeywords(task, ['iot', 'sensor', 'edge', 'device']),
      decompose: (task) => this.decomposeIoTSystem(task),
      confidence: 0.8
    });

    // Game Engine patterns
    this.registerPattern('game-engine', {
      id: 'game-pattern',
      domain: 'game-engine',
      pattern: 'Entity-Component-System',
      applicability: (task) => this.containsKeywords(task, ['game', 'engine', 'graphics', '3d']),
      decompose: (task) => this.decomposeGameEngine(task),
      confidence: 0.75
    });

    // DevOps patterns
    this.registerPattern('devops', {
      id: 'cicd-pattern',
      domain: 'devops',
      pattern: 'CI/CD Pipeline',
      applicability: (task) => this.containsKeywords(task, ['devops', 'ci', 'cd', 'deployment', 'infrastructure']),
      decompose: (task) => this.decomposeDevOps(task),
      confidence: 0.9
    });
  }

  /**
   * Register a domain pattern
   */
  private registerPattern(domain: string, pattern: DomainPattern): void {
    if (!this.domainPatterns.has(domain)) {
      this.domainPatterns.set(domain, []);
    }
    this.domainPatterns.get(domain)!.push(pattern);
  }

  /**
   * Identify domain from task
   */
  private identifyDomain(task: BMadTask): string | null {
    for (const [domain, patterns] of this.domainPatterns) {
      for (const pattern of patterns) {
        if (pattern.applicability(task)) {
          return domain;
        }
      }
    }
    return null;
  }

  /**
   * Select best pattern for task
   */
  private selectBestPattern(task: BMadTask, domain: string): DomainPattern | null {
    const patterns = this.domainPatterns.get(domain);
    
    if (!patterns || patterns.length === 0) {
      return null;
    }

    // Return pattern with highest confidence that applies
    return patterns
      .filter(p => p.applicability(task))
      .sort((a, b) => b.confidence - a.confidence)[0] || null;
  }

  /**
   * Check if task contains keywords
   */
  private containsKeywords(task: BMadTask, keywords: string[]): boolean {
    const text = `${task.name} ${task.description}`.toLowerCase();
    return keywords.some(kw => text.includes(kw.toLowerCase()));
  }

  /**
   * Decompose Web Application
   */
  private decomposeWebApp(task: BMadTask): BMadTask[] {
    const components = [
      { name: 'Frontend UI', type: 'ui', time: 0.3 },
      { name: 'Backend API', type: 'api', time: 0.25 },
      { name: 'Database Layer', type: 'database', time: 0.15 },
      { name: 'Authentication', type: 'auth', time: 0.1 },
      { name: 'State Management', type: 'state', time: 0.1 },
      { name: 'Deployment', type: 'deployment', time: 0.1 }
    ];

    return this.createDomainSubtasks(task, components, 'web-app');
  }

  /**
   * Decompose API Service
   */
  private decomposeAPIService(task: BMadTask): BMadTask[] {
    const components = [
      { name: 'API Gateway', type: 'gateway', time: 0.15 },
      { name: 'Business Logic', type: 'logic', time: 0.3 },
      { name: 'Data Access Layer', type: 'dal', time: 0.2 },
      { name: 'Authentication/Authorization', type: 'auth', time: 0.15 },
      { name: 'Rate Limiting', type: 'rate-limit', time: 0.1 },
      { name: 'API Documentation', type: 'docs', time: 0.1 }
    ];

    return this.createDomainSubtasks(task, components, 'api-service');
  }

  /**
   * Decompose Data Pipeline
   */
  private decomposeDataPipeline(task: BMadTask): BMadTask[] {
    const components = [
      { name: 'Data Ingestion', type: 'ingestion', time: 0.2 },
      { name: 'Data Validation', type: 'validation', time: 0.15 },
      { name: 'Data Transformation', type: 'transformation', time: 0.3 },
      { name: 'Data Enrichment', type: 'enrichment', time: 0.15 },
      { name: 'Data Storage', type: 'storage', time: 0.1 },
      { name: 'Monitoring & Alerting', type: 'monitoring', time: 0.1 }
    ];

    return this.createDomainSubtasks(task, components, 'data-pipeline');
  }

  /**
   * Decompose ML Model
   */
  private decomposeMLModel(task: BMadTask): BMadTask[] {
    const components = [
      { name: 'Data Preparation', type: 'data-prep', time: 0.25 },
      { name: 'Feature Engineering', type: 'features', time: 0.2 },
      { name: 'Model Training', type: 'training', time: 0.25 },
      { name: 'Model Evaluation', type: 'evaluation', time: 0.1 },
      { name: 'Hyperparameter Tuning', type: 'tuning', time: 0.1 },
      { name: 'Model Deployment', type: 'deployment', time: 0.1 }
    ];

    return this.createDomainSubtasks(task, components, 'ml-model');
  }

  /**
   * Decompose Mobile App
   */
  private decomposeMobileApp(task: BMadTask): BMadTask[] {
    const components = [
      { name: 'UI/UX Design', type: 'design', time: 0.2 },
      { name: 'Core Features', type: 'features', time: 0.3 },
      { name: 'Native Integration', type: 'native', time: 0.15 },
      { name: 'Offline Support', type: 'offline', time: 0.1 },
      { name: 'Push Notifications', type: 'notifications', time: 0.1 },
      { name: 'App Store Deployment', type: 'deployment', time: 0.15 }
    ];

    return this.createDomainSubtasks(task, components, 'mobile-app');
  }

  /**
   * Decompose Microservice
   */
  private decomposeMicroservice(task: BMadTask): BMadTask[] {
    const components = [
      { name: 'Service Logic', type: 'logic', time: 0.25 },
      { name: 'Database Schema', type: 'database', time: 0.15 },
      { name: 'API Contracts', type: 'contracts', time: 0.15 },
      { name: 'Service Discovery', type: 'discovery', time: 0.1 },
      { name: 'Circuit Breakers', type: 'resilience', time: 0.1 },
      { name: 'Container Deployment', type: 'deployment', time: 0.15 },
      { name: 'Observability', type: 'observability', time: 0.1 }
    ];

    return this.createDomainSubtasks(task, components, 'microservice');
  }

  /**
   * Decompose Blockchain
   */
  private decomposeBlockchain(task: BMadTask): BMadTask[] {
    const components = [
      { name: 'Smart Contract Logic', type: 'contract', time: 0.3 },
      { name: 'Security Audit', type: 'security', time: 0.2 },
      { name: 'Gas Optimization', type: 'optimization', time: 0.15 },
      { name: 'Frontend DApp', type: 'dapp', time: 0.15 },
      { name: 'Wallet Integration', type: 'wallet', time: 0.1 },
      { name: 'Deployment & Verification', type: 'deployment', time: 0.1 }
    ];

    return this.createDomainSubtasks(task, components, 'blockchain');
  }

  /**
   * Decompose IoT System
   */
  private decomposeIoTSystem(task: BMadTask): BMadTask[] {
    const components = [
      { name: 'Device Firmware', type: 'firmware', time: 0.25 },
      { name: 'Edge Computing', type: 'edge', time: 0.2 },
      { name: 'Data Collection', type: 'collection', time: 0.15 },
      { name: 'Cloud Integration', type: 'cloud', time: 0.15 },
      { name: 'Device Management', type: 'management', time: 0.15 },
      { name: 'Security Layer', type: 'security', time: 0.1 }
    ];

    return this.createDomainSubtasks(task, components, 'iot-system');
  }

  /**
   * Decompose Game Engine
   */
  private decomposeGameEngine(task: BMadTask): BMadTask[] {
    const components = [
      { name: 'Rendering System', type: 'rendering', time: 0.25 },
      { name: 'Physics Engine', type: 'physics', time: 0.2 },
      { name: 'Game Logic', type: 'logic', time: 0.2 },
      { name: 'Audio System', type: 'audio', time: 0.1 },
      { name: 'Input Handling', type: 'input', time: 0.1 },
      { name: 'Asset Pipeline', type: 'assets', time: 0.15 }
    ];

    return this.createDomainSubtasks(task, components, 'game-engine');
  }

  /**
   * Decompose DevOps
   */
  private decomposeDevOps(task: BMadTask): BMadTask[] {
    const components = [
      { name: 'Source Control Setup', type: 'scm', time: 0.1 },
      { name: 'Build Pipeline', type: 'build', time: 0.2 },
      { name: 'Testing Automation', type: 'testing', time: 0.2 },
      { name: 'Deployment Automation', type: 'deployment', time: 0.2 },
      { name: 'Infrastructure as Code', type: 'iac', time: 0.15 },
      { name: 'Monitoring & Logging', type: 'monitoring', time: 0.15 }
    ];

    return this.createDomainSubtasks(task, components, 'devops');
  }

  /**
   * Create domain-specific subtasks
   */
  private createDomainSubtasks(
    parent: BMadTask,
    components: Array<{ name: string; type: string; time: number }>,
    domain: string
  ): BMadTask[] {
    const subtasks: BMadTask[] = [];
    let previousId: string | undefined;

    for (const component of components) {
      const subtaskId = uuidv4();
      
      const subtask: BMadTask = {
        id: subtaskId,
        parentId: parent.id,
        level: parent.level + 1,
        type: previousId ? TaskType.SEQUENTIAL : TaskType.PARALLEL,
        name: `${component.name} - ${parent.name}`,
        description: `Implement ${component.name} for ${parent.name}`,
        complexity: this.estimateComponentComplexity(component.time),
        dependencies: previousId ? [previousId] : [],
        children: [],
        metadata: {
          ...parent.metadata,
          estimatedDuration: Math.floor(parent.metadata.estimatedDuration * component.time),
          tags: [
            ...parent.metadata.tags,
            'domain-specific',
            domain,
            component.type
          ]
        },
        status: TaskStatus.PENDING,
        confidence: 0.85 * parent.confidence
      };

      subtasks.push(subtask);
      
      // Some components can be parallel
      if (!['deployment', 'testing'].includes(component.type)) {
        previousId = undefined;
      } else {
        previousId = subtaskId;
      }
    }

    return subtasks;
  }

  /**
   * Estimate component complexity
   */
  private estimateComponentComplexity(timeRatio: number): ComplexityLevel {
    if (timeRatio < 0.1) return ComplexityLevel.TRIVIAL;
    if (timeRatio < 0.15) return ComplexityLevel.SIMPLE;
    if (timeRatio < 0.25) return ComplexityLevel.MODERATE;
    if (timeRatio < 0.35) return ComplexityLevel.COMPLEX;
    return ComplexityLevel.VERY_COMPLEX;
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
