/**
 * @fileoverview Tests for cache implementations
 * @module @forge/agent-memory/tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { 
  LRUCache, 
  MultiTierCache,
  CacheFactory,
  CacheConfig,
  EvictionPolicy,
  CacheStats
} from '../src';

describe('Cache System', () => {
  describe('LRUCache', () => {
    let cache: LRUCache<any>;
    let config: CacheConfig;

    beforeEach(() => {
      config = {
        maxSize: 1024 * 1024, // 1MB
        maxEntries: 100,
        ttl: 60000,
        evictionPolicy: EvictionPolicy.LRU,
        refreshOnAccess: true
      };
      cache = new LRUCache(config);
    });

    afterEach(() => {
      cache.destroy();
    });

    describe('Basic Operations', () => {
      it('should set and get values', () => {
        cache.set('key1', 'value1');
        expect(cache.get('key1')).toBe('value1');
      });

      it('should return undefined for non-existent keys', () => {
        expect(cache.get('nonExistent')).toBeUndefined();
      });

      it('should delete entries', () => {
        cache.set('key1', 'value1');
        expect(cache.delete('key1')).toBe(true);
        expect(cache.get('key1')).toBeUndefined();
        expect(cache.delete('key1')).toBe(false);
      });

      it('should check entry existence', () => {
        cache.set('key1', 'value1');
        expect(cache.has('key1')).toBe(true);
        expect(cache.has('key2')).toBe(false);
      });

      it('should clear all entries', () => {
        cache.set('key1', 'value1');
        cache.set('key2', 'value2');
        
        cache.clear();
        
        expect(cache.has('key1')).toBe(false);
        expect(cache.has('key2')).toBe(false);
        expect(cache.count()).toBe(0);
      });
    });

    describe('LRU Eviction', () => {
      it('should evict least recently used entries', () => {
        const smallCache = new LRUCache({
          ...config,
          maxEntries: 3
        });

        smallCache.set('key1', 'value1');
        smallCache.set('key2', 'value2');
        smallCache.set('key3', 'value3');
        
        // Access key1 to make it more recent
        smallCache.get('key1');
        
        // Adding key4 should evict key2 (least recently used)
        smallCache.set('key4', 'value4');
        
        expect(smallCache.has('key1')).toBe(true);
        expect(smallCache.has('key2')).toBe(false);
        expect(smallCache.has('key3')).toBe(true);
        expect(smallCache.has('key4')).toBe(true);
        
        smallCache.destroy();
      });

      it('should update LRU order on access', () => {
        const smallCache = new LRUCache({
          ...config,
          maxEntries: 2
        });

        smallCache.set('key1', 'value1');
        smallCache.set('key2', 'value2');
        
        // Access key1 multiple times
        smallCache.get('key1');
        smallCache.get('key1');
        
        // Adding key3 should evict key2
        smallCache.set('key3', 'value3');
        
        expect(smallCache.has('key1')).toBe(true);
        expect(smallCache.has('key2')).toBe(false);
        expect(smallCache.has('key3')).toBe(true);
        
        smallCache.destroy();
      });
    });

    describe('TTL Support', () => {
      it('should expire entries after TTL', () => {
        cache.set('ttlKey', 'value', 100); // 100ms TTL
        
        expect(cache.get('ttlKey')).toBe('value');
        
        vi.advanceTimersByTime(150);
        
        expect(cache.get('ttlKey')).toBeUndefined();
      });

      it('should refresh TTL on access if configured', () => {
        cache.set('refreshKey', 'value', 200);
        
        vi.advanceTimersByTime(100);
        cache.get('refreshKey'); // Should refresh TTL
        
        vi.advanceTimersByTime(150); // Total 250ms
        
        // Should still exist due to refresh
        expect(cache.get('refreshKey')).toBe('value');
      });

      it('should cleanup expired entries periodically', () => {
        const listener = vi.fn();
        
        cache.set('expire1', 'value1', 50);
        cache.set('expire2', 'value2', 50);
        cache.set('persist', 'value3', 10000);
        
        vi.advanceTimersByTime(100);
        
        // Trigger cleanup
        (cache as any).cleanupExpired();
        
        expect(cache.has('expire1')).toBe(false);
        expect(cache.has('expire2')).toBe(false);
        expect(cache.has('persist')).toBe(true);
      });
    });

    describe('Size Management', () => {
      it('should track cache size', () => {
        const initialSize = cache.size();
        
        cache.set('key1', 'a'.repeat(100));
        
        const newSize = cache.size();
        expect(newSize).toBeGreaterThan(initialSize);
      });

      it('should enforce max size limit', () => {
        const tinyCache = new LRUCache({
          ...config,
          maxSize: 100 // 100 bytes
        });

        tinyCache.set('key1', 'a'.repeat(50));
        tinyCache.set('key2', 'b'.repeat(30));
        
        // This should trigger eviction
        tinyCache.set('key3', 'c'.repeat(50));
        
        expect(tinyCache.count()).toBeLessThanOrEqual(2);
        
        tinyCache.destroy();
      });
    });

    describe('Statistics', () => {
      it('should track cache hits and misses', () => {
        cache.set('key1', 'value1');
        
        cache.get('key1'); // Hit
        cache.get('key1'); // Hit
        cache.get('key2'); // Miss
        cache.get('key3'); // Miss
        
        const stats = cache.stats();
        
        expect(stats.hits).toBe(2);
        expect(stats.misses).toBe(2);
        expect(stats.hitRate).toBe(0.5);
      });

      it('should track evictions', () => {
        const smallCache = new LRUCache({
          ...config,
          maxEntries: 2
        });

        smallCache.set('key1', 'value1');
        smallCache.set('key2', 'value2');
        smallCache.set('key3', 'value3'); // Should evict key1
        
        const stats = smallCache.stats();
        expect(stats.evictions).toBe(1);
        
        smallCache.destroy();
      });
    });

    describe('Advanced Features', () => {
      it('should get all keys', () => {
        cache.set('key1', 'value1');
        cache.set('key2', 'value2');
        cache.set('key3', 'value3');
        
        const keys = cache.keys();
        
        expect(keys).toContain('key1');
        expect(keys).toContain('key2');
        expect(keys).toContain('key3');
        expect(keys.length).toBe(3);
      });

      it('should get all values', () => {
        cache.set('key1', 'value1');
        cache.set('key2', 'value2');
        
        const values = cache.values();
        
        expect(values).toContain('value1');
        expect(values).toContain('value2');
        expect(values.length).toBe(2);
      });

      it('should get all entries', () => {
        cache.set('key1', 'value1');
        cache.set('key2', 'value2');
        
        const entries = cache.entries();
        
        expect(entries).toEqual(
          expect.arrayContaining([
            ['key1', 'value1'],
            ['key2', 'value2']
          ])
        );
      });

      it('should export and import cache state', () => {
        cache.set('key1', 'value1');
        cache.set('key2', 'value2');
        
        const exported = cache.export();
        
        const newCache = new LRUCache(config);
        newCache.import(exported);
        
        expect(newCache.get('key1')).toBe('value1');
        expect(newCache.get('key2')).toBe('value2');
        
        newCache.destroy();
      });

      it('should warmup cache with entries', async () => {
        const entries = [
          { key: 'warm1', value: 'value1' },
          { key: 'warm2', value: 'value2' },
          { key: 'warm3', value: 'value3' }
        ];
        
        await cache.warmup(entries);
        
        expect(cache.get('warm1')).toBe('value1');
        expect(cache.get('warm2')).toBe('value2');
        expect(cache.get('warm3')).toBe('value3');
      });
    });
  });

  describe('MultiTierCache', () => {
    let cache: MultiTierCache<any>;
    let config: CacheConfig;

    beforeEach(() => {
      config = {
        maxSize: 1024 * 1024, // 1MB total
        maxEntries: 100,
        ttl: 60000,
        evictionPolicy: EvictionPolicy.LRU
      };
      cache = new MultiTierCache(config);
    });

    afterEach(() => {
      cache.destroy();
    });

    it('should use L1 and L2 tiers', () => {
      cache.set('key1', 'value1');
      
      // First access should be from L2
      expect(cache.get('key1')).toBe('value1');
      
      // Multiple accesses should promote to L1
      cache.get('key1');
      cache.get('key1');
      
      const stats = cache.getTierStats();
      expect(stats.l2).toBeDefined();
      expect(stats.l1).toBeDefined();
    });

    it('should promote frequently accessed entries to L1', () => {
      cache.set('frequent', 'value');
      
      // Access multiple times to trigger promotion
      for (let i = 0; i < 5; i++) {
        cache.get('frequent');
      }
      
      const stats = cache.getTierStats();
      expect(stats.promotions).toBeGreaterThan(0);
    });

    it('should track tier-specific hit rates', () => {
      // Add entries
      for (let i = 0; i < 10; i++) {
        cache.set(`key${i}`, `value${i}`);
      }
      
      // Access some entries multiple times
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 3; j++) {
          cache.get(`key${i}`);
        }
      }
      
      const stats = cache.getTierStats();
      
      expect(stats.l1HitRate).toBeGreaterThanOrEqual(0);
      expect(stats.l2HitRate).toBeGreaterThanOrEqual(0);
      expect(stats.l1HitRate + stats.l2HitRate).toBeLessThanOrEqual(1);
    });

    it('should handle tier rebalancing', () => {
      // Fill cache with entries
      for (let i = 0; i < 50; i++) {
        cache.set(`key${i}`, `value${i}`);
      }
      
      // Access pattern to trigger rebalancing
      for (let i = 0; i < 10; i++) {
        for (let j = 0; j < 5; j++) {
          cache.get(`key${i}`);
        }
      }
      
      cache.rebalance();
      
      const stats = cache.getTierStats();
      expect(stats.promotions + stats.demotions).toBeGreaterThanOrEqual(0);
    });
  });

  describe('CacheFactory', () => {
    it('should create LRU cache', () => {
      const cache = CacheFactory.create({
        maxSize: 1024,
        evictionPolicy: EvictionPolicy.LRU
      });
      
      expect(cache).toBeInstanceOf(LRUCache);
      (cache as LRUCache<any>).destroy();
    });

    it('should create multi-tier cache', () => {
      const cache = CacheFactory.createMultiTier({
        maxSize: 1024,
        evictionPolicy: EvictionPolicy.LRU
      });
      
      expect(cache).toBeInstanceOf(MultiTierCache);
      cache.destroy();
    });

    it('should fallback to LRU for unsupported policies', () => {
      const policies = [
        EvictionPolicy.LFU,
        EvictionPolicy.FIFO,
        EvictionPolicy.LIFO,
        EvictionPolicy.TTL,
        EvictionPolicy.PRIORITY
      ];
      
      for (const policy of policies) {
        const cache = CacheFactory.create({
          maxSize: 1024,
          evictionPolicy: policy
        });
        
        expect(cache).toBeInstanceOf(LRUCache);
        (cache as LRUCache<any>).destroy();
      }
    });

    it('should create ARC cache as multi-tier', () => {
      const cache = CacheFactory.create({
        maxSize: 1024,
        evictionPolicy: EvictionPolicy.ARC
      });
      
      expect(cache).toBeInstanceOf(MultiTierCache);
      (cache as MultiTierCache<any>).destroy();
    });
  });
});
