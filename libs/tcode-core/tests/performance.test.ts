import { describe, it, expect, beforeAll } from 'vitest';
import { TCodeSystem } from '../src/core/system';
import { ContentStore } from '../src/core/store';
import { RetrievalEngine } from '../src/core/retrieval';
import { Blake3Hasher } from '../src/hash/blake3';
import { SpatialIndex } from '../src/index/spatial';
import { HashTrieIndex } from '../src/index/hash-trie';
import { DiskAdapter } from '../src/storage/disk';
import { MemoryAdapter } from '../src/storage/memory';
import * as crypto from 'crypto';
import * as path from 'path';

describe('Performance Requirements', () => {
  let system: TCodeSystem;
  let store: ContentStore;
  let retrieval: RetrievalEngine;
  const testDir = path.join(process.cwd(), '.perf-test');

  beforeAll(async () => {
    system = new TCodeSystem({
      storage: {
        type: 'hybrid',
        cache: new MemoryAdapter(),
        persistent: new DiskAdapter({ basePath: testDir })
      },
      index: {
        type: 'spatial',
        enableVectors: false // Disable for performance tests
      }
    });
    
    await system.initialize();
    store = system.getStore();
    retrieval = system.getRetrievalEngine();
    
    // Pre-populate with test data
    console.log('Pre-populating test data...');
    for (let i = 0; i < 1000; i++) {
      const content = crypto.randomBytes(1024);
      await store.store(`tcode://perf/test-${i}`, content);
    }
  });

  describe('Retrieval Performance', () => {
    it('should achieve <8ms retrieval for cached content', async () => {
      const uri = 'tcode://perf/test-500';
      
      // Warm up cache
      await retrieval.retrieve(uri);
      
      // Measure retrieval time
      const iterations = 100;
      const times: number[] = [];
      
      for (let i = 0; i < iterations; i++) {
        const start = performance.now();
        await retrieval.retrieve(uri);
        const end = performance.now();
        times.push(end - start);
      }
      
      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      const sortedTimes = times.sort((a, b) => a - b);
      const p50Time = sortedTimes[Math.floor(iterations * 0.50)];
      const p95Time = sortedTimes[Math.floor(iterations * 0.95)];
      const p99Time = sortedTimes[Math.floor(iterations * 0.99)];
      
      console.log(`Retrieval Performance Metrics:
        Average: ${avgTime.toFixed(2)}ms
        P50: ${p50Time.toFixed(2)}ms
        P95: ${p95Time.toFixed(2)}ms
        P99: ${p99Time.toFixed(2)}ms`);
      
      expect(avgTime).toBeLessThan(8);
      expect(p95Time).toBeLessThan(10);
      expect(p99Time).toBeLessThan(15);
    });

    it('should handle concurrent retrievals efficiently', async () => {
      const uris = Array.from({ length: 100 }, (_, i) => `tcode://perf/test-${i}`);
      
      const start = performance.now();
      await Promise.all(uris.map(uri => retrieval.retrieve(uri)));
      const end = performance.now();
      
      const totalTime = end - start;
      const avgTimePerRequest = totalTime / uris.length;
      
      console.log(`Concurrent Retrieval:
        Total time: ${totalTime.toFixed(2)}ms
        Avg per request: ${avgTimePerRequest.toFixed(2)}ms
        Throughput: ${(1000 / avgTimePerRequest).toFixed(0)} req/s`);
      
      expect(avgTimePerRequest).toBeLessThan(5);
      expect(totalTime).toBeLessThan(500); // 100 requests in <500ms
    });

    it('should maintain performance with large indexes', async () => {
      // Add 10,000 more entries
      console.log('Adding 10,000 entries to test large index performance...');
      const promises = Array.from({ length: 10000 }, (_, i) =>
        store.store(`tcode://large/test-${i}`, Buffer.from(`data-${i}`))
      );
      
      await Promise.all(promises);
      
      // Test retrieval performance with large index
      const start = performance.now();
      await retrieval.retrieve('tcode://large/test-5000');
      const end = performance.now();
      
      const retrievalTime = end - start;
      console.log(`Large index retrieval: ${retrievalTime.toFixed(2)}ms`);
      
      expect(retrievalTime).toBeLessThan(20);
    });

    it('should optimize batch operations', async () => {
      const batchSize = 1000;
      const data = Array.from({ length: batchSize }, (_, i) => ({
        uri: `tcode://batch/op-${i}`,
        content: Buffer.from(`batch-data-${i}`)
      }));
      
      const start = performance.now();
      await store.batchStore(data);
      const end = performance.now();
      
      const totalTime = end - start;
      const avgTimePerItem = totalTime / batchSize;
      
      console.log(`Batch Store Performance:
        Total time: ${totalTime.toFixed(2)}ms
        Avg per item: ${avgTimePerItem.toFixed(2)}ms
        Throughput: ${(batchSize / (totalTime / 1000)).toFixed(0)} items/s`);
      
      expect(avgTimePerItem).toBeLessThan(1);
      expect(totalTime).toBeLessThan(1000); // 1000 items in <1s
    });
  });

  describe('Hashing Performance', () => {
    let hasher: Blake3Hasher;

    beforeAll(() => {
      hasher = new Blake3Hasher();
    });

    it('should hash small files quickly', async () => {
      const data = crypto.randomBytes(1024); // 1KB
      
      const times: number[] = [];
      for (let i = 0; i < 1000; i++) {
        const start = performance.now();
        await hasher.hash(data);
        const end = performance.now();
        times.push(end - start);
      }
      
      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      console.log(`Blake3 1KB hash avg: ${avgTime.toFixed(3)}ms`);
      
      expect(avgTime).toBeLessThan(0.1); // <0.1ms for 1KB
    });

    it('should hash large files efficiently', async () => {
      const sizes = [
        { size: 1024 * 100, name: '100KB' },
        { size: 1024 * 1024, name: '1MB' },
        { size: 1024 * 1024 * 10, name: '10MB' }
      ];
      
      for (const { size, name } of sizes) {
        const data = crypto.randomBytes(size);
        
        const start = performance.now();
        await hasher.hash(data);
        const end = performance.now();
        
        const time = end - start;
        const throughput = (size / 1024 / 1024) / (time / 1000); // MB/s
        
        console.log(`Blake3 ${name}: ${time.toFixed(2)}ms (${throughput.toFixed(0)} MB/s)`);
        
        expect(throughput).toBeGreaterThan(100); // >100 MB/s
      }
    });

    it('should leverage hardware acceleration', () => {
      const stats = hasher.getStats();
      console.log(`Hardware acceleration: ${stats.hardwareAccelerated}`);
      console.log(`SIMD available: ${stats.simdAvailable}`);
      
      // Just verify it reports status
      expect(stats).toHaveProperty('hardwareAccelerated');
      expect(stats).toHaveProperty('simdAvailable');
    });
  });

  describe('Index Performance', () => {
    let spatialIndex: SpatialIndex;
    let trieIndex: HashTrieIndex;

    beforeAll(async () => {
      spatialIndex = new SpatialIndex();
      trieIndex = new HashTrieIndex();
      
      // Pre-populate indexes
      for (let i = 0; i < 10000; i++) {
        const hash = crypto.randomBytes(32).toString('hex');
        const uri = `tcode://index/test-${i}`;
        await spatialIndex.add(uri, hash);
        await trieIndex.insert(hash, uri);
      }
    });

    it('should perform fast lookups', async () => {
      const hash = crypto.randomBytes(32).toString('hex');
      const uri = 'tcode://index/lookup-test';
      
      await spatialIndex.add(uri, hash);
      await trieIndex.insert(hash, uri);
      
      // Measure spatial index lookup
      const spatialTimes: number[] = [];
      for (let i = 0; i < 1000; i++) {
        const start = performance.now();
        await spatialIndex.search(hash);
        const end = performance.now();
        spatialTimes.push(end - start);
      }
      
      // Measure trie index lookup
      const trieTimes: number[] = [];
      for (let i = 0; i < 1000; i++) {
        const start = performance.now();
        await trieIndex.lookup(hash);
        const end = performance.now();
        trieTimes.push(end - start);
      }
      
      const spatialAvg = spatialTimes.reduce((a, b) => a + b, 0) / spatialTimes.length;
      const trieAvg = trieTimes.reduce((a, b) => a + b, 0) / trieTimes.length;
      
      console.log(`Index Lookup Performance:
        Spatial Index: ${spatialAvg.toFixed(3)}ms
        Hash Trie: ${trieAvg.toFixed(3)}ms`);
      
      expect(spatialAvg).toBeLessThan(1); // <1ms lookup
      expect(trieAvg).toBeLessThan(0.5); // Trie should be faster
    });

    it('should handle range queries efficiently', async () => {
      const start = performance.now();
      const results = await spatialIndex.range(
        '0000000000000000000000000000000000000000000000000000000000000000',
        'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff'
      );
      const end = performance.now();
      
      const queryTime = end - start;
      console.log(`Range query time: ${queryTime.toFixed(2)}ms for ${results.length} results`);
      
      expect(queryTime).toBeLessThan(100); // Range query <100ms
    });

    it('should perform prefix searches quickly', async () => {
      const prefixes = ['00', '0f', 'ff', 'a5'];
      
      for (const prefix of prefixes) {
        const start = performance.now();
        const results = await trieIndex.prefixSearch(prefix);
        const end = performance.now();
        
        const searchTime = end - start;
        console.log(`Prefix search '${prefix}': ${searchTime.toFixed(2)}ms (${results.length} results)`);
        
        expect(searchTime).toBeLessThan(50); // Prefix search <50ms
      }
    });
  });

  describe('Storage Performance', () => {
    it('should achieve high throughput for memory storage', async () => {
      const memory = new MemoryAdapter();
      const data = Buffer.alloc(1024); // 1KB
      const iterations = 10000;
      
      // Write throughput
      const writeStart = performance.now();
      for (let i = 0; i < iterations; i++) {
        await memory.store(`tcode://throughput/write-${i}`, data);
      }
      const writeEnd = performance.now();
      
      const writeTime = writeEnd - writeStart;
      const writeThroughput = (iterations * 1024) / (writeTime / 1000) / 1024 / 1024; // MB/s
      
      // Read throughput
      const readStart = performance.now();
      for (let i = 0; i < iterations; i++) {
        await memory.retrieve(`tcode://throughput/write-${i}`);
      }
      const readEnd = performance.now();
      
      const readTime = readEnd - readStart;
      const readThroughput = (iterations * 1024) / (readTime / 1000) / 1024 / 1024; // MB/s
      
      console.log(`Memory Storage Throughput:
        Write: ${writeThroughput.toFixed(0)} MB/s
        Read: ${readThroughput.toFixed(0)} MB/s`);
      
      expect(writeThroughput).toBeGreaterThan(100); // >100 MB/s write
      expect(readThroughput).toBeGreaterThan(200); // >200 MB/s read
    });

    it('should handle disk storage efficiently', async () => {
      const disk = new DiskAdapter({ basePath: testDir });
      const data = Buffer.alloc(1024 * 100); // 100KB
      const iterations = 100;
      
      const times: number[] = [];
      for (let i = 0; i < iterations; i++) {
        const start = performance.now();
        await disk.store(`tcode://disk-perf/test-${i}`, data);
        const end = performance.now();
        times.push(end - start);
      }
      
      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      const throughput = (100 * 1024) / (avgTime / 1000) / 1024; // KB/s
      
      console.log(`Disk Storage Performance:
        Avg write time: ${avgTime.toFixed(2)}ms
        Throughput: ${throughput.toFixed(0)} KB/s`);
      
      expect(avgTime).toBeLessThan(50); // <50ms for 100KB
      expect(throughput).toBeGreaterThan(1000); // >1 MB/s
    });
  });

  describe('System-wide Performance', () => {
    it('should handle mixed workload efficiently', async () => {
      const workloadSize = 1000;
      const operations = [];
      
      const start = performance.now();
      
      // Mix of operations
      for (let i = 0; i < workloadSize; i++) {
        const op = i % 4;
        switch (op) {
          case 0: // Store
            operations.push(store.store(`tcode://mixed/${i}`, Buffer.from(`data-${i}`)));
            break;
          case 1: // Retrieve
            operations.push(retrieval.retrieve(`tcode://perf/test-${i % 100}`));
            break;
          case 2: // Hash
            operations.push(system.hash(Buffer.from(`hash-${i}`)));
            break;
          case 3: // Index lookup
            operations.push(system.search({ limit: 10 }));
            break;
        }
      }
      
      await Promise.all(operations);
      const end = performance.now();
      
      const totalTime = end - start;
      const opsPerSecond = workloadSize / (totalTime / 1000);
      
      console.log(`Mixed Workload Performance:
        Total operations: ${workloadSize}
        Total time: ${totalTime.toFixed(2)}ms
        Operations/second: ${opsPerSecond.toFixed(0)}`);
      
      expect(opsPerSecond).toBeGreaterThan(1000); // >1000 ops/s
    });

    it('should maintain performance under sustained load', async () => {
      const duration = 5000; // 5 seconds
      const startTime = Date.now();
      let operations = 0;
      const latencies: number[] = [];
      
      while (Date.now() - startTime < duration) {
        const opStart = performance.now();
        
        await Promise.all([
          retrieval.retrieve(`tcode://perf/test-${operations % 100}`),
          store.store(`tcode://sustained/${operations}`, Buffer.from(`op-${operations}`)),
        ]);
        
        const opEnd = performance.now();
        latencies.push(opEnd - opStart);
        operations += 2;
      }
      
      const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
      const sortedLatencies = latencies.sort((a, b) => a - b);
      const p99Latency = sortedLatencies[Math.floor(latencies.length * 0.99)];
      const throughput = operations / (duration / 1000);
      
      console.log(`Sustained Load Performance (5s):
        Total operations: ${operations}
        Avg latency: ${avgLatency.toFixed(2)}ms
        P99 latency: ${p99Latency.toFixed(2)}ms
        Throughput: ${throughput.toFixed(0)} ops/s`);
      
      expect(avgLatency).toBeLessThan(10);
      expect(p99Latency).toBeLessThan(50);
      expect(throughput).toBeGreaterThan(500);
    });
  });
});
