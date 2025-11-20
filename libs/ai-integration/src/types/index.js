"use strict";
/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContractViolationError = exports.CostLimitError = exports.CircuitBreakerError = exports.RecursionError = exports.RateLimitError = exports.AIIntegrationError = void 0;
class AIIntegrationError extends Error {
    code;
    details;
    constructor(message, code, details) {
        super(message);
        this.code = code;
        this.details = details;
        this.name = 'AIIntegrationError';
    }
}
exports.AIIntegrationError = AIIntegrationError;
class RateLimitError extends AIIntegrationError {
    constructor(message, details) {
        super(message, 'RATE_LIMIT_EXCEEDED', details);
        this.name = 'RateLimitError';
    }
}
exports.RateLimitError = RateLimitError;
class RecursionError extends AIIntegrationError {
    constructor(message, details) {
        super(message, 'RECURSION_DETECTED', details);
        this.name = 'RecursionError';
    }
}
exports.RecursionError = RecursionError;
class CircuitBreakerError extends AIIntegrationError {
    constructor(message, details) {
        super(message, 'CIRCUIT_BREAKER_OPEN', details);
        this.name = 'CircuitBreakerError';
    }
}
exports.CircuitBreakerError = CircuitBreakerError;
class CostLimitError extends AIIntegrationError {
    constructor(message, details) {
        super(message, 'COST_LIMIT_EXCEEDED', details);
        this.name = 'CostLimitError';
    }
}
exports.CostLimitError = CostLimitError;
class ContractViolationError extends AIIntegrationError {
    constructor(message, details) {
        super(message, 'CONTRACT_VIOLATION', details);
        this.name = 'ContractViolationError';
    }
}
exports.ContractViolationError = ContractViolationError;
//# sourceMappingURL=index.js.map