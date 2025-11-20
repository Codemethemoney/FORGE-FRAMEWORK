/**
 * @module @forge/tcode-core/hash
 * @fileoverview Hash module main exports and utilities
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { TCodeHash, HashOptions, HashAlgorithm } from '../types';
export { Blake3Hasher } from './blake3';
export { FallbackHasher } from './fallback';
export { HashProvider } from './provider';
/**
 * Create a T-Code hash for content
 * @param content - Content to hash
 * @param options - Hash options
 * @returns T-Code hash
 */
export declare function createTCodeHash(content: Uint8Array, options?: HashOptions): Promise<TCodeHash>;
/**
 * Validate a T-Code hash format
 * @param hash - Hash to validate
 * @param algorithm - Expected algorithm (optional)
 * @returns True if hash is valid
 */
export declare function validateHash(hash: string, algorithm?: HashAlgorithm): boolean;
/**
 * Verify content matches a hash
 * @param content - Content to verify
 * @param hash - Expected hash
 * @param algorithm - Hash algorithm used
 * @returns True if content matches hash
 */
export declare function verifyHash(content: Uint8Array, hash: TCodeHash, algorithm?: HashAlgorithm): Promise<boolean>;
/**
 * Batch hash multiple contents
 * @param contents - Array of contents to hash
 * @param options - Hash options
 * @returns Array of hashes
 */
export declare function hashBatch(contents: Uint8Array[], options?: HashOptions): Promise<TCodeHash[]>;
/**
 * Create hash from string content
 * @param text - Text to hash
 * @param encoding - Text encoding (default: utf-8)
 * @param options - Hash options
 * @returns T-Code hash
 */
export declare function hashString(text: string, encoding?: BufferEncoding, options?: HashOptions): Promise<TCodeHash>;
/**
 * Create hash from JSON object
 * @param obj - Object to hash
 * @param options - Hash options
 * @returns T-Code hash
 */
export declare function hashObject(obj: any, options?: HashOptions): Promise<TCodeHash>;
/**
 * Create hash from file path (Node.js only)
 * @param filePath - Path to file
 * @param options - Hash options
 * @returns T-Code hash
 */
export declare function hashFile(filePath: string, options?: HashOptions): Promise<TCodeHash>;
/**
 * Create a streaming hasher for large content
 */
export declare class StreamingHasher {
    private hasher;
    private chunks;
    private totalSize;
    constructor(algorithm?: HashAlgorithm);
    /**
     * Update the hash with new data
     * @param chunk - Data chunk
     */
    update(chunk: Uint8Array): void;
    /**
     * Finalize and get the hash
     * @returns Final hash
     */
    digest(): Promise<TCodeHash>;
    /**
     * Reset the hasher for reuse
     */
    reset(): void;
}
/**
 * Generate a deterministic hash for a path/key combination
 * Useful for creating predictable cache keys
 * @param path - Path or namespace
 * @param key - Unique key within path
 * @param salt - Optional salt for uniqueness
 * @returns Deterministic hash
 */
export declare function deterministicHash(path: string, key: string, salt?: string): Promise<TCodeHash>;
/**
 * Create a hash with timestamp for versioning
 * @param content - Content to hash
 * @param timestamp - Timestamp (default: current time)
 * @param options - Hash options
 * @returns Versioned hash
 */
export declare function versionedHash(content: Uint8Array, timestamp?: number, options?: HashOptions): Promise<{
    hash: TCodeHash;
    version: string;
    timestamp: number;
}>;
/**
 * Compare two hashes for equality
 * Uses constant-time comparison to prevent timing attacks
 * @param hash1 - First hash
 * @param hash2 - Second hash
 * @returns True if hashes are equal
 */
export declare function compareHashes(hash1: string, hash2: string): boolean;
/**
 * Extract hash algorithm from a T-Code hash
 * @param hash - T-Code hash
 * @returns Detected algorithm or null
 */
export declare function detectHashAlgorithm(hash: string): HashAlgorithm | null;
/**
 * Get hash provider statistics
 * @returns Provider statistics
 */
export declare function getHashStats(): Promise<any>;
/**
 * Reset hash provider (for testing)
 */
export declare function resetHashProvider(): Promise<void>;
//# sourceMappingURL=index.d.ts.map