"use strict";
/**
 * @fileoverview B-Mad Confidence System Interface Definitions
 * @module @forge/bmad-interfaces/confidence
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConfidenceLevel = void 0;
exports.isValidConfidenceScore = isValidConfidenceScore;
exports.getConfidenceLevel = getConfidenceLevel;
exports.normalizeConfidenceScore = normalizeConfidenceScore;
/**
 * Confidence level categories
 */
var ConfidenceLevel;
(function (ConfidenceLevel) {
    ConfidenceLevel["VERY_LOW"] = "very_low";
    ConfidenceLevel["LOW"] = "low";
    ConfidenceLevel["MODERATE"] = "moderate";
    ConfidenceLevel["HIGH"] = "high";
    ConfidenceLevel["VERY_HIGH"] = "very_high";
})(ConfidenceLevel || (exports.ConfidenceLevel = ConfidenceLevel = {}));
/**
 * Utility functions
 */
function isValidConfidenceScore(score) {
    return typeof score === 'number' && score >= 0 && score <= 1;
}
function getConfidenceLevel(score) {
    if (score < 0.2)
        return ConfidenceLevel.VERY_LOW;
    if (score < 0.4)
        return ConfidenceLevel.LOW;
    if (score < 0.6)
        return ConfidenceLevel.MODERATE;
    if (score < 0.8)
        return ConfidenceLevel.HIGH;
    return ConfidenceLevel.VERY_HIGH;
}
function normalizeConfidenceScore(score) {
    return Math.max(0, Math.min(1, score));
}
//# sourceMappingURL=confidence.interface.js.map