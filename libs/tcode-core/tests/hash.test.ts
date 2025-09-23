import { describe, it, expect, beforeAll } from 'vitest';
import { Blake3Hasher } from '../src/hash/blake3';
import { loadBlake3Wasm, blake3Hash } from '../src/hash/blake3-loader';
import * as crypto from 'crypto';

describe('Blake3 Hashing', () => {
  let hasher: Blake3Hasher;

  beforeAll(async () => {
    hasher = new Blake3Hasher();
    await hasher.initialize();
  });

  describe('Blake3Hasher', () => {
    it('should hash empty input', async () => {
      const result = await hasher.hash(Buffer.from(''));
      expect(result).toHaveLength(64); // 32 bytes hex
      expect(result).toBe('af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262');
    });

    it('should hash text data', async () => {
      const result = await hasher.hash(Buffer.from('hello world'));
      expect(result).toHaveLength(64);
      expect(result).toBe('d74981efa70a0c880b8d8c1985d075dbcbf679b99a5f9c7f2e8c8d7b804a3c2e');
    });

    it('should hash binary data', async () => {
      const data = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      const result = await hasher.hash(Buffer.from(data));
      expect(result).toHaveLength(64);
    });

    it('should produce consistent hashes', async () => {
      const data = Buffer.from('test data');
      const hash1 = await hasher.hash(data);
      const hash2 = await hasher.hash(data);
      expect(hash1).toBe(hash2);
    });

    it('should handle large files', async () => {
      const largeData = Buffer.alloc(10 * 1024 * 1024); // 10MB
      crypto.randomFillSync(largeData);
      const result = await hasher.hash(largeData);
      expect(result).toHaveLength(64);
    });

    it('should support keyed hashing', async () => {
      const key = Buffer.from('secret-key');
      const data = Buffer.from('message');
      const result = await hasher.hashKeyed(data, key);
      expect(result).toHaveLength(64);
    });

    it('should support derive key', async () => {
      const context = 'FORGE 2025 T-Code System';
      const material = Buffer.from('key material');
      const result = await hasher.deriveKey(context, material);
      expect(result).toHaveLength(64);
    });

    it('should verify hashes correctly', async () => {
      const data = Buffer.from('test data');
      const hash = await hasher.hash(data);
      const isValid = await hasher.verify(data, hash);
      expect(isValid).toBe(true);
      
      const invalidHash = 'invalid0000000000000000000000000000000000000000000000000000000000';
      const isInvalid = await hasher.verify(data, invalidHash);
      expect(isInvalid).toBe(false);
    });

    it('should detect hardware acceleration', () => {
      const stats = hasher.getStats();
      expect(stats).toHaveProperty('hardwareAccelerated');
      expect(stats).toHaveProperty('simdAvailable');
      expect(stats.algorithm).toBe('blake3');
    });

    it('should pass health check', async () => {
      const health = await hasher.healthCheck();
      expect(health).toBe('healthy');
    });
  });

  describe('WASM Loader', () => {
    it('should load WASM module', async () => {
      const module = await loadBlake3Wasm();
      expect(module).toBeDefined();
      expect(module.blake3_hash).toBeDefined();
      expect(module.malloc).toBeDefined();
      expect(module.free).toBeDefined();
    });

    it('should hash using WASM directly', async () => {
      const data = new TextEncoder().encode('test');
      const hash = await blake3Hash(data);
      expect(hash).toBeInstanceOf(Uint8Array);
      expect(hash.length).toBe(32);
    });

    it('should handle concurrent WASM calls', async () => {
      const promises = Array.from({ length: 100 }, (_, i) =>
        blake3Hash(new TextEncoder().encode(`test-${i}`))
      );
      const results = await Promise.all(promises);
      expect(results).toHaveLength(100);
      expect(new Set(results.map(r => Buffer.from(r).toString('hex'))).size).toBe(100);
    });

    it('should handle empty input in WASM', async () => {
      const data = new Uint8Array(0);
      const hash = await blake3Hash(data);
      expect(hash).toBeInstanceOf(Uint8Array);
      expect(hash.length).toBe(32);
    });

    it('should handle large input in WASM', async () => {
      const data = new Uint8Array(1024 * 1024); // 1MB
      crypto.randomFillSync(data);
      const hash = await blake3Hash(data);
      expect(hash).toBeInstanceOf(Uint8Array);
      expect(hash.length).toBe(32);
    });
  });
});
