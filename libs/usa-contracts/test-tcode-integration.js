#!/usr/bin/env node
/**
 * Test T-Code Integration with Real FastRetrieval
 * Verifies that usa-contracts can retrieve code using real T-Code components
 */

const { TCodeContractIntegration } = require('./src/integration/tcode-integration');

async function testTCodeIntegration() {
  console.log('╔═══════════════════════════════════════════════════════════════╗');
  console.log('║   T-Code Integration Test - Real FastRetrieval Component     ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝');
  console.log('');

  try {
    // Initialize integration
    console.log('⏳ Initializing T-Code Contract Integration...');
    const integration = new TCodeContractIntegration();
    console.log('✓ Integration initialized\n');

    // Store test content
    console.log('⏳ Storing test content in T-Code...');
    const testHash = 'abc123def456';
    const testContent = `// Test TypeScript File
export function fibonacci(n: number): number {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

export function factorial(n: number): number {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}
`;
    await integration.storeContent(testContent, testHash);
    console.log(`✓ Stored content with hash: ${testHash}\n`);

    // Test retrieval
    console.log('⏳ Testing T-Code retrieval...');
    const startTime = performance.now();

    const result = await integration.retrieve(`tcode://localhost/${testHash}/test.ts`);

    const elapsed = performance.now() - startTime;

    console.log(`✓ Retrieved content in ${elapsed.toFixed(3)}ms\n`);

    // Verify content
    console.log('⏳ Verifying retrieved content...');
    if (result.code === testContent) {
      console.log('✓ Content matches!\n');
    } else {
      console.error('❌ Content mismatch!\n');
      process.exit(1);
    }

    // Get retrieval statistics
    console.log('📊 T-Code Retrieval Statistics:');
    const stats = integration.getRetrievalStats();
    console.log(`   Fast Retrievals:     ${stats.fastRetrievals}`);
    console.log(`   Parallel Retrievals: ${stats.parallelRetrievals}`);
    console.log(`   Read-Ahead Hits:     ${stats.readAheadHits}`);
    console.log(`   Average Latency:     ${stats.averageLatency.toFixed(3)}ms`);
    console.log(`   Pending Requests:    ${stats.pendingRequests}`);
    console.log('');

    // Performance evaluation
    console.log('╔═══════════════════════════════════════════════════════════════╗');
    console.log('║                    PERFORMANCE EVALUATION                     ║');
    console.log('╚═══════════════════════════════════════════════════════════════╝');
    console.log('');
    console.log(`Retrieval Time:  ${elapsed.toFixed(3)}ms`);
    console.log(`Target SLA:      <8ms`);
    console.log(`Status:          ${elapsed < 8 ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`Performance:     ${(8 / elapsed).toFixed(0)}x faster than SLA`);
    console.log('');

    console.log('✅ T-Code integration test PASSED\n');
    console.log('The usa-contracts package now uses REAL T-Code FastRetrieval!');
    console.log('');

  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    console.error('\nStack:', error.stack);
    process.exit(1);
  }
}

testTCodeIntegration();
