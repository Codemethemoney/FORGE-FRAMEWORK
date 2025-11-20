/**
 * @module @forge/tcode-core/hash
 * @fileoverview Hash module main exports and utilities
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { HashingError } from '../errors';
import { HashProvider } from './provider';
import { Blake3Hasher } from './blake3';
import { FallbackHasher } from './fallback';
// Export hash implementations
export { Blake3Hasher } from './blake3';
export { FallbackHasher } from './fallback';
export { HashProvider } from './provider';
// Global hash provider instance
let globalProvider = null;
/**
 * Initialize the global hash provider
 */
async function ensureProvider(algorithm = 'blake3') {
    if (!globalProvider) {
        globalProvider = await HashProvider.create({
            algorithm,
            hardwareAccelerated: true,
            fallbackEnabled: true
        });
    }
    return globalProvider;
}
/**
 * Create a T-Code hash for content
 * @param content - Content to hash
 * @param options - Hash options
 * @returns T-Code hash
 */
export async function createTCodeHash(content, options) {
    const provider = await ensureProvider(options?.algorithm || 'blake3');
    return provider.hash(content, options);
}
/**
 * Validate a T-Code hash format
 * @param hash - Hash to validate
 * @param algorithm - Expected algorithm (optional)
 * @returns True if hash is valid
 */
export function validateHash(hash, algorithm) {
    if (!hash || typeof hash !== 'string') {
        return false;
    }
    // If algorithm specified, validate for that algorithm
    if (algorithm) {
        switch (algorithm) {
            case 'blake3':
            case 'sha256':
                return /^[a-f0-9]{64}$/i.test(hash);
            case 'xxhash':
                return /^[a-f0-9]{16}$/i.test(hash);
            default:
                return false;
        }
    }
    // Generic validation - accept common hash formats
    return /^[a-f0-9]{16,64}$/i.test(hash);
}
/**
 * Verify content matches a hash
 * @param content - Content to verify
 * @param hash - Expected hash
 * @param algorithm - Hash algorithm used
 * @returns True if content matches hash
 */
export async function verifyHash(content, hash, algorithm = 'blake3') {
    const provider = await ensureProvider(algorithm);
    return provider.verify(content, hash);
}
/**
 * Batch hash multiple contents
 * @param contents - Array of contents to hash
 * @param options - Hash options
 * @returns Array of hashes
 */
export async function hashBatch(contents, options) {
    const provider = await ensureProvider(options?.algorithm || 'blake3');
    return provider.hashBatch(contents, options);
}
/**
 * Create hash from string content
 * @param text - Text to hash
 * @param encoding - Text encoding (default: utf-8)
 * @param options - Hash options
 * @returns T-Code hash
 */
export async function hashString(text, encoding = 'utf-8', options) {
    const encoder = new TextEncoder();
    const content = encoder.encode(text);
    return createTCodeHash(content, options);
}
/**
 * Create hash from JSON object
 * @param obj - Object to hash
 * @param options - Hash options
 * @returns T-Code hash
 */
export async function hashObject(obj, options) {
    const json = JSON.stringify(obj, Object.keys(obj).sort());
    return hashString(json, 'utf-8', options);
}
/**
 * Create hash from file path (Node.js only)
 * @param filePath - Path to file
 * @param options - Hash options
 * @returns T-Code hash
 */
export async function hashFile(filePath, options) {
    try {
        // This would use fs.promises.readFile in Node.js
        // For browser compatibility, this is a placeholder
        throw new Error('hashFile is only available in Node.js environment');
    }
    catch (error) {
        throw new HashingError(`Failed to hash file: ${error.message}`, { filePath });
    }
}
/**
 * Create a streaming hasher for large content
 */
export class StreamingHasher {
    hasher;
    chunks = [];
    totalSize = 0;
    constructor(algorithm = 'blake3') {
        if (algorithm === 'blake3') {
            this.hasher = new Blake3Hasher();
        }
        else {
            this.hasher = new FallbackHasher(algorithm);
        }
    }
    /**
     * Update the hash with new data
     * @param chunk - Data chunk
     */
    update(chunk) {
        this.chunks.push(chunk);
        this.totalSize += chunk.length;
    }
    /**
     * Finalize and get the hash
     * @returns Final hash
     */
    async digest() {
        // Combine all chunks
        const combined = new Uint8Array(this.totalSize);
        let offset = 0;
        for (const chunk of this.chunks) {
            combined.set(chunk, offset);
            offset += chunk.length;
        }
        return this.hasher.hash(combined);
    }
    /**
     * Reset the hasher for reuse
     */
    reset() {
        this.chunks = [];
        this.totalSize = 0;
    }
}
/**
 * Generate a deterministic hash for a path/key combination
 * Useful for creating predictable cache keys
 * @param path - Path or namespace
 * @param key - Unique key within path
 * @param salt - Optional salt for uniqueness
 * @returns Deterministic hash
 */
export async function deterministicHash(path, key, salt) {
    const combined = `${path}:${key}${salt ? `:${salt}` : ''}`;
    return hashString(combined);
}
/**
 * Create a hash with timestamp for versioning
 * @param content - Content to hash
 * @param timestamp - Timestamp (default: current time)
 * @param options - Hash options
 * @returns Versioned hash
 */
export async function versionedHash(content, timestamp = Date.now(), options) {
    const hash = await createTCodeHash(content, options);
    const version = `v${timestamp}-${hash.substring(0, 8)}`;
    return {
        hash,
        version,
        timestamp
    };
}
/**
 * Compare two hashes for equality
 * Uses constant-time comparison to prevent timing attacks
 * @param hash1 - First hash
 * @param hash2 - Second hash
 * @returns True if hashes are equal
 */
export function compareHashes(hash1, hash2) {
    if (hash1.length !== hash2.length) {
        return false;
    }
    let result = 0;
    for (let i = 0; i < hash1.length; i++) {
        result |= hash1.charCodeAt(i) ^ hash2.charCodeAt(i);
    }
    return result === 0;
}
/**
 * Extract hash algorithm from a T-Code hash
 * @param hash - T-Code hash
 * @returns Detected algorithm or null
 */
export function detectHashAlgorithm(hash) {
    if (!hash || typeof hash !== 'string') {
        return null;
    }
    // Check hash length to determine algorithm
    if (/^[a-f0-9]{64}$/i.test(hash)) {
        // Could be Blake3 or SHA-256
        return 'blake3'; // Default assumption
    }
    if (/^[a-f0-9]{16}$/i.test(hash)) {
        return 'xxhash';
    }
    return null;
}
/**
 * Get hash provider statistics
 * @returns Provider statistics
 */
export async function getHashStats() {
    const provider = await ensureProvider();
    return provider.getStats();
}
/**
 * Reset hash provider (for testing)
 */
export async function resetHashProvider() {
    globalProvider = null;
}
//# sourceMappingURL=index.js.map