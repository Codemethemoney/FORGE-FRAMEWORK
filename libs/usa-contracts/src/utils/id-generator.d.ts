/**
 * Contract ID Generator
 * Generates UUID v4 identifiers for contracts
 */
/**
 * Generate a unique contract ID
 * @returns UUID v4 string
 */
export declare function generateContractId(): string;
/**
 * Validate if a string is a valid contract ID (UUID v4)
 * @param id - The ID to validate
 * @returns true if valid UUID v4
 */
export declare function isValidContractId(id: string): boolean;
/**
 * Generate a short contract reference from a full ID
 * @param id - Full UUID v4 ID
 * @returns Short reference (first 8 characters)
 */
export declare function getShortRef(id: string): string;
/**
 * Generate a timestamped contract ID with prefix
 * @param prefix - Optional prefix for the ID
 * @returns Prefixed contract identifier
 */
export declare function generatePrefixedId(prefix?: string): string;
/**
 * Parse a prefixed ID to extract components
 * @param prefixedId - The prefixed ID to parse
 * @returns Object with prefix, timestamp, and shortId
 */
export declare function parsePrefixedId(prefixedId: string): {
    prefix: string;
    timestamp: number;
    shortId: string;
};
/**
 * Generate a deterministic ID from content
 * Useful for detecting duplicate contracts
 * @param content - Content to hash
 * @returns Deterministic ID based on content
 */
export declare function generateDeterministicId(content: string): string;
/**
 * Batch generate multiple contract IDs
 * @param count - Number of IDs to generate
 * @returns Array of unique contract IDs
 */
export declare function generateBatchIds(count: number): string[];
//# sourceMappingURL=id-generator.d.ts.map