import { bench, describe } from 'vitest';
import { Blake3Hasher } from '../src/hash/blake3';
import * as crypto from 'crypto';

describe('Blake3 Performance Benchmarks', () => {
  const hasher = new Blake3Hasher();
  
  // Test data of various sizes
  const data1KB = Buffer.alloc(1024);
  const data10KB = Buffer.alloc(10 * 1024);
  const data100KB = Buffer.alloc(100 * 1024);
  const data1MB = Buffer.alloc(1024 * 1024);
  const data10MB = Buffer.alloc(10 * 1024 * 1024);
  
  crypto.randomFillSync(data1KB);
  crypto.randomFillSync(data10KB);
  crypto.randomFillSync(data100KB);
  crypto.randomFillSync(data1MB);
  crypto.randomFillSync(data10MB);

  bench('Blake3 - 1KB', async () => {
    await hasher.hash(data1KB);
  });

  bench('Blake3 - 10KB', async () => {
    await hasher.hash(data10KB);
  });

  bench('Blake3 - 100KB', async () => {
    await hasher.hash(data100KB);
  });

  bench('Blake3 - 1MB', async () => {
    await hasher.hash(data1MB);
  });

  bench('Blake3 - 10MB', async () => {
    await hasher.hash(data10MB);
  });

  // Compare with Node.js built-in algorithms
  bench('SHA256 (baseline) - 1MB', () => {
    crypto.createHash('sha256').update(data1MB).digest();
  });

  bench('SHA3-256 (baseline) - 1MB', () => {
    crypto.createHash('sha3-256').update(data1MB).digest();
  });

  // Parallel hashing benchmark
  bench('Blake3 - Parallel (10x1MB)', async () => {
    await Promise.all(
      Array.from({ length: 10 }, () => hasher.hash(data1MB))
    );
  });

  // Keyed hashing benchmark
  bench('Blake3 - Keyed Hash 1MB', async () => {
    await hasher.hashKeyed(data1MB, Buffer.from('benchmark-key'));
  });

  // Derive key benchmark
  bench('Blake3 - Derive Key', async () => {
    await hasher.deriveKey('benchmark-context', data1KB);
  });

  // Incremental hashing simulation
  bench('Blake3 - Incremental (100x10KB)', async () => {
    const chunks = Array.from({ length: 100 }, () => data10KB);
    const combined = Buffer.concat(chunks);
    await hasher.hash(combined);
  });

  // Small data optimization
  bench('Blake3 - Tiny (32 bytes)', async () => {
    const tiny = Buffer.alloc(32);
    crypto.randomFillSync(tiny);
    await hasher.hash(tiny);
  });

  // Verify performance
  bench('Blake3 - Verify 1MB', async () => {
    const hash = await hasher.hash(data1MB);
    await hasher.verify(data1MB, hash);
  });
});

describe('Hash Algorithm Comparison', () => {
  const data = Buffer.alloc(1024 * 1024); // 1MB
  crypto.randomFillSync(data);
  
  const blake3 = new Blake3Hasher();

  bench('Blake3', async () => {
    await blake3.hash(data);
  });

  bench('SHA-1', () => {
    crypto.createHash('sha1').update(data).digest();
  });

  bench('SHA-256', () => {
    crypto.createHash('sha256').update(data).digest();
  });

  bench('SHA-512', () => {
    crypto.createHash('sha512').update(data).digest();
  });

  bench('SHA3-256', () => {
    crypto.createHash('sha3-256').update(data).digest();
  });

  bench('MD5', () => {
    crypto.createHash('md5').update(data).digest();
  });

  bench('Blake2b512', () => {
    crypto.createHash('blake2b512').update(data).digest();
  });

  bench('Blake2s256', () => {
    crypto.createHash('blake2s256').update(data).digest();
  });
});

describe('Throughput Benchmarks', () => {
  const hasher = new Blake3Hasher();
  const sizes = [
    { size: 1024, name: '1KB' },
    { size: 1024 * 10, name: '10KB' },
    { size: 1024 * 100, name: '100KB' },
    { size: 1024 * 1024, name: '1MB' },
    { size: 1024 * 1024 * 10, name: '10MB' },
    { size: 1024 * 1024 * 100, name: '100MB' }
  ];

  for (const { size, name } of sizes) {
    bench(`Throughput - ${name}`, async () => {
      const data = Buffer.alloc(size);
      crypto.randomFillSync(data);
      await hasher.hash(data);
    }, {
      iterations: size < 1024 * 1024 ? 1000 : size < 1024 * 1024 * 10 ? 100 : 10
    });
  }
});
