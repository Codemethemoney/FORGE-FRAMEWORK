/**
 * @module @forge/tcode-core/storage/s3
 * @fileoverview S3 storage adapter implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
/**
 * S3 storage adapter for cloud storage
 */
export declare class S3Adapter {
    private client;
    private config;
    private connected;
    constructor(configString: string);
    /**
     * Parse S3 configuration from connection string
     */
    private parseConfig;
    /**
     * Initialize S3 client
     */
    private initializeClient;
    /**
     * Create mock S3 client for testing
     */
    private createMockClient;
    /**
     * Get S3 object key
     */
    private getKey;
    /**
     * Store content in S3
     */
    store(key: string, value: Uint8Array): Promise<void>;
    /**
     * Retrieve content from S3
     */
    retrieve(key: string): Promise<Uint8Array | null>;
    /**
     * Delete content from S3
     */
    delete(key: string): Promise<boolean>;
    /**
     * Check if content exists in S3
     */
    exists(key: string): Promise<boolean>;
    /**
     * Clear all stored content
     */
    clear(): Promise<void>;
    /**
     * Get total size of stored content
     */
    getSize(): Promise<number>;
    /**
     * Ensure connected to S3
     */
    private ensureConnected;
    /**
     * Get storage statistics
     */
    getStats(): Promise<{
        totalItems: number;
        totalSize: number;
        bucket: string;
        prefix: string;
    }>;
}
//# sourceMappingURL=s3.d.ts.map