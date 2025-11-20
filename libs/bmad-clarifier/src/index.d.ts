/**
 * @file index.ts
 * @description Main entry point for the B-Mad Clarification Engine
 * @version 1.0.0
 * @license MIT
 */
export { ClarificationEngine, getClarificationEngine } from './engine/clarification-engine';
export * from './types/clarification.types';
export * from './types/events';
export * from './types/errors';
export { AmbiguityAnalyzer } from './analyzer/ambiguity-analyzer';
export { QuestionGenerator } from './generator/question-generator';
export { ConversationManager } from './conversation/conversation-manager';
export { QuestionBank } from './banks/question-bank';
export { PatternLearner } from './learning/pattern-learner';
export { LLMIntegration } from './integrations/llm-integration';
export * from './utils/validation-utils';
export declare const VERSION = "1.0.0";
export default ClarificationEngine;
//# sourceMappingURL=index.d.ts.map