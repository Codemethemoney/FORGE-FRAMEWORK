#!/usr/bin/env node
/**
 * @fileoverview T-Code High Volume Benchmark
 * @description Tests T-Code with 51,000 operations to verify scalability
 */

const { TCode } = require('./libs/tcode-core/dist/core/tcode.js');
const fs = require('fs');
const path = require('path');

// Configuration
const OPERATION_COUNT = 51000;
const BATCH_SIZE = 1000;
const TARGET_LATENCY_MS = 8;

// Utilities
function percentile(arr, p) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

function average(arr) {
  return arr.reduce((sum, val) => sum + val, 0) / arr.length;
}

function formatNumber(num) {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function formatMs(ms) {
  return ms.toFixed(3);
}

// Main benchmark
async function runBenchmark() {
  console.log('╔═══════════════════════════════════════════════════════════════╗');
  console.log('║           T-Code High Volume Benchmark (51,000 ops)          ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝\n');

  try {
    // Initialize T-Code
    console.log('⏳ Initializing T-Code system...');
    const tcode = await TCode.initialize({
      algorithm: 'blake3',
      compression: {
        enabled: true,
        algorithm: 'gzip',
        level: 6
      },
      performance: {
        slaEnforcement: true,
        telemetryEnabled: true
      },
      storage: {
        backend: 'memory',
        maxSize: 512 * 1024 * 1024
      }
    });

    // Generate test data
    console.log('⏳ Generating test data...');
    const testData = [];
    for (let i = 0; i < BATCH_SIZE; i++) {
      testData.push(Buffer.from(`Test data ${i}`.repeat(100)));
    }

    // Store initial data
    console.log('⏳ Storing initial data...');
    const hashes = [];
    for (const data of testData) {
      const hash = await tcode.store(data);
      hashes.push(hash);
    }

    // Run benchmark
    console.log(`\n⏳ Running ${formatNumber(OPERATION_COUNT)} operations...\n`);

    const results = {
      times: [],
      errors: [],
      batches: []
    };

    const totalBatches = Math.ceil(OPERATION_COUNT / BATCH_SIZE);

    for (let batch = 0; batch < totalBatches; batch++) {
      const batchResults = {
        operations: 0,
        errors: 0,
        times: []
      };

      const batchSize = Math.min(BATCH_SIZE, OPERATION_COUNT - (batch * BATCH_SIZE));

      for (let i = 0; i < batchSize; i++) {
        const hash = hashes[Math.floor(Math.random() * hashes.length)];

        try {
          const start = performance.now();
          await tcode.retrieve(hash);
          const duration = performance.now() - start;

          results.times.push(duration);
          batchResults.times.push(duration);
          batchResults.operations++;
        } catch (error) {
          results.errors.push(error);
          batchResults.errors++;
        }
      }

      results.batches.push(batchResults);

      const progress = ((batch + 1) / totalBatches * 100).toFixed(1);
      const batchAvg = average(batchResults.times);
      const batchMax = Math.max(...batchResults.times);

      process.stdout.write(
        `\rProgress: ${progress}% | ` +
        `Batch ${batch + 1}/${totalBatches} | ` +
        `Avg: ${formatMs(batchAvg)}ms | ` +
        `Max: ${formatMs(batchMax)}ms | ` +
        `Errors: ${batchResults.errors}`
      );
    }

    // Calculate final statistics
    const stats = {
      total: results.times.length,
      errors: results.errors.length,
      min: Math.min(...results.times),
      max: Math.max(...results.times),
      avg: average(results.times),
      p50: percentile(results.times, 50),
      p95: percentile(results.times, 95),
      p99: percentile(results.times, 99),
      errorRate: (results.errors.length / OPERATION_COUNT * 100).toFixed(4)
    };

    // Display results
    console.log('\n\n╔═══════════════════════════════════════════════════════════════╗');
    console.log('║                    BENCHMARK RESULTS                          ║');
    console.log('╚═══════════════════════════════════════════════════════════════╝\n');

    console.log(`Total Operations:   ${formatNumber(stats.total)}`);
    console.log(`Errors:            ${formatNumber(stats.errors)} (${stats.errorRate}%)`);
    console.log(`\nLatency Metrics:`);
    console.log(`  Minimum:         ${formatMs(stats.min)}ms`);
    console.log(`  Maximum:         ${formatMs(stats.max)}ms`);
    console.log(`  Average:         ${formatMs(stats.avg)}ms`);
    console.log(`  Median (p50):    ${formatMs(stats.p50)}ms`);
    console.log(`  95th percentile: ${formatMs(stats.p95)}ms`);
    console.log(`  99th percentile: ${formatMs(stats.p99)}ms`);

    // Evaluate against target
    const targetMet = stats.avg < TARGET_LATENCY_MS;
    const errorThreshold = 0.01; // 0.01% error rate threshold
    const errorRateAcceptable = (stats.errors / OPERATION_COUNT) <= errorThreshold;

    console.log('\n╔═══════════════════════════════════════════════════════════════╗');
    console.log('║                    FINAL EVALUATION                           ║');
    console.log('╚═══════════════════════════════════════════════════════════════╝\n');

    if (targetMet && errorRateAcceptable) {
      console.log('✅ SUCCESS - Performance targets met:');
      console.log(`   - Average latency: ${formatMs(stats.avg)}ms < ${TARGET_LATENCY_MS}ms target`);
      console.log(`   - Error rate: ${stats.errorRate}% < ${(errorThreshold * 100).toFixed(4)}% threshold`);
    } else {
      console.log('❌ FAILURE - Performance targets not met:');
      if (!targetMet) {
        console.log(`   - Average latency ${formatMs(stats.avg)}ms exceeds ${TARGET_LATENCY_MS}ms target`);
      }
      if (!errorRateAcceptable) {
        console.log(`   - Error rate ${stats.errorRate}% exceeds ${(errorThreshold * 100).toFixed(4)}% threshold`);
      }
    }

    // System metrics
    const systemStats = await tcode.getStats();

    console.log('\nSystem Metrics:');
    console.log(`  Memory Usage:    ${(systemStats.memory?.usage / 1024 / 1024).toFixed(1)} MB`);
    console.log(`  Storage Size:    ${(systemStats.storage?.size / 1024).toFixed(1)} KB`);
    console.log(`  Circuit Breaker: ${systemStats.circuitBreaker?.state}`);

    // Cleanup
    console.log('\n⏳ Shutting down T-Code system...');
    await tcode.shutdown();
    console.log('✓ Benchmark complete\n');

    process.exit(targetMet && errorRateAcceptable ? 0 : 1);

  } catch (error) {
    console.error('\n❌ Benchmark failed:', error);
    console.error('\nStack trace:', error.stack);
    process.exit(1);
  }
}

// Run benchmark
runBenchmark().catch(error => {
  console.error('\nFatal error:', error);
  process.exit(1);
});