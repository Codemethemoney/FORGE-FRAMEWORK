/**
 * @module @forge/tcode-core/index/validator
 * @fileoverview Index validator for T-Code entries
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeHash, IndexEntry } from '../types';
/**
 * Validation rules for index entries
 */
interface ValidationRules {
    minSize?: number;
    maxSize?: number;
    requiredFields?: string[];
    allowedAlgorithms?: string[];
    maxTagLength?: number;
    maxMetadataSize?: number;
}
/**
 * Validation result for an entry
 */
interface EntryValidationResult {
    valid: boolean;
    errors: string[];
    warnings: string[];
}
/**
 * Index validator for ensuring data integrity
 */
export declare class IndexValidator {
    private rules;
    private stats;
    constructor(rules?: ValidationRules);
    /**
     * Validate a T-Code hash format
     * @param hash - Hash to validate
     * @returns True if valid
     */
    validateHash(hash: TCodeHash): boolean;
    /**
     * Validate an index entry
     * @param entry - Entry to validate
     * @returns Validation result
     */
    validateEntry(entry: IndexEntry): EntryValidationResult;
    /**
     * Validate a batch of entries
     * @param entries - Map of hash to entry
     * @returns Batch validation results
     */
    validateBatch(entries: Map<TCodeHash, IndexEntry>): Map<TCodeHash, EntryValidationResult>;
    /**
     * Validate index consistency
     * @param index - Index to validate
     * @returns Consistency check results
     */
    validateConsistency(index: Map<TCodeHash, IndexEntry>): Promise<{
        consistent: boolean;
        issues: string[];
        duplicates: string[];
        orphans: string[];
    }>;
    /**
     * Sanitize an entry to fix common issues
     * @param entry - Entry to sanitize
     * @returns Sanitized entry
     */
    sanitizeEntry(entry: IndexEntry): IndexEntry;
    /**
     * Get validation statistics
     */
    getStats(): typeof this.stats;
    /**
     * Reset validation statistics
     */
    resetStats(): void;
    /**
     * Update validation rules
     * @param rules - New rules to merge
     */
    updateRules(rules: Partial<ValidationRules>): void;
    /**
     * Get current validation rules
     */
    getRules(): ValidationRules;
}
export {};
//# sourceMappingURL=validator.d.ts.map