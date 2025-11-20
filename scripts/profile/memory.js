#!/usr/bin/env node

console.log('Memory profiling: Analyzing memory usage...');
const used = process.memoryUsage();

console.log('Memory Usage:');
for (let key in used) {
  console.log(`  ${key}: ${Math.round(used[key] / 1024 / 1024 * 100) / 100} MB`);
}

console.log('✓ Memory profile complete!');
process.exit(0);