"use strict";
/**
 * @module @forge/tcode-interfaces/types
 * @fileoverview Core T-Code type definitions
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TCodeErrorCode = void 0;
// ============================================================================
// Error Types
// ============================================================================
/**
 * T-Code error codes
 */
var TCodeErrorCode;
(function (TCodeErrorCode) {
    TCodeErrorCode["HASH_ERROR"] = "HASH_ERROR";
    TCodeErrorCode["STORAGE_ERROR"] = "STORAGE_ERROR";
    TCodeErrorCode["RETRIEVAL_ERROR"] = "RETRIEVAL_ERROR";
    TCodeErrorCode["INDEX_ERROR"] = "INDEX_ERROR";
    TCodeErrorCode["VALIDATION_ERROR"] = "VALIDATION_ERROR";
    TCodeErrorCode["SLA_VIOLATION"] = "SLA_VIOLATION";
    TCodeErrorCode["MEMORY_PRESSURE"] = "MEMORY_PRESSURE";
    TCodeErrorCode["CIRCUIT_BREAKER"] = "CIRCUIT_BREAKER";
    TCodeErrorCode["TIMEOUT"] = "TIMEOUT";
    TCodeErrorCode["NOT_FOUND"] = "NOT_FOUND";
    TCodeErrorCode["ACCESS_DENIED"] = "ACCESS_DENIED";
    TCodeErrorCode["QUOTA_EXCEEDED"] = "QUOTA_EXCEEDED";
})(TCodeErrorCode || (exports.TCodeErrorCode = TCodeErrorCode = {}));
//# sourceMappingURL=types.js.map