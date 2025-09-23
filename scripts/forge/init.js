#!/usr/bin/env node

/**
 * FORGE Framework Initialization Script
 * This script runs during postinstall to set up the development environment
 */

console.log('🚀 FORGE Framework Initialization');
console.log('==================================');

const fs = require('fs');
const path = require('path');

// Check Node version
const nodeVersion = process.version;
const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);

if (majorVersion < 20) {
  console.warn(`⚠️  Node ${nodeVersion} detected. Node 20+ is recommended for best compatibility.`);
} else {
  console.log(`✅ Node ${nodeVersion} detected`);
}

// Check if running in CI
if (process.env.CI) {
  console.log('📦 Running in CI environment');
}

// Ensure dist directories exist for CLI tools
const cliPackages = [
  'libs/usa-ci/dist',
  'libs/usa-performance/dist', 
  'libs/usa-rollback/dist'
];

for (const dir of cliPackages) {
  const fullPath = path.join(process.cwd(), dir);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
    
    // Create placeholder CLI files to prevent bin warnings
    const cliFile = path.join(fullPath, 'cli.js');
    fs.writeFileSync(cliFile, '#!/usr/bin/env node\nconsole.log("Build required before using this CLI");');
    fs.chmodSync(cliFile, '755');
  }
}

console.log('✅ FORGE initialization complete');
console.log('');
console.log('Next steps:');
console.log('  1. Run: pnpm build');
console.log('  2. Run: ./scripts/verify-phase-0.sh');
