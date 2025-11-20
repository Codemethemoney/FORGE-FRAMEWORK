/**
 * Core types for project analysis and planning system
 */

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  status: TaskStatus;
  estimatedHours: number;
  actualHours?: number;
  dependencies: string[]; // Task IDs
  assignee?: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  dueDate?: Date;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  tasks: Task[];
  milestones: Milestone[];
  teamMembers: TeamMember[];
  startDate: Date;
  targetEndDate: Date;
  budget?: number;
  technologies: string[];
  risks: Risk[];
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  targetDate: Date;
  isCompleted: boolean;
  dependentTasks: string[];
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  skillLevel: SkillLevel;
  availability: number; // Hours per week
  hourlyRate?: number;
}

export interface Risk {
  id: string;
  description: string;
  impact: RiskLevel;
  probability: RiskLevel;
  mitigation: string;
  status: RiskStatus;
}

export interface AnalysisResult {
  complexity: ComplexityLevel;
  estimatedDuration: number; // In weeks
  recommendedTeamSize: number;
  criticalPath: string[]; // Task IDs
  bottlenecks: string[];
  recommendations: string[];
  confidenceLevel: number; // 0-1
}

export interface PlanningConfig {
  workingHoursPerDay: number;
  workingDaysPerWeek: number;
  bufferPercentage: number;
  riskTolerance: RiskLevel;
  prioritizeBy: 'deadline' | 'priority' | 'dependencies' | 'value';
}

export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type TaskStatus = 'pending' | 'in-progress' | 'completed' | 'blocked' | 'cancelled';
export type ProjectStatus = 'planning' | 'active' | 'on-hold' | 'completed' | 'cancelled';
export type SkillLevel = 'junior' | 'mid' | 'senior' | 'expert';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type RiskStatus = 'identified' | 'monitoring' | 'mitigating' | 'resolved';
export type ComplexityLevel = 'simple' | 'moderate' | 'complex' | 'highly-complex';