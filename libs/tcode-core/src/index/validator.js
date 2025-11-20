/**
 * @module @forge/tcode-core/index/validator
 * @fileoverview Index validator for T-Code entries
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
/**
 * Index validator for ensuring data integrity
 */
export class IndexValidator {
    rules;
    stats = {
        validated: 0,
        valid: 0,
        invalid: 0,
        warnings: 0
    };
    constructor(rules = {}) {
        this.rules = {
            minSize: 0,
            maxSize: 100 * 1024 * 1024, // 100MB
            requiredFields: [],
            allowedAlgorithms: ['blake3', 'sha256', 'xxhash'],
            maxTagLength: 50,
            maxMetadataSize: 10000,
            ...rules
        };
    }
    /**
     * Validate a T-Code hash format
     * @param hash - Hash to validate
     * @returns True if valid
     */
    validateHash(hash) {
        if (!hash || typeof hash !== 'string') {
            return false;
        }
        // Check for valid hash formats
        // Blake3/SHA256: 64 hex chars
        // xxHash: 16 hex chars
        return /^[a-f0-9]{16}$/i.test(hash) || /^[a-f0-9]{64}$/i.test(hash);
    }
    /**
     * Validate an index entry
     * @param entry - Entry to validate
     * @returns Validation result
     */
    validateEntry(entry) {
        this.stats.validated++;
        const errors = [];
        const warnings = [];
        // Validate required fields
        if (entry.size === undefined || entry.size === null) {
            errors.push('Missing required field: size');
        }
        if (entry.timestamp === undefined || entry.timestamp === null) {
            errors.push('Missing required field: timestamp');
        }
        // Validate size constraints
        if (entry.size < this.rules.minSize) {
            errors.push(`Size ${entry.size} below minimum ${this.rules.minSize}`);
        }
        if (entry.size > this.rules.maxSize) {
            errors.push(`Size ${entry.size} exceeds maximum ${this.rules.maxSize}`);
        }
        // Validate timestamp
        if (entry.timestamp < 0 || entry.timestamp > Date.now() + 86400000) {
            warnings.push(`Suspicious timestamp: ${entry.timestamp}`);
        }
        // Validate algorithm
        if (entry.algorithm && !this.rules.allowedAlgorithms.includes(entry.algorithm)) {
            errors.push(`Invalid algorithm: ${entry.algorithm}`);
        }
        // Validate tags
        if (entry.tags) {
            if (!Array.isArray(entry.tags)) {
                errors.push('Tags must be an array');
            }
            else {
                for (const tag of entry.tags) {
                    if (typeof tag !== 'string') {
                        errors.push(`Invalid tag type: ${typeof tag}`);
                    }
                    else if (tag.length > this.rules.maxTagLength) {
                        warnings.push(`Tag too long: ${tag.substring(0, 20)}...`);
                    }
                }
            }
        }
        // Validate metadata
        if (entry.metadata) {
            const metadataSize = JSON.stringify(entry.metadata).length;
            if (metadataSize > this.rules.maxMetadataSize) {
                warnings.push(`Metadata too large: ${metadataSize} bytes`);
            }
        }
        // Validate tenant ID format
        if (entry.tenantId && typeof entry.tenantId !== 'string') {
            errors.push('Tenant ID must be a string');
        }
        // Update statistics
        const valid = errors.length === 0;
        if (valid) {
            this.stats.valid++;
        }
        else {
            this.stats.invalid++;
        }
        if (warnings.length > 0) {
            this.stats.warnings++;
        }
        return {
            valid,
            errors,
            warnings
        };
    }
    /**
     * Validate a batch of entries
     * @param entries - Map of hash to entry
     * @returns Batch validation results
     */
    validateBatch(entries) {
        const results = new Map();
        for (const [hash, entry] of entries) {
            // Validate hash
            if (!this.validateHash(hash)) {
                results.set(hash, {
                    valid: false,
                    errors: [`Invalid hash format: ${hash}`],
                    warnings: []
                });
                continue;
            }
            // Validate entry
            results.set(hash, this.validateEntry(entry));
        }
        return results;
    }
    /**
     * Validate index consistency
     * @param index - Index to validate
     * @returns Consistency check results
     */
    async validateConsistency(index) {
        const issues = [];
        const seenHashes = new Set();
        const duplicates = [];
        const orphans = [];
        for (const [hash, entry] of index) {
            // Check for duplicates
            if (seenHashes.has(hash)) {
                duplicates.push(hash);
                issues.push(`Duplicate hash: ${hash}`);
            }
            seenHashes.add(hash);
            // Validate entry
            const result = this.validateEntry(entry);
            if (!result.valid) {
                issues.push(`Invalid entry ${hash}: ${result.errors.join(', ')}`);
            }
            // Check for orphaned references
            if (entry.metadata?.parentHash) {
                const parentHash = entry.metadata.parentHash;
                if (!index.has(parentHash)) {
                    orphans.push(hash);
                    issues.push(`Orphaned reference: ${hash} -> ${parentHash}`);
                }
            }
        }
        return {
            consistent: issues.length === 0,
            issues,
            duplicates,
            orphans
        };
    }
    /**
     * Sanitize an entry to fix common issues
     * @param entry - Entry to sanitize
     * @returns Sanitized entry
     */
    sanitizeEntry(entry) {
        const sanitized = { ...entry };
        // Ensure required fields
        if (!sanitized.size || sanitized.size < 0) {
            sanitized.size = 0;
        }
        if (!sanitized.timestamp || sanitized.timestamp < 0) {
            sanitized.timestamp = Date.now();
        }
        // Sanitize tags
        if (sanitized.tags) {
            sanitized.tags = sanitized.tags
                .filter(tag => typeof tag === 'string' && tag.length > 0)
                .map(tag => tag.substring(0, this.rules.maxTagLength));
        }
        // Limit metadata size
        if (sanitized.metadata) {
            const metadataStr = JSON.stringify(sanitized.metadata);
            if (metadataStr.length > this.rules.maxMetadataSize) {
                // Truncate metadata
                delete sanitized.metadata;
            }
        }
        return sanitized;
    }
    /**
     * Get validation statistics
     */
    getStats() {
        return { ...this.stats };
    }
    /**
     * Reset validation statistics
     */
    resetStats() {
        this.stats = {
            validated: 0,
            valid: 0,
            invalid: 0,
            warnings: 0
        };
    }
    /**
     * Update validation rules
     * @param rules - New rules to merge
     */
    updateRules(rules) {
        this.rules = { ...this.rules, ...rules };
    }
    /**
     * Get current validation rules
     */
    getRules() {
        return { ...this.rules };
    }
}
//# sourceMappingURL=validator.js.map