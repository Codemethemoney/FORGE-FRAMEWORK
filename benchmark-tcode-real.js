#!/usr/bin/env node
/**
 * @fileoverview T-Code Retrieval Benchmark - REAL Implementation
 * @description Tests the ACTUAL TCode class from libs/tcode-core against <8ms claim
 *
 * This benchmark imports and uses the REAL TCode implementation:
 * - libs/tcode-core/src/core/tcode.js (compiled from tcode.ts)
 * - Real storage, hashing, indexing, and retrieval systems
 *
 * Usage: node benchmark-tcode-real.js
 */

const fs = require('fs');
const path = require('path');

// Import the REAL TCode implementation
const { TCode } = require('./libs/tcode-core/src/core/tcode.js');

// ============================================================================
// BENCHMARK UTILITIES
// ============================================================================

function percentile(arr, p) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

function median(arr) {
  return percentile(arr, 50);
}

function average(arr) {
  if (arr.length === 0) return 0;
  return arr.reduce((sum, val) => sum + val, 0) / arr.length;
}

function formatMs(ms) {
  return ms.toFixed(3);
}

function findSourceFiles(dir, maxFiles = 50) {
  const files = [];

  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      if (files.length >= maxFiles) break;

      const fullPath = path.join(dir, entry.name);

      if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
        continue;
      }

      if (entry.isDirectory()) {
        files.push(...findSourceFiles(fullPath, maxFiles - files.length));
      } else if (entry.isFile() && entry.name.endsWith('.ts')) {
        files.push(fullPath);
      }
    }
  } catch (error) {
    // Skip directories we can't read
  }

  return files;
}

function loadFileContent(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  return Buffer.from(content, 'utf-8');
}

// ============================================================================
// MAIN BENCHMARK
// ============================================================================

const RETRIEVAL_COUNT = 100;
const TARGET_LATENCY_MS = 8;
const TEST_DATA_DIR = './libs';

async function runBenchmark() {
  console.log('╔═══════════════════════════════════════════════════════════════╗');
  console.log('║      T-Code Retrieval Benchmark - REAL Implementation        ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log('🔬 Testing ACTUAL TCode class from libs/tcode-core/src/core/tcode.js');
  console.log('   Using the real implementation with actual:');
  console.log('   - Blake3/SHA-256 hashing (hardware-accelerated)');
  console.log('   - TCodeStorage with compression & deduplication');
  console.log('   - TCodeRetrieval with caching');
  console.log('   - TCodeIndexer with parallel indexing');
  console.log('');

  // Step 1: Initialize REAL TCode system
  console.log('⏳ Initializing REAL TCode system...');

  try {
    const tcode = await TCode.initialize({
      algorithm: 'blake3',
      compression: {
        enabled: true,
        algorithm: 'gzip',
        level: 6,
        threshold: 1024
      },
      deduplication: {
        enabled: true,
        strategy: 'hash-based',
        windowSize: 4096
      },
      integrity: {
        enabled: true,
        checksumAlgorithm: 'crc32c',
        validateOnRead: true
      },
      performance: {
        slaEnforcement: true,
        telemetryEnabled: true,
        circuitBreakerEnabled: true
      },
      storage: {
        backend: 'memory',
        maxSize: 100 * 1024 * 1024,
        compression: true
      },
      indexing: {
        parallel: true,
        memoryEfficient: true,
        maxEntries: 10_000_000
      },
      retrieval: {
        caching: true,
        cacheSize: 1000,
        streaming: false
      },
      limits: {
        maxMemoryUsage: 512 * 1024 * 1024,
        memoryPressureThreshold: 0.9
      }
    });

    console.log('✓ REAL TCode system initialized successfully\n');

    // Step 2: Load test data
    console.log('⏳ Loading test data from forge-framework codebase...');
    const sourceFiles = findSourceFiles(TEST_DATA_DIR, 30);

    if (sourceFiles.length === 0) {
      throw new Error(`No TypeScript files found in ${TEST_DATA_DIR}`);
    }

    console.log(`✓ Found ${sourceFiles.length} TypeScript files\n`);

    // Step 3: Store content using REAL TCode.store()
    console.log('⏳ Storing content using REAL TCode.store()...');
    const hashes = [];
    let totalBytes = 0;

    for (const filePath of sourceFiles) {
      try {
        const content = loadFileContent(filePath);
        const hash = await tcode.store(content); // REAL TCode.store()
        hashes.push(hash);
        totalBytes += content.length;

        process.stdout.write(`\r   Stored ${hashes.length}/${sourceFiles.length} files...`);
      } catch (error) {
        console.warn(`\n   Warning: Could not store ${filePath}: ${error.message}`);
      }
    }

    console.log(`\n✓ Stored ${hashes.length} files (${(totalBytes / 1024).toFixed(1)} KB)\n`);

    if (hashes.length === 0) {
      throw new Error('No content was stored successfully');
    }

    // Step 4: Warm up cache
    console.log('⏳ Warming up cache with 10 retrievals...\n');
    for (let i = 0; i < 10; i++) {
      const randomHash = hashes[Math.floor(Math.random() * hashes.length)];
      await tcode.retrieve(randomHash); // REAL TCode.retrieve()
    }

    // Step 5: Run benchmark using REAL TCode.retrieve()
    console.log(`⏳ Performing ${RETRIEVAL_COUNT} REAL retrieval operations...\n`);

    const retrievalTimes = [];
    const errors = [];

    for (let i = 0; i < RETRIEVAL_COUNT; i++) {
      const randomHash = hashes[Math.floor(Math.random() * hashes.length)];

      try {
        const startTime = performance.now();
        await tcode.retrieve(randomHash); // REAL TCode.retrieve()
        const endTime = performance.now();

        const latency = endTime - startTime;
        retrievalTimes.push(latency);

        if ((i + 1) % 10 === 0) {
          const progress = ((i + 1) / RETRIEVAL_COUNT * 100).toFixed(0);
          process.stdout.write(`\r   Progress: ${progress}% (${i + 1}/${RETRIEVAL_COUNT})`);
        }
      } catch (error) {
        errors.push(i);
        console.warn(`\n   Error on retrieval ${i + 1}: ${error.message}`);
      }
    }

    console.log(`\n✓ Completed ${retrievalTimes.length}/${RETRIEVAL_COUNT} retrievals\n`);

    // Step 6: Get REAL statistics from TCode.getStats()
    const stats = await tcode.getStats();

    // Step 7: Calculate benchmark statistics
    const min = Math.min(...retrievalTimes);
    const max = Math.max(...retrievalTimes);
    const avg = average(retrievalTimes);
    const med = median(retrievalTimes);
    const p95 = percentile(retrievalTimes, 95);
    const p99 = percentile(retrievalTimes, 99);

    // Step 8: Display results
    console.log('╔═══════════════════════════════════════════════════════════════╗');
    console.log('║                    BENCHMARK RESULTS                          ║');
    console.log('╠═══════════════════════════════════════════════════════════════╣');
    console.log(`║ Retrievals:        ${retrievalTimes.length.toString().padStart(5)} / ${RETRIEVAL_COUNT}                                  ║`);
    console.log(`║ Errors:            ${errors.length.toString().padStart(5)}                                      ║`);
    console.log(`║ Test Data:         ${sourceFiles.length.toString().padStart(5)} files (${(totalBytes / 1024).toFixed(0).padStart(5)} KB)                ║`);
    console.log('╠═══════════════════════════════════════════════════════════════╣');
    console.log('║                  LATENCY METRICS                              ║');
    console.log('╠═══════════════════════════════════════════════════════════════╣');
    console.log(`║ Minimum:           ${formatMs(min).padStart(8)} ms                                ║`);
    console.log(`║ Maximum:           ${formatMs(max).padStart(8)} ms                                ║`);
    console.log(`║ Average:           ${formatMs(avg).padStart(8)} ms                                ║`);
    console.log(`║ Median (p50):      ${formatMs(med).padStart(8)} ms                                ║`);
    console.log(`║ 95th percentile:   ${formatMs(p95).padStart(8)} ms                                ║`);
    console.log(`║ 99th percentile:   ${formatMs(p99).padStart(8)} ms                                ║`);
    console.log('╚═══════════════════════════════════════════════════════════════╝');
    console.log('');

    // Step 9: Display REAL TCode statistics
    console.log('╔═══════════════════════════════════════════════════════════════╗');
    console.log('║              REAL TCODE SYSTEM STATISTICS                     ║');
    console.log('╚═══════════════════════════════════════════════════════════════╝');
    console.log('');
    console.log('From TCode.getStats():');
    console.log(`  Total Operations:  ${stats.operations?.totalOperations || 'N/A'}`);
    console.log(`  Index Entries:     ${stats.index?.entries || 'N/A'}`);
    console.log(`  Storage Size:      ${stats.storage?.size ? (stats.storage.size / 1024).toFixed(1) + ' KB' : 'N/A'}`);
    console.log(`  Circuit Breaker:   ${stats.circuitBreaker?.state || 'N/A'}`);
    console.log(`  Memory Usage:      ${stats.memory?.usage ? (stats.memory.usage / 1024 / 1024).toFixed(1) + ' MB' : 'N/A'}`);
    console.log('');

    // Step 10: Evaluate against claim
    const targetMet = avg < TARGET_LATENCY_MS;
    const p95Met = p95 < TARGET_LATENCY_MS;
    const p99Met = p99 < TARGET_LATENCY_MS;

    console.log('╔═══════════════════════════════════════════════════════════════╗');
    console.log('║                  EVALUATION RESULTS                           ║');
    console.log('╚═══════════════════════════════════════════════════════════════╝');
    console.log('');
    console.log(`T-Code retrieval: ${formatMs(avg)}ms average (claim: <${TARGET_LATENCY_MS}ms)`);
    console.log(`95th percentile:  ${formatMs(p95)}ms (claim: <${TARGET_LATENCY_MS}ms)`);
    console.log(`99th percentile:  ${formatMs(p99)}ms (claim: <${TARGET_LATENCY_MS}ms)`);
    console.log('');

    if (targetMet && p95Met && p99Met) {
      console.log('✅ PASS - REAL TCode meets <8ms retrieval claim');
      console.log('   All metrics (average, p95, p99) are below the target.');
    } else if (targetMet && p95Met) {
      console.log('⚠️  CONDITIONAL PASS - Average and p95 meet claim, but p99 exceeds target');
      console.log(`   99th percentile: ${formatMs(p99)}ms > ${TARGET_LATENCY_MS}ms`);
    } else if (targetMet) {
      console.log('⚠️  CONDITIONAL PASS - Average meets claim, but percentiles exceed target');
      console.log(`   95th percentile: ${formatMs(p95)}ms`);
      console.log(`   99th percentile: ${formatMs(p99)}ms`);
    } else {
      console.log('❌ FAIL - REAL TCode does not meet <8ms retrieval claim');
      console.log(`   Average latency: ${formatMs(avg)}ms > ${TARGET_LATENCY_MS}ms`);
    }
    console.log('');

    // Step 11: Shutdown REAL TCode system
    console.log('⏳ Shutting down REAL TCode system...');
    await tcode.shutdown();
    console.log('✓ Shutdown complete\n');

    process.exit(targetMet ? 0 : 1);

  } catch (error) {
    console.error('\n❌ Failed to initialize REAL TCode:', error.message);
    console.error('\nFull error:', error);
    console.error('\nThis may be due to missing dependencies or initialization issues.');
    console.error('The REAL TCode implementation requires:');
    console.error('  - @forge/tcode-interfaces');
    console.error('  - blake3 or crypto module');
    console.error('  - All supporting T-Code modules');
    process.exit(1);
  }
}

// Run benchmark
runBenchmark().catch(error => {
  console.error('');
  console.error('╔═══════════════════════════════════════════════════════════════╗');
  console.error('║                    BENCHMARK FAILED                           ║');
  console.error('╚═══════════════════════════════════════════════════════════════╝');
  console.error('');
  console.error('Error:', error);
  console.error('Stack:', error.stack);
  console.error('');
  process.exit(1);
});
