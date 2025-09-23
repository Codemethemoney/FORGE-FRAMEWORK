/**
 * Contract Content Hash Calculator
 * Calculates BLAKE3 hashes for contract content integrity
 */

import { createHash } from 'crypto';
import type { USAContract } from '../types/contract.types';

/**
 * Calculate BLAKE3 hash of contract content
 * Note: This uses SHA-256 as a fallback until BLAKE3 is fully integrated
 * @param content - Content to hash
 * @returns 64-character hex hash string
 */
export function calculateContentHash(content: string | object): string {
  const stringContent = typeof content === 'string' 
    ? content 
    : JSON.stringify(content, null, 2);
  
  // TODO: Replace with BLAKE3 when T-Code system is fully integrated
  // For now, using SHA-256 as a placeholder
  const hash = createHash('sha256');
  hash.update(stringContent);
  
  // Return 64 character hex string to match BLAKE3 format
  return hash.digest('hex');
}

/**
 * Calculate hash for a contract object
 * @param contract - The contract to hash
 * @returns Hash of the contract content
 */
export function calculateContractHash(contract: USAContract): string {
  // Create a normalized version without the hash field itself
  const contractCopy = JSON.parse(JSON.stringify(contract));
  
  // Remove the contentHash field to avoid circular dependency
  if (contractCopy.metadata?.contentHash) {
    delete contractCopy.metadata.contentHash;
  }
  
  // Sort keys for deterministic hashing
  const normalized = sortObjectKeys(contractCopy);
  
  return calculateContentHash(normalized);
}

/**
 * Verify contract integrity using its hash
 * @param contract - Contract to verify
 * @param expectedHash - Expected hash value
 * @returns true if hash matches
 */
export function verifyContractIntegrity(
  contract: USAContract,
  expectedHash: string
): boolean {
  const actualHash = calculateContractHash(contract);
  return actualHash === expectedHash;
}

/**
 * Calculate hash for a specific contract section
 * @param section - Section of the contract to hash
 * @returns Hash of the section
 */
export function calculateSectionHash(section: any): string {
  const normalized = sortObjectKeys(section);
  return calculateContentHash(normalized);
}

/**
 * Calculate merkle root for contract sections
 * Useful for partial contract verification
 * @param contract - Contract to calculate merkle root for
 * @returns Merkle root hash
 */
export function calculateMerkleRoot(contract: USAContract): string {
  const sectionHashes = [
    calculateSectionHash(contract.metadata),
    calculateSectionHash(contract.intent),
    calculateSectionHash(contract.scope),
    calculateSectionHash(contract.acceptanceCriteria),
  ];
  
  if (contract.compliance) {
    sectionHashes.push(calculateSectionHash(contract.compliance));
  }
  
  if (contract.execution) {
    sectionHashes.push(calculateSectionHash(contract.execution));
  }
  
  if (contract.extensions) {
    sectionHashes.push(calculateSectionHash(contract.extensions));
  }
  
  // Calculate merkle root from section hashes
  return calculateMerkleRootFromHashes(sectionHashes);
}

/**
 * Calculate merkle root from array of hashes
 * @param hashes - Array of hash strings
 * @returns Merkle root hash
 */
function calculateMerkleRootFromHashes(hashes: string[]): string {
  if (hashes.length === 0) {
    return calculateContentHash('');
  }
  
  if (hashes.length === 1) {
    return hashes[0];
  }
  
  const nextLevel: string[] = [];
  
  for (let i = 0; i < hashes.length; i += 2) {
    if (i + 1 < hashes.length) {
      // Hash pair of hashes
      const combined = hashes[i] + hashes[i + 1];
      nextLevel.push(calculateContentHash(combined));
    } else {
      // Odd number of hashes, duplicate the last one
      const combined = hashes[i] + hashes[i];
      nextLevel.push(calculateContentHash(combined));
    }
  }
  
  return calculateMerkleRootFromHashes(nextLevel);
}

/**
 * Sort object keys recursively for deterministic hashing
 * @param obj - Object to sort
 * @returns Object with sorted keys
 */
function sortObjectKeys(obj: any): any {
  if (obj === null || obj === undefined) {
    return obj;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(sortObjectKeys);
  }
  
  if (typeof obj !== 'object') {
    return obj;
  }
  
  const sorted: any = {};
  const keys = Object.keys(obj).sort();
  
  for (const key of keys) {
    sorted[key] = sortObjectKeys(obj[key]);
  }
  
  return sorted;
}

/**
 * Generate a content signature for verification
 * @param content - Content to sign
 * @param salt - Optional salt for the signature
 * @returns Signature string
 */
export function generateContentSignature(
  content: string | object,
  salt?: string
): string {
  const contentStr = typeof content === 'string' 
    ? content 
    : JSON.stringify(content);
  
  const toSign = salt ? `${contentStr}:${salt}` : contentStr;
  return calculateContentHash(toSign);
}

/**
 * Verify a content signature
 * @param content - Content to verify
 * @param signature - Signature to check
 * @param salt - Optional salt used in signature
 * @returns true if signature is valid
 */
export function verifyContentSignature(
  content: string | object,
  signature: string,
  salt?: string
): boolean {
  const expectedSignature = generateContentSignature(content, salt);
  return expectedSignature === signature;
}

/**
 * Calculate hash difference between two contracts
 * @param contract1 - First contract
 * @param contract2 - Second contract
 * @returns Object describing the differences
 */
export function calculateHashDifference(
  contract1: USAContract,
  contract2: USAContract
): {
  identical: boolean;
  hash1: string;
  hash2: string;
  sectionDifferences: Record<string, boolean>;
} {
  const hash1 = calculateContractHash(contract1);
  const hash2 = calculateContractHash(contract2);
  
  const sectionDifferences: Record<string, boolean> = {
    metadata: calculateSectionHash(contract1.metadata) !== calculateSectionHash(contract2.metadata),
    intent: calculateSectionHash(contract1.intent) !== calculateSectionHash(contract2.intent),
    scope: calculateSectionHash(contract1.scope) !== calculateSectionHash(contract2.scope),
    acceptanceCriteria: calculateSectionHash(contract1.acceptanceCriteria) !== calculateSectionHash(contract2.acceptanceCriteria),
  };
  
  if (contract1.compliance || contract2.compliance) {
    sectionDifferences.compliance = calculateSectionHash(contract1.compliance) !== calculateSectionHash(contract2.compliance);
  }
  
  if (contract1.execution || contract2.execution) {
    sectionDifferences.execution = calculateSectionHash(contract1.execution) !== calculateSectionHash(contract2.execution);
  }
  
  return {
    identical: hash1 === hash2,
    hash1,
    hash2,
    sectionDifferences,
  };
}
