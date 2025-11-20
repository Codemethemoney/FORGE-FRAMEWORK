/**
 * @module @forge/tcode-core/hash/provider
 * @fileoverview Hash provider that manages different hashing implementations
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeHash, TCodeProvider, HashOptions, HashAlgorithm } from '../types';
/**
 * Configuration for hash provider
 */
export interface HashProviderConfig {
    algorithm: HashAlgorithm;
    hardwareAccelerated?: boolean;
    fallbackEnabled?: boolean;
}
/**
 * Hash provider that intelligently selects the best hashing implementation
 * Supports Blake3 with hardware acceleration and automatic fallback
 */
export declare class HashProvider implements TCodeProvider {
    algorithm: HashAlgorithm;
    private primaryHasher;
    private fallbackHasher?;
    private metrics;
    private constructor();
    /**
     * Create a hash provider instance
     * @param config - Provider configuration
     * @returns Configured hash provider
     */
    static create(config: HashProviderConfig): Promise<HashProvider>;
    /**
     * Initialize the hash provider
     */
    private initialize;
    /**
     * Create a hasher based on algorithm
     */
    private createHasher;
    /**
     * Hash content with automatic fallback
     * @param content - Content to hash
     * @param options - Hash options
     * @returns Hash as hex string
     */
    hash(content: Uint8Array, options?: HashOptions): Promise<TCodeHash>;
    /**
     * Verify content against a hash
     * @param content - Content to verify
     * @param hash - Expected hash
     * @returns True if content matches hash
     */
    verify(content: Uint8Array, hash: TCodeHash): Promise<boolean>;
    /**
     * Validate hash format
     * @param hash - Hash to validate
     * @returns True if hash format is valid
     */
    private isValidHash;
    /**
     * Batch hash multiple contents
     * @param contents - Array of contents to hash
     * @param options - Hash options
     * @returns Array of hashes
     */
    hashBatch(contents: Uint8Array[], options?: HashOptions): Promise<TCodeHash[]>;
    /**
     * Health check for the hash provider
     */
    healthCheck(): Promise<string>;
    /**
     * Get provider statistics
     */
    getStats(): {
        algorithm: string;
        metrics: typeof this.metrics;
        averageHashSize: number;
        fallbackRate: number;
        errorRate: number;
    };
    /**
     * Reset metrics
     */
    resetMetrics(): void;
}
//# sourceMappingURL=provider.d.ts.map