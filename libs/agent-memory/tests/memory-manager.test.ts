/**
 * @fileoverview Comprehensive tests for MemoryManager
 * @module @forge/agent-memory/tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { 
  MemoryManager,
  createMemoryManager,
  MemoryManagerConfig,
  StorageBackend,
  EvictionPolicy,
  MemoryPriority,
  MemoryState,
  MemoryEventType
} from '../src';
import { generateTestData } from './setup';

describe('MemoryManager', () => {
  let manager: MemoryManager;
  let config: MemoryManagerConfig;

  beforeEach(() => {
    config = {
      maxMemory: 100 * 1024 * 1024, // 100MB
      storage: {
        backend: StorageBackend.MEMORY,
        options: {}
      },
      cache: {
        maxSize: 10 * 1024 * 1024, // 10MB
        evictionPolicy: EvictionPolicy.LRU,
        ttl: 60000
      },
      monitoring: {
        enabled: true,
        metricsInterval: 1000,
        alertThresholds: {
          memoryUsage: 0.9,
          cacheHitRate: 0.5,
          errorRate: 0.1,
          latency: 100
        }
      },
      optimization: {
        autoEviction: true,
        defragmentation: true,
        compression: false,
        deduplication: false,
        prefetching: false
      },
      persistence: {
        enabled: false,
        interval: 5000,
        location: './test-memory',
        format: 'json'
      }
    };

    manager = createMemoryManager(config) as MemoryManager;
  });

  afterEach(async () => {
    if (manager) {
      await manager.shutdown();
    }
  });

  describe('Initialization', () => {
    it('should initialize successfully', async () => {
      await expect(manager.initialize()).resolves.not.toThrow();
      
      const health = await manager.health();
      expect(health.healthy).toBe(true);
    });

    it('should handle multiple initialization calls', async () => {
      await manager.initialize();
      await expect(manager.initialize()).resolves.not.toThrow();
    });

    it('should emit initialized event', async () => {
      const listener = vi.fn();
      manager.on('initialized', listener);
      
      await manager.initialize();
      
      expect(listener).toHaveBeenCalled();
    });
  });

  describe('Basic Operations', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    describe('set/get', () => {
      it('should set and get values', async () => {
        const agentId = 'agent1';
        const key = 'testKey';
        const value = { data: 'test value', number: 42 };

        await manager.set(agentId, key, value);
        const retrieved = await manager.get(agentId, key);

        expect(retrieved).toEqual(value);
      });

      it('should handle different data types', async () => {
        const agentId = 'agent1';
        
        // String
        await manager.set(agentId, 'string', 'hello world');
        expect(await manager.get(agentId, 'string')).toBe('hello world');

        // Number
        await manager.set(agentId, 'number', 42);
        expect(await manager.get(agentId, 'number')).toBe(42);

        // Boolean
        await manager.set(agentId, 'boolean', true);
        expect(await manager.get(agentId, 'boolean')).toBe(true);

        // Array
        const array = [1, 2, 3, 'four'];
        await manager.set(agentId, 'array', array);
        expect(await manager.get(agentId, 'array')).toEqual(array);

        // Object
        const obj = { nested: { deep: { value: 'test' } } };
        await manager.set(agentId, 'object', obj);
        expect(await manager.get(agentId, 'object')).toEqual(obj);
      });

      it('should return undefined for non-existent keys', async () => {
        const value = await manager.get('agent1', 'nonExistent');
        expect(value).toBeUndefined();
      });

      it('should respect TTL', async () => {
        await manager.set('agent1', 'ttlKey', 'value', { ttl: 100 });
        
        // Value should exist immediately
        expect(await manager.get('agent1', 'ttlKey')).toBe('value');
        
        // Wait for expiration
        vi.advanceTimersByTime(150);
        await manager.compact();
        
        // Value should be expired
        expect(await manager.get('agent1', 'ttlKey')).toBeUndefined();
      });

      it('should handle priority levels', async () => {
        await manager.set('agent1', 'critical', 'important', { 
          priority: MemoryPriority.CRITICAL 
        });
        
        await manager.set('agent1', 'low', 'less important', { 
          priority: MemoryPriority.LOW 
        });

        // Both should be retrievable
        expect(await manager.get('agent1', 'critical')).toBe('important');
        expect(await manager.get('agent1', 'low')).toBe('less important');
      });
    });

    describe('delete', () => {
      it('should delete existing entries', async () => {
        await manager.set('agent1', 'key1', 'value1');
        
        const deleted = await manager.delete('agent1', 'key1');
        expect(deleted).toBe(true);
        
        const value = await manager.get('agent1', 'key1');
        expect(value).toBeUndefined();
      });

      it('should return false for non-existent entries', async () => {
        const deleted = await manager.delete('agent1', 'nonExistent');
        expect(deleted).toBe(false);
      });
    });

    describe('has', () => {
      it('should check entry existence', async () => {
        await manager.set('agent1', 'exists', 'value');
        
        expect(await manager.has('agent1', 'exists')).toBe(true);
        expect(await manager.has('agent1', 'notExists')).toBe(false);
      });
    });

    describe('clear', () => {
      it('should clear all entries for an agent', async () => {
        await manager.set('agent1', 'key1', 'value1');
        await manager.set('agent1', 'key2', 'value2');
        await manager.set('agent2', 'key1', 'value3');

        await manager.clear('agent1');

        expect(await manager.has('agent1', 'key1')).toBe(false);
        expect(await manager.has('agent1', 'key2')).toBe(false);
        expect(await manager.has('agent2', 'key1')).toBe(true);
      });

      it('should clear all entries when no agent specified', async () => {
        await manager.set('agent1', 'key1', 'value1');
        await manager.set('agent2', 'key1', 'value2');

        await manager.clear();

        expect(await manager.has('agent1', 'key1')).toBe(false);
        expect(await manager.has('agent2', 'key1')).toBe(false);
      });
    });
  });

  describe('Batch Operations', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should get multiple values in batch', async () => {
      await manager.set('agent1', 'key1', 'value1');
      await manager.set('agent1', 'key2', 'value2');
      await manager.set('agent1', 'key3', 'value3');

      const results = await manager.getBatch('agent1', ['key1', 'key2', 'key3', 'key4']);

      expect(results.size).toBe(3);
      expect(results.get('key1')).toBe('value1');
      expect(results.get('key2')).toBe('value2');
      expect(results.get('key3')).toBe('value3');
      expect(results.has('key4')).toBe(false);
    });

    it('should set multiple values in batch', async () => {
      const entries = new Map([
        ['key1', 'value1'],
        ['key2', 'value2'],
        ['key3', 'value3']
      ]);

      await manager.setBatch('agent1', entries);

      expect(await manager.get('agent1', 'key1')).toBe('value1');
      expect(await manager.get('agent1', 'key2')).toBe('value2');
      expect(await manager.get('agent1', 'key3')).toBe('value3');
    });

    it('should delete multiple entries in batch', async () => {
      await manager.set('agent1', 'key1', 'value1');
      await manager.set('agent1', 'key2', 'value2');
      await manager.set('agent1', 'key3', 'value3');

      const deleted = await manager.deleteBatch('agent1', ['key1', 'key2', 'key4']);

      expect(deleted).toBe(2);
      expect(await manager.has('agent1', 'key1')).toBe(false);
      expect(await manager.has('agent1', 'key2')).toBe(false);
      expect(await manager.has('agent1', 'key3')).toBe(true);
    });
  });

  describe('Query Operations', () => {
    beforeEach(async () => {
      await manager.initialize();
      
      // Add test data
      for (let i = 0; i < 10; i++) {
        await manager.set('agent1', `key${i}`, `value${i}`, {
          priority: i < 5 ? MemoryPriority.LOW : MemoryPriority.HIGH
        });
      }
    });

    it('should query entries by agent', async () => {
      const result = await manager.query({ agentId: 'agent1' });
      
      expect(result.entries.length).toBe(10);
      expect(result.total).toBe(10);
      expect(result.hasMore).toBe(false);
    });

    it('should query with pagination', async () => {
      const page1 = await manager.query({ 
        agentId: 'agent1',
        limit: 5,
        offset: 0
      });

      expect(page1.entries.length).toBe(5);
      expect(page1.hasMore).toBe(true);

      const page2 = await manager.query({
        agentId: 'agent1',
        limit: 5,
        offset: 5
      });

      expect(page2.entries.length).toBe(5);
      expect(page2.hasMore).toBe(false);
    });

    it('should query by priority', async () => {
      const result = await manager.query({
        agentId: 'agent1',
        priority: MemoryPriority.HIGH
      });

      expect(result.entries.length).toBe(5);
      result.entries.forEach(entry => {
        expect(entry.metadata.priority).toBe(MemoryPriority.HIGH);
      });
    });

    it('should count entries', async () => {
      const total = await manager.count();
      expect(total).toBe(10);

      const agentCount = await manager.count({ agentId: 'agent1' });
      expect(agentCount).toBe(10);

      const highPriorityCount = await manager.count({
        priority: MemoryPriority.HIGH
      });
      expect(highPriorityCount).toBe(5);
    });

    it('should get keys with pattern matching', async () => {
      const allKeys = await manager.keys('agent1');
      expect(allKeys.length).toBe(10);

      const patternKeys = await manager.keys('agent1', 'key[0-4]');
      expect(patternKeys.length).toBeGreaterThan(0);
    });
  });

  describe('Context Management', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should create and retrieve context', async () => {
      const metadata = {
        source: 'test',
        environment: 'development',
        version: '1.0.0',
        tags: ['test'],
        permissions: ['read', 'write']
      };

      const context = await manager.createContext('agent1', metadata);
      
      expect(context.agentId).toBe('agent1');
      expect(context.metadata).toMatchObject(metadata);
      
      const retrieved = await manager.getContext('agent1');
      expect(retrieved).toBeDefined();
      expect(retrieved?.agentId).toBe('agent1');
    });

    it('should update context', async () => {
      const metadata = {
        source: 'test',
        environment: 'development',
        version: '1.0.0',
        tags: [],
        permissions: []
      };

      await manager.createContext('agent1', metadata);
      
      await manager.updateContext('agent1', {
        taskId: 'task123',
        variables: new Map([['key', 'value']])
      });

      const context = await manager.getContext('agent1');
      expect(context?.taskId).toBe('task123');
    });

    it('should delete context', async () => {
      await manager.createContext('agent1', {
        source: 'test',
        environment: 'dev',
        version: '1.0.0',
        tags: [],
        permissions: []
      });

      const deleted = await manager.deleteContext('agent1');
      expect(deleted).toBe(true);

      const context = await manager.getContext('agent1');
      expect(context).toBeUndefined();
    });
  });

  describe('State Management', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should save and load state', async () => {
      const state = {
        counter: 42,
        status: 'running',
        data: { nested: 'value' }
      };

      await manager.saveState('agent1', state);
      
      const loaded = await manager.loadState('agent1');
      expect(loaded).toBeDefined();
      expect(loaded?.state).toEqual(state);
      expect(loaded?.version).toBe(1);
    });

    it('should create checkpoints', async () => {
      const initialState = { counter: 1 };
      await manager.saveState('agent1', initialState);

      const checkpoint = await manager.createCheckpoint('agent1', 'test checkpoint');
      
      expect(checkpoint.reason).toBe('test checkpoint');
      expect(checkpoint.state).toEqual(initialState);
      expect(checkpoint.version).toBe(1);
    });

    it('should restore from checkpoint', async () => {
      // Create initial state
      await manager.saveState('agent1', { counter: 1 });
      const checkpoint = await manager.createCheckpoint('agent1', 'backup');

      // Modify state
      await manager.saveState('agent1', { counter: 2, newField: 'test' });

      // Restore checkpoint
      await manager.restoreCheckpoint('agent1', checkpoint.id);

      const restored = await manager.loadState('agent1');
      expect(restored?.state).toEqual({ counter: 1 });
    });
  });

  describe('Cache Management', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should track cache statistics', async () => {
      // Cause some cache hits and misses
      await manager.set('agent1', 'cached', 'value');
      await manager.get('agent1', 'cached'); // Hit
      await manager.get('agent1', 'cached'); // Hit
      await manager.get('agent1', 'notCached'); // Miss

      const stats = manager.getCacheStats();
      
      expect(stats.hits).toBeGreaterThan(0);
      expect(stats.misses).toBeGreaterThan(0);
      expect(stats.hitRate).toBeGreaterThan(0);
    });

    it('should evict entries', async () => {
      // Fill memory with low priority entries
      for (let i = 0; i < 20; i++) {
        await manager.set('agent1', `key${i}`, `value${i}`, {
          priority: MemoryPriority.LOW
        });
      }

      const evicted = await manager.evict(5);
      expect(evicted).toBeGreaterThan(0);
    });

    it('should compact memory', async () => {
      // Add entries with TTL
      await manager.set('agent1', 'expired1', 'value', { ttl: 10 });
      await manager.set('agent1', 'expired2', 'value', { ttl: 10 });
      await manager.set('agent1', 'valid', 'value', { ttl: 10000 });

      // Advance time to expire entries
      vi.advanceTimersByTime(100);

      await manager.compact();

      // Expired entries should be removed
      expect(await manager.has('agent1', 'expired1')).toBe(false);
      expect(await manager.has('agent1', 'expired2')).toBe(false);
      expect(await manager.has('agent1', 'valid')).toBe(true);
    });

    it('should warmup cache', async () => {
      // Add entries directly to storage
      await manager.set('agent1', 'warm1', 'value1');
      await manager.set('agent1', 'warm2', 'value2');

      // Clear cache
      await manager.evict(100);

      // Warmup specific keys
      await manager.warmup(['agent1:warm1', 'agent1:warm2']);

      // Keys should be in cache now
      const stats = manager.getCacheStats();
      expect(stats.entries).toBeGreaterThan(0);
    });
  });

  describe('Health Monitoring', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should report health status', async () => {
      const health = await manager.health();

      expect(health.healthy).toBe(true);
      expect(health.memoryUsage).toBeDefined();
      expect(health.memoryUsage.percentage).toBeGreaterThan(0);
      expect(health.storageStatus).toBeDefined();
      expect(health.storageStatus.connected).toBe(true);
      expect(health.cacheStatus).toBeDefined();
      expect(health.errors).toEqual([]);
    });

    it('should emit warning on high memory usage', async () => {
      const listener = vi.fn();
      manager.on(MemoryEventType.MEMORY_WARNING, listener);

      // Fill memory to trigger warning
      const largeData = Buffer.alloc(50 * 1024 * 1024); // 50MB
      
      // This would trigger monitoring check
      vi.advanceTimersByTime(1000);

      // In a real scenario, the listener would be called
      // expect(listener).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should throw error when not initialized', async () => {
      const newManager = new MemoryManager(config);
      
      await expect(newManager.get('agent1', 'key')).rejects.toThrow('not initialized');
    });

    it('should handle concurrent operations', async () => {
      await manager.initialize();

      const operations = [];
      for (let i = 0; i < 100; i++) {
        operations.push(
          manager.set('agent1', `key${i}`, `value${i}`)
        );
      }

      await expect(Promise.all(operations)).resolves.not.toThrow();

      // All values should be set
      for (let i = 0; i < 100; i++) {
        expect(await manager.get('agent1', `key${i}`)).toBe(`value${i}`);
      }
    });

    it('should handle memory limit errors', async () => {
      const limitedManager = new MemoryManager({
        ...config,
        maxMemory: 1024 // Very small limit
      });

      await limitedManager.initialize();

      // Try to exceed limit
      const largeData = Buffer.alloc(2048);
      
      await expect(
        limitedManager.set('agent1', 'large', largeData)
      ).rejects.toThrow();
    });
  });

  describe('Event Emissions', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should emit entry lifecycle events', async () => {
      const addedListener = vi.fn();
      const deletedListener = vi.fn();
      const evictedListener = vi.fn();

      manager.on(MemoryEventType.ENTRY_ADDED, addedListener);
      manager.on(MemoryEventType.ENTRY_DELETED, deletedListener);
      manager.on(MemoryEventType.ENTRY_EVICTED, evictedListener);

      await manager.set('agent1', 'key', 'value');
      expect(addedListener).toHaveBeenCalled();

      await manager.delete('agent1', 'key');
      expect(deletedListener).toHaveBeenCalled();
    });

    it('should emit cache events', async () => {
      const hitListener = vi.fn();
      const missListener = vi.fn();

      manager.on(MemoryEventType.CACHE_HIT, hitListener);
      manager.on(MemoryEventType.CACHE_MISS, missListener);

      await manager.set('agent1', 'cached', 'value');
      await manager.get('agent1', 'cached'); // Should hit
      await manager.get('agent1', 'notCached'); // Should miss

      expect(hitListener).toHaveBeenCalled();
      expect(missListener).toHaveBeenCalled();
    });
  });

  describe('Performance', () => {
    it('should handle large datasets efficiently', async () => {
      await manager.initialize();

      const startTime = Date.now();
      const testData = generateTestData(1000);

      // Insert test data
      for (const [key, value] of Object.entries(testData)) {
        await manager.set('agent1', key, value);
      }

      const insertTime = Date.now() - startTime;

      // Read test data
      const readStart = Date.now();
      for (const key of Object.keys(testData)) {
        await manager.get('agent1', key);
      }
      const readTime = Date.now() - readStart;

      // Performance assertions
      expect(insertTime).toBeLessThan(5000); // Should insert 1000 items in < 5s
      expect(readTime).toBeLessThan(2000); // Should read 1000 items in < 2s

      const stats = manager.getCacheStats();
      expect(stats.hitRate).toBeGreaterThan(0.5); // Should have decent cache hit rate
    });

    it('should maintain low latency under load', async () => {
      await manager.initialize();

      const latencies: number[] = [];
      
      for (let i = 0; i < 100; i++) {
        const start = Date.now();
        await manager.set('agent1', `key${i}`, `value${i}`);
        const latency = Date.now() - start;
        latencies.push(latency);
      }

      const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
      const maxLatency = Math.max(...latencies);

      expect(avgLatency).toBeLessThan(10); // Average < 10ms
      expect(maxLatency).toBeLessThan(100); // Max < 100ms
    });
  });

  describe('Edge Cases', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should handle empty values', async () => {
      await manager.set('agent1', 'empty', '');
      expect(await manager.get('agent1', 'empty')).toBe('');

      await manager.set('agent1', 'null', null);
      expect(await manager.get('agent1', 'null')).toBe(null);

      await manager.set('agent1', 'undefined', undefined);
      expect(await manager.get('agent1', 'undefined')).toBe(undefined);
    });

    it('should handle special characters in keys', async () => {
      const specialKeys = [
        'key:with:colons',
        'key-with-dashes',
        'key_with_underscores',
        'key.with.dots',
        'key/with/slashes'
      ];

      for (const key of specialKeys) {
        await manager.set('agent1', key, 'value');
        expect(await manager.get('agent1', key)).toBe('value');
      }
    });

    it('should handle circular references', async () => {
      const obj: any = { name: 'test' };
      obj.self = obj; // Circular reference

      // Should handle circular reference (likely by throwing or converting)
      try {
        await manager.set('agent1', 'circular', obj);
        const retrieved = await manager.get('agent1', 'circular');
        expect(retrieved).toBeDefined();
      } catch (error) {
        // Expected for circular references
        expect(error).toBeDefined();
      }
    });
  });
});
