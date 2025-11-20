/**
 * Simple BLAKE3 hashing utility for JumpCode storage
 *
 * Provides content-addressable hashing using @noble/hashes
 * Replaces dependency on @forge/tcode-core which has build errors
 */
/**
 * Create a BLAKE3 hash for content
 * Returns hex string of first 16 characters (compatible with T-Code format)
 */
export declare function createTCodeHash(content: Uint8Array, _options?: {
    algorithm?: string;
}): Promise<string>;
//# sourceMappingURL=hash.d.ts.map