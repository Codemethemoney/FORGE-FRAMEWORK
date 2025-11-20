"use strict";
/**
 * @fileoverview B-Mad Validator System Interface Definitions
 * @module @forge/bmad-interfaces/validator
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidationEventType = exports.ValidationStatus = exports.ValidationType = exports.ValidationSeverity = exports.ValidationPhase = void 0;
/**
 * Validation phases in the B-Mad pipeline
 */
var ValidationPhase;
(function (ValidationPhase) {
    ValidationPhase["PRE_CLARIFICATION"] = "pre_clarification";
    ValidationPhase["POST_CLARIFICATION"] = "post_clarification";
    ValidationPhase["PRE_DECOMPOSITION"] = "pre_decomposition";
    ValidationPhase["POST_DECOMPOSITION"] = "post_decomposition";
    ValidationPhase["PRE_MAPPING"] = "pre_mapping";
    ValidationPhase["POST_MAPPING"] = "post_mapping";
    ValidationPhase["PRE_EXECUTION"] = "pre_execution";
    ValidationPhase["POST_EXECUTION"] = "post_execution";
    ValidationPhase["PRE_AGGREGATION"] = "pre_aggregation";
    ValidationPhase["POST_AGGREGATION"] = "post_aggregation";
})(ValidationPhase || (exports.ValidationPhase = ValidationPhase = {}));
/**
 * Severity levels for validation issues
 */
var ValidationSeverity;
(function (ValidationSeverity) {
    ValidationSeverity["CRITICAL"] = "critical";
    ValidationSeverity["ERROR"] = "error";
    ValidationSeverity["WARNING"] = "warning";
    ValidationSeverity["INFO"] = "info";
    ValidationSeverity["DEBUG"] = "debug";
})(ValidationSeverity || (exports.ValidationSeverity = ValidationSeverity = {}));
/**
 * Validation rule types
 */
var ValidationType;
(function (ValidationType) {
    ValidationType["SCHEMA"] = "schema";
    ValidationType["BUSINESS_RULE"] = "business_rule";
    ValidationType["DEPENDENCY"] = "dependency";
    ValidationType["PERFORMANCE"] = "performance";
    ValidationType["SECURITY"] = "security";
    ValidationType["COMPLIANCE"] = "compliance";
    ValidationType["COMPLETENESS"] = "completeness";
    ValidationType["CONSISTENCY"] = "consistency";
    ValidationType["CUSTOM"] = "custom";
})(ValidationType || (exports.ValidationType = ValidationType = {}));
/**
 * Validation status
 */
var ValidationStatus;
(function (ValidationStatus) {
    ValidationStatus["PENDING"] = "pending";
    ValidationStatus["RUNNING"] = "running";
    ValidationStatus["PASSED"] = "passed";
    ValidationStatus["FAILED"] = "failed";
    ValidationStatus["SKIPPED"] = "skipped";
    ValidationStatus["TIMEOUT"] = "timeout";
    ValidationStatus["ERROR"] = "error";
})(ValidationStatus || (exports.ValidationStatus = ValidationStatus = {}));
/**
 * Validation event types
 */
var ValidationEventType;
(function (ValidationEventType) {
    ValidationEventType["VALIDATION_STARTED"] = "validation:started";
    ValidationEventType["VALIDATION_COMPLETED"] = "validation:completed";
    ValidationEventType["VALIDATION_FAILED"] = "validation:failed";
    ValidationEventType["CHECKPOINT_STARTED"] = "checkpoint:started";
    ValidationEventType["CHECKPOINT_COMPLETED"] = "checkpoint:completed";
    ValidationEventType["CHECKPOINT_FAILED"] = "checkpoint:failed";
    ValidationEventType["CRITERION_PASSED"] = "criterion:passed";
    ValidationEventType["CRITERION_FAILED"] = "criterion:failed";
    ValidationEventType["RECURSION_STARTED"] = "recursion:started";
    ValidationEventType["RECURSION_COMPLETED"] = "recursion:completed";
    ValidationEventType["CONFIDENCE_CALCULATED"] = "confidence:calculated";
    ValidationEventType["CACHE_HIT"] = "cache:hit";
    ValidationEventType["CACHE_MISS"] = "cache:miss";
    ValidationEventType["RETRY_ATTEMPTED"] = "retry:attempted";
    ValidationEventType["TIMEOUT_OCCURRED"] = "timeout:occurred";
})(ValidationEventType || (exports.ValidationEventType = ValidationEventType = {}));
//# sourceMappingURL=validator.interface.js.map