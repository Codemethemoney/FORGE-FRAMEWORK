import { bench, describe, beforeAll } from 'vitest';
import { SpatialIndex } from '../src/index/spatial';
import { HashTrieIndex } from '../src/index/hash-trie';
import { VectorIndex } from '../src/index/vector';
import { IndexWorkerPool } from '../src/index/worker';
import * as crypto from 'crypto';

describe('Index Performance Benchmarks', () => {
  let spatialIndex: SpatialIndex;
  let trieIndex: HashTrieIndex;
  let vectorIndex: VectorIndex;
  
  const numEntries = 10000;
  const entries = Array.from({ length: numEntries }, (_, i) => ({
    uri: `tcode://bench/${i}`,
    hash: Buffer.from(crypto.randomBytes(32)).toString('hex'),
    metadata: { index: i, random: Math.random() }
  }));

  beforeAll(async () => {
    spatialIndex = new SpatialIndex();
    trieIndex = new HashTrieIndex();
    vectorIndex = new VectorIndex({ dimensions: 128 });
    
    // Pre-populate indexes
    console.log('Pre-populating indexes with 10,000 entries...');
    for (const entry of entries) {
      await spatialIndex.add(entry.uri, entry.hash);
      await trieIndex.insert(entry.hash, entry.uri);
      
      // Random vector for vector index
      const vector = Array.from({ length: 128 }, () => Math.random());
      await vectorIndex.add(entry.uri, vector);
    }
    console.log('Index pre-population complete');
  });

  bench('SpatialIndex - Add Entry', async () => {
    const hash = crypto.randomBytes(32).toString('hex');
    await spatialIndex.add(`tcode://new/${Date.now()}`, hash);
  });

  bench('SpatialIndex - Search (exact)', async () => {
    await spatialIndex.search(entries[5000].hash);
  });

  bench('SpatialIndex - Range Query', async () => {
    await spatialIndex.range(entries[4000].hash, entries[6000].hash);
  });

  bench('HashTrieIndex - Insert', async () => {
    const hash = crypto.randomBytes(32).toString('hex');
    await trieIndex.insert(hash, `tcode://new/${Date.now()}`);
  });

  bench('HashTrieIndex - Lookup', async () => {
    await trieIndex.lookup(entries[5000].hash);
  });

  bench('HashTrieIndex - Prefix Search', async () => {
    await trieIndex.prefixSearch(entries[5000].hash.substring(0, 4));
  });

  bench('VectorIndex - Add Vector', async () => {
    const vector = Array.from({ length: 128 }, () => Math.random());
    await vectorIndex.add(`tcode://vector/${Date.now()}`, vector);
  });

  bench('VectorIndex - KNN Search (k=10)', async () => {
    const query = Array.from({ length: 128 }, () => Math.random());
    await vectorIndex.search(query, 10);
  });

  bench('VectorIndex - KNN Search (k=100)', async () => {
    const query = Array.from({ length: 128 }, () => Math.random());
    await vectorIndex.search(query, 100);
  });

  // Concurrent operations
  bench('Concurrent Reads (100 parallel)', async () => {
    await Promise.all(
      Array.from({ length: 100 }, (_, i) => 
        spatialIndex.search(entries[i * 100].hash)
      )
    );
  });

  bench('Concurrent Writes (100 parallel)', async () => {
    await Promise.all(
      Array.from({ length: 100 }, (_, i) => {
        const hash = crypto.randomBytes(32).toString('hex');
        return spatialIndex.add(`tcode://concurrent/${Date.now()}-${i}`, hash);
      })
    );
  });

  bench('Mixed Read/Write (50/50)', async () => {
    const operations = Array.from({ length: 100 }, (_, i) => {
      if (i % 2 === 0) {
        // Read
        return spatialIndex.search(entries[i * 100].hash);
      } else {
        // Write
        const hash = crypto.randomBytes(32).toString('hex');
        return spatialIndex.add(`tcode://mixed/${Date.now()}-${i}`, hash);
      }
    });
    await Promise.all(operations);
  });
});

describe('Worker Pool Benchmarks', () => {
  let workerPool: IndexWorkerPool;

  beforeAll(async () => {
    workerPool = new IndexWorkerPool(4);
    await workerPool.initialize();
  });

  afterAll(async () => {
    await workerPool.shutdown();
  });

  bench('Worker Pool - Single Task', async () => {
    await workerPool.execute({
      id: `task-${Date.now()}`,
      type: 'index',
      data: [{ hash: 'test-hash', entry: { size: 1024, timestamp: Date.now() } }]
    });
  });

  bench('Worker Pool - Batch (100 tasks)', async () => {
    const tasks = Array.from({ length: 100 }, (_, i) => ({
      id: `batch-${i}`,
      type: 'index' as const,
      data: [{ 
        hash: `hash-${i}`, 
        entry: { size: 1024, timestamp: Date.now() } 
      }]
    }));
    await workerPool.executeBatch(tasks);
  });

  bench('Worker Pool - Search Tasks', async () => {
    await workerPool.execute({
      id: `search-${Date.now()}`,
      type: 'search',
      data: { tags: ['test', 'benchmark'] }
    });
  });

  bench('Worker Pool - Validation Tasks', async () => {
    const hashes = Array.from({ length: 100 }, (_, i) => `hash-${i}`);
    await workerPool.execute({
      id: `validate-${Date.now()}`,
      type: 'validate',
      data: hashes
    });
  });
});

describe('Index Scalability', () => {
  describe('Large Dataset (100K entries)', () => {
    let largeIndex: SpatialIndex;
    const largeDataset = 100000;

    beforeAll(async () => {
      largeIndex = new SpatialIndex();
      console.log(`Building index with ${largeDataset} entries...`);
      
      // Build in batches to avoid memory issues
      const batchSize = 10000;
      for (let batch = 0; batch < largeDataset / batchSize; batch++) {
        const entries = Array.from({ length: batchSize }, (_, i) => ({
          uri: `tcode://large/${batch * batchSize + i}`,
          hash: crypto.randomBytes(32).toString('hex')
        }));
        
        await Promise.all(
          entries.map(e => largeIndex.add(e.uri, e.hash))
        );
      }
      console.log('Large index built');
    });

    bench('Large Index - Random Access', async () => {
      const randomHash = crypto.randomBytes(32).toString('hex');
      await largeIndex.search(randomHash);
    });

    bench('Large Index - Add Entry', async () => {
      const hash = crypto.randomBytes(32).toString('hex');
      await largeIndex.add(`tcode://large/new-${Date.now()}`, hash);
    });

    bench('Large Index - Range Query', async () => {
      const start = '0000000000000000000000000000000000000000000000000000000000000000';
      const end = '00ff000000000000000000000000000000000000000000000000000000000000';
      await largeIndex.range(start, end);
    });
  });
});

describe('Index Memory Efficiency', () => {
  bench('Memory - Create 1000 entries', () => {
    const index = new HashTrieIndex();
    for (let i = 0; i < 1000; i++) {
      const hash = crypto.randomBytes(32).toString('hex');
      index.insert(hash, `tcode://memory/${i}`);
    }
  });

  bench('Memory - Lookup in 10000 entry index', async () => {
    const index = new HashTrieIndex();
    const lookupHash = crypto.randomBytes(32).toString('hex');
    
    // Build index
    for (let i = 0; i < 10000; i++) {
      const hash = i === 5000 ? lookupHash : crypto.randomBytes(32).toString('hex');
      await index.insert(hash, `tcode://memory/${i}`);
    }
    
    // Lookup
    await index.lookup(lookupHash);
  });
});
