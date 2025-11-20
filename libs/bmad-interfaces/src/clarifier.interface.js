"use strict";
/**
 * @module @forge/bmad-interfaces/clarifier
 * @fileoverview Clarifier interface definitions
 * @description Shared types for B-Mad Clarifier to break circular dependencies
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClarificationEventType = exports.DomainType = exports.AnswerType = exports.QuestionCategory = exports.QuestionPriority = exports.AmbiguityLevel = void 0;
/**
 * Ambiguity levels for prompt analysis
 */
var AmbiguityLevel;
(function (AmbiguityLevel) {
    AmbiguityLevel["CLEAR"] = "clear";
    AmbiguityLevel["LOW"] = "low";
    AmbiguityLevel["MEDIUM"] = "medium";
    AmbiguityLevel["HIGH"] = "high";
    AmbiguityLevel["VERY_HIGH"] = "very_high"; // 80-100% ambiguity
})(AmbiguityLevel || (exports.AmbiguityLevel = AmbiguityLevel = {}));
/**
 * Question priority levels
 */
var QuestionPriority;
(function (QuestionPriority) {
    QuestionPriority["CRITICAL"] = "critical";
    QuestionPriority["HIGH"] = "high";
    QuestionPriority["MEDIUM"] = "medium";
    QuestionPriority["LOW"] = "low";
    QuestionPriority["OPTIONAL"] = "optional"; // Can skip without impact
})(QuestionPriority || (exports.QuestionPriority = QuestionPriority = {}));
/**
 * Question categories for organization
 */
var QuestionCategory;
(function (QuestionCategory) {
    QuestionCategory["FUNCTIONAL"] = "functional";
    QuestionCategory["NON_FUNCTIONAL"] = "non_functional";
    QuestionCategory["CONSTRAINTS"] = "constraints";
    QuestionCategory["SUCCESS_CRITERIA"] = "success_criteria";
    QuestionCategory["USER_CONTEXT"] = "user_context";
    QuestionCategory["SCALE_PERFORMANCE"] = "scale_performance";
    QuestionCategory["SECURITY_COMPLIANCE"] = "security_compliance";
    QuestionCategory["INTEGRATION"] = "integration";
    QuestionCategory["DATA_FLOW"] = "data_flow";
    QuestionCategory["UI_UX"] = "ui_ux";
    QuestionCategory["BUSINESS_LOGIC"] = "business_logic";
    QuestionCategory["TECHNICAL_STACK"] = "technical_stack";
    QuestionCategory["TIMELINE"] = "timeline";
    QuestionCategory["BUDGET"] = "budget";
    QuestionCategory["MAINTENANCE"] = "maintenance";
})(QuestionCategory || (exports.QuestionCategory = QuestionCategory = {}));
/**
 * Answer types for questions
 */
var AnswerType;
(function (AnswerType) {
    AnswerType["TEXT"] = "text";
    AnswerType["NUMBER"] = "number";
    AnswerType["BOOLEAN"] = "boolean";
    AnswerType["SELECT"] = "select";
    AnswerType["MULTISELECT"] = "multiselect";
    AnswerType["DATE"] = "date";
    AnswerType["RANGE"] = "range";
    AnswerType["CODE"] = "code";
    AnswerType["FILE"] = "file";
    AnswerType["JSON"] = "json";
})(AnswerType || (exports.AnswerType = AnswerType = {}));
/**
 * Domain types detected in prompts
 */
var DomainType;
(function (DomainType) {
    DomainType["WEB"] = "web";
    DomainType["MOBILE"] = "mobile";
    DomainType["DESKTOP"] = "desktop";
    DomainType["API"] = "api";
    DomainType["DATABASE"] = "database";
    DomainType["DEVOPS"] = "devops";
    DomainType["AI_ML"] = "ai_ml";
    DomainType["BLOCKCHAIN"] = "blockchain";
    DomainType["IOT"] = "iot";
    DomainType["CLOUD"] = "cloud";
    DomainType["SECURITY"] = "security";
    DomainType["DATA_SCIENCE"] = "data_science";
    DomainType["GAME"] = "game";
    DomainType["EMBEDDED"] = "embedded";
    DomainType["GENERAL"] = "general";
})(DomainType || (exports.DomainType = DomainType = {}));
/**
 * Clarification event types
 */
var ClarificationEventType;
(function (ClarificationEventType) {
    // Session events
    ClarificationEventType["SESSION_STARTED"] = "session:started";
    ClarificationEventType["SESSION_PAUSED"] = "session:paused";
    ClarificationEventType["SESSION_RESUMED"] = "session:resumed";
    ClarificationEventType["SESSION_COMPLETED"] = "session:completed";
    ClarificationEventType["SESSION_CANCELLED"] = "session:cancelled";
    ClarificationEventType["SESSION_ERROR"] = "session:error";
    // Analysis events
    ClarificationEventType["ANALYSIS_STARTED"] = "analysis:started";
    ClarificationEventType["ANALYSIS_COMPLETED"] = "analysis:completed";
    ClarificationEventType["AMBIGUITY_DETECTED"] = "analysis:ambiguity_detected";
    ClarificationEventType["DOMAIN_DETECTED"] = "analysis:domain_detected";
    // Question events
    ClarificationEventType["QUESTION_GENERATED"] = "question:generated";
    ClarificationEventType["QUESTION_ASKED"] = "question:asked";
    ClarificationEventType["QUESTION_ANSWERED"] = "question:answered";
    ClarificationEventType["QUESTION_SKIPPED"] = "question:skipped";
    ClarificationEventType["QUESTION_TIMEOUT"] = "question:timeout";
    // Clarification events
    ClarificationEventType["CLARIFICATION_ROUND_STARTED"] = "clarification:round_started";
    ClarificationEventType["CLARIFICATION_ROUND_COMPLETED"] = "clarification:round_completed";
    ClarificationEventType["CONFIDENCE_UPDATED"] = "clarification:confidence_updated";
    ClarificationEventType["REQUIREMENTS_UPDATED"] = "clarification:requirements_updated";
    // Learning events
    ClarificationEventType["PATTERN_LEARNED"] = "learning:pattern_learned";
    ClarificationEventType["PATTERN_APPLIED"] = "learning:pattern_applied";
    ClarificationEventType["IMPROVEMENT_SUGGESTED"] = "learning:improvement_suggested";
    // Integration events
    ClarificationEventType["LLM_REQUEST"] = "integration:llm_request";
    ClarificationEventType["LLM_RESPONSE"] = "integration:llm_response";
    ClarificationEventType["LLM_ERROR"] = "integration:llm_error";
    // Validation events
    ClarificationEventType["VALIDATION_PASSED"] = "validation:passed";
    ClarificationEventType["VALIDATION_FAILED"] = "validation:failed";
})(ClarificationEventType || (exports.ClarificationEventType = ClarificationEventType = {}));
//# sourceMappingURL=clarifier.interface.js.map