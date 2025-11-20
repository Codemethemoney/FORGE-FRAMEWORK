const axios = require('axios');

async function test() {
  console.log('\n🧪 Testing FORGE Real Engines...\n');
  
  try {
    // Test health
    const health = await axios.get('http://localhost:3001/api/v1/health');
    console.log('✅ Health Check:', health.data.engines);
    
    // Test T-Code
    const tcode = await axios.post('http://localhost:3001/api/v1/tcode/store', {
      content: 'Testing real T-Code engine',
      metadata: { test: true }
    });
    console.log('✅ T-Code Store:', tcode.data.hash.substring(0, 16) + '...');
    
    // Test Contracts
    const contract = await axios.post('http://localhost:3001/api/v1/contracts/generate', {
      prompt: 'Test contract generation',
      options: { priority: 'high' }
    });
    console.log('✅ Contract Generated:', contract.data.contract.id);
    
    // Test Agents
    const agents = await axios.get('http://localhost:3001/api/v1/agents/status');
    console.log('✅ Active Agents:', agents.data.agents.length);
    
    console.log('\n🎉 ALL REAL ENGINES WORKING!\n');
  } catch (err) {
    console.error('Test failed:', err.message);
  }
}

// Wait for server to be ready
setTimeout(test, 2000);
