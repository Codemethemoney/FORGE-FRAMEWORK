"use strict";
/**
 * Contract ID Generator
 * Generates UUID v4 identifiers for contracts
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateContractId = generateContractId;
exports.isValidContractId = isValidContractId;
exports.getShortRef = getShortRef;
exports.generatePrefixedId = generatePrefixedId;
exports.parsePrefixedId = parsePrefixedId;
exports.generateDeterministicId = generateDeterministicId;
exports.generateBatchIds = generateBatchIds;
const uuid_1 = require("uuid");
/**
 * Generate a unique contract ID
 * @returns UUID v4 string
 */
function generateContractId() {
    return (0, uuid_1.v4)();
}
/**
 * Validate if a string is a valid contract ID (UUID v4)
 * @param id - The ID to validate
 * @returns true if valid UUID v4
 */
function isValidContractId(id) {
    const uuidV4Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidV4Pattern.test(id);
}
/**
 * Generate a short contract reference from a full ID
 * @param id - Full UUID v4 ID
 * @returns Short reference (first 8 characters)
 */
function getShortRef(id) {
    if (!isValidContractId(id)) {
        throw new Error(`Invalid contract ID: ${id}`);
    }
    return id.substring(0, 8);
}
/**
 * Generate a timestamped contract ID with prefix
 * @param prefix - Optional prefix for the ID
 * @returns Prefixed contract identifier
 */
function generatePrefixedId(prefix) {
    const id = generateContractId();
    const timestamp = Date.now();
    const shortId = getShortRef(id);
    if (prefix) {
        return `${prefix}-${timestamp}-${shortId}`;
    }
    return `contract-${timestamp}-${shortId}`;
}
/**
 * Parse a prefixed ID to extract components
 * @param prefixedId - The prefixed ID to parse
 * @returns Object with prefix, timestamp, and shortId
 */
function parsePrefixedId(prefixedId) {
    const parts = prefixedId.split('-');
    if (parts.length < 3) {
        throw new Error(`Invalid prefixed ID format: ${prefixedId}`);
    }
    // Handle case where prefix itself contains dashes
    const shortId = parts[parts.length - 1];
    const timestamp = parseInt(parts[parts.length - 2], 10);
    const prefix = parts.slice(0, -2).join('-');
    if (isNaN(timestamp)) {
        throw new Error(`Invalid timestamp in prefixed ID: ${prefixedId}`);
    }
    return { prefix, timestamp, shortId };
}
/**
 * Generate a deterministic ID from content
 * Useful for detecting duplicate contracts
 * @param content - Content to hash
 * @returns Deterministic ID based on content
 */
function generateDeterministicId(content) {
    // This is a simple implementation using a basic hash
    // In production, this would use the T-Code hash system
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
        const char = content.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32-bit integer
    }
    // Convert to hex and pad to ensure consistent length
    const hexHash = Math.abs(hash).toString(16).padStart(8, '0');
    // Format as UUID-like string (but not a real UUID)
    return `${hexHash.substring(0, 8)}-${hexHash.substring(8, 12)}-4000-8000-${hexHash.substring(12, 24).padEnd(12, '0')}`;
}
/**
 * Batch generate multiple contract IDs
 * @param count - Number of IDs to generate
 * @returns Array of unique contract IDs
 */
function generateBatchIds(count) {
    if (count <= 0) {
        throw new Error('Count must be positive');
    }
    const ids = new Set();
    while (ids.size < count) {
        ids.add(generateContractId());
    }
    return Array.from(ids);
}
//# sourceMappingURL=id-generator.js.map