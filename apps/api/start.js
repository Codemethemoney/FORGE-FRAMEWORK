#!/usr/bin/env node
/**
 * FORGE Framework - Quick Start Script
 * Starts the API with all real engines connected
 */

const { spawn } = require('child_process');
const path = require('path');

console.log('🚀 Starting FORGE Framework with Real Engines...\n');

// Start the server
const server = spawn('node', ['src/server.js'], {
  cwd: __dirname,
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'development' }
});

server.on('error', (err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

server.on('close', (code) => {
  console.log(`Server exited with code ${code}`);
  process.exit(code);
});

// Handle ctrl+c
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  server.kill('SIGTERM');
});
