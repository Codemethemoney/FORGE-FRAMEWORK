import { bench, describe, beforeAll, afterAll } from 'vitest';
import { DiskAdapter } from '../src/storage/disk';
import { MemoryAdapter } from '../src/storage/memory';
import { CacheAdapter } from '../src/storage/cache';
import { RedisAdapter } from '../src/storage/redis';
import { S3Adapter } from '../src/storage/s3';
import * as fs from 'fs-extra';
import * as path from 'path';
import * as crypto from 'crypto';

describe('Storage Performance Benchmarks', () => {
  const testDir = path.join(process.cwd(), '.bench-storage');
  let diskAdapter: DiskAdapter;
  let memoryAdapter: MemoryAdapter;
  let cacheAdapter: CacheAdapter;
  
  // Test data
  const small = Buffer.alloc(1024); // 1KB
  const medium = Buffer.alloc(100 * 1024); // 100KB
  const large = Buffer.alloc(1024 * 1024); // 1MB
  const xlarge = Buffer.alloc(10 * 1024 * 1024); // 10MB

  crypto.randomFillSync(small);
  crypto.randomFillSync(medium);
  crypto.randomFillSync(large);
  crypto.randomFillSync(xlarge);

  beforeAll(async () => {
    await fs.ensureDir(testDir);
    diskAdapter = new DiskAdapter({ basePath: testDir });
    memoryAdapter = new MemoryAdapter();
    cacheAdapter = new CacheAdapter(diskAdapter, memoryAdapter);
  });

  afterAll(async () => {
    await fs.remove(testDir);
  });

  // Memory adapter benchmarks
  bench('MemoryAdapter - Store 1KB', async () => {
    await memoryAdapter.store(`tcode://bench/small-${Date.now()}`, small);
  });

  bench('MemoryAdapter - Retrieve 1KB', async () => {
    const uri = 'tcode://bench/retrieve-small';
    await memoryAdapter.store(uri, small);
    await memoryAdapter.retrieve(uri);
  });

  bench('MemoryAdapter - Store 1MB', async () => {
    await memoryAdapter.store(`tcode://bench/large-${Date.now()}`, large);
  });

  bench('MemoryAdapter - Retrieve 1MB', async () => {
    const uri = 'tcode://bench/retrieve-large';
    await memoryAdapter.store(uri, large);
    await memoryAdapter.retrieve(uri);
  });

  bench('MemoryAdapter - Delete', async () => {
    const uri = `tcode://bench/delete-${Date.now()}`;
    await memoryAdapter.store(uri, small);
    await memoryAdapter.delete(uri);
  });

  bench('MemoryAdapter - Exists Check', async () => {
    const uri = 'tcode://bench/exists';
    await memoryAdapter.store(uri, small);
    await memoryAdapter.exists(uri);
  });

  // Disk adapter benchmarks
  bench('DiskAdapter - Store 1KB', async () => {
    await diskAdapter.store(`tcode://bench/small-${Date.now()}`, small);
  });

  bench('DiskAdapter - Retrieve 1KB', async () => {
    const uri = 'tcode://bench/disk-retrieve-small';
    await diskAdapter.store(uri, small);
    await diskAdapter.retrieve(uri);
  });

  bench('DiskAdapter - Store 1MB', async () => {
    await diskAdapter.store(`tcode://bench/large-${Date.now()}`, large);
  });

  bench('DiskAdapter - Retrieve 1MB', async () => {
    const uri = 'tcode://bench/disk-retrieve-large';
    await diskAdapter.store(uri, large);
    await diskAdapter.retrieve(uri);
  });

  bench('DiskAdapter - Store 10MB', async () => {
    await diskAdapter.store(`tcode://bench/xlarge-${Date.now()}`, xlarge);
  });

  bench('DiskAdapter - List 1000 items', async () => {
    // Pre-populate if needed
    for (let i = 0; i < 1000; i++) {
      await diskAdapter.store(`tcode://list/${i}`, Buffer.from(`item-${i}`));
    }
    await diskAdapter.list('tcode://list/');
  });

  // Cache adapter benchmarks
  bench('CacheAdapter - Store with cache', async () => {
    await cacheAdapter.store(`tcode://cache/test-${Date.now()}`, medium);
  });

  bench('CacheAdapter - Retrieve (cache hit)', async () => {
    const uri = 'tcode://cache/hit';
    await cacheAdapter.store(uri, medium);
    // First retrieval populates cache
    await cacheAdapter.retrieve(uri);
    // This should be a cache hit
    await cacheAdapter.retrieve(uri);
  });

  bench('CacheAdapter - Retrieve (cache miss)', async () => {
    await cacheAdapter.retrieve(`tcode://cache/miss-${Date.now()}`);
  });

  // Batch operations
  bench('Batch Store - 100 items (Memory)', async () => {
    const operations = Array.from({ length: 100 }, (_, i) =>
      memoryAdapter.store(`tcode://batch/${Date.now()}-${i}`, Buffer.from(`data-${i}`))
    );
    await Promise.all(operations);
  });

  bench('Batch Retrieve - 100 items (Memory)', async () => {
    // Pre-populate
    const baseTime = Date.now();
    for (let i = 0; i < 100; i++) {
      await memoryAdapter.store(`tcode://batch-read/${baseTime}-${i}`, Buffer.from(`data-${i}`));
    }
    
    // Batch retrieve
    const operations = Array.from({ length: 100 }, (_, i) =>
      memoryAdapter.retrieve(`tcode://batch-read/${baseTime}-${i}`)
    );
    await Promise.all(operations);
  });

  bench('Batch Store - 100 items (Disk)', async () => {
    const operations = Array.from({ length: 100 }, (_, i) =>
      diskAdapter.store(`tcode://batch-disk/${Date.now()}-${i}`, Buffer.from(`data-${i}`))
    );
    await Promise.all(operations);
  });

  // Concurrent operations
  bench('Concurrent Store - 50 parallel (Memory)', async () => {
    const operations = Array.from({ length: 50 }, (_, i) =>
      memoryAdapter.store(`tcode://concurrent/${Date.now()}-${i}`, medium)
    );
    await Promise.all(operations);
  });

  bench('Concurrent Mixed - 25 store + 25 retrieve (Memory)', async () => {
    const baseUri = 'tcode://mixed/';
    // Pre-populate some data
    for (let i = 0; i < 25; i++) {
      await memoryAdapter.store(`${baseUri}${i}`, small);
    }
    
    // Mix of operations
    const operations = Array.from({ length: 50 }, (_, i) => {
      if (i < 25) {
        return memoryAdapter.store(`${baseUri}new-${Date.now()}-${i}`, small);
      } else {
        return memoryAdapter.retrieve(`${baseUri}${i - 25}`);
      }
    });
    await Promise.all(operations);
  });
});

describe('Storage Adapter Comparison', () => {
  const testData = Buffer.alloc(100 * 1024); // 100KB
  crypto.randomFillSync(testData);
  const testDir = path.join(process.cwd(), '.bench-compare');
  
  let memory: MemoryAdapter;
  let disk: DiskAdapter;

  beforeAll(async () => {
    await fs.ensureDir(testDir);
    memory = new MemoryAdapter();
    disk = new DiskAdapter({ basePath: testDir });
  });

  afterAll(async () => {
    await fs.remove(testDir);
  });

  bench('Memory - Write 100KB', async () => {
    await memory.store(`tcode://compare/${Date.now()}`, testData);
  });

  bench('Disk - Write 100KB', async () => {
    await disk.store(`tcode://compare/${Date.now()}`, testData);
  });

  bench('Memory - Read 100KB', async () => {
    const uri = 'tcode://compare/mem-read';
    await memory.store(uri, testData);
    await memory.retrieve(uri);
  });

  bench('Disk - Read 100KB', async () => {
    const uri = 'tcode://compare/disk-read';
    await disk.store(uri, testData);
    await disk.retrieve(uri);
  });
});

describe('Redis Adapter Benchmarks', () => {
  let redisAdapter: RedisAdapter;
  const isRedisAvailable = process.env.REDIS_URL || false;
  
  const testData = Buffer.alloc(100 * 1024); // 100KB
  crypto.randomFillSync(testData);

  beforeAll(async () => {
    if (!isRedisAvailable) return;
    redisAdapter = new RedisAdapter(process.env.REDIS_URL!);
  });

  afterAll(async () => {
    if (!isRedisAvailable) return;
    await redisAdapter.disconnect();
  });

  bench.skipIf(!isRedisAvailable)('Redis - Store 100KB', async () => {
    await redisAdapter.store(`tcode://redis/${Date.now()}`, testData);
  });

  bench.skipIf(!isRedisAvailable)('Redis - Retrieve 100KB', async () => {
    const uri = 'tcode://redis/retrieve';
    await redisAdapter.store(uri, testData);
    await redisAdapter.retrieve(uri);
  });

  bench.skipIf(!isRedisAvailable)('Redis - Exists Check', async () => {
    const uri = 'tcode://redis/exists';
    await redisAdapter.store(uri, testData);
    await redisAdapter.exists(uri);
  });

  bench.skipIf(!isRedisAvailable)('Redis - Delete', async () => {
    const uri = `tcode://redis/delete-${Date.now()}`;
    await redisAdapter.store(uri, testData);
    await redisAdapter.delete(uri);
  });

  bench.skipIf(!isRedisAvailable)('Redis - Concurrent Operations', async () => {
    const operations = Array.from({ length: 50 }, (_, i) =>
      redisAdapter.store(`tcode://redis/concurrent-${Date.now()}-${i}`, Buffer.from(`data-${i}`))
    );
    await Promise.all(operations);
  });
});

describe('S3 Adapter Benchmarks', () => {
  let s3Adapter: S3Adapter;
  const isS3Available = process.env.AWS_ACCESS_KEY_ID || false;
  
  const testData = Buffer.alloc(1024 * 1024); // 1MB
  crypto.randomFillSync(testData);

  beforeAll(async () => {
    if (!isS3Available) return;
    
    const bucket = process.env.S3_BUCKET || 'forge-test';
    const region = process.env.AWS_REGION || 'us-east-1';
    const endpoint = process.env.S3_ENDPOINT;
    
    s3Adapter = new S3Adapter(`s3://${bucket}/bench/?region=${region}${endpoint ? `&endpoint=${endpoint}` : ''}`);
  });

  bench.skipIf(!isS3Available)('S3 - Store 1MB', async () => {
    await s3Adapter.store(`tcode://s3/${Date.now()}`, testData);
  });

  bench.skipIf(!isS3Available)('S3 - Retrieve 1MB', async () => {
    const uri = 'tcode://s3/retrieve';
    await s3Adapter.store(uri, testData);
    await s3Adapter.retrieve(uri);
  });

  bench.skipIf(!isS3Available)('S3 - Exists Check', async () => {
    const uri = 'tcode://s3/exists';
    await s3Adapter.store(uri, testData);
    await s3Adapter.exists(uri);
  });

  bench.skipIf(!isS3Available)('S3 - Delete', async () => {
    const uri = `tcode://s3/delete-${Date.now()}`;
    await s3Adapter.store(uri, testData);
    await s3Adapter.delete(uri);
  });

  bench.skipIf(!isS3Available)('S3 - List Objects', async () => {
    // Pre-populate
    for (let i = 0; i < 100; i++) {
      await s3Adapter.store(`tcode://s3/list/${i}`, Buffer.from(`item-${i}`));
    }
    await s3Adapter.list('tcode://s3/list/');
  });
});

describe('Storage Throughput Tests', () => {
  const testDir = path.join(process.cwd(), '.bench-throughput');
  let memory: MemoryAdapter;
  let disk: DiskAdapter;

  beforeAll(async () => {
    await fs.ensureDir(testDir);
    memory = new MemoryAdapter();
    disk = new DiskAdapter({ basePath: testDir });
  });

  afterAll(async () => {
    await fs.remove(testDir);
  });

  bench('Memory Throughput - 1000x1KB writes', async () => {
    const data = Buffer.alloc(1024);
    crypto.randomFillSync(data);
    
    for (let i = 0; i < 1000; i++) {
      await memory.store(`tcode://throughput/${i}`, data);
    }
  });

  bench('Memory Throughput - 1000x1KB reads', async () => {
    const data = Buffer.alloc(1024);
    crypto.randomFillSync(data);
    
    // Pre-populate
    for (let i = 0; i < 1000; i++) {
      await memory.store(`tcode://throughput-read/${i}`, data);
    }
    
    // Read
    for (let i = 0; i < 1000; i++) {
      await memory.retrieve(`tcode://throughput-read/${i}`);
    }
  });

  bench('Disk Throughput - 100x100KB writes', async () => {
    const data = Buffer.alloc(100 * 1024);
    crypto.randomFillSync(data);
    
    for (let i = 0; i < 100; i++) {
      await disk.store(`tcode://throughput-disk/${i}`, data);
    }
  });

  bench('Mixed Throughput - Memory+Disk hybrid', async () => {
    const cache = new CacheAdapter(disk, memory);
    const data = Buffer.alloc(10 * 1024); // 10KB
    crypto.randomFillSync(data);
    
    for (let i = 0; i < 100; i++) {
      await cache.store(`tcode://hybrid/${i}`, data);
    }
    
    // Read (should hit cache)
    for (let i = 0; i < 100; i++) {
      await cache.retrieve(`tcode://hybrid/${i}`);
    }
  });
});
