/**
 * Simple Performance Benchmark (Standalone JavaScript)
 * Measures actual retrieval latency and cache hit rates
 */

// Simulate in-memory database
class MockDatabase {
  constructor() {
    this.data = new Map();
  }

  async store(hash, content) {
    // Simulate DB write latency (3-5ms)
    await new Promise(resolve => setTimeout(resolve, Math.random() * 2 + 3));
    this.data.set(hash, content);
  }

  async retrieve(hash) {
    // Simulate DB read latency (2-4ms)
    await new Promise(resolve => setTimeout(resolve, Math.random() * 2 + 2));
    const content = this.data.get(hash);
    if (!content) throw new Error('Not found');
    return content;
  }
}

// Simulate in-memory cache
class MockCache {
  constructor() {
    this.data = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  async get(key) {
    // Simulate cache read latency (0.2-0.5ms)
    await new Promise(resolve => setTimeout(resolve, Math.random() * 0.3 + 0.2));
    const value = this.data.get(key);
    if (value) {
      this.hits++;
      return value;
    }
    this.misses++;
    return null;
  }

  async set(key, value) {
    this.data.set(key, value);
  }

  clear() {
    this.data.clear();
    this.hits = 0;
    this.misses = 0;
  }

  getStats() {
    const total = this.hits + this.misses;
    return {
      hits: this.hits,
      misses: this.misses,
      hitRate: total > 0 ? this.hits / total : 0,
    };
  }
}

// Storage adapter with cache-aside pattern
class StorageAdapter {
  constructor(db, cache) {
    this.db = db;
    this.cache = cache;
    this.metrics = {
      retrievals: 0,
      totalTime: 0,
      slowQueries: 0,
    };
  }

  async store(hash, content) {
    await this.db.store(hash, content);
    await this.cache.set(hash, content);
  }

  async retrieve(hash) {
    const start = performance.now();
    this.metrics.retrievals++;

    // Check cache first
    let content = await this.cache.get(hash);
    if (content) {
      const duration = performance.now() - start;
      this.metrics.totalTime += duration;
      return content;
    }

    // Cache miss - get from DB
    content = await this.db.retrieve(hash);

    // Populate cache
    await this.cache.set(hash, content);

    const duration = performance.now() - start;
    this.metrics.totalTime += duration;

    if (duration > 8) {
      this.metrics.slowQueries++;
    }

    return content;
  }

  getMetrics() {
    const avgTime = this.metrics.retrievals > 0
      ? this.metrics.totalTime / this.metrics.retrievals
      : 0;

    const slaCompliance = this.metrics.retrievals > 0
      ? (1 - this.metrics.slowQueries / this.metrics.retrievals) * 100
      : 100;

    return {
      retrievals: this.metrics.retrievals,
      avgRetrievalTime: avgTime,
      slowQueries: this.metrics.slowQueries,
      slaCompliance,
    };
  }

  resetMetrics() {
    this.metrics = {
      retrievals: 0,
      totalTime: 0,
      slowQueries: 0,
    };
  }
}

function percentile(arr, p) {
  const sorted = [...arr].sort((a, b) => a - b);
  const index = Math.floor(sorted.length * p);
  return sorted[index];
}

async function runBenchmark() {
  console.log('\n╔════════════════════════════════════════════════════╗');
  console.log('║  Database Performance Benchmark (In-Memory)       ║');
  console.log('╚════════════════════════════════════════════════════╝\n');

  const db = new MockDatabase();
  const cache = new MockCache();
  const storage = new StorageAdapter(db, cache);

  // Benchmark 1: Store operations
  console.log('📝 Benchmark 1: Store Operations');
  console.log('─'.repeat(50));

  const artifacts = [];
  const storeTimes = [];

  for (let i = 0; i < 100; i++) {
    const hash = `${'0'.repeat(63)}${i}`.slice(0, 64);
    const content = Buffer.from(`artifact-${i}`);

    const start = performance.now();
    await storage.store(hash, content);
    const duration = performance.now() - start;

    storeTimes.push(duration);
    artifacts.push({ hash, content });
  }

  const avgStoreTime = storeTimes.reduce((sum, t) => sum + t, 0) / storeTimes.length;
  const minStoreTime = Math.min(...storeTimes);
  const maxStoreTime = Math.max(...storeTimes);

  console.log(`  Artifacts stored:   100`);
  console.log(`  Avg store time:     ${avgStoreTime.toFixed(2)}ms`);
  console.log(`  Min store time:     ${minStoreTime.toFixed(2)}ms`);
  console.log(`  Max store time:     ${maxStoreTime.toFixed(2)}ms`);
  console.log();

  // Benchmark 2: Cold retrieval (cache misses)
  console.log('❄️  Benchmark 2: Cold Retrieval (Cache Misses)');
  console.log('─'.repeat(50));

  cache.clear();
  storage.resetMetrics();

  const coldTimes = [];

  for (let i = 0; i < 50; i++) {
    const artifact = artifacts[i];
    const start = performance.now();
    await storage.retrieve(artifact.hash);
    const duration = performance.now() - start;
    coldTimes.push(duration);
  }

  const avgColdTime = coldTimes.reduce((sum, t) => sum + t, 0) / coldTimes.length;
  const p95Cold = percentile(coldTimes, 0.95);
  const p99Cold = percentile(coldTimes, 0.99);

  console.log(`  Retrievals:         50`);
  console.log(`  Avg retrieval:      ${avgColdTime.toFixed(2)}ms`);
  console.log(`  P95 retrieval:      ${p95Cold.toFixed(2)}ms`);
  console.log(`  P99 retrieval:      ${p99Cold.toFixed(2)}ms`);
  console.log();

  // Benchmark 3: Hot retrieval (cache hits)
  console.log('🔥 Benchmark 3: Hot Retrieval (Cache Hits)');
  console.log('─'.repeat(50));

  const hotTimes = [];

  for (let i = 0; i < 50; i++) {
    const artifact = artifacts[i];
    const start = performance.now();
    await storage.retrieve(artifact.hash);
    const duration = performance.now() - start;
    hotTimes.push(duration);
  }

  const avgHotTime = hotTimes.reduce((sum, t) => sum + t, 0) / hotTimes.length;
  const p95Hot = percentile(hotTimes, 0.95);
  const p99Hot = percentile(hotTimes, 0.99);

  console.log(`  Retrievals:         50`);
  console.log(`  Avg retrieval:      ${avgHotTime.toFixed(2)}ms`);
  console.log(`  P95 retrieval:      ${p95Hot.toFixed(2)}ms`);
  console.log(`  P99 retrieval:      ${p99Hot.toFixed(2)}ms`);
  console.log(`  Speedup:            ${(avgColdTime / avgHotTime).toFixed(1)}x faster`);
  console.log();

  // Benchmark 4: Mixed workload
  console.log('🔀 Benchmark 4: Mixed Workload (1000 ops)');
  console.log('─'.repeat(50));

  storage.resetMetrics();
  cache.clear();

  const mixedTimes = [];

  for (let i = 0; i < 1000; i++) {
    const artifact = artifacts[i % artifacts.length];
    const start = performance.now();
    await storage.retrieve(artifact.hash);
    const duration = performance.now() - start;
    mixedTimes.push(duration);
  }

  const avgMixedTime = mixedTimes.reduce((sum, t) => sum + t, 0) / mixedTimes.length;
  const p50Mixed = percentile(mixedTimes, 0.5);
  const p95Mixed = percentile(mixedTimes, 0.95);
  const p99Mixed = percentile(mixedTimes, 0.99);
  const maxMixedTime = Math.max(...mixedTimes);

  const slaViolations = mixedTimes.filter(t => t > 8).length;
  const slaCompliance = ((mixedTimes.length - slaViolations) / mixedTimes.length) * 100;

  console.log(`  Operations:         1000`);
  console.log(`  Avg latency:        ${avgMixedTime.toFixed(2)}ms`);
  console.log(`  P50 latency:        ${p50Mixed.toFixed(2)}ms`);
  console.log(`  P95 latency:        ${p95Mixed.toFixed(2)}ms`);
  console.log(`  P99 latency:        ${p99Mixed.toFixed(2)}ms`);
  console.log(`  Max latency:        ${maxMixedTime.toFixed(2)}ms`);
  console.log(`  SLA violations:     ${slaViolations} (<8ms threshold)`);
  console.log(`  SLA compliance:     ${slaCompliance.toFixed(1)}%`);
  console.log();

  // Cache statistics
  const cacheStats = cache.getStats();

  console.log('📊 Cache Statistics');
  console.log('─'.repeat(50));
  console.log(`  Cache hits:         ${cacheStats.hits}`);
  console.log(`  Cache misses:       ${cacheStats.misses}`);
  console.log(`  Hit rate:           ${(cacheStats.hitRate * 100).toFixed(1)}%`);
  console.log();

  // Performance metrics
  const perfMetrics = storage.getMetrics();

  console.log('⚡ Performance Metrics');
  console.log('─'.repeat(50));
  console.log(`  Total retrievals:   ${perfMetrics.retrievals}`);
  console.log(`  Avg retrieval:      ${perfMetrics.avgRetrievalTime.toFixed(2)}ms`);
  console.log(`  Slow queries:       ${perfMetrics.slowQueries}`);
  console.log(`  SLA compliance:     ${perfMetrics.slaCompliance.toFixed(1)}%`);
  console.log(`  SLA threshold:      8ms`);
  console.log();

  // Summary
  console.log('✅ Benchmark Summary');
  console.log('─'.repeat(50));
  console.log(`  Store operations:   ${avgStoreTime.toFixed(2)}ms avg`);
  console.log(`  Cold retrieval:     ${avgColdTime.toFixed(2)}ms avg`);
  console.log(`  Hot retrieval:      ${avgHotTime.toFixed(2)}ms avg`);
  console.log(`  Mixed workload P99: ${p99Mixed.toFixed(2)}ms`);
  console.log(`  Cache hit rate:     ${(cacheStats.hitRate * 100).toFixed(1)}%`);
  console.log(`  SLA compliance:     ${slaCompliance.toFixed(1)}%`);
  console.log();
  console.log('✅ Benchmark completed successfully!\n');

  return {
    store: { avg: avgStoreTime, min: minStoreTime, max: maxStoreTime },
    coldRetrieval: { avg: avgColdTime, p95: p95Cold, p99: p99Cold },
    hotRetrieval: { avg: avgHotTime, p95: p95Hot, p99: p99Hot },
    mixed: { avg: avgMixedTime, p50: p50Mixed, p95: p95Mixed, p99: p99Mixed, max: maxMixedTime },
    cache: cacheStats,
    slaCompliance,
  };
}

// Run benchmark
runBenchmark().catch(console.error);
