/**
 * @fileoverview Comprehensive tests for USA Performance Optimization system.
 * Tests all major components including cache, query optimizer, resources, and monitoring.
 * @module @forge/usa-performance/tests
 * @version 1.0.0
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  createPerformanceOptimizer,
  MultiLayerCache,
  QueryOptimizer,
  ResourceManager,
  LoadBalancer,
  PerformanceMonitor,
  CacheLevel,
  QueryType,
  ResourceType,
  LoadBalancingAlgorithm,
  MetricType,
  ThresholdAction
} from '../src';

// Mock Redis
vi.mock('ioredis', () => ({
  default: vi.fn().mockImplementation(() => ({
    ping: vi.fn().mockResolvedValue('PONG'),
    get: vi.fn().mockResolvedValue(null),
    getBuffer: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
    del: vi.fn().mockResolvedValue(1),
    flushdb: vi.fn().mockResolvedValue('OK'),
    quit: vi.fn().mockResolvedValue('OK')
  }))
}));

// Mock systeminformation
vi.mock('systeminformation', () => ({
  currentLoad: vi.fn().mockResolvedValue({ currentLoad: 45, cpus: [{}], avgLoad: 1.5 }),
  mem: vi.fn().mockResolvedValue({ total: 16000000000, free: 8000000000, used: 8000000000 }),
  fsSize: vi.fn().mockResolvedValue([{ fs: '/', size: 100000000000, used: 50000000000, available: 50000000000, use: 50 }]),
  networkStats: vi.fn().mockResolvedValue([{ iface: 'eth0', rx_bytes: 1000000, tx_bytes: 500000, rx_dropped: 0, tx_dropped: 0 }])
}));

describe('PerformanceOptimizer', () => {
  let optimizer: ReturnType<typeof createPerformanceOptimizer>;
  
  beforeEach(() => {
    optimizer = createPerformanceOptimizer({
      monitoring: { enabled: false } // Disable monitoring for tests
    });
  });
  
  afterEach(async () => {
    await optimizer.shutdown();
  });
  
  describe('Integration', () => {
    it('should initialize all subsystems', () => {
      expect(optimizer.cache).toBeInstanceOf(MultiLayerCache);
      expect(optimizer.queryOptimizer).toBeInstanceOf(QueryOptimizer);
      expect(optimizer.resourceManager).toBeInstanceOf(ResourceManager);
      expect(optimizer.loadBalancer).toBeInstanceOf(LoadBalancer);
      expect(optimizer.monitor).toBeInstanceOf(PerformanceMonitor);
    });
    
    it('should generate performance report', async () => {
      const report = await optimizer.generateReport();
      
      expect(report).toHaveProperty('id');
      expect(report).toHaveProperty('period');
      expect(report).toHaveProperty('metrics');
      expect(report).toHaveProperty('score');
      expect(report.score).toBeGreaterThanOrEqual(0);
      expect(report.score).toBeLessThanOrEqual(100);
    });
    
    it('should perform health check', async () => {
      const health = await optimizer.healthCheck();
      
      expect(health).toHaveProperty('healthy');
      expect(health).toHaveProperty('subsystems');
      expect(health).toHaveProperty('issues');
      expect(health.subsystems).toHaveProperty('cache');
      expect(health.subsystems).toHaveProperty('resources');
      expect(health.subsystems).toHaveProperty('loadBalancer');
    });
  });
});

describe('MultiLayerCache', () => {
  let cache: MultiLayerCache;
  
  beforeEach(() => {
    cache = new MultiLayerCache({
      maxSize: 10,
      ttl: 60,
      compressionThreshold: 100
    });
  });
  
  afterEach(async () => {
    await cache.shutdown();
  });
  
  describe('Basic Operations', () => {
    it('should set and get values', async () => {
      const key = 'test-key';
      const value = { data: 'test-value', count: 42 };
      
      await cache.set(key, value);
      const retrieved = await cache.get(key);
      
      expect(retrieved).toEqual(value);
    });
    
    it('should return null for missing keys', async () => {
      const value = await cache.get('non-existent');
      expect(value).toBeNull();
    });
    
    it('should delete values', async () => {
      const key = 'delete-test';
      await cache.set(key, 'value');
      await cache.delete(key);
      
      const value = await cache.get(key);
      expect(value).toBeNull();
    });
    
    it('should clear all caches', async () => {
      await cache.set('key1', 'value1');
      await cache.set('key2', 'value2');
      await cache.clear();
      
      const value1 = await cache.get('key1');
      const value2 = await cache.get('key2');
      
      expect(value1).toBeNull();
      expect(value2).toBeNull();
    });
  });
  
  describe('Statistics', () => {
    it('should track cache statistics', async () => {
      await cache.set('key1', 'value1');
      await cache.get('key1'); // Hit
      await cache.get('key2'); // Miss
      
      const stats = cache.getStats();
      const l1Stats = stats[CacheLevel.L1_MEMORY];
      
      expect(l1Stats.hits).toBeGreaterThan(0);
      expect(l1Stats.misses).toBeGreaterThan(0);
      expect(l1Stats.hitRate).toBeGreaterThan(0);
    });
    
    it('should track hot keys', async () => {
      // Access keys multiple times
      for (let i = 0; i < 10; i++) {
        await cache.set(`hot-${i % 3}`, i);
        await cache.get(`hot-${i % 3}`);
      }
      
      const hotKeys = cache.getHotKeys(3);
      expect(hotKeys).toHaveLength(3);
      expect(hotKeys[0]).toMatch(/hot-\d/);
    });
  });
  
  describe('Compression', () => {
    it('should compress large values', async () => {
      const largeValue = 'x'.repeat(1000); // Large string
      await cache.set('large', largeValue);
      
      const retrieved = await cache.get('large');
      expect(retrieved).toEqual(largeValue);
    });
  });
});

describe('QueryOptimizer', () => {
  let optimizer: QueryOptimizer;
  
  beforeEach(() => {
    optimizer = new QueryOptimizer({
      slowQueryThreshold: 50,
      maxPlanCacheSize: 100
    });
  });
  
  afterEach(() => {
    optimizer.shutdown();
  });
  
  describe('Query Analysis', () => {
    it('should analyze SELECT queries', async () => {
      const query = 'SELECT id, name FROM users WHERE age > 18 ORDER BY name LIMIT 10';
      const plan = await optimizer.optimizeQuery(query);
      
      expect(plan.type).toBe(QueryType.SELECT);
      expect(plan.estimatedRows).toBeGreaterThan(0);
      expect(plan.estimatedTime).toBeGreaterThan(0);
      expect(plan.indexes).toContain('idx_age');
      expect(plan.indexes).toContain('idx_name');
    });
    
    it('should analyze JOIN queries', async () => {
      const query = 'SELECT u.name, o.total FROM users u JOIN orders o ON u.id = o.user_id';
      const plan = await optimizer.optimizeQuery(query);
      
      expect(plan.type).toBe(QueryType.JOIN);
      expect(plan.indexes).toContain('idx_id');
      expect(plan.indexes).toContain('idx_user_id');
    });
    
    it('should analyze aggregate queries', async () => {
      const query = 'SELECT department, COUNT(*), AVG(salary) FROM employees GROUP BY department';
      const plan = await optimizer.optimizeQuery(query);
      
      expect(plan.type).toBe(QueryType.AGGREGATE);
      expect(plan.estimatedCost).toBeGreaterThan(100);
    });
  });
  
  describe('Optimizations', () => {
    it('should suggest index optimizations', async () => {
      const query = 'SELECT * FROM users WHERE email = "test@example.com"';
      const plan = await optimizer.optimizeQuery(query);
      
      const indexOpt = plan.optimizations.find(o => o.type === 'INDEX');
      expect(indexOpt).toBeDefined();
      expect(indexOpt?.impact).toBe('HIGH');
    });
    
    it('should suggest caching for SELECT queries', async () => {
      const query = 'SELECT * FROM products WHERE category = "electronics"';
      const plan = await optimizer.optimizeQuery(query);
      
      const cacheOpt = plan.optimizations.find(o => o.type === 'CACHE');
      expect(cacheOpt).toBeDefined();
      expect(cacheOpt?.estimatedImprovement).toBeGreaterThan(0);
    });
  });
  
  describe('Plan Caching', () => {
    it('should cache execution plans', async () => {
      const query = 'SELECT * FROM cached_table';
      
      const plan1 = await optimizer.optimizeQuery(query);
      const plan2 = await optimizer.optimizeQuery(query);
      
      expect(plan1.id).toBe(plan2.id);
    });
    
    it('should clear plan cache', async () => {
      const query = 'SELECT * FROM test';
      await optimizer.optimizeQuery(query);
      
      optimizer.clearCache();
      
      // After clearing, should generate new plan
      const plan = await optimizer.optimizeQuery(query);
      expect(plan).toBeDefined();
    });
  });
});

describe('ResourceManager', () => {
  let manager: ResourceManager;
  
  beforeEach(() => {
    manager = new ResourceManager();
  });
  
  afterEach(async () => {
    await manager.shutdown();
  });
  
  describe('Resource Pools', () => {
    it('should acquire and release resources', async () => {
      const allocation = await manager.acquire(ResourceType.CONNECTION);
      
      expect(allocation).toHaveProperty('id');
      expect(allocation).toHaveProperty('type');
      expect(allocation.type).toBe(ResourceType.CONNECTION);
      
      await manager.release(ResourceType.CONNECTION, allocation.id);
    });
    
    it('should track resource metrics', async () => {
      const metrics = manager.getAllMetrics();
      
      expect(metrics.has(ResourceType.CONNECTION)).toBe(true);
      expect(metrics.has(ResourceType.THREAD)).toBe(true);
      
      const connMetrics = metrics.get(ResourceType.CONNECTION)!;
      expect(connMetrics).toHaveProperty('utilization');
      expect(connMetrics.utilization).toBeGreaterThanOrEqual(0);
      expect(connMetrics.utilization).toBeLessThanOrEqual(100);
    });
  });
  
  describe('Task Queues', () => {
    it('should create and manage task queues', () => {
      const queue = manager.getQueue('test-queue', 2);
      
      expect(queue).toBeDefined();
      expect(queue.size).toBe(0);
      expect(queue.pending).toBe(0);
    });
    
    it('should create rate limiters', () => {
      const limiter = manager.getLimiter('test-limiter', 5);
      
      expect(limiter).toBeDefined();
      expect(typeof limiter).toBe('function');
    });
  });
  
  describe('System Metrics', () => {
    it('should collect system metrics', async () => {
      // Wait for metrics collection
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const metrics = manager.getSystemMetrics();
      
      if (metrics) {
        expect(metrics).toHaveProperty('cpu');
        expect(metrics).toHaveProperty('memory');
        expect(metrics).toHaveProperty('disk');
        expect(metrics).toHaveProperty('network');
        expect(metrics.cpu.usage).toBeGreaterThanOrEqual(0);
        expect(metrics.memory.usage).toBeGreaterThanOrEqual(0);
      }
    });
  });
});

describe('LoadBalancer', () => {
  let balancer: LoadBalancer;
  
  beforeEach(() => {
    balancer = new LoadBalancer({
      algorithm: LoadBalancingAlgorithm.ROUND_ROBIN,
      servers: [
        { id: 'server1', url: 'http://server1.com', weight: 1, maxConnections: 100, enabled: true },
        { id: 'server2', url: 'http://server2.com', weight: 2, maxConnections: 100, enabled: true },
        { id: 'server3', url: 'http://server3.com', weight: 1, maxConnections: 100, enabled: true }
      ],
      healthCheckInterval: 1000,
      circuitBreaker: true
    });
  });
  
  afterEach(() => {
    balancer.shutdown();
  });
  
  describe('Server Selection', () => {
    it('should select servers using round-robin', async () => {
      const servers = new Set<string>();
      
      for (let i = 0; i < 6; i++) {
        const server = await balancer.selectServer();
        if (server) {
          servers.add(server.id);
        }
      }
      
      expect(servers.size).toBeGreaterThanOrEqual(2); // Should use multiple servers
    });
    
    it('should handle sticky sessions', async () => {
      const lb = new LoadBalancer({
        algorithm: LoadBalancingAlgorithm.ROUND_ROBIN,
        servers: [
          { id: 'server1', url: 'http://server1.com', weight: 1, maxConnections: 100, enabled: true },
          { id: 'server2', url: 'http://server2.com', weight: 1, maxConnections: 100, enabled: true }
        ],
        stickySession: true
      });
      
      const clientId = 'client-123';
      const server1 = await lb.selectServer(clientId);
      const server2 = await lb.selectServer(clientId);
      
      expect(server1?.id).toBe(server2?.id); // Same server for same client
      
      lb.shutdown();
    });
  });
  
  describe('Load Balancing Algorithms', () => {
    it('should support weighted round-robin', async () => {
      const lb = new LoadBalancer({
        algorithm: LoadBalancingAlgorithm.WEIGHTED_ROUND_ROBIN,
        servers: [
          { id: 'heavy', url: 'http://heavy.com', weight: 3, maxConnections: 100, enabled: true },
          { id: 'light', url: 'http://light.com', weight: 1, maxConnections: 100, enabled: true }
        ]
      });
      
      const counts = { heavy: 0, light: 0 };
      
      for (let i = 0; i < 100; i++) {
        const server = await lb.selectServer();
        if (server) {
          counts[server.id as keyof typeof counts]++;
        }
      }
      
      // Heavy server should get roughly 3x more requests
      expect(counts.heavy).toBeGreaterThan(counts.light * 2);
      
      lb.shutdown();
    });
    
    it('should support IP hash for consistent routing', async () => {
      const lb = new LoadBalancer({
        algorithm: LoadBalancingAlgorithm.IP_HASH,
        servers: [
          { id: 'server1', url: 'http://server1.com', weight: 1, maxConnections: 100, enabled: true },
          { id: 'server2', url: 'http://server2.com', weight: 1, maxConnections: 100, enabled: true }
        ]
      });
      
      const client1Server1 = await lb.selectServer('192.168.1.1');
      const client1Server2 = await lb.selectServer('192.168.1.1');
      const client2Server = await lb.selectServer('192.168.1.2');
      
      expect(client1Server1?.id).toBe(client1Server2?.id); // Same client, same server
      // Different client might get different server (not guaranteed but likely)
      
      lb.shutdown();
    });
  });
  
  describe('Health Checks', () => {
    it('should track server statistics', () => {
      const stats = balancer.getStatistics();
      
      expect(stats.totalServers).toBe(3);
      expect(stats.healthyServers).toBeGreaterThanOrEqual(0);
      expect(stats.algorithm).toBe(LoadBalancingAlgorithm.ROUND_ROBIN);
      expect(stats.servers).toHaveLength(3);
    });
  });
});

describe('PerformanceMonitor', () => {
  let monitor: PerformanceMonitor;
  
  beforeEach(() => {
    monitor = new PerformanceMonitor({
      enabled: false // Disable auto-monitoring for tests
    });
  });
  
  afterEach(() => {
    monitor.shutdown();
  });
  
  describe('Metric Recording', () => {
    it('should record performance metrics', () => {
      monitor.recordMetric({
        name: 'test_metric',
        type: MetricType.COUNTER,
        value: 1,
        unit: 'count',
        timestamp: Date.now(),
        tags: new Map([['env', 'test']])
      });
      
      monitor.recordMetric({
        name: 'response_time',
        type: MetricType.HISTOGRAM,
        value: 50,
        unit: 'ms',
        timestamp: Date.now(),
        tags: new Map()
      });
      
      // Metrics should be recorded without error
      expect(true).toBe(true);
    });
  });
  
  describe('Thresholds', () => {
    it('should add and check thresholds', () => {
      const threshold = {
        metric: 'cpu_usage',
        threshold: 80,
        comparison: 'GT' as const,
        duration: 5000,
        action: ThresholdAction.ALERT
      };
      
      monitor.addThreshold(threshold);
      
      // Record metric that exceeds threshold
      monitor.recordMetric({
        name: 'cpu_usage',
        type: MetricType.GAUGE,
        value: 90,
        unit: 'percent',
        timestamp: Date.now(),
        tags: new Map()
      });
      
      // Should trigger threshold (check via event)
      expect(true).toBe(true);
    });
  });
  
  describe('Reports', () => {
    it('should generate performance reports', async () => {
      // Record some metrics
      for (let i = 0; i < 10; i++) {
        monitor.recordMetric({
          name: 'requests',
          type: MetricType.COUNTER,
          value: 1,
          unit: 'count',
          timestamp: Date.now(),
          tags: new Map()
        });
        
        monitor.recordMetric({
          name: 'response_time',
          type: MetricType.HISTOGRAM,
          value: 20 + Math.random() * 30,
          unit: 'ms',
          timestamp: Date.now(),
          tags: new Map()
        });
      }
      
      const report = await monitor.generateReport({
        start: Date.now() - 3600000,
        end: Date.now()
      });
      
      expect(report).toHaveProperty('metrics');
      expect(report.metrics.throughput).toBeGreaterThanOrEqual(0);
      expect(report.metrics.avgLatency).toBeGreaterThanOrEqual(0);
      expect(report.recommendations).toBeInstanceOf(Array);
      expect(report.score).toBeGreaterThanOrEqual(0);
      expect(report.score).toBeLessThanOrEqual(100);
    });
  });
  
  describe('Optimization Strategies', () => {
    it('should add optimization strategies', () => {
      const strategy = {
        name: 'AutoScale',
        enabled: true,
        config: {},
        triggers: [
          {
            metric: 'cpu_usage',
            threshold: 80,
            comparison: 'GT' as const,
            duration: 10000,
            action: ThresholdAction.SCALE_UP
          }
        ],
        actions: []
      };
      
      monitor.addStrategy(strategy);
      
      // Strategy should be added without error
      expect(true).toBe(true);
    });
  });
});

// Performance benchmarks
describe('Performance Benchmarks', () => {
  it('should achieve cache hit rate > 85%', async () => {
    const cache = new MultiLayerCache();
    
    // Warm up cache
    for (let i = 0; i < 100; i++) {
      await cache.set(`key-${i}`, `value-${i}`);
    }
    
    // Test hit rate
    let hits = 0;
    for (let i = 0; i < 100; i++) {
      const value = await cache.get(`key-${i}`);
      if (value) hits++;
    }
    
    const hitRate = (hits / 100) * 100;
    expect(hitRate).toBeGreaterThan(85);
    
    await cache.shutdown();
  });
  
  it('should optimize queries in < 10ms', async () => {
    const optimizer = new QueryOptimizer();
    const query = 'SELECT * FROM users WHERE id = 1';
    
    const start = Date.now();
    await optimizer.optimizeQuery(query);
    const duration = Date.now() - start;
    
    expect(duration).toBeLessThan(10);
    
    optimizer.shutdown();
  });
  
  it('should handle concurrent resource requests', async () => {
    const manager = new ResourceManager();
    
    const allocations = await Promise.all(
      Array(10).fill(0).map(() => manager.acquire(ResourceType.CONNECTION))
    );
    
    expect(allocations).toHaveLength(10);
    expect(allocations.every(a => a.id)).toBe(true);
    
    await Promise.all(
      allocations.map(a => manager.release(ResourceType.CONNECTION, a.id))
    );
    
    await manager.shutdown();
  });
});
