/**
 * Core types for the task planning and analysis application
 */

export interface Task {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly priority: Priority;
  readonly status: TaskStatus;
  readonly estimatedHours: number;
  readonly actualHours: number;
  readonly tags: ReadonlyArray<string>;
  readonly dependencies: ReadonlyArray<string>;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly dueDate?: Date;
  readonly assignee?: string;
}

export type Priority = 'low' | 'medium' | 'high' | 'critical';

export type TaskStatus = 'planning' | 'in-progress' | 'review' | 'completed' | 'blocked';

export interface AnalysisResult {
  readonly taskId: string;
  readonly complexity: ComplexityLevel;
  readonly riskFactors: ReadonlyArray<RiskFactor>;
  readonly recommendations: ReadonlyArray<string>;
  readonly estimatedEffort: EffortEstimate;
  readonly suggestedApproach: string;
  readonly dependencies: ReadonlyArray<Dependency>;
}

export type ComplexityLevel = 'trivial' | 'simple' | 'moderate' | 'complex' | 'very-complex';

export interface RiskFactor {
  readonly type: RiskType;
  readonly description: string;
  readonly impact: 'low' | 'medium' | 'high';
  readonly mitigation: string;
}

export type RiskType = 'technical' | 'timeline' | 'resource' | 'external' | 'scope';

export interface EffortEstimate {
  readonly planning: number;
  readonly implementation: number;
  readonly testing: number;
  readonly documentation: number;
  readonly total: number;
}

export interface Dependency {
  readonly id: string;
  readonly title: string;
  readonly type: DependencyType;
  readonly status: TaskStatus;
  readonly blocking: boolean;
}

export type DependencyType = 'prerequisite' | 'parallel' | 'follow-up';

export interface PlanningContext {
  readonly availableResources: ReadonlyArray<Resource>;
  readonly timeline: TimelineConstraints;
  readonly requirements: ReadonlyArray<Requirement>;
}

export interface Resource {
  readonly id: string;
  readonly name: string;
  readonly type: ResourceType;
  readonly availability: number; // Percentage
  readonly skills: ReadonlyArray<string>;
}

export type ResourceType = 'developer' | 'designer' | 'tester' | 'analyst' | 'manager';

export interface TimelineConstraints {
  readonly startDate: Date;
  readonly endDate: Date;
  readonly milestones: ReadonlyArray<Milestone>;
}

export interface Milestone {
  readonly id: string;
  readonly title: string;
  readonly date: Date;
  readonly critical: boolean;
}

export interface Requirement {
  readonly id: string;
  readonly description: string;
  readonly type: RequirementType;
  readonly priority: Priority;
}

export type RequirementType = 'functional' | 'non-functional' | 'technical' | 'business';