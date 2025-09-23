/**
 * @module @forge/bmad-interfaces/clarifier
 * @fileoverview Clarifier interface definitions
 * @description Shared types for B-Mad Clarifier to break circular dependencies
 */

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
 * Answer types for questions
 */
export enum AnswerType {
  TEXT = 'text',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  SELECT = 'select',
  MULTISELECT = 'multiselect',
  DATE = 'date',
  RANGE = 'range',
  CODE = 'code',
  FILE = 'file',
  JSON = 'json'
}

/**
 * Domain types detected in prompts
 */
export enum DomainType {
  WEB = 'web',
  MOBILE = 'mobile',
  DESKTOP = 'desktop',
  API = 'api',
  DATABASE = 'database',
  DEVOPS = 'devops',
  AI_ML = 'ai_ml',
  BLOCKCHAIN = 'blockchain',
  IOT = 'iot',
  CLOUD = 'cloud',
  SECURITY = 'security',
  DATA_SCIENCE = 'data_science',
  GAME = 'game',
  EMBEDDED = 'embedded',
  GENERAL = 'general'
}

/**
 * Clarification event types
 */
export enum ClarificationEventType {
  // Session events
  SESSION_STARTED = 'session:started',
  SESSION_PAUSED = 'session:paused',
  SESSION_RESUMED = 'session:resumed',
  SESSION_COMPLETED = 'session:completed',
  SESSION_CANCELLED = 'session:cancelled',
  SESSION_ERROR = 'session:error',

  // Analysis events
  ANALYSIS_STARTED = 'analysis:started',
  ANALYSIS_COMPLETED = 'analysis:completed',
  AMBIGUITY_DETECTED = 'analysis:ambiguity_detected',
  DOMAIN_DETECTED = 'analysis:domain_detected',

  // Question events
  QUESTION_GENERATED = 'question:generated',
  QUESTION_ASKED = 'question:asked',
  QUESTION_ANSWERED = 'question:answered',
  QUESTION_SKIPPED = 'question:skipped',
  QUESTION_TIMEOUT = 'question:timeout',

  // Clarification events
  CLARIFICATION_ROUND_STARTED = 'clarification:round_started',
  CLARIFICATION_ROUND_COMPLETED = 'clarification:round_completed',
  CONFIDENCE_UPDATED = 'clarification:confidence_updated',
  REQUIREMENTS_UPDATED = 'clarification:requirements_updated',

  // Learning events
  PATTERN_LEARNED = 'learning:pattern_learned',
  PATTERN_APPLIED = 'learning:pattern_applied',
  IMPROVEMENT_SUGGESTED = 'learning:improvement_suggested',

  // Integration events
  LLM_REQUEST = 'integration:llm_request',
  LLM_RESPONSE = 'integration:llm_response',
  LLM_ERROR = 'integration:llm_error',

  // Validation events
  VALIDATION_PASSED = 'validation:passed',
  VALIDATION_FAILED = 'validation:failed'
}

/**
 * Base interfaces for Clarifier types
 * These are extracted to break circular dependencies
 */

export interface IQuestion {
  id: string;
  text: string;
  category: QuestionCategory;
  priority: QuestionPriority;
  answerType: AnswerType;
  required: boolean;
  order: number;
}

export interface IAnswer {
  questionId: string;
  value: any;
  timestamp: Date;
}

export interface IAmbiguityAnalysis {
  overallLevel: AmbiguityLevel;
  score: number;
  factors: Array<{
    type: string;
    description: string;
    impact: number;
  }>;
}

export interface IConversationState {
  sessionId: string;
  status: 'active' | 'paused' | 'completed' | 'cancelled';
  currentRound: number;
  confidence: number;
}