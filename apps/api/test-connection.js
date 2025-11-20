async function testAPI() {
  const baseURL = 'http://localhost:3001';

  console.log('========================================');
  console.log('   Testing FORGE API Endpoints');
  console.log('========================================\n');

  // 1. Health check
  console.log('1. Testing Health Check...');
  try {
    const health = await fetch(`${baseURL}/api/v1/health`);
    const data = await health.json();
    console.log('   ✓ Health check:', data);
  } catch (e) {
    console.log('   ✗ Health check failed:', e.message);
  }

  console.log('\n2. Testing Service Status...');
  try {
    const status = await fetch(`${baseURL}/api/v1/status`);
    const data = await status.json();
    console.log('   ✓ Service status:', JSON.stringify(data, null, 2));
  } catch (e) {
    console.log('   ✗ Service status failed:', e.message);
  }

  console.log('\n3. Testing T-Code Store...');
  try {
    const store = await fetch(`${baseURL}/api/v1/tcode/store`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Hello from FORGE Framework!' })
    });
    const data = await store.json();
    console.log('   ✓ T-Code store:', data);

    // Save hash for retrieval test
    if (data.hash) {
      console.log('\n4. Testing T-Code Retrieve...');
      const retrieve = await fetch(`${baseURL}/api/v1/tcode/${data.hash}`);
      const retrieveData = await retrieve.json();
      console.log('   ✓ T-Code retrieve:', retrieveData);
    }
  } catch (e) {
    console.log('   ✗ T-Code operations failed:', e.message);
  }

  console.log('\n5. Testing Chat API...');
  try {
    const chat = await fetch(`${baseURL}/api/forge/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Build a simple web app',
        mode: 'discuss'
      })
    });
    const data = await chat.json();
    console.log('   ✓ Chat API:', data);
  } catch (e) {
    console.log('   ✗ Chat API failed:', e.message);
  }

  console.log('\n6. Testing Metrics...');
  try {
    const metrics = await fetch(`${baseURL}/api/v1/metrics`);
    const data = await metrics.json();
    console.log('   ✓ Metrics:', data);
  } catch (e) {
    console.log('   ✗ Metrics failed:', e.message);
  }

  console.log('\n========================================');
  console.log('   Test Complete');
  console.log('========================================');
}

// Run tests
console.log('Waiting 2 seconds for server to be ready...\n');
setTimeout(() => {
  testAPI().catch(console.error);
}, 2000);