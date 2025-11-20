/**
 * @module @forge/tcode-core/storage/integrity
 * @fileoverview Integrity storage with checksums and validation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
/**
 * Storage adapter interface
 */
interface StorageAdapter {
    store(key: string, value: Uint8Array): Promise<void>;
    retrieve(key: string): Promise<Uint8Array | null>;
    delete(key: string): Promise<boolean>;
    exists(key: string): Promise<boolean>;
}
/**
 * Integrity storage implementation
 * Adds checksums and validation to stored content
 */
export declare class IntegrityStorage implements StorageAdapter {
    private adapter;
    private metadata;
    private algorithm;
    private validateOnRead;
    private stats;
    constructor(adapter: StorageAdapter, algorithm?: 'crc32c' | 'md5' | 'sha1', validateOnRead?: boolean);
    /**
     * Store content with integrity metadata
     * @param key - Storage key
     * @param value - Content to store
     */
    store(key: string, value: Uint8Array): Promise<void>;
    /**
     * Retrieve content with integrity validation
     * @param key - Storage key
     * @returns Validated content or null
     */
    retrieve(key: string): Promise<Uint8Array | null>;
    /**
     * Calculate checksum based on configured algorithm
     */
    private calculateChecksum;
    /**
     * Validate content against checksum
     */
    private validate;
    /**
     * Constant-time string comparison to prevent timing attacks
     */
    private constantTimeEqual;
    /**
     * Add integrity header to content
     */
    private addIntegrityHeader;
    /**
     * Extract integrity header from stored content
     */
    private extractIntegrityHeader;
    /**
     * Get algorithm ID for header
     */
    private getAlgorithmId;
    /**
     * Get algorithm from ID
     */
    private getAlgorithmFromId;
    /**
     * Get checksum length for algorithm
     */
    private getChecksumLength;
    /**
     * Attempt to recover corrupted content
     */
    private attemptRecovery;
    /**
     * Delete content
     */
    delete(key: string): Promise<boolean>;
    /**
     * Check if content exists
     */
    exists(key: string): Promise<boolean>;
    /**
     * Get integrity statistics
     */
    getStats(): typeof this.stats & {
        validationRate: number;
        corruptionRate: number;
        repairRate: number;
    };
    /**
     * Verify all stored content
     */
    verifyAll(): Promise<{
        total: number;
        valid: number;
        corrupted: string[];
    }>;
    /**
     * Flush any pending operations
     */
    flush(): Promise<void>;
}
export {};
//# sourceMappingURL=integrity.d.ts.map