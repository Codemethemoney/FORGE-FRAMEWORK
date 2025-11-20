/**
 * @module @forge/tcode-core/core/validator
 * @fileoverview System-wide validation for T-Code integrity
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeIndex, TCodeStorage, ValidationResult, ValidationStats, IntegrityConfig } from '../types';
/**
 * Validator configuration
 */
interface ValidatorConfig {
    index: TCodeIndex;
    storage: TCodeStorage;
    integrity: IntegrityConfig;
}
/**
 * T-Code system validator
 * Performs comprehensive validation of stored content and index integrity
 */
export declare class TCodeValidator {
    private index;
    private storage;
    private integrity;
    private stats;
    constructor(config: ValidatorConfig);
    /**
     * Validate entire system
     */
    validate(): Promise<ValidationResult>;
    /**
     * Validate index integrity
     */
    private validateIndex;
    /**
     * Validate storage integrity
     */
    private validateStorage;
    /**
     * Validate cross-references between index and storage
     */
    private validateCrossReferences;
    /**
     * Validate checksums if integrity checking is enabled
     */
    private validateChecksums;
    /**
     * Validate a single hash
     */
    validateHash(hash: string): Promise<{
        valid: boolean;
        error?: string;
    }>;
    /**
     * Check if hash format is valid
     */
    private isValidHash;
    /**
     * Repair identified issues
     */
    repair(): Promise<{
        repaired: number;
        failed: number;
        actions: string[];
    }>;
    /**
     * Get validation statistics
     */
    getStats(): ValidationStats;
    /**
     * Reset validation statistics
     */
    resetStats(): void;
}
export {};
//# sourceMappingURL=validator.d.ts.map