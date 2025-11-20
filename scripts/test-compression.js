#!/usr/bin/env node

/**
 * Compression effectiveness test
 */

import fs from 'fs';
import { gzipSync, brotliCompressSync } from 'zlib';

console.log('🗜️  Testing compression effectiveness...');

function testCompression(filePath) {
  if (!fs.existsSync(filePath)) return;

  const original = fs.readFileSync(filePath);
  const gzipped = gzipSync(original);
  const brotli = brotliCompressSync(original);

  const originalSize = original.length;
  const gzipSize = gzipped.length;
  const brotliSize = brotli.length;

  const gzipRatio = ((1 - gzipSize / originalSize) * 100).toFixed(1);
  const brotliRatio = ((1 - brotliSize / originalSize) * 100).toFixed(1);

  console.log(`Original: ${(originalSize / 1024).toFixed(1)}KB`);
  console.log(`Gzip: ${(gzipSize / 1024).toFixed(1)}KB (${gzipRatio}% smaller)`);
  console.log(`Brotli: ${(brotliSize / 1024).toFixed(1)}KB (${brotliRatio}% smaller)`);
}

// Test main bundle
testCompression('./dist/main.js');
console.log('✅ Compression analysis complete');