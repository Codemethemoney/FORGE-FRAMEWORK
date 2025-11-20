#!/usr/bin/env node
/**
 * FORGE Framework - Complete Integration Test
 * Tests all real engines are connected and working
 */

const axios = require('axios');
const colors = require('colors/safe');

const API_URL = process.env.API_URL || 'http://localhost:3001';

// Test results
let passed = 0;
let failed = 0;
const results = [];

// Helper to make requests
async function testEndpoint(name, method, path, data = null) {
  try {
    console.log(colors.yellow(`Testing ${name}...`));
    
    const config = {
      method,
      url: `${API_URL}${path}`,
      headers: { 'Content-Type': 'application/json' }
    };
    
    if (data) {
      config.data = data;
    }
    
    const response = await axios(config);
    
    console.log(colors.green(`✅ ${name} - PASSED`));
    passed++;
    results.push({ name, status: 'passed', data: response.data });
    return response.data;
  } catch (error) {
    console.log(colors.red(`❌ ${name} - FAILED`));
    console.log(colors.red(`   Error: ${error.message}`));
    failed++;
    results.push({ name, status: 'failed', error: error.message });
    return null;
  }
}

async function runTests() {
  console.log('');
  console.log(colors.cyan('========================================'));
  console.log(colors.cyan('  FORGE FRAMEWORK - INTEGRATION TEST'));
  console.log(colors.cyan('========================================'));
  console.log('');
  
  // Test health endpoint
  await testEndpoint('Health Check', 'GET', '/api/v1/health');
  
  // Test status endpoint
  const status = await testEndpoint('Status Check', 'GET', '/api/v1/status');
  if (status) {
    console.log(colors.gray(`  T-Code Entries: ${status.metrics?.tcode?.totalEntries || 0}`));
    console.log(colors.gray(`  Contracts: ${status.metrics?.contracts?.total || 0}`));
    console.log(colors.gray(`  Agents: ${status.metrics?.orchestration?.agents?.total || 0}`));
  }
  
  // Test T-Code Store
  const tcodeStore = await testEndpoint(
    'T-Code Store',
    'POST',
    '/api/v1/tcode/store',
    {
      content: 'Test content for FORGE integration test',
      metadata: { type: 'test', timestamp: Date.now() }
    }
  );
  
  // Test T-Code Retrieve
  if (tcodeStore?.hash) {
    await testEndpoint(
      'T-Code Retrieve',
      'GET',
      `/api/v1/tcode/${tcodeStore.hash}`
    );
  }
  
  // Test T-Code Search
  await testEndpoint(
    'T-Code Search',
    'POST',
    '/api/v1/tcode/search',
    { query: 'test' }
  );
  
  // Test T-Code Constellation
  await testEndpoint('T-Code Constellation', 'GET', '/api/v1/tcode/constellation');
  
  // Test Contract Generation
  const contract = await testEndpoint(
    'Contract Generation',
    'POST',
    '/api/v1/contracts/generate',
    {
      prompt: 'Create a test component for integration testing',
      options: { priority: 'high' }
    }
  );
  
  // Test Contract Manifest
  if (contract?.contract?.id) {
    await testEndpoint(
      'Contract Manifest',
      'GET',
      `/api/v1/contracts/${contract.contract.id}/manifest`
    );
    
    // Test Contract Validation
    await testEndpoint(
      'Contract Validation',
      'POST',
      `/api/v1/contracts/${contract.contract.id}/validate`,
      {
        results: {
          functional: { 'Task completed successfully': true },
          performance: { 'Execution completes within timeout': true }
        }
      }
    );
  }
  
  // Test Contracts Manifest (all)
  await testEndpoint('All Contracts Manifest', 'GET', '/api/v1/contracts/manifest');
  
  // Test Agent Status
  await testEndpoint('Agent Status', 'GET', '/api/v1/agents/status');
  
  // Test Specific Agent
  await testEndpoint('Orchestrator Agent', 'GET', '/api/v1/agents/orchestrator-001/status');
  
  // Test Orchestration
  const orchestration = await testEndpoint(
    'Task Orchestration',
    'POST',
    '/api/v1/agents/orchestrate',
    {
      task: 'Test orchestration task',
      priority: 'medium'
    }
  );
  
  // Test Queue Task
  await testEndpoint(
    'Queue Task',
    'POST',
    '/api/v1/agents/queue',
    {
      task: 'Background test task',
      priority: 'low'
    }
  );
  
  // Test Chat API
  await testEndpoint(
    'Chat API - Discuss',
    'POST',
    '/api/forge/chat',
    {
      message: 'Test chat message',
      mode: 'discuss'
    }
  );
  
  await testEndpoint(
    'Chat API - Execute',
    'POST',
    '/api/forge/chat',
    {
      message: 'Create a test function',
      mode: 'execute'
    }
  );
  
  // Test Metrics
  const metrics = await testEndpoint('Metrics', 'GET', '/api/v1/metrics');
  
  // Print summary
  console.log('');
  console.log(colors.cyan('========================================'));
  console.log(colors.cyan('  TEST RESULTS'));
  console.log(colors.cyan('========================================'));
  console.log('');
  console.log(colors.green(`  Passed: ${passed}`));
  console.log(colors.red(`  Failed: ${failed}`));
  console.log('');
  
  if (failed === 0) {
    console.log(colors.green.bold('  🎉 ALL TESTS PASSED!'));
    console.log(colors.green.bold('  ✅ All FORGE engines are operational!'));
  } else {
    console.log(colors.red.bold('  ⚠️  Some tests failed. Check the errors above.'));
  }
  
  console.log('');
  console.log(colors.cyan('========================================'));
  console.log('');
  
  // Print final metrics
  if (metrics) {
    console.log(colors.gray('Final System Metrics:'));
    console.log(colors.gray(`  T-Code Entries: ${metrics.tcode?.totalEntries || 0}`));
    console.log(colors.gray(`  T-Code Size: ${metrics.tcode?.totalSize || 0} bytes`));
    console.log(colors.gray(`  Contracts Total: ${metrics.contracts?.total || 0}`));
    console.log(colors.gray(`  Contracts Active: ${metrics.contracts?.active || 0}`));
    console.log(colors.gray(`  Agents Total: ${metrics.orchestration?.agents?.total || 0}`));
    console.log(colors.gray(`  Tasks Completed: ${metrics.orchestration?.tasks?.completed || 0}`));
    console.log('');
  }
  
  process.exit(failed > 0 ? 1 : 0);
}

// Run tests
runTests().catch(error => {
  console.error(colors.red('Test runner failed:'), error);
  process.exit(1);
});
