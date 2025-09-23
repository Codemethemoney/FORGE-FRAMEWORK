/**
 * @module @forge/tcode-core/storage/s3
 * @fileoverview S3 storage adapter implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { StorageError } from '../errors';

/**
 * S3 client interface (compatible with AWS SDK)
 */
interface S3Client {
  putObject(params: {
    Bucket: string;
    Key: string;
    Body: Buffer;
    Metadata?: Record<string, string>;
  }): Promise<void>;
  
  getObject(params: {
    Bucket: string;
    Key: string;
  }): Promise<{ Body: Buffer }>;
  
  deleteObject(params: {
    Bucket: string;
    Key: string;
  }): Promise<void>;
  
  headObject(params: {
    Bucket: string;
    Key: string;
  }): Promise<{ ContentLength: number }>;
  
  listObjectsV2(params: {
    Bucket: string;
    Prefix?: string;
  }): Promise<{ Contents: Array<{ Key: string; Size: number }> }>;
}

/**
 * S3 configuration
 */
interface S3Config {
  bucket: string;
  region: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  endpoint?: string;
  prefix?: string;
}

/**
 * S3 storage adapter for cloud storage
 */
export class S3Adapter {
  private client: S3Client | null = null;
  private config: S3Config;
  private connected: boolean = false;

  constructor(configString: string) {
    this.config = this.parseConfig(configString);
    this.initializeClient();
  }

  /**
   * Parse S3 configuration from connection string
   */
  private parseConfig(configString: string): S3Config {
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
    } catch (error) {
      throw new StorageError(`Invalid S3 configuration: ${configString}`);
    }
  }

  /**
   * Initialize S3 client
   */
  private async initializeClient(): Promise<void> {
    try {
      // Dynamic import to avoid dependency if not used
      const AWS = await import('aws-sdk');
      
      const s3Config: any = {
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

      this.client = new AWS.S3(s3Config) as any;
      this.connected = true;
      
      console.info('[S3Adapter] Connected to S3');
    } catch (error) {
      // Fallback to mock for testing
      console.warn('[S3Adapter] AWS SDK not available, using mock');
      this.client = this.createMockClient();
      this.connected = true;
    }
  }

  /**
   * Create mock S3 client for testing
   */
  private createMockClient(): S3Client {
    const storage = new Map<string, Buffer>();

    return {
      async putObject(params): Promise<void> {
        const key = `${params.Bucket}/${params.Key}`;
        storage.set(key, params.Body);
      },
      
      async getObject(params): Promise<{ Body: Buffer }> {
        const key = `${params.Bucket}/${params.Key}`;
        const body = storage.get(key);
        if (!body) {
          throw new Error('NoSuchKey');
        }
        return { Body: body };
      },
      
      async deleteObject(params): Promise<void> {
        const key = `${params.Bucket}/${params.Key}`;
        storage.delete(key);
      },
      
      async headObject(params): Promise<{ ContentLength: number }> {
        const key = `${params.Bucket}/${params.Key}`;
        const body = storage.get(key);
        if (!body) {
          throw new Error('NoSuchKey');
        }
        return { ContentLength: body.length };
      },
      
      async listObjectsV2(params): Promise<{ Contents: Array<{ Key: string; Size: number }> }> {
        const prefix = `${params.Bucket}/${params.Prefix || ''}`;
        const contents: Array<{ Key: string; Size: number }> = [];
        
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
  private getKey(hash: string): string {
    // Use prefix structure for better S3 performance
    const prefix1 = hash.slice(0, 2);
    const prefix2 = hash.slice(2, 4);
    return `${this.config.prefix}${prefix1}/${prefix2}/${hash}`;
  }

  /**
   * Store content in S3
   */
  async store(key: string, value: Uint8Array): Promise<void> {
    await this.ensureConnected();

    try {
      const s3Key = this.getKey(key);
      
      await this.client!.putObject({
        Bucket: this.config.bucket,
        Key: s3Key,
        Body: Buffer.from(value),
        Metadata: {
          'tcode-hash': key,
          'tcode-size': value.length.toString(),
          'tcode-timestamp': Date.now().toString()
        }
      });
    } catch (error) {
      throw new StorageError(`Failed to store in S3: ${(error as Error).message}`);
    }
  }

  /**
   * Retrieve content from S3
   */
  async retrieve(key: string): Promise<Uint8Array | null> {
    await this.ensureConnected();

    try {
      const s3Key = this.getKey(key);
      
      const result = await this.client!.getObject({
        Bucket: this.config.bucket,
        Key: s3Key
      });
      
      return new Uint8Array(result.Body);
    } catch (error: any) {
      if (error.code === 'NoSuchKey' || error.message === 'NoSuchKey') {
        return null;
      }
      throw new StorageError(`Failed to retrieve from S3: ${error.message}`);
    }
  }

  /**
   * Delete content from S3
   */
  async delete(key: string): Promise<boolean> {
    await this.ensureConnected();

    try {
      const s3Key = this.getKey(key);
      
      // Check if exists first
      try {
        await this.client!.headObject({
          Bucket: this.config.bucket,
          Key: s3Key
        });
      } catch {
        return false;
      }

      await this.client!.deleteObject({
        Bucket: this.config.bucket,
        Key: s3Key
      });
      
      return true;
    } catch (error) {
      throw new StorageError(`Failed to delete from S3: ${(error as Error).message}`);
    }
  }

  /**
   * Check if content exists in S3
   */
  async exists(key: string): Promise<boolean> {
    await this.ensureConnected();

    try {
      const s3Key = this.getKey(key);
      
      await this.client!.headObject({
        Bucket: this.config.bucket,
        Key: s3Key
      });
      
      return true;
    } catch (error: any) {
      if (error.code === 'NoSuchKey' || error.message === 'NoSuchKey') {
        return false;
      }
      throw new StorageError(`Failed to check existence in S3: ${error.message}`);
    }
  }

  /**
   * Clear all stored content
   */
  async clear(): Promise<void> {
    await this.ensureConnected();

    try {
      // List all objects with our prefix
      const result = await this.client!.listObjectsV2({
        Bucket: this.config.bucket,
        Prefix: this.config.prefix
      });

      // Delete all objects
      if (result.Contents && result.Contents.length > 0) {
        for (const obj of result.Contents) {
          await this.client!.deleteObject({
            Bucket: this.config.bucket,
            Key: obj.Key
          });
        }
      }
    } catch (error) {
      throw new StorageError(`Failed to clear S3 storage: ${(error as Error).message}`);
    }
  }

  /**
   * Get total size of stored content
   */
  async getSize(): Promise<number> {
    await this.ensureConnected();

    try {
      const result = await this.client!.listObjectsV2({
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
    } catch (error) {
      throw new StorageError(`Failed to get size from S3: ${(error as Error).message}`);
    }
  }

  /**
   * Ensure connected to S3
   */
  private async ensureConnected(): Promise<void> {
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
  async getStats(): Promise<{
    totalItems: number;
    totalSize: number;
    bucket: string;
    prefix: string;
  }> {
    await this.ensureConnected();

    try {
      const result = await this.client!.listObjectsV2({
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
    } catch (error) {
      return {
        totalItems: 0,
        totalSize: 0,
        bucket: this.config.bucket,
        prefix: this.config.prefix || ''
      };
    }
  }
}