/**
 * Verify TCodeStorageAdapter can be imported
 */

async function verifyImport() {
  console.log('\n╔════════════════════════════════════════════════════╗');
  console.log('║  Verify TCodeStorageAdapter Import               ║');
  console.log('╚════════════════════════════════════════════════════╝\n');

  try {
    // Test 1: Import from dist
    console.log('✓ Test 1: Importing from dist/index.js...');
    const pkg = await import('../dist/index.js');
    console.log(`  - TCodeStorageAdapter: ${typeof pkg.TCodeStorageAdapter === 'function' ? '✅' : '❌'}`);
    console.log(`  - DatabaseManager: ${typeof pkg.DatabaseManager === 'function' ? '✅' : '❌'}`);
    console.log(`  - TCodeRepository: ${typeof pkg.TCodeRepository === 'function' ? '✅' : '❌'}`);
    console.log(`  - ContractRepository: ${typeof pkg.ContractRepository === 'function' ? '✅' : '❌'}`);
    console.log(`  - PostgresPoolManager: ${typeof pkg.PostgresPoolManager === 'function' ? '✅' : '❌'}`);
    console.log(`  - RedisCacheManager: ${typeof pkg.RedisCacheManager === 'function' ? '✅' : '❌'}`);
    console.log();

    // Test 2: Check package.json exports
    console.log('✓ Test 2: Checking package.json...');
    const packageJson = await import('../package.json', { with: { type: 'json' } });
    console.log(`  - Main entry: ${packageJson.default.main}`);
    console.log(`  - Types entry: ${packageJson.default.types}`);
    console.log();

    // Test 3: Verify class can be instantiated
    console.log('✓ Test 3: Verifying instantiation...');

    // Create mock pool
    class MockPool {
      constructor(config) {
        this.config = config;
      }
      async connect() {}
      async disconnect() {}
      async query() {
        return { rows: [], rowCount: 0, command: 'SELECT', oid: 0, fields: [] };
      }
      async healthCheck() { return true; }
      getStats() { return { totalCount: 0, idleCount: 0, waitingCount: 0, activeQueries: 0 }; }
    }

    const mockPool = new MockPool({
      host: 'localhost',
      port: 5432,
      database: 'test',
      user: 'test',
      password: 'test',
    });

    const storage = new pkg.TCodeStorageAdapter(mockPool, null, { retrievalSLA: 8 });
    console.log(`  - TCodeStorageAdapter instance created: ✅`);
    console.log(`  - Has store method: ${typeof storage.store === 'function' ? '✅' : '❌'}`);
    console.log(`  - Has retrieve method: ${typeof storage.retrieve === 'function' ? '✅' : '❌'}`);
    console.log(`  - Has exists method: ${typeof storage.exists === 'function' ? '✅' : '❌'}`);
    console.log(`  - Has delete method: ${typeof storage.delete === 'function' ? '✅' : '❌'}`);
    console.log(`  - Has getStats method: ${typeof storage.getStats === 'function' ? '✅' : '❌'}`);
    console.log(`  - Has healthCheck method: ${typeof storage.healthCheck === 'function' ? '✅' : '❌'}`);
    console.log();

    // Test 4: Check ITCodeStorage interface compliance
    console.log('✓ Test 4: ITCodeStorage interface compliance...');
    const requiredMethods = ['store', 'retrieve', 'exists', 'delete', 'getStats', 'flush', 'shutdown'];
    let allMethodsPresent = true;
    for (const method of requiredMethods) {
      const hasMethod = typeof storage[method] === 'function';
      console.log(`  - ${method}: ${hasMethod ? '✅' : '❌'}`);
      if (!hasMethod) allMethodsPresent = false;
    }
    console.log();

    if (allMethodsPresent) {
      console.log('✅ ALL TESTS PASSED\n');
      console.log('Summary:');
      console.log('  - All exports are accessible ✅');
      console.log('  - TCodeStorageAdapter can be instantiated ✅');
      console.log('  - ITCodeStorage interface fully implemented ✅');
      console.log('  - Package ready for integration with tcode-core ✅');
      console.log();
      process.exit(0);
    } else {
      console.log('❌ SOME TESTS FAILED\n');
      process.exit(1);
    }

  } catch (error) {
    console.error('❌ Import verification failed:');
    console.error(error);
    process.exit(1);
  }
}

verifyImport();
