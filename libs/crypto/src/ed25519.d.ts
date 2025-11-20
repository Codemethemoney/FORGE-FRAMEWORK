/**
 * @fileoverview Ed25519 cryptographic signing implementation for FORGE Framework
 * @module @forge/crypto/ed25519
 *
 * Provides high-performance Ed25519 signing and verification with <1ms performance target
 */
import { Ed25519KeyPair, Ed25519Signature, VerificationResult, SigningOptions, VerificationOptions, ContractSignature } from './types';
/**
 * Ed25519 Signing Service
 *
 * Provides cryptographic signing and verification using Ed25519 curve
 * with performance optimizations for <1ms signing operations
 */
export declare class Ed25519Signer {
    private keyPair;
    /**
     * Generate a new Ed25519 key pair
     *
     * @returns Promise resolving to new key pair
     * @throws Error if key generation fails
     */
    generateKeyPair(): Promise<Ed25519KeyPair>;
    /**
     * Import an existing key pair
     *
     * @param publicKey - Public key bytes (32 bytes)
     * @param privateKey - Private key bytes (32 bytes, optional for verification-only)
     * @throws Error if keys are invalid
     */
    importKeyPair(publicKey: Uint8Array, privateKey?: Uint8Array): void;
    /**
     * Import keys from hex strings
     *
     * @param publicKeyHex - Hex-encoded public key
     * @param privateKeyHex - Hex-encoded private key (optional)
     * @throws Error if hex strings are invalid
     */
    importFromHex(publicKeyHex: string, privateKeyHex?: string): void;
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
    sign(data: Uint8Array, options?: SigningOptions): Promise<Ed25519Signature>;
    /**
     * Verify an Ed25519 signature
     *
     * @param data - Original data that was signed
     * @param signature - Signature to verify
     * @param options - Verification options
     * @returns Promise resolving to verification result
     */
    verify(data: Uint8Array, signature: Ed25519Signature, options?: VerificationOptions): Promise<VerificationResult>;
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
    signContract(contractData: string | Uint8Array, contractId: string, version: string, signerInfo: {
        name: string;
        email?: string;
    }): Promise<ContractSignature>;
    /**
     * Verify a contract signature
     *
     * @param contractData - Contract data to verify
     * @param contractSig - Contract signature envelope
     * @param options - Verification options
     * @returns Promise resolving to verification result
     */
    verifyContract(contractData: string | Uint8Array, contractSig: ContractSignature, options?: VerificationOptions): Promise<VerificationResult>;
    /**
     * Export public key as hex string
     *
     * @returns Hex-encoded public key or null if no key pair
     */
    exportPublicKey(): string | null;
    /**
     * Export private key as hex string
     *
     * WARNING: Private keys should be kept secure!
     *
     * @returns Hex-encoded private key or null if no private key
     */
    exportPrivateKey(): string | null;
    /**
     * Check if signer has a private key (can sign)
     */
    canSign(): boolean;
    /**
     * Check if signer has a public key (can verify)
     */
    canVerify(): boolean;
}
/**
 * Quick sign function for one-off signatures
 *
 * @param data - Data to sign
 * @param privateKey - Private key bytes or hex string
 * @returns Promise resolving to signature
 * @throws Error if signing fails
 */
export declare function quickSign(data: Uint8Array, privateKey: Uint8Array | string): Promise<Ed25519Signature>;
/**
 * Quick verify function for one-off verifications
 *
 * @param data - Original data
 * @param signature - Signature to verify
 * @returns Promise resolving to true if valid
 */
export declare function quickVerify(data: Uint8Array, signature: Ed25519Signature): Promise<boolean>;
/**
 * Generate a new key pair (convenience function)
 *
 * @returns Promise resolving to new key pair
 */
export declare function generateKeyPair(): Promise<Ed25519KeyPair>;
/**
 * Create a new signer instance
 *
 * @returns New Ed25519Signer instance
 */
export declare function createSigner(): Ed25519Signer;
/**
 * Hash data with SHA-256
 *
 * @param data - Data to hash
 * @returns SHA-256 hash as hex string
 */
export declare function hashSHA256(data: Uint8Array | string): string;
/**
 * Hash data with SHA-512
 *
 * @param data - Data to hash
 * @returns SHA-512 hash as hex string
 */
export declare function hashSHA512(data: Uint8Array | string): string;
//# sourceMappingURL=ed25519.d.ts.map