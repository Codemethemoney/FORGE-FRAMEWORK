#!/usr/bin/env node
/**
 * Non-invasive high-volume benchmark for T-Code
 * Uses existing T-Code API without modifying core libraries
 */

const { TCodeRetrieval } = require('../libs/tcode-core/src/retrieval');
const { MemoryStorage } = require('../libs/tcode-core/src/storage/memory');

const OPERATION_COUNT = 51000;
const BATCH_SIZE = 1000;

async function runNonInvasiveBenchmark() {
  console.log('Starting non-invasive high-volume benchmark');
  console.log(`Target: ${OPERATION_COUNT.toLocaleString()} operations\n`);

  try {
    // Use built-in memory storage
    const storage = new MemoryStorage();
    const retrieval = new TCodeRetrieval(storage);

    // Create test data
    const testData = new Map();
    for (let i = 0; i < 100; i++) {
      const key = `test-${i}`;
      const value = Buffer.from(`Test data ${i}`.repeat(100));
      testData.set(key, value);
      await storage.store(key, value);
    }
    const keys = Array.from(testData.keys());

    console.log(`Initialized ${testData.size} test entries`);
    console.log('Starting benchmark...\n');

    const results = {
      operations: 0,
      errors: 0,
      times: []
    };

    // Run operations in batches
    const batches = Math.ceil(OPERATION_COUNT / BATCH_SIZE);
    for (let batch = 0; batch < batches; batch++) {
      const batchStart = performance.now();
      const batchErrors = [];

      for (let i = 0; i < BATCH_SIZE && results.operations < OPERATION_COUNT; i++) {
        const key = keys[Math.floor(Math.random() * keys.length)];

        try {
          const start = performance.now();
          await retrieval.get(key);
          const duration = performance.now() - start;
          results.times.push(duration);
          results.operations++;
        } catch (err) {
          batchErrors.push(err);
          results.errors++;
        }
      }

      const batchEnd = performance.now();
      const batchTime = batchEnd - batchStart;
      const progress = ((batch + 1) / batches * 100).toFixed(1);
      const avgTime = results.times.length > 0
        ? (results.times.reduce((a, b) => a + b, 0) / results.times.length).toFixed(2)
        : 0;

      console.log(
        `Batch ${batch + 1}/${batches} (${progress}%) | ` +
        `Avg: ${avgTime}ms | ` +
        `Errors: ${batchErrors.length} | ` +
        `Total: ${results.operations.toLocaleString()}`
      );
    }

    // Calculate final statistics
    const successRate = ((OPERATION_COUNT - results.errors) / OPERATION_COUNT * 100).toFixed(4);
    const avgLatency = (results.times.reduce((a, b) => a + b, 0) / results.times.length).toFixed(2);

    // Sort times for percentiles
    results.times.sort((a, b) => a - b);
    const p95 = results.times[Math.floor(results.times.length * 0.95)].toFixed(2);
    const p99 = results.times[Math.floor(results.times.length * 0.99)].toFixed(2);

    console.log('\nBenchmark Complete!\n');
    console.log('Results:');
    console.log(`Total Operations: ${results.operations.toLocaleString()}`);
    console.log(`Success Rate: ${successRate}%`);
    console.log(`Average Latency: ${avgLatency}ms`);
    console.log(`95th Percentile: ${p95}ms`);
    console.log(`99th Percentile: ${p99}ms`);
    console.log(`Total Errors: ${results.errors}`);

  } catch (err) {
    console.error('Benchmark failed:', err);
    process.exit(1);
  }
}

runNonInvasiveBenchmark();