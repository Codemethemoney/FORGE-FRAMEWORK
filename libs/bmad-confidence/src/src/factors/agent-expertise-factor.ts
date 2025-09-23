/**
 * Agent Expertise Factor for Confidence Scoring
 * Calculates confidence based on agent capabilities and experience
 */

import { 
  FactorCalculator,
  FactorInput,
  FactorOutput,
  FactorCategory 
} from '../types/factor-types';
import { ConfidenceScore } from '../types/confidence-types';

export interface AgentProfile {
  id: string;
  type: string;
  capabilities: string[];
  experience: {
    totalTasks: number;
    successfulTasks: number;
    failedTasks: number;
    taskTypes: Map<string, number>;
  };
  performance: {
    averageConfidence: number;
    averageExecutionTime: number;
    errorRate: number;
    lastUpdated: number;
  };
  specializations: Array<{
    domain: string;
    proficiency: number; // 0-1 scale
    taskCount: number;
  }>;
}

export interface AgentExpertiseFactorConfig {
  minExperienceRequired: number;
  specializationBoost: number;
  generalExpertiseWeight: number;
  recentPerformanceWeight: number;
  proficiencyThresholds: {
    expert: number;
    proficient: number;
    competent: number;
    novice: number;
  };
}

export class AgentExpertiseFactor implements FactorCalculator {
  private weight: number;
  private config: AgentExpertiseFactorConfig;
  private agentProfiles: Map<string, AgentProfile>;

  constructor(weight: number = 0.15, config?: Partial<AgentExpertiseFactorConfig>) {
    this.weight = weight;
    this.config = {
      minExperienceRequired: 10,
      specializationBoost: 0.2,
      generalExpertiseWeight: 0.6,
      recentPerformanceWeight: 0.4,
      proficiencyThresholds: {
        expert: 0.9,
        proficient: 0.7,
        competent: 0.5,
        novice: 0.3,
      },
      ...config,
    };
    this.agentProfiles = new Map();
    this.initializeDefaultProfiles();
  }

  /**
   * Calculate agent expertise factor value
   */
  calculate(input: FactorInput & { 
    agentId?: string;
    agentType?: string;
  }): FactorOutput {
    const agentId = input.agentId || 'default';
    const profile = this.agentProfiles.get(agentId);
    
    if (!profile) {
      return {
        value: 0.5, // Unknown agent - neutral confidence
        confidence: 0.3,
        explanation: 'Unknown agent profile',
        metadata: {
          category: FactorCategory.EXPERTISE,
          agentId,
        },
      };
    }

    // Calculate general expertise score
    const generalExpertise = this.calculateGeneralExpertise(profile);
    
    // Calculate task-specific expertise
    const taskExpertise = this.calculateTaskExpertise(profile, input.taskType);
    
    // Calculate recent performance score
    const recentPerformance = this.calculateRecentPerformance(profile);
    
    // Check for specialization
    const specializationScore = this.calculateSpecializationScore(profile, input.taskType);
    
    // Combine scores
    const baseScore = 
      generalExpertise * this.config.generalExpertiseWeight +
      taskExpertise * (1 - this.config.generalExpertiseWeight - this.config.recentPerformanceWeight) +
      recentPerformance * this.config.recentPerformanceWeight;
    
    // Apply specialization boost
    const boostedScore = baseScore + (specializationScore * this.config.specializationBoost);
    const finalScore = Math.max(0, Math.min(1, boostedScore));
    
    // Calculate confidence in expertise assessment
    const factorConfidence = this.calculateFactorConfidence(profile);

    return {
      value: finalScore,
      confidence: factorConfidence,
      explanation: this.generateExplanation(profile, generalExpertise, taskExpertise, specializationScore),
      metadata: {
        category: FactorCategory.EXPERTISE,
        agentId,
        agentType: profile.type,
        totalExperience: profile.experience.totalTasks,
        generalExpertise,
        taskExpertise,
        specializationScore,
      },
    };
  }

  /**
   * Validate factor output
   */
  validate(output: FactorOutput): boolean {
    return (
      output.value >= 0 &&
      output.value <= 1 &&
      output.confidence >= 0 &&
      output.confidence <= 1 &&
      output.metadata?.category === FactorCategory.EXPERTISE
    );
  }

  getWeight(): number {
    return this.weight;
  }

  setWeight(weight: number): void {
    this.weight = Math.max(0, Math.min(1, weight));
  }

  /**
   * Update agent profile with new task result
   */
  updateAgentProfile(agentId: string, taskType: string, success: boolean, confidence: ConfidenceScore): void {
    let profile = this.agentProfiles.get(agentId);
    
    if (!profile) {
      profile = this.createDefaultProfile(agentId, 'unknown');
      this.agentProfiles.set(agentId, profile);
    }

    // Update experience
    profile.experience.totalTasks++;
    if (success) {
      profile.experience.successfulTasks++;
    } else {
      profile.experience.failedTasks++;
    }

    // Update task type experience
    const currentCount = profile.experience.taskTypes.get(taskType) || 0;
    profile.experience.taskTypes.set(taskType, currentCount + 1);

    // Update performance (exponential moving average)
    const alpha = 0.1;
    profile.performance.averageConfidence = 
      profile.performance.averageConfidence * (1 - alpha) + confidence * alpha;
    
    if (!success) {
      profile.performance.errorRate = 
        profile.performance.errorRate * (1 - alpha) + alpha;
    } else {
      profile.performance.errorRate = 
        profile.performance.errorRate * (1 - alpha);
    }

    profile.performance.lastUpdated = Date.now();

    // Update specializations
    this.updateSpecializations(profile, taskType);
  }

  /**
   * Get agent profile
   */
  getAgentProfile(agentId: string): AgentProfile | undefined {
    return this.agentProfiles.get(agentId);
  }

  // Private helper methods

  private calculateGeneralExpertise(profile: AgentProfile): ConfidenceScore {
    if (profile.experience.totalTasks < this.config.minExperienceRequired) {
      // Limited experience
      return 0.3 + (profile.experience.totalTasks / this.config.minExperienceRequired) * 0.4;
    }

    // Success rate
    const successRate = profile.experience.successfulTasks / profile.experience.totalTasks;
    
    // Error penalty
    const errorPenalty = profile.performance.errorRate * 0.3;
    
    return Math.max(0.3, successRate - errorPenalty);
  }

  private calculateTaskExpertise(profile: AgentProfile, taskType: string): ConfidenceScore {
    const taskCount = profile.experience.taskTypes.get(taskType) || 0;
    
    if (taskCount === 0) {
      return 0.4; // No experience with this task type
    }

    // Logarithmic growth - expertise increases with experience but with diminishing returns
    const expertise = Math.min(1, Math.log(taskCount + 1) / Math.log(50));
    
    return expertise;
  }

  private calculateRecentPerformance(profile: AgentProfile): ConfidenceScore {
    // Factor in recency
    const daysSinceUpdate = (Date.now() - profile.performance.lastUpdated) / (1000 * 60 * 60 * 24);
    const recencyFactor = Math.exp(-daysSinceUpdate / 30); // Decay over 30 days
    
    return profile.performance.averageConfidence * recencyFactor;
  }

  private calculateSpecializationScore(profile: AgentProfile, taskType: string): ConfidenceScore {
    // Find relevant specialization
    const specialization = profile.specializations.find(s => 
      taskType.toLowerCase().includes(s.domain.toLowerCase()) ||
      s.domain.toLowerCase().includes(taskType.toLowerCase())
    );

    if (!specialization) {
      return 0;
    }

    return specialization.proficiency;
  }

  private calculateFactorConfidence(profile: AgentProfile): number {
    // Base confidence on experience
    const experienceConfidence = Math.min(profile.experience.totalTasks / 100, 1);
    
    // Factor in consistency (inverse of error rate)
    const consistencyConfidence = 1 - profile.performance.errorRate;
    
    // Factor in recency
    const daysSinceUpdate = (Date.now() - profile.performance.lastUpdated) / (1000 * 60 * 60 * 24);
    const recencyConfidence = Math.exp(-daysSinceUpdate / 7); // Faster decay for confidence
    
    return (experienceConfidence * 0.4 + consistencyConfidence * 0.4 + recencyConfidence * 0.2);
  }

  private updateSpecializations(profile: AgentProfile, taskType: string): void {
    // Find or create specialization
    let specialization = profile.specializations.find(s => 
      s.domain.toLowerCase() === taskType.toLowerCase()
    );

    if (!specialization) {
      specialization = {
        domain: taskType,
        proficiency: 0.3,
        taskCount: 0,
      };
      profile.specializations.push(specialization);
    }

    specialization.taskCount++;
    
    // Update proficiency based on task count and success rate
    const taskTypeCount = profile.experience.taskTypes.get(taskType) || 1;
    const proficiencyGrowth = Math.min(1, Math.log(taskTypeCount + 1) / Math.log(20));
    
    specialization.proficiency = specialization.proficiency * 0.9 + proficiencyGrowth * 0.1;
  }

  private generateExplanation(
    profile: AgentProfile,
    generalExpertise: number,
    taskExpertise: number,
    specializationScore: number
  ): string {
    const components: string[] = [];

    // Determine proficiency level
    if (generalExpertise >= this.config.proficiencyThresholds.expert) {
      components.push('Expert agent');
    } else if (generalExpertise >= this.config.proficiencyThresholds.proficient) {
      components.push('Proficient agent');
    } else if (generalExpertise >= this.config.proficiencyThresholds.competent) {
      components.push('Competent agent');
    } else {
      components.push('Novice agent');
    }

    if (profile.experience.totalTasks < this.config.minExperienceRequired) {
      components.push('Limited experience');
    } else if (profile.experience.totalTasks > 100) {
      components.push('Extensive experience');
    }

    if (taskExpertise >= 0.7) {
      components.push('High task-specific expertise');
    } else if (taskExpertise < 0.4) {
      components.push('Limited task experience');
    }

    if (specializationScore > 0) {
      components.push('Specialized in domain');
    }

    if (profile.performance.errorRate > 0.2) {
      components.push('Higher error rate');
    }

    return components.join('; ');
  }

  private initializeDefaultProfiles(): void {
    // Create default agent profiles
    const defaultProfiles: Array<[string, AgentProfile]> = [
      ['orchestrator', this.createDefaultProfile('orchestrator', 'orchestrator')],
      ['developer', this.createDefaultProfile('developer', 'developer')],
      ['test', this.createDefaultProfile('test', 'test')],
      ['audit', this.createDefaultProfile('audit', 'audit')],
      ['default', this.createDefaultProfile('default', 'general')],
    ];

    for (const [id, profile] of defaultProfiles) {
      this.agentProfiles.set(id, profile);
    }
  }

  private createDefaultProfile(id: string, type: string): AgentProfile {
    return {
      id,
      type,
      capabilities: this.getDefaultCapabilities(type),
      experience: {
        totalTasks: 0,
        successfulTasks: 0,
        failedTasks: 0,
        taskTypes: new Map(),
      },
      performance: {
        averageConfidence: 0.7,
        averageExecutionTime: 0,
        errorRate: 0.1,
        lastUpdated: Date.now(),
      },
      specializations: this.getDefaultSpecializations(type),
    };
  }

  private getDefaultCapabilities(type: string): string[] {
    const capabilities: Record<string, string[]> = {
      orchestrator: ['planning', 'coordination', 'dependency-resolution', 'scheduling'],
      developer: ['code-generation', 'refactoring', 'debugging', 'optimization'],
      test: ['test-generation', 'coverage-analysis', 'mutation-testing', 'validation'],
      audit: ['compliance-checking', 'security-scanning', 'quality-assessment', 'documentation'],
      general: ['task-execution', 'basic-processing'],
    };
    
    return capabilities[type] || capabilities.general;
  }

  private getDefaultSpecializations(type: string): Array<{ domain: string; proficiency: number; taskCount: number }> {
    const specializations: Record<string, Array<{ domain: string; proficiency: number; taskCount: number }>> = {
      orchestrator: [
        { domain: 'planning', proficiency: 0.8, taskCount: 0 },
        { domain: 'coordination', proficiency: 0.75, taskCount: 0 },
      ],
      developer: [
        { domain: 'code-generation', proficiency: 0.85, taskCount: 0 },
        { domain: 'refactoring', proficiency: 0.7, taskCount: 0 },
      ],
      test: [
        { domain: 'test-generation', proficiency: 0.8, taskCount: 0 },
        { domain: 'validation', proficiency: 0.75, taskCount: 0 },
      ],
      audit: [
        { domain: 'compliance', proficiency: 0.85, taskCount: 0 },
        { domain: 'security', proficiency: 0.8, taskCount: 0 },
      ],
      general: [],
    };
    
    return specializations[type] || specializations.general;
  }
}
