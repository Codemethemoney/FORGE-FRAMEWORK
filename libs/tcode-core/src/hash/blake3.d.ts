/**
 * @module @forge/tcode-core/hash/blake3
 * @fileoverview Blake3 hardware-accelerated hasher implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeHash, TCodeProvider, HashOptions, HashAlgorithm } from '../types';
/**
 * Blake3 hasher with real implementation
 */
export declare class Blake3Hasher implements TCodeProvider {
    readonly algorithm: HashAlgorithm;
    private hardwareAccelerated;
    private simdAvailable;
    constructor();
    /**
     * Detect hardware acceleration support
     */
    private detectHardwareSupport;
    /**
     * Rotate right for 32-bit integers
     */
    private rotr32;
    /**
     * Blake3 G function
     */
    private g;
    /**
     * Blake3 round function
     */
    private round;
    /**
     * Permute message for Blake3
     */
    private permute;
    /**
     * Blake3 compression function
     */
    private compress;
    /**
     * Process chunk for Blake3
     */
    private chunkState;
    /**
     * Update chunk state
     */
    private updateChunk;
    /**
     * Finalize chunk
     */
    private finalizeChunk;
    /**
     * Blake3 tree hashing for large inputs
     */
    private hashTree;
    /**
     * Main hash function
     */
    hash(content: Uint8Array, options?: HashOptions): Promise<TCodeHash>;
    /**
     * Parallel hashing using Web Workers or Worker Threads
     */
    private hashParallel;
    /**
     * Combine chunk hashes into final hash
     */
    private combineChunks;
    /**
     * Convert Uint32Array to hex string
     */
    private uint32ArrayToHex;
    /**
     * Verify content against hash
     */
    verify(content: Uint8Array, hash: TCodeHash): Promise<boolean>;
    /**
     * Constant-time comparison
     */
    private constantTimeEqual;
    /**
     * Health check
     */
    healthCheck(): Promise<string>;
    /**
     * Get hasher statistics
     */
    getStats(): {
        algorithm: string;
        hardwareAccelerated: boolean;
        simdAvailable: boolean;
        supported: boolean;
    };
    /**
     * Initialize the hasher
     */
    initialize(): Promise<void>;
    /**
     * Hash with a key (keyed hashing)
     */
    hashKeyed(content: Uint8Array, key: Uint8Array): Promise<TCodeHash>;
}
//# sourceMappingURL=blake3.d.ts.map