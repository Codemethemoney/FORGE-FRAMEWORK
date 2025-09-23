import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DiskAdapter } from '../src/storage/disk';
import { RedisAdapter } from '../src/storage/redis';
import { S3Adapter } from '../src/storage/s3';
import { MemoryAdapter } from '../src/storage/memory';
import * as fs from 'fs-extra';
import * as path from 'path';
import Redis from 'ioredis';
import { S3Client, ListObjectsV2Command } from '@aws-sdk/client-s3';

describe('Storage Integration Tests', () => {
  const testDir = path.join(process.cwd(), '.test-storage');

  beforeEach(async () => {
    await fs.ensureDir(testDir);
  });

  afterEach(async () => {
    await fs.remove(testDir);
  });

  describe('DiskAdapter', () => {
    let adapter: DiskAdapter;

    beforeEach(() => {
      adapter = new DiskAdapter({ basePath: testDir });
    });

    it('should store and retrieve content', async () => {
      const uri = 'tcode://test/file.txt';
      const content = Buffer.from('test content');
      
      await adapter.store(uri, content, { type: 'text/plain' });
      const retrieved = await adapter.retrieve(uri);
      
      expect(retrieved?.content).toEqual(content);
      expect(retrieved?.metadata.type).toBe('text/plain');
    });

    it('should list stored items', async () => {
      await adapter.store('tcode://test/1.txt', Buffer.from('1'));
      await adapter.store('tcode://test/2.txt', Buffer.from('2'));
      
      const items = await adapter.list('tcode://test/');
      expect(items).toHaveLength(2);
    });

    it('should delete items', async () => {
      const uri = 'tcode://test/delete.txt';
      await adapter.store(uri, Buffer.from('delete me'));
      
      const exists1 = await adapter.exists(uri);
      expect(exists1).toBe(true);
      
      await adapter.delete(uri);
      
      const exists2 = await adapter.exists(uri);
      expect(exists2).toBe(false);
    });

    it('should handle concurrent operations', async () => {
      const operations = Array.from({ length: 100 }, (_, i) =>
        adapter.store(`tcode://concurrent/${i}`, Buffer.from(`data-${i}`))
      );
      
      await Promise.all(operations);
      
      const items = await adapter.list('tcode://concurrent/');
      expect(items).toHaveLength(100);
    });

    it('should handle large files', async () => {
      const largeContent = Buffer.alloc(5 * 1024 * 1024); // 5MB
      const uri = 'tcode://test/large.bin';
      
      await adapter.store(uri, largeContent);
      const retrieved = await adapter.retrieve(uri);
      
      expect(retrieved?.content.length).toBe(largeContent.length);
    });

    it('should preserve metadata', async () => {
      const uri = 'tcode://test/meta.txt';
      const metadata = {
        type: 'text/plain',
        encoding: 'utf-8',
        author: 'test-suite',
        tags: ['test', 'integration'],
        timestamp: Date.now()
      };
      
      await adapter.store(uri, Buffer.from('content'), metadata);
      const retrieved = await adapter.retrieve(uri);
      
      expect(retrieved?.metadata).toMatchObject(metadata);
    });

    it('should handle nested paths', async () => {
      const uri = 'tcode://deep/nested/path/to/file.txt';
      await adapter.store(uri, Buffer.from('nested'));
      
      const exists = await adapter.exists(uri);
      expect(exists).toBe(true);
      
      const retrieved = await adapter.retrieve(uri);
      expect(retrieved?.content.toString()).toBe('nested');
    });

    it('should clear all storage', async () => {
      await adapter.store('tcode://clear/1.txt', Buffer.from('1'));
      await adapter.store('tcode://clear/2.txt', Buffer.from('2'));
      await adapter.store('tcode://clear/3.txt', Buffer.from('3'));
      
      await adapter.clear();
      
      const items = await adapter.list('tcode://clear/');
      expect(items).toHaveLength(0);
    });

    it('should calculate storage size', async () => {
      const content1 = Buffer.from('hello');
      const content2 = Buffer.from('world');
      
      await adapter.store('tcode://size/1.txt', content1);
      await adapter.store('tcode://size/2.txt', content2);
      
      const size = await adapter.getSize();
      expect(size).toBeGreaterThanOrEqual(content1.length + content2.length);
    });
  });

  describe('RedisAdapter', () => {
    let adapter: RedisAdapter;
    let redis: Redis;
    const isRedisAvailable = process.env.REDIS_URL || false;

    beforeEach(async () => {
      if (!isRedisAvailable) return;
      
      redis = new Redis(process.env.REDIS_URL!);
      adapter = new RedisAdapter(process.env.REDIS_URL!);
      
      await redis.flushall();
    });

    afterEach(async () => {
      if (!isRedisAvailable) return;
      await redis.quit();
      await adapter.disconnect();
    });

    it.skipIf(!isRedisAvailable)('should store with TTL', async () => {
      const uri = 'tcode://redis/ttl';
      await adapter.store(uri, Buffer.from('temp'), { ttl: 1 });
      
      const exists1 = await adapter.exists(uri);
      expect(exists1).toBe(true);
      
      await new Promise(resolve => setTimeout(resolve, 1100));
      
      const exists2 = await adapter.exists(uri);
      expect(exists2).toBe(false);
    });

    it.skipIf(!isRedisAvailable)('should support atomic operations', async () => {
      const uri = 'tcode://redis/atomic';
      const results = await Promise.all([
        adapter.store(uri, Buffer.from('1')),
        adapter.store(uri, Buffer.from('2')),
        adapter.store(uri, Buffer.from('3')),
      ]);
      
      const content = await adapter.retrieve(uri);
      expect(['1', '2', '3']).toContain(content?.content.toString());
    });

    it.skipIf(!isRedisAvailable)('should handle binary data', async () => {
      const binaryData = Buffer.from([0xFF, 0xFE, 0x00, 0x01, 0x02]);
      const uri = 'tcode://redis/binary';
      
      await adapter.store(uri, binaryData);
      const retrieved = await adapter.retrieve(uri);
      
      expect(retrieved?.content).toEqual(binaryData);
    });

    it.skipIf(!isRedisAvailable)('should get statistics', async () => {
      await adapter.store('tcode://stats/1', Buffer.from('test1'));
      await adapter.store('tcode://stats/2', Buffer.from('test2'));
      
      const stats = await adapter.getStats();
      expect(stats.totalItems).toBeGreaterThanOrEqual(2);
      expect(stats.totalSize).toBeGreaterThan(0);
      expect(stats.connected).toBe(true);
    });
  });

  describe('S3Adapter', () => {
    let adapter: S3Adapter;
    const isS3Available = process.env.AWS_ACCESS_KEY_ID || false;

    beforeEach(() => {
      if (!isS3Available) return;
      
      const bucket = process.env.S3_BUCKET || 'forge-test';
      const region = process.env.AWS_REGION || 'us-east-1';
      const endpoint = process.env.S3_ENDPOINT; // For MinIO/LocalStack
      
      adapter = new S3Adapter(`s3://${bucket}/tcode/?region=${region}${endpoint ? `&endpoint=${endpoint}` : ''}`);
    });

    it.skipIf(!isS3Available)('should handle multipart uploads', async () => {
      const uri = 'tcode://s3/large-file';
      const largeContent = Buffer.alloc(10 * 1024 * 1024); // 10MB
      
      await adapter.store(uri, largeContent);
      const retrieved = await adapter.retrieve(uri);
      
      expect(retrieved?.content.length).toBe(largeContent.length);
    });

    it.skipIf(!isS3Available)('should support versioning', async () => {
      const uri = 'tcode://s3/versioned';
      
      await adapter.store(uri, Buffer.from('v1'));
      await adapter.store(uri, Buffer.from('v2'));
      
      const current = await adapter.retrieve(uri);
      expect(current?.content.toString()).toBe('v2');
    });

    it.skipIf(!isS3Available)('should list objects with prefix', async () => {
      await adapter.store('tcode://s3/list/1.txt', Buffer.from('1'));
      await adapter.store('tcode://s3/list/2.txt', Buffer.from('2'));
      await adapter.store('tcode://s3/other/3.txt', Buffer.from('3'));
      
      const listItems = await adapter.list('tcode://s3/list/');
      expect(listItems).toHaveLength(2);
    });

    it.skipIf(!isS3Available)('should get storage statistics', async () => {
      const stats = await adapter.getStats();
      expect(stats).toHaveProperty('totalItems');
      expect(stats).toHaveProperty('totalSize');
      expect(stats).toHaveProperty('bucket');
      expect(stats).toHaveProperty('prefix');
    });
  });

  describe('MemoryAdapter', () => {
    let adapter: MemoryAdapter;

    beforeEach(() => {
      adapter = new MemoryAdapter();
    });

    it('should be fastest for small data', async () => {
      const start = performance.now();
      
      for (let i = 0; i < 1000; i++) {
        await adapter.store(`tcode://perf/${i}`, Buffer.from(`data-${i}`));
      }
      
      const writeTime = performance.now() - start;
      
      const readStart = performance.now();
      
      for (let i = 0; i < 1000; i++) {
        await adapter.retrieve(`tcode://perf/${i}`);
      }
      
      const readTime = performance.now() - readStart;
      
      // Memory adapter should be very fast
      expect(writeTime).toBeLessThan(100); // <100ms for 1000 writes
      expect(readTime).toBeLessThan(50); // <50ms for 1000 reads
    });

    it('should handle memory limits gracefully', async () => {
      const maxSize = 10 * 1024 * 1024; // 10MB limit
      adapter = new MemoryAdapter({ maxSize });
      
      // Fill up to limit
      const chunk = Buffer.alloc(1024 * 1024); // 1MB chunks
      for (let i = 0; i < 10; i++) {
        await adapter.store(`tcode://limit/${i}`, chunk);
      }
      
      // This should trigger eviction of oldest entries
      await adapter.store('tcode://limit/11', chunk);
      
      const stats = await adapter.getStats();
      expect(stats.totalSize).toBeLessThanOrEqual(maxSize);
    });
  });

  describe('Cross-Adapter Operations', () => {
    it('should migrate data between adapters', async () => {
      const disk = new DiskAdapter({ basePath: testDir });
      const memory = new MemoryAdapter();
      
      // Store in disk
      await disk.store('tcode://migrate/1', Buffer.from('data1'));
      await disk.store('tcode://migrate/2', Buffer.from('data2'));
      
      // Migrate to memory
      const items = await disk.list('tcode://migrate/');
      for (const uri of items) {
        const item = await disk.retrieve(uri);
        if (item) {
          await memory.store(uri, item.content, item.metadata);
        }
      }
      
      // Verify migration
      const memoryItems = await memory.list('tcode://migrate/');
      expect(memoryItems).toHaveLength(2);
      
      const item1 = await memory.retrieve('tcode://migrate/1');
      expect(item1?.content.toString()).toBe('data1');
    });

    it('should support cache layering', async () => {
      const disk = new DiskAdapter({ basePath: testDir });
      const memory = new MemoryAdapter();
      
      // Create a simple cache layer
      class CacheLayer {
        async get(uri: string): Promise<Buffer | null> {
          // Try memory first
          const cached = await memory.retrieve(uri);
          if (cached) return cached.content;
          
          // Fall back to disk
          const stored = await disk.retrieve(uri);
          if (stored) {
            // Cache for next time
            await memory.store(uri, stored.content, stored.metadata);
            return stored.content;
          }
          
          return null;
        }
        
        async set(uri: string, content: Buffer): Promise<void> {
          // Store in both
          await Promise.all([
            memory.store(uri, content),
            disk.store(uri, content)
          ]);
        }
      }
      
      const cache = new CacheLayer();
      
      // Store through cache
      await cache.set('tcode://cache/test', Buffer.from('cached'));
      
      // First read (from disk to memory)
      const read1 = await cache.get('tcode://cache/test');
      expect(read1?.toString()).toBe('cached');
      
      // Second read (from memory)
      const read2 = await cache.get('tcode://cache/test');
      expect(read2?.toString()).toBe('cached');
      
      // Verify in both stores
      const inMemory = await memory.exists('tcode://cache/test');
      const onDisk = await disk.exists('tcode://cache/test');
      expect(inMemory).toBe(true);
      expect(onDisk).toBe(true);
    });
  });
});
