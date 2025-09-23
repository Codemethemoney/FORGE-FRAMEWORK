#!/usr/bin/env node

const fs = require('fs');
const { spawnSync } = require('child_process');

function exists(path) {
  try {
    fs.accessSync(path);
    return true;
  } catch {
    return false;
  }
}

console.log('Running postinstall tasks...');

// Only run husky if .git exists
if (exists('.git')) {
  if (exists('node_modules/.bin/husky')) {
    console.log('Setting up git hooks with Husky...');
    const result = spawnSync('npx', ['husky', 'install'], { 
      stdio: 'inherit', 
      shell: true 
    });
    if (result.status !== 0) {
      console.warn('⚠️  Husky install had issues, but continuing...');
    }
  }
} else {
  console.log('Skipping Husky (no .git directory found)');
}

// Run forge init if it exists
if (exists('scripts/forge/init.js')) {
  const result = spawnSync('node', ['scripts/forge/init.js'], { 
    stdio: 'inherit' 
  });
  if (result.status !== 0) {
    console.warn('⚠️  Forge init had issues, but continuing...');
  }
}
