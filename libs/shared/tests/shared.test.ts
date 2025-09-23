/**
 * Tests for @forge/shared utilities
 */

import {
  uuid,
  hash,
  delay,
  retry,
  chunk,
  unique,
  deepClone,
  isEmail,
  isUUID,
  safeJsonParse,
  FORGE_VERSION,
  DEFAULT_TIMEOUT,
  MAX_RETRIES
} from '../src';

describe('@forge/shared', () => {
  describe('UUID utilities', () => {
    test('should generate valid UUIDs', () => {
      const id = uuid();
      expect(isUUID(id)).toBe(true);
    });

    test('should generate unique UUIDs', () => {
      const id1 = uuid();
      const id2 = uuid();
      expect(id1).not.toBe(id2);
    });
  });

  describe('Hash utilities', () => {
    test('should generate consistent hashes', () => {
      const data = 'test-data';
      const hash1 = hash(data);
      const hash2 = hash(data);
      expect(hash1).toBe(hash2);
    });

    test('should generate different hashes for different data', () => {
      const hash1 = hash('data1');
      const hash2 = hash('data2');
      expect(hash1).not.toBe(hash2);
    });
  });

  describe('Async utilities', () => {
    test('delay should wait specified time', async () => {
      const start = Date.now();
      await delay(100);
      const elapsed = Date.now() - start;
      expect(elapsed).toBeGreaterThanOrEqual(90);
      expect(elapsed).toBeLessThan(150);
    });

    test('retry should attempt function multiple times', async () => {
      let attempts = 0;
      const fn = jest.fn(async () => {
        attempts++;
        if (attempts < 3) throw new Error('Not ready');
        return 'success';
      });

      const result = await retry(fn, 3, 10);
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(3);
    });

    test('retry should throw after max attempts', async () => {
      const fn = jest.fn(async () => {
        throw new Error('Always fails');
      });

      await expect(retry(fn, 2, 10)).rejects.toThrow('Always fails');
      expect(fn).toHaveBeenCalledTimes(3); // Initial + 2 retries
    });
  });

  describe('Array utilities', () => {
    test('chunk should split array into chunks', () => {
      const array = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      const chunks = chunk(array, 3);
      expect(chunks).toEqual([
        [1, 2, 3],
        [4, 5, 6],
        [7, 8, 9]
      ]);
    });

    test('unique should remove duplicates', () => {
      const array = [1, 2, 2, 3, 3, 3, 4];
      const result = unique(array);
      expect(result).toEqual([1, 2, 3, 4]);
    });
  });

  describe('Object utilities', () => {
    test('deepClone should create independent copy', () => {
      const original = {
        a: 1,
        b: { c: 2, d: [3, 4] },
        e: new Date()
      };
      
      const cloned = deepClone(original);
      expect(cloned).toEqual(original);
      expect(cloned).not.toBe(original);
      expect(cloned.b).not.toBe(original.b);
      expect(cloned.b.d).not.toBe(original.b.d);
    });
  });

  describe('Validation utilities', () => {
    test('isEmail should validate email addresses', () => {
      expect(isEmail('test@example.com')).toBe(true);
      expect(isEmail('user.name@domain.co.uk')).toBe(true);
      expect(isEmail('invalid')).toBe(false);
      expect(isEmail('@example.com')).toBe(false);
      expect(isEmail('test@')).toBe(false);
    });

    test('isUUID should validate UUIDs', () => {
      expect(isUUID('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
      expect(isUUID('not-a-uuid')).toBe(false);
      expect(isUUID('123e4567-e89b-12d3-a456-42661417400g')).toBe(false);
    });
  });

  describe('JSON utilities', () => {
    test('safeJsonParse should handle valid JSON', () => {
      const result = safeJsonParse('{"a": 1, "b": "test"}');
      expect(result).toEqual({ a: 1, b: 'test' });
    });

    test('safeJsonParse should handle invalid JSON', () => {
      const result = safeJsonParse('invalid json', { default: true });
      expect(result).toEqual({ default: true });
    });

    test('safeJsonParse should return undefined for invalid JSON without fallback', () => {
      const result = safeJsonParse('invalid json');
      expect(result).toBeUndefined();
    });
  });

  describe('Constants', () => {
    test('should export version constants', () => {
      expect(FORGE_VERSION).toBeDefined();
      expect(typeof FORGE_VERSION).toBe('string');
    });

    test('should export timeout constants', () => {
      expect(DEFAULT_TIMEOUT).toBe(30000);
      expect(MAX_RETRIES).toBe(3);
    });
  });
});
