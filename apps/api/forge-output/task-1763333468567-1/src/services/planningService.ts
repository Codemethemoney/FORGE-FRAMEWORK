import { 
  Project, 
  Task, 
  AnalysisResult, 
  PlanningConfig, 
  TeamMember 
} from '../types';
import {
  calculateComplexity,
  findCriticalPath,
  identifyBottlenecks,
  calculateProjectDuration,
  generateRecommendations
} from '../utils/analysisUtils';

/**
 * Core service for project analysis and planning operations
 */
export class PlanningService {
  private config: PlanningConfig;

  constructor(config?: Partial<PlanningConfig>) {
    this.config = {
      workingHoursPerDay: 8,
      workingDaysPerWeek: 5,
      bufferPercentage: 20,
      riskTolerance: 'medium',
      prioritizeBy: 'priority',
      ...config
    };
  }

  /**
   * Perform comprehensive project analysis
   */
  public analyzeProject = (project: Project): AnalysisResult => {
    const complexity = calculateComplexity(project);
    const criticalPath = findCriticalPath(project.tasks);
    const bottlenecks = identifyBottlenecks(project);
    const estimatedDuration = calculateProjectDuration(project, this.config);
    const recommendedTeamSize = this.calculateRecommendedTeamSize(project);
    const confidenceLevel = this.calculateConfidenceLevel(project);

    const analysis: AnalysisResult = {
      complexity,
      estimatedDuration,
      recommendedTeamSize,
      criticalPath,
      bottlenecks,
      recommendations: [],
      confidenceLevel
    };

    analysis.recommendations = generateRecommendations(project, analysis);

    return analysis;
  };

  /**
   * Optimize task scheduling based on priorities and dependencies
   */
  public optimizeTaskSchedule = (tasks: Task[], teamMembers: TeamMember[]): Task[] => {
    const sortedTasks = [...tasks];
    
    // Sort by priority, then by dependencies, then by estimated hours
    sortedTasks.sort((a, b) => {
      const priorityWeight = { critical: 4, high: 3, medium: 2, low: 1 };
      
      // Primary sort: Priority
      const priorityDiff = priorityWeight[b.priority] - priorityWeight[a.priority];
      if (priorityDiff !== 0) return priorityDiff;
      
      // Secondary sort: Dependency count (fewer dependencies first)
      const depDiff = a.dependencies.length - b.dependencies.length;
      if (depDiff !== 0) return depDiff;
      
      // Tertiary sort: Estimated hours (shorter tasks first for quick wins)
      return a.estimatedHours - b.estimatedHours;
    });

    return this.assignTasksToMembers(sortedTasks, teamMembers);
  };

  /**
   * Generate project timeline with milestones
   */
  public generateTimeline = (project: Project): { startDate: Date; endDate: Date; phases: any[] } => {
    const phases: any[] = [];
    const sortedTasks = this.optimizeTaskSchedule(project.tasks, project.teamMembers);
    
    let currentDate = new Date(project.startDate);
    const hoursPerWeek = this.config.workingDaysPerWeek * this.config.workingHoursPerDay;
    
    // Group tasks into phases based on dependencies and parallel execution
    const taskPhases = this.groupTasksIntoPhases(sortedTasks);
    
    taskPhases.forEach((phaseTasks, index) => {
      const phaseHours = phaseTasks.reduce((sum, task) => sum + task.estimatedHours, 0);
      const phaseWeeks = Math.ceil(phaseHours / hoursPerWeek);
      const phaseEndDate = new Date(currentDate);
      phaseEndDate.setDate(phaseEndDate.getDate() + (phaseWeeks * 7));
      
      phases.push({
        id: `phase-${index + 1}`,
        name: `Phase ${index + 1}`,
        startDate: new Date(currentDate),
        endDate: phaseEndDate,
        tasks: phaseTasks,
        estimatedHours: phaseHours
      });
      
      currentDate = new Date(phaseEndDate);
    });

    return {
      startDate: project.startDate,
      endDate: currentDate,
      phases
    };
  };

  /**
   * Calculate recommended team size based on project complexity and timeline
   */
  private calculateRecommendedTeamSize = (project: Project): number => {
    const totalHours = project.tasks.reduce((sum, task) => sum + task.estimatedHours, 0);
    const timelineWeeks = Math.ceil(
      (project.targetEndDate.getTime() - project.startDate.getTime()) / (1000 * 60 * 60 * 24 * 7)
    );
    
    const availableWeekHours = timelineWeeks * this.config.workingDaysPerWeek * this.config.workingHoursPerDay;
    const baseTeamSize = Math.ceil(totalHours / availableWeekHours);
    
    // Adjust for complexity
    const complexityMultiplier = {
      simple: 1,
      moderate: 1.2,
      complex: 1.5,
      'highly-complex': 2
    };
    
    const complexity = calculateComplexity(project);
    return Math.max(1, Math.ceil(baseTeamSize * complexityMultiplier[complexity]));
  };

  /**
   * Calculate confidence level based on various project factors
   */
  private calculateConfidenceLevel = (project: Project): number => {
    let confidence = 1.0;
    
    // Reduce confidence for high complexity
    const complexity = calculateComplexity(project);
    const complexityPenalty = { simple: 0, moderate: 0.1, complex: 0.2, 'highly-complex': 0.3 };
    confidence -= complexityPenalty[complexity];
    
    // Reduce confidence for high-risk items
    const highRisks = project.risks.filter(risk => risk.impact === 'high' || risk.impact === 'critical');
    confidence -= highRisks.length * 0.05;
    
    // Reduce confidence for tasks with no estimates
    const unestimatedTasks = project.tasks.filter(task => task.estimatedHours === 0);
    confidence -= (unestimatedTasks.length / project.tasks.length) * 0.2;
    
    // Reduce confidence for new technologies
    const unknownTechPenalty = project.technologies.length > 5 ? 0.1 : 0;
    confidence -= unknownTechPenalty;
    
    return Math.max(0.1, Math.min(1.0, confidence));
  };

  /**
   * Assign tasks to team members based on skills and availability
   */
  private assignTasksToMembers = (tasks: Task[], members: TeamMember[]): Task[] => {
    const assignedTasks = tasks.map(task => ({ ...task }));
    
    // Simple round-robin assignment (in production, this would be more sophisticated)
    assignedTasks.forEach((task, index) => {
      if (!task.assignee && members.length > 0) {
        const memberIndex = index % members.length;
        task.assignee = members[memberIndex].name;
      }
    });
    
    return assignedTasks;
  };

  /**
   * Group tasks into executable phases based on dependencies
   */
  private groupTasksIntoPhases = (tasks: Task[]): Task[][] => {
    const phases: Task[][] = [];
    const processedTasks = new Set<string>();
    const taskMap = new Map(tasks.map(task => [task.id, task]));
    
    while (processedTasks.size < tasks.length) {
      const currentPhase: Task[] = [];
      
      tasks.forEach(task => {
        if (processedTasks.has(task.id)) return;
        
        // Check if all dependencies are satisfied
        const dependenciesSatisfied = task.dependencies.every(depId => 
          processedTasks.has(depId)
        );
        
        if (dependenciesSatisfied) {
          currentPhase.push(task);
          processedTasks.add(task.id);
        }
      });
      
      if (currentPhase.length > 0) {
        phases.push(currentPhase);
      } else {
        // Handle circular dependencies or missing dependencies
        const remainingTasks = tasks.filter(task => !processedTasks.has(task.id));
        if (remainingTasks.length > 0) {
          phases.push([remainingTasks[0]]);
          processedTasks.add(remainingTasks[0].id);
        }
      }
    }
    
    return phases;
  };

  /**
   * Update configuration
   */
  public updateConfig = (newConfig: Partial<PlanningConfig>): void => {
    this.config = { ...this.config, ...newConfig };
  };

  /**
   * Get current configuration
   */
  public getConfig = (): PlanningConfig => ({ ...this.config });
}