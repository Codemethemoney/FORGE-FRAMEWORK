/**
 * @module @forge/tcode-core/hash/provider
 * @fileoverview Hash provider that manages different hashing implementations
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { HashingError } from '../errors';
import { Blake3Hasher } from './blake3';
import { FallbackHasher } from './fallback';
/**
 * Hash provider that intelligently selects the best hashing implementation
 * Supports Blake3 with hardware acceleration and automatic fallback
 */
export class HashProvider {
    algorithm;
    primaryHasher;
    fallbackHasher;
    metrics = {
        totalHashes: 0,
        fallbackUsed: 0,
        errors: 0,
        totalBytes: 0
    };
    constructor(config) {
        this.algorithm = config.algorithm;
        this.primaryHasher = this.createHasher(config.algorithm, config.hardwareAccelerated);
        if (config.fallbackEnabled) {
            this.fallbackHasher = new FallbackHasher('sha256');
        }
    }
    /**
     * Create a hash provider instance
     * @param config - Provider configuration
     * @returns Configured hash provider
     */
    static async create(config) {
        const provider = new HashProvider(config);
        await provider.initialize();
        return provider;
    }
    /**
     * Initialize the hash provider
     */
    async initialize() {
        try {
            // Test primary hasher
            const testData = new Uint8Array([0, 1, 2, 3, 4]);
            await this.primaryHasher.hash(testData);
            console.info(`[HashProvider] Initialized with ${this.algorithm} algorithm`);
        }
        catch (error) {
            console.error('[HashProvider] Primary hasher failed, using fallback', error);
            if (this.fallbackHasher) {
                this.primaryHasher = this.fallbackHasher;
                this.algorithm = this.fallbackHasher.algorithm;
            }
            else {
                throw new HashingError('Failed to initialize hash provider');
            }
        }
    }
    /**
     * Create a hasher based on algorithm
     */
    createHasher(algorithm, hardwareAccelerated) {
        switch (algorithm) {
            case 'blake3':
                return new Blake3Hasher();
            case 'sha256':
            case 'xxhash':
                return new FallbackHasher(algorithm);
            default:
                throw new HashingError(`Unsupported algorithm: ${algorithm}`);
        }
    }
    /**
     * Hash content with automatic fallback
     * @param content - Content to hash
     * @param options - Hash options
     * @returns Hash as hex string
     */
    async hash(content, options) {
        const startTime = performance.now();
        this.metrics.totalHashes++;
        this.metrics.totalBytes += content.length;
        try {
            // Try primary hasher
            const hash = await this.primaryHasher.hash(content, options);
            // Validate hash format
            if (!this.isValidHash(hash)) {
                throw new HashingError('Invalid hash format');
            }
            const duration = performance.now() - startTime;
            if (duration > 1) {
                console.warn(`[HashProvider] Slow hash: ${duration.toFixed(2)}ms`);
            }
            return hash;
        }
        catch (error) {
            this.metrics.errors++;
            // Try fallback if available
            if (this.fallbackHasher) {
                console.warn('[HashProvider] Primary hash failed, using fallback', error);
                this.metrics.fallbackUsed++;
                try {
                    return await this.fallbackHasher.hash(content, options);
                }
                catch (fallbackError) {
                    throw new HashingError('Both primary and fallback hashers failed', { primary: error, fallback: fallbackError });
                }
            }
            throw error;
        }
    }
    /**
     * Verify content against a hash
     * @param content - Content to verify
     * @param hash - Expected hash
     * @returns True if content matches hash
     */
    async verify(content, hash) {
        try {
            // Validate hash format first
            if (!this.isValidHash(hash)) {
                return false;
            }
            return await this.primaryHasher.verify(content, hash);
        }
        catch (error) {
            // Try fallback if available
            if (this.fallbackHasher) {
                try {
                    return await this.fallbackHasher.verify(content, hash);
                }
                catch {
                    return false;
                }
            }
            throw error;
        }
    }
    /**
     * Validate hash format
     * @param hash - Hash to validate
     * @returns True if hash format is valid
     */
    isValidHash(hash) {
        if (!hash || typeof hash !== 'string') {
            return false;
        }
        // Check based on algorithm
        switch (this.algorithm) {
            case 'blake3':
            case 'sha256':
                // Should be 64 hex characters
                return /^[a-f0-9]{64}$/i.test(hash);
            case 'xxhash':
                // Should be 16 hex characters
                return /^[a-f0-9]{16}$/i.test(hash);
            default:
                return false;
        }
    }
    /**
     * Batch hash multiple contents
     * @param contents - Array of contents to hash
     * @param options - Hash options
     * @returns Array of hashes
     */
    async hashBatch(contents, options) {
        const batchSize = 10; // Process in batches to avoid overwhelming the system
        const results = [];
        for (let i = 0; i < contents.length; i += batchSize) {
            const batch = contents.slice(i, Math.min(i + batchSize, contents.length));
            const hashes = await Promise.all(batch.map(content => this.hash(content, options)));
            results.push(...hashes);
        }
        return results;
    }
    /**
     * Health check for the hash provider
     */
    async healthCheck() {
        try {
            const primaryHealth = await this.primaryHasher.healthCheck?.();
            const fallbackHealth = await this.fallbackHasher?.healthCheck?.();
            if (primaryHealth === 'healthy') {
                return 'healthy';
            }
            if (fallbackHealth === 'healthy') {
                return 'degraded';
            }
            return 'unhealthy';
        }
        catch {
            return 'unhealthy';
        }
    }
    /**
     * Get provider statistics
     */
    getStats() {
        return {
            algorithm: this.algorithm,
            metrics: { ...this.metrics },
            averageHashSize: this.metrics.totalHashes > 0
                ? this.metrics.totalBytes / this.metrics.totalHashes
                : 0,
            fallbackRate: this.metrics.totalHashes > 0
                ? this.metrics.fallbackUsed / this.metrics.totalHashes
                : 0,
            errorRate: this.metrics.totalHashes > 0
                ? this.metrics.errors / this.metrics.totalHashes
                : 0
        };
    }
    /**
     * Reset metrics
     */
    resetMetrics() {
        this.metrics = {
            totalHashes: 0,
            fallbackUsed: 0,
            errors: 0,
            totalBytes: 0
        };
    }
}
//# sourceMappingURL=provider.js.map