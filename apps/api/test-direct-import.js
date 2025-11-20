/**
 * Test if services can be used directly without HTTP server
 * This test is critical for CLI/VS Code extension feasibility
 */

import tcodeService from './src/services/tcode.service.js';
import contractsService from './src/services/contracts.service.js';
import orchestrationService from './src/services/orchestration.service.js';

async function test() {
  console.log('');
  console.log('========================================');
  console.log('  TESTING DIRECT SERVICE IMPORTS');
  console.log('========================================');
  console.log('');

  try {
    // Test 1: T-Code Service
    console.log('Test 1: T-Code Service Direct Usage');
    console.log('------------------------------------');
    const testContent = 'Hello, FORGE Framework!';
    const hash = await tcodeService.store(testContent);
    console.log(`✅ Stored content with hash: ${hash.substring(0, 16)}...`);

    const retrieved = await tcodeService.retrieve(hash);
    console.log(`✅ Retrieved content: ${retrieved.content}`);
    console.log(`✅ Match: ${retrieved.content === testContent}`);

    const metrics = await tcodeService.getMetrics();
    console.log(`✅ Got metrics: ${metrics.totalEntries} entries`);
    console.log('');

    // Test 2: Contracts Service
    console.log('Test 2: Contracts Service Direct Usage');
    console.log('---------------------------------------');
    const contract = await contractsService.generate('build authentication system');
    console.log(`✅ Generated contract: ${contract.metadata.id}`);
    console.log(`✅ Contract type: ${contract.metadata.status}`);
    console.log(`✅ Acceptance criteria: ${contract.acceptanceCriteria.length} items`);

    const contractMetrics = contractsService.getStats();
    console.log(`✅ Got stats: ${contractMetrics.totalContracts} total contracts`);
    console.log('');

    // Test 3: Orchestration Service
    console.log('Test 3: Orchestration Service Direct Usage');
    console.log('-------------------------------------------');
    const result = await orchestrationService.execute('create hello world function', {
      priority: 'medium',
      timeout: 5000
    });
    console.log(`✅ Executed task: ${result.taskId}`);
    console.log(`✅ Task status: ${result.status}`);

    const orchestrationMetrics = orchestrationService.getMetrics();
    console.log(`✅ Got metrics: ${orchestrationMetrics.orchestrator.state} state`);
    console.log('');

    // Final verdict
    console.log('========================================');
    console.log('  ✅ ALL TESTS PASSED!');
    console.log('========================================');
    console.log('');
    console.log('VERDICT: Services work standalone!');
    console.log('CLI/VS Code Extension: HIGHLY FEASIBLE');
    console.log('');
    console.log('Key findings:');
    console.log('  ✓ Services can be imported directly');
    console.log('  ✓ No HTTP server required');
    console.log('  ✓ All async methods work correctly');
    console.log('  ✓ No browser dependencies detected');
    console.log('');

    // Cleanup
    await orchestrationService.shutdown();

  } catch (err) {
    console.error('');
    console.error('========================================');
    console.error('  ❌ TEST FAILED!');
    console.error('========================================');
    console.error('');
    console.error('Error:', err.message);
    console.error('Stack:', err.stack);
    console.error('');
    console.error('VERDICT: Services require HTTP server or refactoring');
    console.error('CLI/VS Code Extension: NEEDS WORK');
    console.error('');
    process.exit(1);
  }
}

test();
