"use strict";
/**
 * @fileoverview Core types for B-Mad Task-to-Contract Mapper
 * @module @forge/bmad-mapper/types
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstraintStrategy = exports.TemplateStrategy = exports.ConfidenceLevel = exports.MappingMode = exports.MappingDirection = void 0;
/**
 * Mapping direction for bidirectional transformation
 */
var MappingDirection;
(function (MappingDirection) {
    MappingDirection["TASK_TO_CONTRACT"] = "task_to_contract";
    MappingDirection["CONTRACT_TO_TASK"] = "contract_to_task";
})(MappingDirection || (exports.MappingDirection = MappingDirection = {}));
/**
 * Mapping mode for different strategies
 */
var MappingMode;
(function (MappingMode) {
    MappingMode["STRICT"] = "strict";
    MappingMode["LENIENT"] = "lenient";
    MappingMode["ADAPTIVE"] = "adaptive"; // Learns from patterns
})(MappingMode || (exports.MappingMode = MappingMode = {}));
/**
 * Mapping confidence levels
 */
var ConfidenceLevel;
(function (ConfidenceLevel) {
    ConfidenceLevel[ConfidenceLevel["VERY_LOW"] = 0.2] = "VERY_LOW";
    ConfidenceLevel[ConfidenceLevel["LOW"] = 0.4] = "LOW";
    ConfidenceLevel[ConfidenceLevel["MEDIUM"] = 0.6] = "MEDIUM";
    ConfidenceLevel[ConfidenceLevel["HIGH"] = 0.8] = "HIGH";
    ConfidenceLevel[ConfidenceLevel["VERY_HIGH"] = 0.95] = "VERY_HIGH";
})(ConfidenceLevel || (exports.ConfidenceLevel = ConfidenceLevel = {}));
/**
 * Template selection strategy
 */
var TemplateStrategy;
(function (TemplateStrategy) {
    TemplateStrategy["PATTERN_BASED"] = "pattern_based";
    TemplateStrategy["SIMILARITY"] = "similarity";
    TemplateStrategy["RULE_BASED"] = "rule_based";
    TemplateStrategy["HYBRID"] = "hybrid";
})(TemplateStrategy || (exports.TemplateStrategy = TemplateStrategy = {}));
/**
 * Constraint propagation strategy
 */
var ConstraintStrategy;
(function (ConstraintStrategy) {
    ConstraintStrategy["FORWARD"] = "forward";
    ConstraintStrategy["BACKWARD"] = "backward";
    ConstraintStrategy["BIDIRECTIONAL"] = "bidirectional";
})(ConstraintStrategy || (exports.ConstraintStrategy = ConstraintStrategy = {}));
//# sourceMappingURL=mapper.types.js.map