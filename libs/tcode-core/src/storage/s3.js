/**
 * @module @forge/tcode-core/storage/s3
 * @fileoverview S3 storage adapter implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { StorageError } from '../errors';
/**
 * S3 storage adapter for cloud storage
 */
export class S3Adapter {
    client = null;
    config;
    connected = false;
    constructor(configString) {
        this.config = this.parseConfig(configString);
        this.initializeClient();
    }
    /**
     * Parse S3 configuration from connection string
     */
    parseConfig(configString) {
        // Format: s3://bucket/prefix?region=us-east-1&endpoint=...
        try {
            const url = new URL(configString);
            const bucket = url.hostname;
            const prefix = url.pathname.slice(1) || 'tcode/';
            const region = url.searchParams.get('region') || 'us-east-1';
            const endpoint = url.searchParams.get('endpoint');
            return {
                bucket,
                prefix,
                region,
                endpoint: endpoint || undefined,
                accessKeyId: url.username || process.env.AWS_ACCESS_KEY_ID,
                secretAccessKey: url.password || process.env.AWS_SECRET_ACCESS_KEY
            };
        }
        catch (error) {
            throw new StorageError(`Invalid S3 configuration: ${configString}`);
        }
    }
    /**
     * Initialize S3 client
     */
    async initializeClient() {
        try {
            // Dynamic import to avoid dependency if not used
            const AWS = await import('aws-sdk');
            const s3Config = {
                region: this.config.region,
                signatureVersion: 'v4'
            };
            if (this.config.accessKeyId && this.config.secretAccessKey) {
                s3Config.accessKeyId = this.config.accessKeyId;
                s3Config.secretAccessKey = this.config.secretAccessKey;
            }
            if (this.config.endpoint) {
                s3Config.endpoint = this.config.endpoint;
                s3Config.s3ForcePathStyle = true; // For MinIO compatibility
            }
            this.client = new AWS.S3(s3Config);
            this.connected = true;
            console.info('[S3Adapter] Connected to S3');
        }
        catch (error) {
            // Fallback to mock for testing
            console.warn('[S3Adapter] AWS SDK not available, using mock');
            this.client = this.createMockClient();
            this.connected = true;
        }
    }
    /**
     * Create mock S3 client for testing
     */
    createMockClient() {
        const storage = new Map();
        return {
            async putObject(params) {
                const key = `${params.Bucket}/${params.Key}`;
                storage.set(key, params.Body);
            },
            async getObject(params) {
                const key = `${params.Bucket}/${params.Key}`;
                const body = storage.get(key);
                if (!body) {
                    throw new Error('NoSuchKey');
                }
                return { Body: body };
            },
            async deleteObject(params) {
                const key = `${params.Bucket}/${params.Key}`;
                storage.delete(key);
            },
            async headObject(params) {
                const key = `${params.Bucket}/${params.Key}`;
                const body = storage.get(key);
                if (!body) {
                    throw new Error('NoSuchKey');
                }
                return { ContentLength: body.length };
            },
            async listObjectsV2(params) {
                const prefix = `${params.Bucket}/${params.Prefix || ''}`;
                const contents = [];
                for (const [key, value] of storage.entries()) {
                    if (key.startsWith(prefix)) {
                        const objectKey = key.replace(`${params.Bucket}/`, '');
                        contents.push({ Key: objectKey, Size: value.length });
                    }
                }
                return { Contents: contents };
            }
        };
    }
    /**
     * Get S3 object key
     */
    getKey(hash) {
        // Use prefix structure for better S3 performance
        const prefix1 = hash.slice(0, 2);
        const prefix2 = hash.slice(2, 4);
        return `${this.config.prefix}${prefix1}/${prefix2}/${hash}`;
    }
    /**
     * Store content in S3
     */
    async store(key, value) {
        await this.ensureConnected();
        try {
            const s3Key = this.getKey(key);
            await this.client.putObject({
                Bucket: this.config.bucket,
                Key: s3Key,
                Body: Buffer.from(value),
                Metadata: {
                    'tcode-hash': key,
                    'tcode-size': value.length.toString(),
                    'tcode-timestamp': Date.now().toString()
                }
            });
        }
        catch (error) {
            throw new StorageError(`Failed to store in S3: ${error.message}`);
        }
    }
    /**
     * Retrieve content from S3
     */
    async retrieve(key) {
        await this.ensureConnected();
        try {
            const s3Key = this.getKey(key);
            const result = await this.client.getObject({
                Bucket: this.config.bucket,
                Key: s3Key
            });
            return new Uint8Array(result.Body);
        }
        catch (error) {
            if (error.code === 'NoSuchKey' || error.message === 'NoSuchKey') {
                return null;
            }
            throw new StorageError(`Failed to retrieve from S3: ${error.message}`);
        }
    }
    /**
     * Delete content from S3
     */
    async delete(key) {
        await this.ensureConnected();
        try {
            const s3Key = this.getKey(key);
            // Check if exists first
            try {
                await this.client.headObject({
                    Bucket: this.config.bucket,
                    Key: s3Key
                });
            }
            catch {
                return false;
            }
            await this.client.deleteObject({
                Bucket: this.config.bucket,
                Key: s3Key
            });
            return true;
        }
        catch (error) {
            throw new StorageError(`Failed to delete from S3: ${error.message}`);
        }
    }
    /**
     * Check if content exists in S3
     */
    async exists(key) {
        await this.ensureConnected();
        try {
            const s3Key = this.getKey(key);
            await this.client.headObject({
                Bucket: this.config.bucket,
                Key: s3Key
            });
            return true;
        }
        catch (error) {
            if (error.code === 'NoSuchKey' || error.message === 'NoSuchKey') {
                return false;
            }
            throw new StorageError(`Failed to check existence in S3: ${error.message}`);
        }
    }
    /**
     * Clear all stored content
     */
    async clear() {
        await this.ensureConnected();
        try {
            // List all objects with our prefix
            const result = await this.client.listObjectsV2({
                Bucket: this.config.bucket,
                Prefix: this.config.prefix
            });
            // Delete all objects
            if (result.Contents && result.Contents.length > 0) {
                for (const obj of result.Contents) {
                    await this.client.deleteObject({
                        Bucket: this.config.bucket,
                        Key: obj.Key
                    });
                }
            }
        }
        catch (error) {
            throw new StorageError(`Failed to clear S3 storage: ${error.message}`);
        }
    }
    /**
     * Get total size of stored content
     */
    async getSize() {
        await this.ensureConnected();
        try {
            const result = await this.client.listObjectsV2({
                Bucket: this.config.bucket,
                Prefix: this.config.prefix
            });
            let totalSize = 0;
            if (result.Contents) {
                for (const obj of result.Contents) {
                    totalSize += obj.Size;
                }
            }
            return totalSize;
        }
        catch (error) {
            throw new StorageError(`Failed to get size from S3: ${error.message}`);
        }
    }
    /**
     * Ensure connected to S3
     */
    async ensureConnected() {
        if (!this.connected || !this.client) {
            await this.initializeClient();
            if (!this.connected) {
                throw new StorageError('S3 client not connected');
            }
        }
    }
    /**
     * Get storage statistics
     */
    async getStats() {
        await this.ensureConnected();
        try {
            const result = await this.client.listObjectsV2({
                Bucket: this.config.bucket,
                Prefix: this.config.prefix
            });
            let totalItems = 0;
            let totalSize = 0;
            if (result.Contents) {
                totalItems = result.Contents.length;
                for (const obj of result.Contents) {
                    totalSize += obj.Size;
                }
            }
            return {
                totalItems,
                totalSize,
                bucket: this.config.bucket,
                prefix: this.config.prefix || ''
            };
        }
        catch (error) {
            return {
                totalItems: 0,
                totalSize: 0,
                bucket: this.config.bucket,
                prefix: this.config.prefix || ''
            };
        }
    }
}
//# sourceMappingURL=s3.js.map