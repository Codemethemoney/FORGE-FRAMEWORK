/**
 * Risk-Based Decomposition Strategy
 * @module bmad-decomposer/strategies/risk-based
 * @description Isolates high-risk components for focused attention
 */

import { v4 as uuidv4 } from 'uuid';
import {
  BMadTask,
  ComplexityLevel,
  TaskType,
  TaskStatus
} from '@forge/bmad-core';
import { DecompositionStrategy, RiskFactor } from '../types/decomposition.types';

/**
 * Risk-based decomposition strategy implementation
 */
export class RiskBasedDecompositionStrategy implements DecompositionStrategy {
  name = 'risk-based';
  maxDepth = 4;
  private riskThreshold = 5; // Risk score threshold (0-10)

  /**
   * Check if task should be decomposed based on risk
   */
  canDecompose(task: BMadTask): boolean {
    const riskScore = this.calculateRiskScore(task);
    return riskScore > this.riskThreshold &&
           task.type !== TaskType.ATOMIC &&
           task.level < this.maxDepth;
  }

  /**
   * Decompose task based on risk analysis
   */
  async decompose(task: BMadTask): Promise<BMadTask[]> {
    const riskFactors = this.identifyRiskFactors(task);
    
    if (riskFactors.length === 0) {
      return [this.markAsAtomic(task)];
    }

    return this.createRiskIsolatedSubtasks(task, riskFactors);
  }

  /**
   * Estimate task complexity based on risk
   */
  estimateComplexity(task: BMadTask): ComplexityLevel {
    const riskScore = this.calculateRiskScore(task);
    
    if (riskScore < 2) return ComplexityLevel.TRIVIAL;
    if (riskScore < 4) return ComplexityLevel.SIMPLE;
    if (riskScore < 6) return ComplexityLevel.MODERATE;
    if (riskScore < 8) return ComplexityLevel.COMPLEX;
    return ComplexityLevel.VERY_COMPLEX;
  }

  /**
   * Identify risk factors in task
   */
  private identifyRiskFactors(task: BMadTask): RiskFactor[] {
    const riskFactors: RiskFactor[] = [];
    const description = task.description.toLowerCase();

    // Technical risks
    riskFactors.push(...this.identifyTechnicalRisks(task));
    
    // Security risks
    riskFactors.push(...this.identifySecurityRisks(task));
    
    // Performance risks
    riskFactors.push(...this.identifyPerformanceRisks(task));
    
    // Business risks
    riskFactors.push(...this.identifyBusinessRisks(task));

    // Filter significant risks
    return riskFactors.filter(risk => 
      (risk.probability * risk.impact) > 2.5
    );
  }

  /**
   * Identify technical risks
   */
  private identifyTechnicalRisks(task: BMadTask): RiskFactor[] {
    const risks: RiskFactor[] = [];
    const description = task.description.toLowerCase();

    // New technology risk
    if (description.includes('new') || description.includes('experimental') || 
        description.includes('prototype')) {
      risks.push({
        id: `tech-new-${uuidv4().substring(0, 8)}`,
        type: 'technical',
        description: 'New or experimental technology implementation',
        probability: 0.7,
        impact: 0.8,
        mitigation: 'Create proof of concept and fallback options'
      });
    }

    // Integration risk
    if (task.dependencies.length > 3 || description.includes('integrate') || 
        description.includes('legacy')) {
      risks.push({
        id: `tech-integration-${uuidv4().substring(0, 8)}`,
        type: 'technical',
        description: 'Complex integration with multiple systems',
        probability: 0.6,
        impact: 0.7,
        mitigation: 'Implement integration tests and adapters'
      });
    }

    // Scalability risk
    if (description.includes('scale') || description.includes('million') || 
        description.includes('concurrent')) {
      risks.push({
        id: `tech-scale-${uuidv4().substring(0, 8)}`,
        type: 'technical',
        description: 'Scalability and performance at high load',
        probability: 0.5,
        impact: 0.9,
        mitigation: 'Implement load testing and horizontal scaling'
      });
    }

    // Migration risk
    if (description.includes('migrate') || description.includes('upgrade') || 
        description.includes('replace')) {
      risks.push({
        id: `tech-migration-${uuidv4().substring(0, 8)}`,
        type: 'technical',
        description: 'Data or system migration complexity',
        probability: 0.8,
        impact: 0.8,
        mitigation: 'Implement rollback procedures and data validation'
      });
    }

    return risks;
  }

  /**
   * Identify security risks
   */
  private identifySecurityRisks(task: BMadTask): RiskFactor[] {
    const risks: RiskFactor[] = [];
    const description = task.description.toLowerCase();

    // Authentication/Authorization risk
    if (description.includes('auth') || description.includes('login') || 
        description.includes('permission')) {
      risks.push({
        id: `sec-auth-${uuidv4().substring(0, 8)}`,
        type: 'security',
        description: 'Authentication and authorization vulnerabilities',
        probability: 0.6,
        impact: 0.9,
        mitigation: 'Implement OAuth2/JWT and role-based access control'
      });
    }

    // Data security risk
    if (description.includes('sensitive') || description.includes('personal') || 
        description.includes('pii') || description.includes('payment')) {
      risks.push({
        id: `sec-data-${uuidv4().substring(0, 8)}`,
        type: 'security',
        description: 'Sensitive data exposure risk',
        probability: 0.7,
        impact: 1.0,
        mitigation: 'Implement encryption at rest and in transit'
      });
    }

    // API security risk
    if (description.includes('api') || description.includes('endpoint') || 
        description.includes('external')) {
      risks.push({
        id: `sec-api-${uuidv4().substring(0, 8)}`,
        type: 'security',
        description: 'API security and rate limiting',
        probability: 0.5,
        impact: 0.7,
        mitigation: 'Implement API gateway with rate limiting and authentication'
      });
    }

    // Compliance risk
    if (description.includes('gdpr') || description.includes('hipaa') || 
        description.includes('compliance') || description.includes('regulation')) {
      risks.push({
        id: `sec-compliance-${uuidv4().substring(0, 8)}`,
        type: 'security',
        description: 'Regulatory compliance requirements',
        probability: 0.8,
        impact: 0.9,
        mitigation: 'Implement compliance checklist and audit trails'
      });
    }

    return risks;
  }

  /**
   * Identify performance risks
   */
  private identifyPerformanceRisks(task: BMadTask): RiskFactor[] {
    const risks: RiskFactor[] = [];
    const description = task.description.toLowerCase();

    // Latency risk
    if (description.includes('real-time') || description.includes('low-latency') || 
        description.match(/\d+ms/)) {
      risks.push({
        id: `perf-latency-${uuidv4().substring(0, 8)}`,
        type: 'performance',
        description: 'Latency requirements may not be met',
        probability: 0.6,
        impact: 0.8,
        mitigation: 'Implement caching and optimize critical paths'
      });
    }

    // Throughput risk
    if (description.includes('high-throughput') || description.includes('batch') || 
        description.includes('bulk')) {
      risks.push({
        id: `perf-throughput-${uuidv4().substring(0, 8)}`,
        type: 'performance',
        description: 'Throughput bottlenecks under load',
        probability: 0.5,
        impact: 0.7,
        mitigation: 'Implement parallel processing and batch optimization'
      });
    }

    // Resource risk
    if (description.includes('memory') || description.includes('cpu') || 
        description.includes('resource')) {
      risks.push({
        id: `perf-resource-${uuidv4().substring(0, 8)}`,
        type: 'performance',
        description: 'Resource consumption exceeding limits',
        probability: 0.4,
        impact: 0.6,
        mitigation: 'Implement resource monitoring and auto-scaling'
      });
    }

    return risks;
  }

  /**
   * Identify business risks
   */
  private identifyBusinessRisks(task: BMadTask): RiskFactor[] {
    const risks: RiskFactor[] = [];
    const description = task.description.toLowerCase();

    // Critical business process
    if (description.includes('critical') || description.includes('essential') || 
        description.includes('core')) {
      risks.push({
        id: `biz-critical-${uuidv4().substring(0, 8)}`,
        type: 'business',
        description: 'Critical business process dependency',
        probability: 0.3,
        impact: 1.0,
        mitigation: 'Implement redundancy and failover mechanisms'
      });
    }

    // Customer impact
    if (description.includes('customer') || description.includes('user') || 
        description.includes('client')) {
      risks.push({
        id: `biz-customer-${uuidv4().substring(0, 8)}`,
        type: 'business',
        description: 'Direct customer impact if failure',
        probability: 0.4,
        impact: 0.9,
        mitigation: 'Implement feature flags and gradual rollout'
      });
    }

    // Revenue impact
    if (description.includes('payment') || description.includes('revenue') || 
        description.includes('billing')) {
      risks.push({
        id: `biz-revenue-${uuidv4().substring(0, 8)}`,
        type: 'business',
        description: 'Revenue generation impact',
        probability: 0.3,
        impact: 1.0,
        mitigation: 'Implement transaction monitoring and reconciliation'
      });
    }

    // Deadline risk
    if (task.constraints?.maxExecutionTime && 
        task.metadata.estimatedDuration > task.constraints.maxExecutionTime * 0.8) {
      risks.push({
        id: `biz-deadline-${uuidv4().substring(0, 8)}`,
        type: 'business',
        description: 'Tight deadline with little buffer',
        probability: 0.7,
        impact: 0.8,
        mitigation: 'Implement MVP approach and phased delivery'
      });
    }

    return risks;
  }

  /**
   * Calculate overall risk score
   */
  private calculateRiskScore(task: BMadTask): number {
    const riskFactors = this.identifyRiskFactors(task);
    
    if (riskFactors.length === 0) return 0;

    const totalRisk = riskFactors.reduce((sum, risk) => 
      sum + (risk.probability * risk.impact * 10), 0
    );

    return Math.min(10, totalRisk / riskFactors.length);
  }

  /**
   * Create risk-isolated subtasks
   */
  private createRiskIsolatedSubtasks(task: BMadTask, riskFactors: RiskFactor[]): BMadTask[] {
    const subtasks: BMadTask[] = [];

    // Group risks by type
    const riskGroups = this.groupRisksByType(riskFactors);

    // Create mitigation subtask for each risk group
    for (const [type, risks] of riskGroups) {
      subtasks.push(this.createMitigationSubtask(task, type, risks));
    }

    // Create core implementation subtask with reduced risk
    subtasks.push(this.createCoreImplementationSubtask(task, subtasks.map(st => st.id)));

    // Create validation subtask
    subtasks.push(this.createValidationSubtask(task, subtasks.map(st => st.id)));

    return subtasks;
  }

  /**
   * Group risks by type
   */
  private groupRisksByType(riskFactors: RiskFactor[]): Map<string, RiskFactor[]> {
    const groups = new Map<string, RiskFactor[]>();
    
    riskFactors.forEach(risk => {
      if (!groups.has(risk.type)) {
        groups.set(risk.type, []);
      }
      groups.get(risk.type)!.push(risk);
    });

    return groups;
  }

  /**
   * Create mitigation subtask for risk group
   */
  private createMitigationSubtask(
    parent: BMadTask, 
    riskType: string, 
    risks: RiskFactor[]
  ): BMadTask {
    const highestRisk = risks.reduce((max, risk) => 
      (risk.probability * risk.impact) > (max.probability * max.impact) ? risk : max
    );

    return {
      id: uuidv4(),
      parentId: parent.id,
      level: parent.level + 1,
      type: TaskType.SEQUENTIAL,
      name: `${this.capitalize(riskType)} Risk Mitigation - ${parent.name}`,
      description: `Mitigate ${riskType} risks: ${risks.map(r => r.description).join(', ')}`,
      complexity: this.estimateComplexity(parent),
      dependencies: [],
      children: [],
      metadata: {
        ...parent.metadata,
        estimatedDuration: Math.floor(parent.metadata.estimatedDuration * 0.2),
        tags: [...parent.metadata.tags, 'risk-mitigation', `${riskType}-risk`]
      },
      status: TaskStatus.PENDING,
      confidence: 0.7 * parent.confidence,
      constraints: {
        ...parent.constraints,
        requiredConfidence: 0.9
      }
    };
  }

  /**
   * Create core implementation subtask
   */
  private createCoreImplementationSubtask(parent: BMadTask, dependencies: string[]): BMadTask {
    return {
      id: uuidv4(),
      parentId: parent.id,
      level: parent.level + 1,
      type: TaskType.COMPOSITE,
      name: `Core Implementation - ${parent.name}`,
      description: `Main implementation with risk mitigations in place`,
      complexity: ComplexityLevel.MODERATE,
      dependencies,
      children: [],
      metadata: {
        ...parent.metadata,
        estimatedDuration: Math.floor(parent.metadata.estimatedDuration * 0.6),
        tags: [...parent.metadata.tags, 'core-implementation', 'risk-reduced']
      },
      status: TaskStatus.PENDING,
      confidence: 0.9 * parent.confidence
    };
  }

  /**
   * Create validation subtask
   */
  private createValidationSubtask(parent: BMadTask, dependencies: string[]): BMadTask {
    return {
      id: uuidv4(),
      parentId: parent.id,
      level: parent.level + 1,
      type: TaskType.SEQUENTIAL,
      name: `Risk Validation - ${parent.name}`,
      description: `Validate all risk mitigations are effective`,
      complexity: ComplexityLevel.SIMPLE,
      dependencies,
      children: [],
      metadata: {
        ...parent.metadata,
        estimatedDuration: Math.floor(parent.metadata.estimatedDuration * 0.2),
        tags: [...parent.metadata.tags, 'risk-validation', 'testing']
      },
      status: TaskStatus.PENDING,
      confidence: 0.95 * parent.confidence
    };
  }

  /**
   * Helper to capitalize string
   */
  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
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
