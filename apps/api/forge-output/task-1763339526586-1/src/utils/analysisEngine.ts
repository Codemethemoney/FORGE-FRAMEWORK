import {
  Task,
  AnalysisResult,
  ComplexityLevel,
  RiskFactor,
  EffortEstimate,
  PlanningContext,
  RiskType,
} from './types';

/**
 * Advanced analysis engine for task planning and implementation analysis
 */

// Complexity analysis
export const analyzeTaskComplexity = (task: Task): ComplexityLevel => {
  let complexityScore = 0;
  
  // Base complexity from estimated hours
  if (task.estimatedHours > 40) complexityScore += 3;
  else if (task.estimatedHours > 20) complexityScore += 2;
  else if (task.estimatedHours > 8) complexityScore += 1;
  
  // Dependency complexity
  complexityScore += Math.min(task.dependencies.length * 0.5, 2);
  
  // Tag-based complexity indicators
  const complexityTags = ['integration', 'architecture', 'performance', 'security'];
  const foundComplexityTags = task.tags.filter(tag => 
    complexityTags.some(ct => tag.toLowerCase().includes(ct))
  );
  complexityScore += foundComplexityTags.length * 0.5;
  
  if (complexityScore <= 1) return 'trivial';
  if (complexityScore <= 2) return 'simple';
  if (complexityScore <= 3) return 'moderate';
  if (complexityScore <= 4) return 'complex';
  return 'very-complex';
};

// Risk analysis
export const identifyRiskFactors = (
  task: Task,
  context: PlanningContext
): ReadonlyArray<RiskFactor> => {
  const risks: RiskFactor[] = [];
  
  // Timeline risks
  if (task.dueDate && isTaskTightDeadline(task, context)) {
    risks.push({
      type: 'timeline',
      description: 'Tight deadline may compromise quality',
      impact: 'high',
      mitigation: 'Consider reducing scope or extending timeline',
    });
  }
  
  // Technical risks
  const technicalTags = ['experimental', 'new-technology', 'integration'];
  if (task.tags.some(tag => technicalTags.includes(tag))) {
    risks.push({
      type: 'technical',
      description: 'Technical uncertainty may cause delays',
      impact: 'medium',
      mitigation: 'Allocate time for research and proof-of-concept',
    });
  }
  
  // Resource risks
  if (task.estimatedHours > getTotalAvailableHours(context)) {
    risks.push({
      type: 'resource',
      description: 'Insufficient resources allocated',
      impact: 'high',
      mitigation: 'Reassign resources or extend timeline',
    });
  }
  
  // Dependency risks
  if (task.dependencies.length > 3) {
    risks.push({
      type: 'external',
      description: 'Multiple dependencies increase coordination overhead',
      impact: 'medium',
      mitigation: 'Establish clear communication channels and checkpoints',
    });
  }
  
  return risks;
};

// Effort estimation
export const estimateEffort = (task: Task, complexity: ComplexityLevel): EffortEstimate => {
  const baseHours = task.estimatedHours || estimateBaseHours(task);
  const complexityMultiplier = getComplexityMultiplier(complexity);
  
  const totalEffort = baseHours * complexityMultiplier;
  
  return {
    planning: Math.round(totalEffort * 0.15),
    implementation: Math.round(totalEffort * 0.60),
    testing: Math.round(totalEffort * 0.20),
    documentation: Math.round(totalEffort * 0.05),
    total: Math.round(totalEffort),
  };
};

// Comprehensive task analysis
export const analyzeTask = (
  task: Task,
  context: PlanningContext,
  relatedTasks: ReadonlyArray<Task> = []
): AnalysisResult => {
  const complexity = analyzeTaskComplexity(task);
  const riskFactors = identifyRiskFactors(task, context);
  const estimatedEffort = estimateEffort(task, complexity);
  
  return {
    taskId: task.id,
    complexity,
    riskFactors,
    recommendations: generateRecommendations(task, complexity, riskFactors),
    estimatedEffort,
    suggestedApproach: generateApproachSuggestion(task, complexity, relatedTasks),
    dependencies: analyzeDependencies(task, relatedTasks),
  };
};

// Recommendation generation
const generateRecommendations = (
  task: Task,
  complexity: ComplexityLevel,
  risks: ReadonlyArray<RiskFactor>
): ReadonlyArray<string> => {
  const recommendations: string[] = [];
  
  // Complexity-based recommendations
  if (complexity === 'very-complex' || complexity === 'complex') {
    recommendations.push('Consider breaking down into smaller, manageable subtasks');
    recommendations.push('Schedule regular review checkpoints');
  }
  
  // Risk-based recommendations
  const highRisks = risks.filter(r => r.impact === 'high');
  if (highRisks.length > 0) {
    recommendations.push('Address high-impact risks before starting implementation');
  }
  
  // Dependency recommendations
  if (task.dependencies.length > 0) {
    recommendations.push('Coordinate with dependency owners for timeline alignment');
  }
  
  // Priority-based recommendations
  if (task.priority === 'critical') {
    recommendations.push('Assign most experienced team members');
    recommendations.push('Prepare contingency plans for potential blockers');
  }
  
  return recommendations;
};

// Implementation approach suggestions
const generateApproachSuggestion = (
  task: Task,
  complexity: ComplexityLevel,
  relatedTasks: ReadonlyArray<Task>
): string => {
  const approaches = {
    'trivial': 'Direct implementation with minimal planning required',
    'simple': 'Standard development approach with basic testing',
    'moderate': 'Structured approach with design phase and comprehensive testing',
    'complex': 'Iterative development with prototyping and extensive review cycles',
    'very-complex': 'Research-driven approach with proof-of-concept and phased implementation',
  };
  
  let suggestion = approaches[complexity];
  
  // Enhance based on related tasks
  if (relatedTasks.length > 2) {
    suggestion += '. Consider coordinating with related tasks for efficiency gains.';
  }
  
  return suggestion;
};

// Helper functions
const isTaskTightDeadline = (task: Task, context: PlanningContext): boolean => {
  if (!task.dueDate) return false;
  const timeToDeadline = task.dueDate.getTime() - Date.now();
  const estimatedTimeNeeded = (task.estimatedHours || 8) * 24 * 60 * 60 * 1000; // Convert to ms
  return timeToDeadline < estimatedTimeNeeded * 1.5; // Less than 1.5x estimated time
};

const getTotalAvailableHours = (context: PlanningContext): number =>
  context.availableResources.reduce((total, resource) => 
    total + (resource.availability * 40), 0); // Assuming 40 hours per week per resource

const estimateBaseHours = (task: Task): number => {
  // Simple heuristic based on description length and complexity indicators
  const baseEstimate = Math.max(2, Math.min(task.description.length / 50, 20));
  const complexityBonus = task.tags.length * 2;
  return Math.round(baseEstimate + complexityBonus);
};

const getComplexityMultiplier = (complexity: ComplexityLevel): number => {
  const multipliers = {
    'trivial': 1.0,
    'simple': 1.2,
    'moderate': 1.5,
    'complex': 2.0,
    'very-complex': 3.0,
  };
  return multipliers[complexity];
};

const analyzeDependencies = (
  task: Task,
  allTasks: ReadonlyArray<Task>
): ReadonlyArray<import('./types').Dependency> =>
  task.dependencies.map(depId => {
    const depTask = allTasks.find(t => t.id === depId);
    return {
      id: depId,
      title: depTask?.title || 'Unknown Task',
      type: 'prerequisite', // Simplified for this example
      status: depTask?.status || 'planning',
      blocking: depTask?.status !== 'completed',
    };
  });