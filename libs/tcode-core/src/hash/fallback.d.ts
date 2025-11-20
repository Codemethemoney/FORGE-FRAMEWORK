/**
 * @module @forge/tcode-core/hash/fallback
 * @fileoverview Fallback hasher implementation for when Blake3 is unavailable
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeHash, TCodeProvider, HashOptions, HashAlgorithm } from '../types';
/**
 * Fallback hasher using SHA-256 or xxHash
 * Provides reliable hashing when Blake3 is unavailable
 */
export declare class FallbackHasher implements TCodeProvider {
    readonly algorithm: HashAlgorithm;
    private xxhashModule;
    constructor(algorithm?: HashAlgorithm);
    /**
     * Initialize xxHash if selected
     */
    private initializeXXHash;
    /**
     * Hash content using fallback algorithm
     * @param content - Content to hash
     * @param options - Hash options
     * @returns Hash as hex string
     */
    hash(content: Uint8Array, options?: HashOptions): Promise<TCodeHash>;
    /**
     * Hash using SHA-256
     */
    private hashWithSHA256;
    /**
     * Parallel SHA-256 hashing for large content
     */
    private hashParallelSHA256;
    /**
     * Hash using xxHash
     */
    private hashWithXXHash;
    /**
     * Verify content against a hash
     * @param content - Content to verify
     * @param hash - Expected hash
     * @returns True if content matches hash
     */
    verify(content: Uint8Array, hash: TCodeHash): Promise<boolean>;
    /**
     * Constant-time string comparison to prevent timing attacks
     */
    private constantTimeEqual;
    /**
     * Health check for the fallback hasher
     */
    healthCheck(): Promise<string>;
    /**
     * Get hasher statistics
     */
    getStats(): {
        algorithm: string;
        hardwareAccelerated: boolean;
        supported: boolean;
    };
}
//# sourceMappingURL=fallback.d.ts.map