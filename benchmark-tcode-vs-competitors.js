#!/usr/bin/env node
/**
 * @fileoverview T-Code vs Competitors Benchmark
 * @description Compares REAL T-Code against Elasticsearch, Redis, and SQLite FTS5
 *
 * Tests:
 * - T-Code (REAL implementation from libs/tcode-core)
 * - Elasticsearch (Node.js client)
 * - Redis (Node.js client with hashes)
 * - SQLite FTS5 (full-text search)
 *
 * Usage: node benchmark-tcode-vs-competitors.js
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Try to import REAL T-Code components
const { HashProvider } = require('./libs/tcode-core/src/hash/provider.js');
const { FastRetrieval } = require('./libs/tcode-core/src/retrieval/fast.js');

// ============================================================================
// CONFIGURATION
// ============================================================================

const RETRIEVAL_COUNT = 100;
const TEST_DATA_DIR = './libs';
const MAX_FILES = 30;

// ============================================================================
// UTILITIES
// ============================================================================

function percentile(arr, p) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

function average(arr) {
  if (arr.length === 0) return 0;
  return arr.reduce((sum, val) => sum + val, 0) / arr.length;
}

function formatMs(ms) {
  return ms.toFixed(3);
}

function findSourceFiles(dir, maxFiles) {
  const files = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (files.length >= maxFiles) break;
      const fullPath = path.join(dir, entry.name);
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      if (entry.isDirectory()) {
        files.push(...findSourceFiles(fullPath, maxFiles - files.length));
      } else if (entry.isFile() && entry.name.endsWith('.ts')) {
        files.push(fullPath);
      }
    }
  } catch (error) {
    // Skip
  }
  return files;
}

// ============================================================================
// SERVICE AVAILABILITY CHECKS
// ============================================================================

function checkElasticsearch() {
  try {
    const { Client } = require('@elastic/elasticsearch');
    const client = new Client({ node: 'http://localhost:9200' });
    return { available: true, client };
  } catch (error) {
    return { available: false, error: error.message };
  }
}

function checkRedis() {
  try {
    const redis = require('redis');
    return { available: true, redis };
  } catch (error) {
    return { available: false, error: error.message };
  }
}

function checkSQLite() {
  try {
    const sqlite3 = require('better-sqlite3');
    return { available: true, sqlite3 };
  } catch (error) {
    return { available: false, error: error.message };
  }
}

// ============================================================================
// T-CODE BENCHMARK (REAL Implementation)
// ============================================================================

class MinimalStorageAdapter {
  constructor() {
    this.storage = new Map();
  }
  async store(key, value) { this.storage.set(key, value); }
  async retrieve(key) {
    const value = this.storage.get(key);
    if (!value) throw new Error(`Content not found: ${key}`);
    return value;
  }
  async exists(key) { return this.storage.has(key); }
}

async function benchmarkTCode(files) {
  console.log('\n🔬 Benchmarking T-Code (REAL implementation)...');

  const hasher = await HashProvider.create({
    algorithm: 'blake3',
    hardwareAccelerated: true,
    fallbackEnabled: true
  });

  const storage = new MinimalStorageAdapter();
  const retrieval = new FastRetrieval(storage, {
    parallelFetch: true,
    prefetchSize: 3,
    readAhead: true
  });

  // Store files
  const hashes = [];
  for (const filePath of files) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const buffer = Buffer.from(content, 'utf-8');
    const hash = await hasher.hash(buffer);
    await storage.store(hash, buffer);
    hashes.push(hash);
  }

  // Warm up
  for (let i = 0; i < 10; i++) {
    await retrieval.get(hashes[Math.floor(Math.random() * hashes.length)]);
  }

  // Benchmark
  const times = [];
  for (let i = 0; i < RETRIEVAL_COUNT; i++) {
    const hash = hashes[Math.floor(Math.random() * hashes.length)];
    const start = performance.now();
    await retrieval.get(hash);
    times.push(performance.now() - start);
  }

  return {
    name: 'T-Code',
    times,
    avg: average(times),
    p95: percentile(times, 95),
    p99: percentile(times, 99),
    min: Math.min(...times),
    max: Math.max(...times)
  };
}

// ============================================================================
// ELASTICSEARCH BENCHMARK
// ============================================================================

async function benchmarkElasticsearch(files, client) {
  console.log('\n📊 Benchmarking Elasticsearch...');

  const index = 'tcode-benchmark';

  try {
    // Create index
    await client.indices.delete({ index }, { ignore: [404] });
    await client.indices.create({
      index,
      body: {
        mappings: {
          properties: {
            hash: { type: 'keyword' },
            content: { type: 'text' },
            filename: { type: 'keyword' }
          }
        }
      }
    });

    // Store files
    const hashes = [];
    for (let i = 0; i < files.length; i++) {
      const content = fs.readFileSync(files[i], 'utf-8');
      const hash = require('crypto').createHash('sha256').update(content).digest('hex');
      hashes.push(hash);

      await client.index({
        index,
        id: hash,
        body: {
          hash,
          content,
          filename: path.basename(files[i])
        }
      });
    }

    // Refresh index
    await client.indices.refresh({ index });

    // Warm up
    for (let i = 0; i < 10; i++) {
      await client.get({ index, id: hashes[Math.floor(Math.random() * hashes.length)] });
    }

    // Benchmark
    const times = [];
    for (let i = 0; i < RETRIEVAL_COUNT; i++) {
      const hash = hashes[Math.floor(Math.random() * hashes.length)];
      const start = performance.now();
      await client.get({ index, id: hash });
      times.push(performance.now() - start);
    }

    // Cleanup
    await client.indices.delete({ index });

    return {
      name: 'Elasticsearch',
      times,
      avg: average(times),
      p95: percentile(times, 95),
      p99: percentile(times, 99),
      min: Math.min(...times),
      max: Math.max(...times)
    };
  } catch (error) {
    return { name: 'Elasticsearch', error: error.message };
  }
}

// ============================================================================
// REDIS BENCHMARK
// ============================================================================

async function benchmarkRedis(files, redisModule) {
  console.log('\n📦 Benchmarking Redis...');

  const client = redisModule.createClient();

  try {
    await Promise.race([
      client.connect(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Connection timeout')), 5000))
    ]);

    // Store files
    const hashes = [];
    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const hash = require('crypto').createHash('sha256').update(content).digest('hex');
      hashes.push(hash);

      await client.set(`tcode:${hash}`, content);
    }

    // Warm up
    for (let i = 0; i < 10; i++) {
      await client.get(`tcode:${hashes[Math.floor(Math.random() * hashes.length)]}`);
    }

    // Benchmark
    const times = [];
    for (let i = 0; i < RETRIEVAL_COUNT; i++) {
      const hash = hashes[Math.floor(Math.random() * hashes.length)];
      const start = performance.now();
      await client.get(`tcode:${hash}`);
      times.push(performance.now() - start);
    }

    // Cleanup
    for (const hash of hashes) {
      await client.del(`tcode:${hash}`);
    }
    await client.quit();

    return {
      name: 'Redis',
      times,
      avg: average(times),
      p95: percentile(times, 95),
      p99: percentile(times, 99),
      min: Math.min(...times),
      max: Math.max(...times)
    };
  } catch (error) {
    try { await client.quit(); } catch {}
    return { name: 'Redis', error: error.message };
  }
}

// ============================================================================
// SQLITE FTS5 BENCHMARK
// ============================================================================

async function benchmarkSQLite(files, sqlite3Module) {
  console.log('\n💾 Benchmarking SQLite FTS5...');

  try {
    const db = new sqlite3Module(':memory:');

    // Create FTS5 table
    db.exec(`
      CREATE VIRTUAL TABLE tcode_fts USING fts5(
        hash,
        content,
        filename
      );
    `);

    // Store files
    const hashes = [];
    const insert = db.prepare('INSERT INTO tcode_fts (hash, content, filename) VALUES (?, ?, ?)');

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const hash = require('crypto').createHash('sha256').update(content).digest('hex');
      hashes.push(hash);
      insert.run(hash, content, path.basename(filePath));
    }

    const query = db.prepare('SELECT content FROM tcode_fts WHERE hash = ?');

    // Warm up
    for (let i = 0; i < 10; i++) {
      query.get(hashes[Math.floor(Math.random() * hashes.length)]);
    }

    // Benchmark
    const times = [];
    for (let i = 0; i < RETRIEVAL_COUNT; i++) {
      const hash = hashes[Math.floor(Math.random() * hashes.length)];
      const start = performance.now();
      query.get(hash);
      times.push(performance.now() - start);
    }

    db.close();

    return {
      name: 'SQLite FTS5',
      times,
      avg: average(times),
      p95: percentile(times, 95),
      p99: percentile(times, 99),
      min: Math.min(...times),
      max: Math.max(...times)
    };
  } catch (error) {
    return { name: 'SQLite FTS5', error: error.message };
  }
}

// ============================================================================
// MAIN BENCHMARK
// ============================================================================

async function main() {
  console.log('╔═══════════════════════════════════════════════════════════════╗');
  console.log('║         T-Code vs Competitors Benchmark Suite                ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log('Comparing retrieval performance across 4 systems:');
  console.log('  1. T-Code (REAL implementation)');
  console.log('  2. Elasticsearch');
  console.log('  3. Redis');
  console.log('  4. SQLite FTS5');
  console.log('');

  // Load test data
  console.log(`📁 Loading test data from ${TEST_DATA_DIR}...`);
  const files = findSourceFiles(TEST_DATA_DIR, MAX_FILES);
  const totalSize = files.reduce((sum, f) => sum + fs.statSync(f).size, 0);
  console.log(`✓ Found ${files.length} files (${(totalSize / 1024).toFixed(1)} KB)`);

  // Check service availability
  console.log('\n🔍 Checking service availability...');
  const esCheck = checkElasticsearch();
  const redisCheck = checkRedis();
  const sqliteCheck = checkSQLite();

  console.log(`  T-Code:        ✓ Available`);
  console.log(`  Elasticsearch: ${esCheck.available ? '✓ Available' : '✗ Not available'}`);
  console.log(`  Redis:         ${redisCheck.available ? '✓ Available' : '✗ Not available'}`);
  console.log(`  SQLite FTS5:   ${sqliteCheck.available ? '✓ Available' : '✗ Not available'}`);

  // Run benchmarks
  const results = [];

  // Always benchmark T-Code
  try {
    const tcodeResult = await benchmarkTCode(files);
    results.push(tcodeResult);
    console.log(`✓ T-Code: ${formatMs(tcodeResult.avg)}ms average`);
  } catch (error) {
    console.log(`✗ T-Code failed: ${error.message}`);
  }

  // Benchmark Elasticsearch if available
  if (esCheck.available) {
    try {
      await esCheck.client.ping();
      const esResult = await benchmarkElasticsearch(files, esCheck.client);
      if (!esResult.error) {
        results.push(esResult);
        console.log(`✓ Elasticsearch: ${formatMs(esResult.avg)}ms average`);
      } else {
        console.log(`✗ Elasticsearch failed: ${esResult.error}`);
      }
    } catch (error) {
      console.log(`✗ Elasticsearch not running on localhost:9200`);
    }
  }

  // Benchmark Redis if available
  if (redisCheck.available) {
    try {
      const redisResult = await benchmarkRedis(files, redisCheck.redis);
      if (!redisResult.error) {
        results.push(redisResult);
        console.log(`✓ Redis: ${formatMs(redisResult.avg)}ms average`);
      } else {
        console.log(`✗ Redis failed: ${redisResult.error}`);
      }
    } catch (error) {
      console.log(`✗ Redis not running on localhost:6379`);
    }
  }

  // Benchmark SQLite if available
  if (sqliteCheck.available) {
    try {
      const sqliteResult = await benchmarkSQLite(files, sqliteCheck.sqlite3);
      if (!sqliteResult.error) {
        results.push(sqliteResult);
        console.log(`✓ SQLite FTS5: ${formatMs(sqliteResult.avg)}ms average`);
      } else {
        console.log(`✗ SQLite FTS5 failed: ${sqliteResult.error}`);
      }
    } catch (error) {
      console.log(`✗ SQLite FTS5 failed: ${error.message}`);
    }
  }

  // Display results
  console.log('\n');
  console.log('╔═══════════════════════════════════════════════════════════════╗');
  console.log('║                    BENCHMARK RESULTS                          ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝');
  console.log('');

  if (results.length === 0) {
    console.log('❌ No benchmarks completed successfully');
    process.exit(1);
  }

  // Sort by average latency
  results.sort((a, b) => a.avg - b.avg);

  // Print table header
  console.log('┌────────────────────┬──────────┬──────────┬──────────┬──────────┬──────────┐');
  console.log('│ System             │  Average │  Median  │   p95    │   p99    │   Max    │');
  console.log('├────────────────────┼──────────┼──────────┼──────────┼──────────┼──────────┤');

  // Print results
  for (const result of results) {
    const med = percentile(result.times, 50);
    console.log(
      `│ ${result.name.padEnd(18)} │ ${formatMs(result.avg).padStart(6)}ms │ ${formatMs(med).padStart(6)}ms │ ${formatMs(result.p95).padStart(6)}ms │ ${formatMs(result.p99).padStart(6)}ms │ ${formatMs(result.max).padStart(6)}ms │`
    );
  }

  console.log('└────────────────────┴──────────┴──────────┴──────────┴──────────┴──────────┘');
  console.log('');

  // Winner analysis
  const winner = results[0];
  console.log('╔═══════════════════════════════════════════════════════════════╗');
  console.log('║                        ANALYSIS                               ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`🏆 Winner: ${winner.name}`);
  console.log(`   Average latency: ${formatMs(winner.avg)}ms`);
  console.log(`   99th percentile: ${formatMs(winner.p99)}ms`);
  console.log('');

  if (results.length > 1) {
    console.log('📊 Speed Advantage:');
    for (let i = 1; i < results.length; i++) {
      const ratio = results[i].avg / winner.avg;
      console.log(`   ${winner.name} is ${ratio.toFixed(1)}x faster than ${results[i].name}`);
    }
    console.log('');
  }

  // Setup instructions for missing services
  const missing = [];
  if (!esCheck.available || !await esCheck.client?.ping().catch(() => false)) {
    missing.push('Elasticsearch');
  }
  if (!redisCheck.available) {
    missing.push('Redis');
  }
  if (!sqliteCheck.available) {
    missing.push('SQLite');
  }

  if (missing.length > 0) {
    console.log('💡 To test additional systems, install:');
    if (missing.includes('Elasticsearch')) {
      console.log('   Elasticsearch: npm install @elastic/elasticsearch');
      console.log('                  docker run -d -p 9200:9200 -e "discovery.type=single-node" elasticsearch:8.11.0');
    }
    if (missing.includes('Redis')) {
      console.log('   Redis:         npm install redis');
      console.log('                  docker run -d -p 6379:6379 redis:latest');
    }
    if (missing.includes('SQLite')) {
      console.log('   SQLite:        npm install better-sqlite3');
    }
    console.log('');
  }

  console.log(`✓ Benchmark complete (${results.length} systems tested)`);
  console.log('');
}

main().catch(error => {
  console.error('\n❌ Benchmark failed:', error);
  console.error(error.stack);
  process.exit(1);
});
