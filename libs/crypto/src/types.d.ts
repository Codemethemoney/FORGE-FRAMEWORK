/**
 * Type definitions for @forge/crypto
 */
/**
 * Ed25519 key pair
 */
export interface Ed25519KeyPair {
    /** Public key (32 bytes) */
    publicKey: Uint8Array;
    /** Private key (32 bytes) - Keep secure! */
    privateKey: Uint8Array;
}
/**
 * Ed25519 signature result
 */
export interface Ed25519Signature {
    /** Signature algorithm identifier */
    algorithm: 'Ed25519';
    /** Public key used for signing (32 bytes) */
    publicKey: Uint8Array;
    /** Signature bytes (64 bytes) */
    signature: Uint8Array;
    /** Timestamp when signature was created (Unix ms) */
    timestamp: number;
    /** Optional metadata */
    metadata?: Record<string, unknown>;
}
/**
 * Verification result
 */
export interface VerificationResult {
    /** Whether the signature is valid */
    valid: boolean;
    /** Timestamp of verification (Unix ms) */
    timestamp: number;
    /** Public key used for verification (hex string) */
    publicKey?: string;
    /** Error message if verification failed */
    error?: string;
    /** Additional details */
    details?: Record<string, unknown>;
}
/**
 * Signing options
 */
export interface SigningOptions {
    /** Include timestamp in signature metadata */
    includeTimestamp?: boolean;
    /** Additional metadata to include */
    metadata?: Record<string, unknown>;
}
/**
 * Verification options
 */
export interface VerificationOptions {
    /** Maximum age of signature in milliseconds (0 = no limit) */
    maxAge?: number;
    /** Expected public key (hex string) for verification */
    expectedPublicKey?: string;
}
/**
 * Contract signature envelope
 */
export interface ContractSignature {
    /** Contract ID being signed */
    contractId: string;
    /** Contract version */
    version: string;
    /** Ed25519 signature */
    signature: Ed25519Signature;
    /** SHA-256 hash of contract content */
    contentHash: string;
    /** Signer information */
    signer: {
        name: string;
        email?: string;
        publicKey: string;
    };
}
//# sourceMappingURL=types.d.ts.map