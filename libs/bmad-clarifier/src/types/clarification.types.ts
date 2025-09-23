/**
 * @file clarification.types.ts
 * @description Comprehensive type definitions for the B-Mad Clarification Engine
 * @version 1.0.0
 * @license MIT
 */

import { BMadTask, TaskType, ComplexityLevel, USAContract } from '@forge/bmad-core';

/**
 * Ambiguity levels for prompt analysis
 */
export enum AmbiguityLevel {
  CLEAR = 'clear',           // 0-20% ambiguity
  LOW = 'low',               // 20-40% ambiguity
  MEDIUM = 'medium',         // 40-60% ambiguity
  HIGH = 'high',             // 60-80% ambiguity
  VERY_HIGH = 'very_high'    // 80-100% ambiguity
}

/**
 * Question priority levels
 */
export enum QuestionPriority {
  CRITICAL = 'critical',     // Must answer to proceed
  HIGH = 'high',            // Important for quality
  MEDIUM = 'medium',        // Helpful but not essential
  LOW = 'low',             // Nice to have
  OPTIONAL = 'optional'     // Can skip without impact
}

/**
 * Question categories for organization
 */
export enum QuestionCategory {
  FUNCTIONAL = 'functional',
  NON_FUNCTIONAL = 'non_functional',
  CONSTRAINTS = 'constraints',
  SUCCESS_CRITERIA = 'success_criteria',
  USER_CONTEXT = 'user_context',
  SCALE_PERFORMANCE = 'scale_performance',
  SECURITY_COMPLIANCE = 'security_compliance',
  INTEGRATION = 'integration',
  DATA_FLOW = 'data_flow',
  UI_UX = 'ui_ux',
  BUSINESS_LOGIC = 'business_logic',
  TECHNICAL_STACK = 'technical_stack',
  TIMELINE = 'timeline',
  BUDGET = 'budget',
  MAINTENANCE = 'maintenance'
}

/**
 * Conversation states
 */
export enum ConversationState {
  INITIALIZED = 'initialized',
  ANALYZING = 'analyzing',
  QUESTIONING = 'questioning',
  PROCESSING = 'processing',
  CLARIFYING = 'clarifying',
  FINALIZING = 'finalizing',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  ERROR = 'error'
}

/**
 * Domain types for specialized questioning
 */
export enum DomainType {
  WEB_APP = 'web_app',
  MOBILE_APP = 'mobile_app',
  API_SERVICE = 'api_service',
  DATA_PIPELINE = 'data_pipeline',
  ML_MODEL = 'ml_model',
  BLOCKCHAIN = 'blockchain',
  IOT_SYSTEM = 'iot_system',
  GAME_DEV = 'game_dev',
  DESKTOP_APP = 'desktop_app',
  EMBEDDED_SYSTEM = 'embedded_system',
  CLOUD_INFRA = 'cloud_infra',
  DEVOPS = 'devops',
  SECURITY = 'security',
  ANALYTICS = 'analytics',
  GENERAL = 'general'
}

/**
 * Answer types for validation
 */
export enum AnswerType {
  YES_NO = 'yes_no',
  MULTIPLE_CHOICE = 'multiple_choice',
  TEXT = 'text',
  NUMBER = 'number',
  DATE = 'date',
  RANGE = 'range',
  LIST = 'list',
  JSON = 'json',
  CODE = 'code',
  FILE = 'file',
  URL = 'url'
}

/**
 * Represents an identified assumption in the prompt
 */
export interface Assumption {
  id: string;
  text: string;
  confidence: number;
  impact: 'low' | 'medium' | 'high';
  requiresValidation: boolean;
  suggestedQuestion?: string;
  metadata?: Record<string, any>;
}

/**
 * Represents an ambiguous term or concept
 */
export interface AmbiguousTerm {
  term: string;
  context: string;
  possibleMeanings: string[];
  recommendedClarification: string;
  position: {
    start: number;
    end: number;
  };
}

/**
 * Missing requirement types
 */
export type RequirementType = 
  | 'functionality'
  | 'performance'
  | 'security'
  | 'scalability'
  | 'usability'
  | 'reliability'
  | 'compatibility'
  | 'maintainability'
  | 'portability'
  | 'data_requirements'
  | 'integration_points'
  | 'deployment'
  | 'monitoring'
  | 'testing'
  | 'documentation';

/**
 * Ambiguity analysis result
 */
export interface AmbiguityAnalysis {
  vaguenessScore: number;              // 0-1 scale
  ambiguityLevel: AmbiguityLevel;
  missingRequirements: RequirementType[];
  ambiguousTerms: AmbiguousTerm[];
  assumptions: Assumption[];
  clarificationNeeded: boolean;
  estimatedQuestions: number;
  confidence: number;
  suggestions: string[];
  domainHints: DomainType[];
  complexity: ComplexityLevel;
  metadata: {
    wordCount: number;
    sentenceCount: number;
    technicalTerms: string[];
    entities: string[];
    sentiment: number;
    language: string;
  };
}

/**
 * Question template for reusable questions
 */
export interface QuestionTemplate {
  id: string;
  category: QuestionCategory;
  domain: DomainType[];
  text: string;
  priority: QuestionPriority;
  answerType: AnswerType;
  validationRules?: ValidationRule[];
  defaultValue?: any;
  placeholder?: string;
  options?: string[];
  helpText?: string;
  dependencies?: string[];  // IDs of questions this depends on
  conditions?: QuestionCondition[];
  metadata?: Record<string, any>;
}

/**
 * Validation rule for answers
 */
export interface ValidationRule {
  type: 'required' | 'min' | 'max' | 'pattern' | 'custom';
  value?: any;
  message: string;
  validator?: (value: any) => boolean;
}

/**
 * Condition for showing a question
 */
export interface QuestionCondition {
  questionId: string;
  operator: '==' | '!=' | '>' | '<' | 'contains' | 'matches';
  value: any;
}

/**
 * Generated question for user
 */
export interface Question {
  id: string;
  text: string;
  category: QuestionCategory;
  priority: QuestionPriority;
  answerType: AnswerType;
  required: boolean;
  order: number;
  options?: string[];
  defaultValue?: any;
  placeholder?: string;
  helpText?: string;
  validationRules?: ValidationRule[];
  followUpQuestions?: string[];  // Question IDs that may follow
  parentQuestionId?: string;
  metadata?: {
    source: 'template' | 'generated' | 'learned';
    confidence: number;
    domain?: DomainType;
    relatedTerms?: string[];
  };
}

/**
 * User's answer to a question
 */
export interface Answer {
  questionId: string;
  value: any;
  timestamp: Date;
  confidence?: number;  // User's confidence in their answer
  needsFollowUp?: boolean;
  metadata?: Record<string, any>;
}

/**
 * Conversation session tracking
 */
export interface ConversationSession {
  id: string;
  promptId: string;
  originalPrompt: string;
  state: ConversationState;
  startTime: Date;
  lastUpdateTime: Date;
  completionTime?: Date;
  
  // Analysis results
  ambiguityAnalysis: AmbiguityAnalysis;
  detectedDomain: DomainType;
  
  // Q&A tracking
  questions: Question[];
  answers: Answer[];
  skippedQuestions: string[];
  
  // Context building
  requirements: RequirementContext;
  clarifiedPrompt?: string;
  generatedContract?: USAContract;
  
  // Metrics
  metrics: {
    totalQuestions: number;
    answeredQuestions: number;
    clarificationRounds: number;
    userSatisfactionScore?: number;
    timeToComplete?: number;
    confidenceProgression: number[];
  };
  
  // Session management
  isActive: boolean;
  isPaused: boolean;
  canResume: boolean;
  expiresAt?: Date;
  
  metadata?: Record<string, any>;
}

/**
 * Requirement context built from clarification
 */
export interface RequirementContext {
  functional: FunctionalRequirement[];
  nonFunctional: NonFunctionalRequirement[];
  constraints: Constraint[];
  successCriteria: SuccessCriterion[];
  userContext: UserContext;
  technicalContext: TechnicalContext;
  businessContext: BusinessContext;
  confidence: number;
  completeness: number;
}

/**
 * Functional requirement
 */
export interface FunctionalRequirement {
  id: string;
  title: string;
  description: string;
  priority: 'must' | 'should' | 'could' | 'wont';
  acceptance: string[];
  dependencies?: string[];
  metadata?: Record<string, any>;
}

/**
 * Non-functional requirement
 */
export interface NonFunctionalRequirement {
  id: string;
  category: string;
  requirement: string;
  metric: string;
  target: any;
  priority: 'critical' | 'high' | 'medium' | 'low';
  metadata?: Record<string, any>;
}

/**
 * System constraint
 */
export interface Constraint {
  id: string;
  type: 'technical' | 'business' | 'regulatory' | 'resource';
  description: string;
  impact: 'blocker' | 'major' | 'minor';
  mitigation?: string;
}

/**
 * Success criterion
 */
export interface SuccessCriterion {
  id: string;
  description: string;
  metric: string;
  target: any;
  timeframe?: string;
  verificationMethod: string;
}

/**
 * User context information
 */
export interface UserContext {
  targetUsers: string[];
  userCount?: number;
  userExpertise: 'beginner' | 'intermediate' | 'expert';
  accessibilityRequirements?: string[];
  locales?: string[];
  devices?: string[];
}

/**
 * Technical context
 */
export interface TechnicalContext {
  stack?: string[];
  platforms?: string[];
  integrations?: string[];
  dataVolume?: string;
  performanceTargets?: Record<string, any>;
  securityRequirements?: string[];
  complianceStandards?: string[];
}

/**
 * Business context
 */
export interface BusinessContext {
  objectives?: string[];
  timeline?: {
    start?: Date;
    end?: Date;
    milestones?: Array<{ date: Date; description: string }>;
  };
  budget?: {
    min?: number;
    max?: number;
    currency?: string;
  };
  stakeholders?: string[];
  successMetrics?: string[];
}

/**
 * Clarification result
 */
export interface ClarificationResult {
  sessionId: string;
  originalPrompt: string;
  clarifiedPrompt: string;
  requirements: RequirementContext;
  confidence: number;
  completeness: number;
  
  // Generated outputs
  task?: BMadTask;
  contract?: USAContract;
  
  // Process metrics
  metrics: {
    questionsAsked: number;
    questionsAnswered: number;
    clarificationRounds: number;
    totalTime: number;
    userSatisfaction?: number;
  };
  
  // Learning data
  learningData?: {
    successfulPatterns: string[];
    improvementSuggestions: string[];
    domainInsights: Record<string, any>;
  };
  
  metadata?: Record<string, any>;
}

/**
 * Learning pattern for improvement
 */
export interface LearningPattern {
  id: string;
  domain: DomainType;
  promptPattern: string;
  successfulQuestions: string[];
  averageQuestionsNeeded: number;
  successRate: number;
  lastUsed: Date;
  useCount: number;
  metadata?: Record<string, any>;
}

/**
 * Question bank entry
 */
export interface QuestionBankEntry {
  template: QuestionTemplate;
  domain: DomainType[];
  category: QuestionCategory;
  successRate: number;
  useCount: number;
  averageValue: number;  // How valuable the answer typically is
  lastUpdated: Date;
  tags?: string[];
  relatedQuestions?: string[];
}

/**
 * LLM configuration for AI-powered clarification
 */
export interface LLMConfig {
  provider: 'openai' | 'anthropic' | 'local';
  model: string;
  apiKey?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  retryConfig?: {
    maxRetries: number;
    retryDelay: number;
    backoffMultiplier: number;
  };
}

/**
 * Clarification engine configuration
 */
export interface ClarificationConfig {
  maxQuestions: number;              // Maximum questions per session
  maxRounds: number;                // Maximum clarification rounds
  questionTimeout: number;          // Timeout for each question (ms)
  sessionTimeout: number;           // Overall session timeout (ms)
  minConfidence: number;           // Minimum confidence to proceed
  enableLearning: boolean;        // Enable pattern learning
  enableLLM: boolean;             // Enable LLM integration
  llmConfig?: LLMConfig;          // LLM configuration
  cacheEnabled: boolean;          // Enable response caching
  cacheTTL: number;              // Cache time-to-live (ms)
  persistence: {
    enabled: boolean;
    path?: string;
    autoSave: boolean;
    saveInterval: number;
  };
  analytics: {
    enabled: boolean;
    trackPatterns: boolean;
    trackSuccess: boolean;
  };
}

/**
 * Clarification statistics
 */
export interface ClarificationStats {
  totalSessions: number;
  completedSessions: number;
  abandonedSessions: number;
  averageQuestions: number;
  averageTime: number;
  averageConfidence: number;
  successRate: number;
  domainDistribution: Record<DomainType, number>;
  categoryDistribution: Record<QuestionCategory, number>;
  topPatterns: LearningPattern[];
  improvementTrends: Array<{
    date: Date;
    metric: string;
    value: number;
  }>;
}

/**
 * Export all types
 */
// Removed circular export - events are now in @forge/bmad-interfaces
export * from './errors';
