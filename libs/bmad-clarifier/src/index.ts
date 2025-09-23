/**
 * @file index.ts
 * @description Main entry point for the B-Mad Clarification Engine
 * @version 1.0.0
 * @license MIT
 */

// Main engine
export { ClarificationEngine, getClarificationEngine } from './engine/clarification-engine';

// Types
export * from './types/clarification.types';
export * from './types/events';
export * from './types/errors';

// Core components
export { AmbiguityAnalyzer } from './analyzer/ambiguity-analyzer';
export { QuestionGenerator } from './generator/question-generator';
export { ConversationManager } from './conversation/conversation-manager';
export { QuestionBank } from './banks/question-bank';
export { PatternLearner } from './learning/pattern-learner';
export { LLMIntegration } from './integrations/llm-integration';

// Utilities
export * from './utils/validation-utils';

// Version
export const VERSION = '1.0.0';

// Default export
export default ClarificationEngine;
