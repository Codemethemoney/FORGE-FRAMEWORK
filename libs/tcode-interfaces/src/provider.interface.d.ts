/**
 * @module @forge/tcode-interfaces/provider
 * @fileoverview T-Code provider interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import type { TCodeHash, HashAlgorithm, HashOptions } from './types';
/**
 * T-Code hash provider interface
 * Defines the contract for hash generation implementations
 */
export interface ITCodeProvider {
    /**
     * Generate hash from content
     * @param content - Content to hash
     * @param options - Hash options
     * @returns Content hash
     */
    hash(content: Uint8Array, options?: HashOptions): Promise<TCodeHash>;
    /**
     * Verify content against hash
     * @param content - Content to verify
     * @param hash - Expected hash
     * @returns True if content matches hash
     */
    verify(content: Uint8Array, hash: TCodeHash): Promise<boolean>;
    /**
     * Get hash algorithm
     */
    readonly algorithm: HashAlgorithm;
    /**
     * Health check
     * @returns Health status
     */
    healthCheck?(): Promise<string>;
}
/**
 * Extended hash provider with streaming support
 */
export interface ITCodeProviderExtended extends ITCodeProvider {
    /**
     * Generate hash from stream
     * @param stream - Content stream
     * @param options - Hash options
     * @returns Content hash
     */
    hashStream(stream: ReadableStream, options?: HashOptions): Promise<TCodeHash>;
    /**
     * Create incremental hasher
     * @param options - Hash options
     * @returns Incremental hasher
     */
    createHasher(options?: HashOptions): IIncrementalHasher;
    /**
     * Check if hardware acceleration is available
     * @returns True if hardware accelerated
     */
    isHardwareAccelerated(): boolean;
    /**
     * Get provider capabilities
     * @returns Provider capabilities
     */
    getCapabilities(): HashProviderCapabilities;
}
/**
 * Incremental hasher interface
 */
export interface IIncrementalHasher {
    /**
     * Update hash with more data
     * @param data - Data chunk
     */
    update(data: Uint8Array): void;
    /**
     * Finalize and get hash
     * @returns Final hash
     */
    digest(): TCodeHash;
    /**
     * Reset hasher for reuse
     */
    reset(): void;
}
/**
 * Hash provider capabilities
 */
export interface HashProviderCapabilities {
    streaming: boolean;
    incremental: boolean;
    parallel: boolean;
    hardwareAccelerated: boolean;
    algorithms: HashAlgorithm[];
    maxInputSize?: number;
}
//# sourceMappingURL=provider.interface.d.ts.map