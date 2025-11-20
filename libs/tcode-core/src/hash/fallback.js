/**
 * @module @forge/tcode-core/hash/fallback
 * @fileoverview Fallback hasher implementation for when Blake3 is unavailable
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { createHash } from 'crypto';
import { HashingError } from '../errors';
/**
 * Fallback hasher using SHA-256 or xxHash
 * Provides reliable hashing when Blake3 is unavailable
 */
export class FallbackHasher {
    algorithm;
    xxhashModule = null;
    constructor(algorithm = 'sha256') {
        this.algorithm = algorithm;
        if (algorithm === 'xxhash') {
            this.initializeXXHash();
        }
    }
    /**
     * Initialize xxHash if selected
     */
    async initializeXXHash() {
        try {
            // In production, this would load the xxhash module
            // For now, we'll use a mock
            this.xxhashModule = {
                h64: (content, seed) => ({
                    toString: (base) => {
                        // Mock xxhash output
                        const hash = createHash('sha256');
                        hash.update(content);
                        hash.update(Buffer.from([seed]));
                        return hash.digest('hex').substring(0, 16);
                    }
                })
            };
        }
        catch (error) {
            console.warn('[FallbackHasher] xxHash not available, using SHA-256');
            this.algorithm = 'sha256';
        }
    }
    /**
     * Hash content using fallback algorithm
     * @param content - Content to hash
     * @param options - Hash options
     * @returns Hash as hex string
     */
    async hash(content, options) {
        const startTime = performance.now();
        try {
            if (!content || content.length === 0) {
                throw new HashingError('Content cannot be empty');
            }
            let hash;
            switch (this.algorithm) {
                case 'xxhash':
                    hash = await this.hashWithXXHash(content, options);
                    break;
                case 'sha256':
                default:
                    hash = await this.hashWithSHA256(content, options);
                    break;
            }
            const duration = performance.now() - startTime;
            if (duration > 2) {
                console.warn(`[FallbackHasher] Hash took ${duration.toFixed(2)}ms (threshold: 2ms)`);
            }
            return hash;
        }
        catch (error) {
            throw new HashingError(`Fallback hash failed: ${error.message}`, { algorithm: this.algorithm, size: content.length });
        }
    }
    /**
     * Hash using SHA-256
     */
    async hashWithSHA256(content, options) {
        const hash = createHash('sha256');
        if (options?.salt) {
            hash.update(options.salt);
        }
        if (options?.parallel && content.length > 1024 * 1024) {
            // Chunk and hash in parallel for large content
            return this.hashParallelSHA256(content, options);
        }
        hash.update(content);
        return hash.digest('hex');
    }
    /**
     * Parallel SHA-256 hashing for large content
     */
    async hashParallelSHA256(content, options) {
        const chunkSize = 1024 * 1024; // 1MB chunks
        const chunks = [];
        for (let i = 0; i < content.length; i += chunkSize) {
            const chunk = content.slice(i, Math.min(i + chunkSize, content.length));
            chunks.push(new Promise((resolve) => {
                const hash = createHash('sha256');
                if (options?.salt) {
                    hash.update(options.salt);
                }
                hash.update(chunk);
                resolve(hash.digest('hex'));
            }));
        }
        const hashes = await Promise.all(chunks);
        // Combine chunk hashes
        const finalHash = createHash('sha256');
        hashes.forEach(h => finalHash.update(h, 'hex'));
        return finalHash.digest('hex');
    }
    /**
     * Hash using xxHash
     */
    async hashWithXXHash(content, options) {
        if (!this.xxhashModule) {
            // Fallback to SHA-256 if xxHash not available
            return this.hashWithSHA256(content, options);
        }
        const seed = options?.salt ?
            Buffer.from(options.salt).readUInt32LE(0) :
            0x0;
        const hash = this.xxhashModule.h64(Buffer.from(content), seed);
        return hash.toString(16);
    }
    /**
     * Verify content against a hash
     * @param content - Content to verify
     * @param hash - Expected hash
     * @returns True if content matches hash
     */
    async verify(content, hash) {
        try {
            const computedHash = await this.hash(content);
            return this.constantTimeEqual(computedHash, hash);
        }
        catch (error) {
            throw new HashingError(`Failed to verify hash: ${error.message}`, { algorithm: this.algorithm });
        }
    }
    /**
     * Constant-time string comparison to prevent timing attacks
     */
    constantTimeEqual(a, b) {
        if (a.length !== b.length) {
            return false;
        }
        let result = 0;
        for (let i = 0; i < a.length; i++) {
            result |= a.charCodeAt(i) ^ b.charCodeAt(i);
        }
        return result === 0;
    }
    /**
     * Health check for the fallback hasher
     */
    async healthCheck() {
        try {
            // Test hash operation
            const testData = new Uint8Array([1, 2, 3, 4, 5]);
            const hash = await this.hash(testData);
            if (!hash || hash.length === 0) {
                return 'unhealthy';
            }
            // Verify hash operation
            const verified = await this.verify(testData, hash);
            if (!verified) {
                return 'unhealthy';
            }
            return 'healthy';
        }
        catch {
            return 'unhealthy';
        }
    }
    /**
     * Get hasher statistics
     */
    getStats() {
        return {
            algorithm: this.algorithm,
            hardwareAccelerated: false,
            supported: true
        };
    }
}
//# sourceMappingURL=fallback.js.map