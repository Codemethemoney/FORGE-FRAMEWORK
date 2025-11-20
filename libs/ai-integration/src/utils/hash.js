"use strict";
/**
 * Simple BLAKE3 hashing utility for JumpCode storage
 *
 * Provides content-addressable hashing using @noble/hashes
 * Replaces dependency on @forge/tcode-core which has build errors
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTCodeHash = createTCodeHash;
const blake3_1 = require("@noble/hashes/blake3");
/**
 * Create a BLAKE3 hash for content
 * Returns hex string of first 16 characters (compatible with T-Code format)
 */
async function createTCodeHash(content, _options) {
    // Use BLAKE3 for content-addressable hashing
    const hash = (0, blake3_1.blake3)(content, { dkLen: 32 }); // 256-bit hash
    // Convert to hex string
    const hexHash = Array.from(hash)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    // Return first 16 characters for T-Code compatibility
    // Full BLAKE3 hash is 64 hex chars, we use abbreviated form
    return hexHash.substring(0, 16);
}
//# sourceMappingURL=hash.js.map