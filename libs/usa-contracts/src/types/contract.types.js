"use strict";
/**
 * US-A Contract System Type Definitions
 * Zero-ambiguity contract specifications with deterministic validation
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.isUSAContract = isUSAContract;
exports.isValidContractStatus = isValidContractStatus;
exports.isValidPriority = isValidPriority;
// Export type guards
function isUSAContract(obj) {
    return obj &&
        typeof obj === 'object' &&
        obj.metadata &&
        obj.intent &&
        obj.scope &&
        Array.isArray(obj.acceptanceCriteria);
}
function isValidContractStatus(status) {
    return ['draft', 'proposed', 'approved', 'active', 'completed', 'rejected'].includes(status);
}
function isValidPriority(priority) {
    return ['critical', 'high', 'medium', 'low'].includes(priority);
}
//# sourceMappingURL=contract.types.js.map