"use strict";
/**
 * @fileoverview Ed25519 cryptographic signing implementation for FORGE Framework
 * @module @forge/crypto/ed25519
 *
 * Provides high-performance Ed25519 signing and verification with <1ms performance target
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Ed25519Signer = void 0;
exports.quickSign = quickSign;
exports.quickVerify = quickVerify;
exports.generateKeyPair = generateKeyPair;
exports.createSigner = createSigner;
exports.hashSHA256 = hashSHA256;
exports.hashSHA512 = hashSHA512;
const ed = __importStar(require("@noble/ed25519"));
const sha512_1 = require("@noble/hashes/sha512");
const sha256_1 = require("@noble/hashes/sha256");
// Configure Ed25519 to use SHA-512 for hashing
ed.etc.sha512Sync = (...m) => (0, sha512_1.sha512)(ed.etc.concatBytes(...m));
/**
 * Ed25519 Signing Service
 *
 * Provides cryptographic signing and verification using Ed25519 curve
 * with performance optimizations for <1ms signing operations
 */
class Ed25519Signer {
    keyPair = null;
    /**
     * Generate a new Ed25519 key pair
     *
     * @returns Promise resolving to new key pair
     * @throws Error if key generation fails
     */
    async generateKeyPair() {
        const privateKey = ed.utils.randomPrivateKey();
        const publicKey = await ed.getPublicKeyAsync(privateKey);
        this.keyPair = {
            publicKey: new Uint8Array(publicKey),
            privateKey: new Uint8Array(privateKey),
        };
        return this.keyPair;
    }
    /**
     * Import an existing key pair
     *
     * @param publicKey - Public key bytes (32 bytes)
     * @param privateKey - Private key bytes (32 bytes, optional for verification-only)
     * @throws Error if keys are invalid
     */
    importKeyPair(publicKey, privateKey) {
        if (publicKey.length !== 32) {
            throw new Error('Public key must be 32 bytes');
        }
        if (privateKey && privateKey.length !== 32) {
            throw new Error('Private key must be 32 bytes');
        }
        this.keyPair = {
            publicKey,
            privateKey: privateKey || new Uint8Array(0),
        };
    }
    /**
     * Import keys from hex strings
     *
     * @param publicKeyHex - Hex-encoded public key
     * @param privateKeyHex - Hex-encoded private key (optional)
     * @throws Error if hex strings are invalid
     */
    importFromHex(publicKeyHex, privateKeyHex) {
        const publicKey = hexToBytes(publicKeyHex);
        const privateKey = privateKeyHex ? hexToBytes(privateKeyHex) : undefined;
        this.importKeyPair(publicKey, privateKey);
    }
    /**
     * Sign data with Ed25519
     *
     * Target performance: <1ms for typical contract data
     *
     * @param data - Data to sign
     * @param options - Signing options
     * @returns Promise resolving to signature
     * @throws Error if no private key available or signing fails
     */
    async sign(data, options = {}) {
        if (!this.keyPair || this.keyPair.privateKey.length === 0) {
            throw new Error('No private key available for signing');
        }
        const timestamp = Date.now();
        const signature = await ed.signAsync(data, this.keyPair.privateKey);
        return {
            algorithm: 'Ed25519',
            publicKey: this.keyPair.publicKey,
            signature: new Uint8Array(signature),
            timestamp,
            metadata: options.metadata,
        };
    }
    /**
     * Verify an Ed25519 signature
     *
     * @param data - Original data that was signed
     * @param signature - Signature to verify
     * @param options - Verification options
     * @returns Promise resolving to verification result
     */
    async verify(data, signature, options = {}) {
        const timestamp = Date.now();
        // Check algorithm
        if (signature.algorithm !== 'Ed25519') {
            return {
                valid: false,
                timestamp,
                error: `Unsupported algorithm: ${signature.algorithm}`,
            };
        }
        // Check signature age if maxAge specified
        if (options.maxAge && options.maxAge > 0) {
            const age = timestamp - signature.timestamp;
            if (age > options.maxAge) {
                return {
                    valid: false,
                    timestamp,
                    error: `Signature too old: ${age}ms > ${options.maxAge}ms`,
                    details: { signatureAge: age, maxAge: options.maxAge },
                };
            }
        }
        // Check expected public key if specified
        if (options.expectedPublicKey) {
            const actualKey = bytesToHex(signature.publicKey);
            if (actualKey !== options.expectedPublicKey) {
                return {
                    valid: false,
                    timestamp,
                    error: 'Public key mismatch',
                    details: {
                        expected: options.expectedPublicKey,
                        actual: actualKey,
                    },
                };
            }
        }
        // Verify signature
        try {
            const isValid = await ed.verifyAsync(signature.signature, data, signature.publicKey);
            return {
                valid: isValid,
                timestamp,
                publicKey: bytesToHex(signature.publicKey),
                details: {
                    signatureTimestamp: signature.timestamp,
                    algorithm: signature.algorithm,
                    metadata: signature.metadata,
                },
            };
        }
        catch (error) {
            return {
                valid: false,
                timestamp,
                error: `Verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
            };
        }
    }
    /**
     * Sign a US-A contract with full metadata
     *
     * @param contractData - Contract data (JSON string or bytes)
     * @param contractId - Contract ID
     * @param version - Contract version
     * @param signerInfo - Signer information
     * @returns Promise resolving to contract signature envelope
     * @throws Error if signing fails
     */
    async signContract(contractData, contractId, version, signerInfo) {
        if (!this.keyPair || this.keyPair.privateKey.length === 0) {
            throw new Error('No private key available for signing');
        }
        // Convert to bytes if string
        const dataBytes = typeof contractData === 'string' ? new TextEncoder().encode(contractData) : contractData;
        // Calculate content hash
        const contentHash = bytesToHex((0, sha256_1.sha256)(dataBytes));
        // Sign the data
        const signature = await this.sign(dataBytes, {
            metadata: {
                contractId,
                version,
                contentHash,
            },
        });
        return {
            contractId,
            version,
            signature,
            contentHash,
            signer: {
                name: signerInfo.name,
                email: signerInfo.email,
                publicKey: bytesToHex(this.keyPair.publicKey),
            },
        };
    }
    /**
     * Verify a contract signature
     *
     * @param contractData - Contract data to verify
     * @param contractSig - Contract signature envelope
     * @param options - Verification options
     * @returns Promise resolving to verification result
     */
    async verifyContract(contractData, contractSig, options = {}) {
        // Convert to bytes if string
        const dataBytes = typeof contractData === 'string' ? new TextEncoder().encode(contractData) : contractData;
        // Verify content hash
        const actualHash = bytesToHex((0, sha256_1.sha256)(dataBytes));
        if (actualHash !== contractSig.contentHash) {
            return {
                valid: false,
                timestamp: Date.now(),
                error: 'Content hash mismatch - contract has been modified',
                details: {
                    expectedHash: contractSig.contentHash,
                    actualHash,
                },
            };
        }
        // Verify signature with signer's public key
        const verifyOptions = {
            ...options,
            expectedPublicKey: contractSig.signer.publicKey,
        };
        return this.verify(dataBytes, contractSig.signature, verifyOptions);
    }
    /**
     * Export public key as hex string
     *
     * @returns Hex-encoded public key or null if no key pair
     */
    exportPublicKey() {
        if (!this.keyPair)
            return null;
        return bytesToHex(this.keyPair.publicKey);
    }
    /**
     * Export private key as hex string
     *
     * WARNING: Private keys should be kept secure!
     *
     * @returns Hex-encoded private key or null if no private key
     */
    exportPrivateKey() {
        if (!this.keyPair || this.keyPair.privateKey.length === 0)
            return null;
        return bytesToHex(this.keyPair.privateKey);
    }
    /**
     * Check if signer has a private key (can sign)
     */
    canSign() {
        return !!(this.keyPair && this.keyPair.privateKey.length > 0);
    }
    /**
     * Check if signer has a public key (can verify)
     */
    canVerify() {
        return !!(this.keyPair && this.keyPair.publicKey.length > 0);
    }
}
exports.Ed25519Signer = Ed25519Signer;
/**
 * Quick sign function for one-off signatures
 *
 * @param data - Data to sign
 * @param privateKey - Private key bytes or hex string
 * @returns Promise resolving to signature
 * @throws Error if signing fails
 */
async function quickSign(data, privateKey) {
    const privateKeyBytes = typeof privateKey === 'string' ? hexToBytes(privateKey) : privateKey;
    if (privateKeyBytes.length !== 32) {
        throw new Error('Private key must be 32 bytes');
    }
    const publicKey = await ed.getPublicKeyAsync(privateKeyBytes);
    const signature = await ed.signAsync(data, privateKeyBytes);
    return {
        algorithm: 'Ed25519',
        publicKey: new Uint8Array(publicKey),
        signature: new Uint8Array(signature),
        timestamp: Date.now(),
    };
}
/**
 * Quick verify function for one-off verifications
 *
 * @param data - Original data
 * @param signature - Signature to verify
 * @returns Promise resolving to true if valid
 */
async function quickVerify(data, signature) {
    if (signature.algorithm !== 'Ed25519') {
        return false;
    }
    try {
        return await ed.verifyAsync(signature.signature, data, signature.publicKey);
    }
    catch {
        return false;
    }
}
/**
 * Generate a new key pair (convenience function)
 *
 * @returns Promise resolving to new key pair
 */
async function generateKeyPair() {
    const signer = new Ed25519Signer();
    return signer.generateKeyPair();
}
/**
 * Create a new signer instance
 *
 * @returns New Ed25519Signer instance
 */
function createSigner() {
    return new Ed25519Signer();
}
// Utility functions
/**
 * Convert hex string to Uint8Array
 */
function hexToBytes(hex) {
    const cleaned = hex.replace(/^0x/, '');
    if (cleaned.length % 2 !== 0) {
        throw new Error('Invalid hex string length');
    }
    const bytes = new Uint8Array(cleaned.length / 2);
    for (let i = 0; i < cleaned.length; i += 2) {
        bytes[i / 2] = parseInt(cleaned.slice(i, i + 2), 16);
    }
    return bytes;
}
/**
 * Convert Uint8Array to hex string
 */
function bytesToHex(bytes) {
    return Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}
/**
 * Hash data with SHA-256
 *
 * @param data - Data to hash
 * @returns SHA-256 hash as hex string
 */
function hashSHA256(data) {
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    return bytesToHex((0, sha256_1.sha256)(bytes));
}
/**
 * Hash data with SHA-512
 *
 * @param data - Data to hash
 * @returns SHA-512 hash as hex string
 */
function hashSHA512(data) {
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    return bytesToHex((0, sha512_1.sha512)(bytes));
}
//# sourceMappingURL=ed25519.js.map