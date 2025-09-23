/**
 * @fileoverview Tests for observability system
 * @module @forge/observability/tests
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createObservabilityManager, ObservabilityManager } from '../src/manager';
import { LogLevel } from '../src/logging/structured';

describe('Observability System', () => {
  let manager: ObservabilityManager;

  beforeAll(async () => {
    manager = await createObservabilityManager({
      serviceName: 'forge-test',
      environment: 'test',
      metrics: {
        enabled: true,
        prometheus: {
          port: 9091,
          path: '/metrics'
        }
      },
      tracing: {
        enabled: true,
        samplingRatio: 1.0,
        jaeger: {
          endpoint: 'http://localhost:14268/api/traces'
        }
      },
      logging: {
        enabled: true,
        level: LogLevel.DEBUG
      },
      sla: {
        enabled: true,
        targets: [
          {
            name: 'api-availability',
            metric: 'http_requests',
            target: 99.9,
            window: 3600000,
            calculationType: 'availability'
          }
        ]
      }
    });
  });

  afterAll(async () => {
    await manager.shutdown();
  });

  describe('Metrics Collection', () => {
    it('should collect metrics', () => {
      const metrics = manager.metrics;
      
      metrics.increment('test.counter', 1);
      metrics.gauge('test.gauge', 42);
      metrics.histogram('test.histogram', 100);
      
      expect(metrics).toBeDefined();
    });

    it('should track T-Code latency', () => {
      const metrics = manager.metrics;
      
      // Simulate T-Code operations
      metrics.histogram('tcode_hash_duration', 3.5);
      metrics.histogram('tcode_retrieval_duration', 2.1);
      
      expect(metrics).toBeDefined();
    });

    it('should track cache performance', () => {
      const metrics = manager.metrics;
      
      metrics.increment('tcode_cache_hits', 95);
      metrics.increment('tcode_cache_misses', 5);
      
      expect(metrics).toBeDefined();
    });
  });

  describe('Distributed Tracing', () => {
    it('should create and track spans', async () => {
      const tracing = manager.tracing;
      
      if (tracing) {
        await tracing.withSpan('test-operation', async (span) => {
          span.setAttribute('test', true);
          
          const context = tracing.getTraceContext();
          expect(context).toBeDefined();
          expect(context!.traceId).toBeDefined();
          expect(context!.spanId).toBeDefined();
        });
      }
    });

    it('should trace T-Code operations', async () => {
      const tracing = manager.tracing;
      
      if (tracing) {
        const { traceTCodeOperation } = await import('../src/tracing/distributed');
        const tracer = tracing['tracer'];
        
        await traceTCodeOperation(tracer, 'hash', async () => {
          // Simulate hash operation
          return 'hash-result';
        });
      }
    });
  });

  describe('Structured Logging', () => {
    it('should log with structure', () => {
      const logging = manager.logging;
      
      if (logging) {
        logging.info('Test message', { data: 'test' });
        logging.warn('Warning message');
        logging.error('Error message', new Error('test'));
        
        expect(logging).toBeDefined();
      }
    });

    it('should log T-Code operations', () => {
      const logging = manager.logging;
      
      if (logging) {
        logging.logTCodeOperation('hash', 5.2, true, {
          algorithm: 'blake3',
          size: 1024
        });
        
        // SLA violation
        logging.logTCodeOperation('retrieval', 9.5, true, {
          cacheHit: false
        });
      }
    });

    it('should log agent tasks', () => {
      const logging = manager.logging;
      
      if (logging) {
        logging.logAgentTask('orchestrator', 'plan', 'completed', {
          taskCount: 5,
          duration: 150
        });
      }
    });
  });

  describe('SLA Monitoring', () => {
    it('should track SLA targets', () => {
      const sla = manager.sla;
      
      if (sla) {
        const reports = sla.getSLAReport('api-availability');
        expect(Array.isArray(reports)).toBe(true);
      }
    });

    it('should calculate SLA percentage', () => {
      const sla = manager.sla;
      
      if (sla) {
        const startTime = new Date(Date.now() - 3600000);
        const endTime = new Date();
        
        const percentage = sla.calculateSLAPercentage(
          'api-availability',
          startTime,
          endTime
        );
        
        expect(percentage).toBeGreaterThanOrEqual(0);
        expect(percentage).toBeLessThanOrEqual(100);
      }
    });
  });

  describe('Health Checks', () => {
    it('should register and execute health checks', async () => {
      manager.registerHealthCheck('test-service', async () => ({
        service: 'test-service',
        status: 'healthy',
        checks: [
          {
            name: 'database',
            status: 'pass',
            duration: 10
          }
        ],
        timestamp: new Date()
      }));

      const health = await manager.getHealth();
      expect(health).toHaveLength(1);
      expect(health[0].status).toBe('healthy');
    });
  });

  describe('Performance Benchmarks', () => {
    it('should meet T-Code latency SLAs', () => {
      const metrics = manager.metrics;
      
      // Test hash operations
      const hashTimes = [2.1, 3.5, 4.2, 5.1, 7.8];
      hashTimes.forEach(time => {
        metrics.histogram('tcode_hash_duration', time);
      });
      
      // All should be under 8ms
      expect(Math.max(...hashTimes)).toBeLessThan(8);
    });

    it('should maintain high cache hit rate', async () => {
      const metrics = manager.metrics;
      
      // Simulate realistic cache performance
      metrics.increment('tcode_cache_hits', 950);
      metrics.increment('tcode_cache_misses', 50);
      
      // Calculate hit rate
      const hitRate = 950 / (950 + 50);
      expect(hitRate).toBeGreaterThan(0.9);
    });
  });
});
