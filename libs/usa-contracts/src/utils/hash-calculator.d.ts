/**
 * Contract Content Hash Calculator
 * Calculates BLAKE3 hashes for contract content integrity
 */
import type { USAContract } from '../types/contract.types';
/**
 * Calculate BLAKE3 hash of contract content
 * Note: This uses SHA-256 as a fallback until BLAKE3 is fully integrated
 * @param content - Content to hash
 * @returns 64-character hex hash string
 */
export declare function calculateContentHash(content: string | object): string;
/**
 * Calculate hash for a contract object
 * @param contract - The contract to hash
 * @returns Hash of the contract content
 */
export declare function calculateContractHash(contract: USAContract): string;
/**
 * Verify contract integrity using its hash
 * @param contract - Contract to verify
 * @param expectedHash - Expected hash value
 * @returns true if hash matches
 */
export declare function verifyContractIntegrity(contract: USAContract, expectedHash: string): boolean;
/**
 * Calculate hash for a specific contract section
 * @param section - Section of the contract to hash
 * @returns Hash of the section
 */
export declare function calculateSectionHash(section: any): string;
/**
 * Calculate merkle root for contract sections
 * Useful for partial contract verification
 * @param contract - Contract to calculate merkle root for
 * @returns Merkle root hash
 */
export declare function calculateMerkleRoot(contract: USAContract): string;
/**
 * Generate a content signature for verification
 * @param content - Content to sign
 * @param salt - Optional salt for the signature
 * @returns Signature string
 */
export declare function generateContentSignature(content: string | object, salt?: string): string;
/**
 * Verify a content signature
 * @param content - Content to verify
 * @param signature - Signature to check
 * @param salt - Optional salt used in signature
 * @returns true if signature is valid
 */
export declare function verifyContentSignature(content: string | object, signature: string, salt?: string): boolean;
/**
 * Calculate hash difference between two contracts
 * @param contract1 - First contract
 * @param contract2 - Second contract
 * @returns Object describing the differences
 */
export declare function calculateHashDifference(contract1: USAContract, contract2: USAContract): {
    identical: boolean;
    hash1: string;
    hash2: string;
    sectionDifferences: Record<string, boolean>;
};
//# sourceMappingURL=hash-calculator.d.ts.map