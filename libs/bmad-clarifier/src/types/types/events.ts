/**
 * @file events.ts
 * @description Event definitions for the Clarification Engine
 * @version 1.0.0
 * @license MIT
 */

// Re-export event types from interfaces package to avoid circular dependency
export {
  ClarificationEventType,
  AmbiguityLevel,
  QuestionPriority,
  QuestionCategory,
  AnswerType,
  DomainType,
  IQuestion,
  IAnswer,
  IAmbiguityAnalysis,
  IConversationState
} from '@forge/bmad-interfaces';

// Import specific types that are still needed (non-circular)
// These will be gradually moved to interfaces as well
export type {
  ConversationState,
  Question,
  Answer,
  AmbiguityAnalysis
} from './clarification.types';

/**
 * Event payload for clarification events
 */
export interface ClarificationEventPayload<T = any> {
  sessionId: string;
  timestamp: Date;
  data: T;
  metadata?: Record<string, any>;
}

/**
 * Session started event payload
 */
export interface SessionStartedPayload {
  sessionId: string;
  initialPrompt: string;
  userId?: string;
  context?: Record<string, any>;
}

/**
 * Analysis completed event payload
 */
export interface AnalysisCompletedPayload {
  sessionId: string;
  ambiguityLevel: string;
  ambiguityScore: number;
  detectedDomains: string[];
  suggestedQuestions: number;
}

/**
 * Question generated event payload
 */
export interface QuestionGeneratedPayload {
  sessionId: string;
  questionId: string;
  questionText: string;
  priority: string;
  category: string;
}

/**
 * Question answered event payload
 */
export interface QuestionAnsweredPayload {
  sessionId: string;
  questionId: string;
  answer: any;
  answerType: string;
  validationPassed: boolean;
}

/**
 * Confidence updated event payload
 */
export interface ConfidenceUpdatedPayload {
  sessionId: string;
  previousConfidence: number;
  currentConfidence: number;
  delta: number;
  reason: string;
}