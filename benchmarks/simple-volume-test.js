#!/usr/bin/env node
/**
 * Simple high-volume benchmark using minimal dependencies
 */

// Simple in-memory storage for testing
class TestStorage {
  constructor() {
    this.data = new Map();
  }

  async store(key, value) {
    this.data.set(key, value);
    return key;
  }

  async get(key) {
    const value = this.data.get(key);
    if (!value) throw new Error(`Key not found: ${key}`);
    return value;
  }
}

// Configuration
const OPERATION_COUNT = 51000;
const BATCH_SIZE = 1000;
const TEST_ENTRIES = 100;

async function runSimpleBenchmark() {
  console.log('Starting high-volume benchmark');
  console.log(`Target: ${OPERATION_COUNT.toLocaleString()} operations\n`);

  try {
    // Initialize storage
    const storage = new TestStorage();

    // Create test data
    console.log('Initializing test data...');
    for (let i = 0; i < TEST_ENTRIES; i++) {
      const key = `test-${i}`;
      const value = Buffer.from(`Test data ${i}`.repeat(100));
      await storage.store(key, value);
    }

    const keys = Array.from(Array(TEST_ENTRIES).keys()).map(i => `test-${i}`);
    console.log(`Created ${TEST_ENTRIES} test entries`);
    console.log('Starting operations...\n');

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
          await storage.get(key);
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
    console.log('Final Results:');
    console.log('=============');
    console.log(`Total Operations: ${results.operations.toLocaleString()}`);
    console.log(`Success Rate:     ${successRate}%`);
    console.log(`Average Latency:  ${avgLatency}ms`);
    console.log(`95th Percentile:  ${p95}ms`);
    console.log(`99th Percentile:  ${p99}ms`);
    console.log(`Total Errors:     ${results.errors}`);

    // Memory usage
    const memory = process.memoryUsage();
    console.log('\nMemory Usage:');
    console.log('=============');
    console.log(`Heap Used:     ${(memory.heapUsed / 1024 / 1024).toFixed(2)} MB`);
    console.log(`Heap Total:    ${(memory.heapTotal / 1024 / 1024).toFixed(2)} MB`);
    console.log(`RSS:           ${(memory.rss / 1024 / 1024).toFixed(2)} MB`);
    console.log(`External:      ${(memory.external / 1024 / 1024).toFixed(2)} MB`);

  } catch (err) {
    console.error('Benchmark failed:', err);
    process.exit(1);
  }
}

runSimpleBenchmark().catch(console.error);