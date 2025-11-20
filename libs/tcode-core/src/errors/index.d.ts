/**
 * @module @forge/tcode-core/errors
 * @fileoverview T-Code system error classes
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
/**
 * Base error class for all T-Code errors
 */
export declare class TCodeError extends Error {
    readonly code: string;
    readonly timestamp: number;
    readonly context?: Record<string, any>;
    constructor(message: string, code?: string, context?: Record<string, any>);
    toJSON(): {
        name: string;
        message: string;
        code: string;
        timestamp: number;
        context: Record<string, any> | undefined;
        stack: string | undefined;
    };
}
/**
 * Error thrown when hashing operations fail
 */
export declare class HashingError extends TCodeError {
    constructor(message: string, context?: Record<string, any>);
}
/**
 * Error thrown when indexing operations fail
 */
export declare class IndexingError extends TCodeError {
    constructor(message: string, context?: Record<string, any>);
}
/**
 * Error thrown when storage operations fail
 */
export declare class StorageError extends TCodeError {
    constructor(message: string, context?: Record<string, any>);
}
/**
 * Error thrown when retrieval operations fail
 */
export declare class RetrievalError extends TCodeError {
    constructor(message: string, context?: Record<string, any>);
}
/**
 * Error thrown when validation fails
 */
export declare class ValidationError extends TCodeError {
    constructor(message: string, context?: Record<string, any>);
}
/**
 * Error thrown when SLA thresholds are violated
 */
export declare class SLAViolationError extends TCodeError {
    readonly operation: string;
    readonly threshold: number;
    readonly actual: number;
    constructor(operation: string, threshold: number, actual: number);
}
/**
 * Error thrown when memory pressure is detected
 */
export declare class MemoryPressureError extends TCodeError {
    readonly usage: number;
    readonly limit: number;
    constructor(message: string, usage: number, limit: number);
}
//# sourceMappingURL=index.d.ts.map