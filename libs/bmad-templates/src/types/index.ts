/**
 * B-Mad Template Management System - Type Definitions
 * @module @forge/bmad-templates/types
 * @version 1.0.0
 */

import { 
  BMadTask, 
  TaskType, 
  ComplexityLevel,
  ValidationCheckpoint,
  BMadMetadata 
} from '@forge/bmad-core';
import { USAContract } from '@forge/usa-contracts';

/**
 * Template domain categories
 */
export enum TemplateDomain {
  WEB_APP = 'web-app',
  API_SERVICE = 'api-service',
  MOBILE_APP = 'mobile-app',
  DATA_PIPELINE = 'data-pipeline',
  ML_MODEL = 'ml-model',
  INFRASTRUCTURE = 'infrastructure',
  SECURITY = 'security',
  TESTING = 'testing',
  DOCUMENTATION = 'documentation',
  MONITORING = 'monitoring'
}

/**
 * Template pattern types
 */
export enum TemplatePattern {
  MVC = 'mvc',
  MICROSERVICES = 'microservices',
  SERVERLESS = 'serverless',
  EVENT_DRIVEN = 'event-driven',
  PIPELINE = 'pipeline',
  REPOSITORY = 'repository',
  FACTORY = 'factory',
  OBSERVER = 'observer',
  STRATEGY = 'strategy',
  CHAIN_OF_RESPONSIBILITY = 'chain-of-responsibility'
}

/**
 * Template question for clarification
 */
export interface TemplateQuestion {
  id: string;
  category: string;
  question: string;
  type: 'text' | 'select' | 'multiselect' | 'boolean' | 'number';
  options?: string[];
  required: boolean;
  default?: any;
  validation?: (answer: any) => boolean;
  dependsOn?: string; // ID of another question
  followUp?: TemplateQuestion[];
}

/**
 * Contract template for template-based generation
 */
export interface ContractTemplate {
  id: string;
  name: string;
  description: string;
  baseContract: Partial<USAContract>;
  parameters: TemplateParameter[];
  constraints: TemplateConstraint[];
  validations: ValidationRule[];
}

/**
 * Template parameter definition
 */
export interface TemplateParameter {
  name: string;
  type: string;
  description: string;
  required: boolean;
  default?: any;
  validation?: string; // Regex or validation rule
  transform?: (value: any) => any;
}

/**
 * Template constraint
 */
export interface TemplateConstraint {
  type: 'dependency' | 'resource' | 'performance' | 'security';
  constraint: string;
  value: any;
  priority: number;
}

/**
 * Validation rule for templates
 */
export interface ValidationRule {
  id: string;
  name: string;
  type: 'structural' | 'semantic' | 'performance' | 'security';
  validator: (task: BMadTask) => Promise<boolean>;
  message: string;
  severity: 'error' | 'warning' | 'info';
}

/**
 * Main template interface
 */
export interface BMadTemplate {
  id: string;
  name: string;
  version: string;
  domain: TemplateDomain;
  pattern: TemplatePattern;
  description: string;
  tags: string[];
  
  // Template components
  questions: TemplateQuestion[];
  contracts: ContractTemplate[];
  validations: ValidationRule[];
  decompositionStrategy: DecompositionStrategy;
  
  // Performance metrics
  avgExecutionTime: number;
  successRate: number;
  usageCount: number;
  lastUsed?: Date;
  
  // Metadata
  author: string;
  created: Date;
  updated: Date;
  deprecated?: boolean;
  replacedBy?: string; // ID of replacement template
}

/**
 * Decomposition strategy for templates
 */
export interface DecompositionStrategy {
  type: 'functional' | 'temporal' | 'data-driven' | 'hybrid';
  maxDepth: number;
  parallelizable: boolean;
  rules: DecompositionRule[];
}

/**
 * Decomposition rule
 */
export interface DecompositionRule {
  condition: (task: BMadTask) => boolean;
  action: 'split' | 'delegate' | 'parallelize' | 'sequence';
  subtaskTemplate?: string; // Template ID for subtasks
  priority: number;
}

/**
 * Template instantiation context
 */
export interface TemplateContext {
  prompt: string;
  domain: TemplateDomain;
  answers: Map<string, any>;
  requirements: string[];
  constraints: TemplateConstraint[];
  metadata: BMadMetadata;
  confidence: number;
}

/**
 * Template instantiation result
 */
export interface TemplateInstantiationResult {
  task: BMadTask;
  contracts: USAContract[];
  validations: ValidationCheckpoint[];
  executionPlan: ExecutionPlan;
  confidence: number;
  warnings?: string[];
  suggestions?: string[];
}

/**
 * Execution plan for template-based tasks
 */
export interface ExecutionPlan {
  phases: ExecutionPhase[];
  dependencies: DependencyGraph;
  estimatedTime: number;
  requiredResources: Resource[];
  parallelizationOpportunities: ParallelizationOpportunity[];
}

/**
 * Execution phase
 */
export interface ExecutionPhase {
  id: string;
  name: string;
  tasks: string[]; // Task IDs
  dependencies: string[]; // Phase IDs
  estimatedDuration: number;
  critical: boolean;
}

/**
 * Dependency graph for execution
 */
export interface DependencyGraph {
  nodes: Map<string, GraphNode>;
  edges: Map<string, Set<string>>;
  criticalPath: string[];
}

/**
 * Graph node for dependency graph
 */
export interface GraphNode {
  id: string;
  type: 'task' | 'phase' | 'milestone';
  data: any;
  weight: number;
}

/**
 * Resource requirement
 */
export interface Resource {
  type: 'cpu' | 'memory' | 'storage' | 'network' | 'api';
  amount: number;
  unit: string;
  duration?: number;
}

/**
 * Parallelization opportunity
 */
export interface ParallelizationOpportunity {
  tasks: string[];
  speedup: number;
  confidence: number;
  constraints: string[];
}

/**
 * Template learning data
 */
export interface TemplateLearningData {
  templateId: string;
  executionId: string;
  input: TemplateContext;
  output: TemplateInstantiationResult;
  performance: PerformanceMetrics;
  feedback?: UserFeedback;
  timestamp: Date;
}

/**
 * Performance metrics for template execution
 */
export interface PerformanceMetrics {
  executionTime: number;
  memoryUsage: number;
  cpuUsage: number;
  taskCount: number;
  successRate: number;
  errorCount: number;
  retryCount: number;
}

/**
 * User feedback for template learning
 */
export interface UserFeedback {
  rating: number; // 1-5
  comments?: string;
  issues?: string[];
  suggestions?: string[];
  wouldRecommend: boolean;
}

/**
 * Template cache entry
 */
export interface TemplateCacheEntry {
  template: BMadTemplate;
  instantiations: Map<string, TemplateInstantiationResult>;
  lastAccessed: Date;
  hitCount: number;
  averageConfidence: number;
}

/**
 * Template selection criteria
 */
export interface TemplateSelectionCriteria {
  domain?: TemplateDomain;
  pattern?: TemplatePattern;
  minConfidence?: number;
  maxComplexity?: ComplexityLevel;
  tags?: string[];
  excludeDeprecated?: boolean;
}

/**
 * Template match result
 */
export interface TemplateMatch {
  template: BMadTemplate;
  score: number;
  confidence: number;
  reasons: string[];
}

/**
 * Template registry entry
 */
export interface TemplateRegistryEntry {
  template: BMadTemplate;
  metadata: TemplateMetadata;
  statistics: TemplateStatistics;
}

/**
 * Template metadata
 */
export interface TemplateMetadata {
  category: string;
  subcategory?: string;
  keywords: string[];
  dependencies: string[];
  compatibleVersions: string[];
  documentation?: string;
  examples?: TemplateExample[];
}

/**
 * Template example
 */
export interface TemplateExample {
  title: string;
  description: string;
  input: TemplateContext;
  output: TemplateInstantiationResult;
  notes?: string;
}

/**
 * Template statistics
 */
export interface TemplateStatistics {
  totalUsage: number;
  successCount: number;
  failureCount: number;
  averageExecutionTime: number;
  averageConfidence: number;
  lastModified: Date;
  trendingScore: number;
}

/**
 * Template validation result
 */
export interface TemplateValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  suggestions: string[];
  overallScore: number;
}

/**
 * Validation error
 */
export interface ValidationError {
  code: string;
  message: string;
  field?: string;
  severity: 'critical' | 'error';
  suggestion?: string;
}

/**
 * Validation warning
 */
export interface ValidationWarning {
  code: string;
  message: string;
  field?: string;
  impact?: string;
}
