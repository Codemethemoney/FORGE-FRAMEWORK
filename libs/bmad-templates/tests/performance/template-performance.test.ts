/**
 * @fileoverview Performance tests for B-Mad Templates
 * @module @forge/bmad-templates/tests/performance
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { performance } from 'perf_hooks';
import { TemplateFactory } from '../../src/core/template-factory';
import { TemplateEngine } from '../../src/engine/template-engine';
import { TemplateDefinition } from '../../src/types';

describe('Template Performance Tests', () => {
  let factory: TemplateFactory;
  let engine: TemplateEngine;
  let testTemplates: TemplateDefinition[];

  beforeAll(async () => {
    factory = new TemplateFactory({
      maxInstances: 10000,
      cacheEnabled: true,
      validationStrict: false // Disable validation for performance tests
    });

    engine = new TemplateEngine({
      cacheEnabled: true,
      maxCacheSize: 1000
    });

    // Create test templates
    testTemplates = Array.from({ length: 100 }, (_, i) => ({
      id: `perf-template-${i}`,
      name: `Performance Template ${i}`,
      category: 'performance',
      version: '1.0.0',
      parameters: {
        input: { type: 'string', required: true },
        count: { type: 'number', default: 10 }
      },
      transform: async (context) => {
        // Simulate some processing
        const result = [];
        for (let j = 0; j < context.parameters.count; j++) {
          result.push(`${context.parameters.input}-${j}`);
        }
        return { result };
      }
    }));

    // Register all test templates
    for (const template of testTemplates) {
      await factory.registerTemplate(template);
    }
  });

  afterAll(async () => {
    await factory.shutdown();
  });

  describe('Template Registration Performance', () => {
    it('should register 1000 templates within acceptable time', async () => {
      const templates = Array.from({ length: 1000 }, (_, i) => ({
        id: `reg-perf-${i}`,
        name: `Registration Performance ${i}`,
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => ({ id: i })
      }));

      const startTime = performance.now();
      
      for (const template of templates) {
        await factory.registerTemplate(template);
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
      console.log(`Registered 1000 templates in ${duration.toFixed(2)}ms`);
    });

    it('should handle concurrent template registration', async () => {
      const templates = Array.from({ length: 100 }, (_, i) => ({
        id: `concurrent-reg-${i}`,
        name: `Concurrent Registration ${i}`,
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => ({ id: i })
      }));

      const startTime = performance.now();
      
      await Promise.all(
        templates.map(template => factory.registerTemplate(template))
      );
      
      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(1000); // Should complete within 1 second
      console.log(`Concurrent registration of 100 templates in ${duration.toFixed(2)}ms`);
    });
  });

  describe('Template Instantiation Performance', () => {
    it('should create 1000 instances rapidly', async () => {
      const startTime = performance.now();
      const instances = [];

      for (let i = 0; i < 1000; i++) {
        const instance = await factory.createInstance('perf-template-0', {
          input: `test-${i}`,
          count: 5
        });
        instances.push(instance);
      }

      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(instances).toHaveLength(1000);
      expect(duration).toBeLessThan(3000); // Should complete within 3 seconds
      console.log(`Created 1000 instances in ${duration.toFixed(2)}ms`);
    });

    it('should handle concurrent instance creation', async () => {
      const startTime = performance.now();

      const promises = Array.from({ length: 500 }, (_, i) => 
        factory.createInstance(`perf-template-${i % 100}`, {
          input: `concurrent-${i}`,
          count: 10
        })
      );

      const instances = await Promise.all(promises);

      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(instances).toHaveLength(500);
      expect(duration).toBeLessThan(2000); // Should complete within 2 seconds
      console.log(`Concurrent creation of 500 instances in ${duration.toFixed(2)}ms`);
    });

    it('should benefit from caching', async () => {
      // First run without cache
      const firstRunStart = performance.now();
      
      for (let i = 0; i < 100; i++) {
        await factory.createInstance('perf-template-1', {
          input: 'cache-test',
          count: 20
        });
      }
      
      const firstRunEnd = performance.now();
      const firstRunDuration = firstRunEnd - firstRunStart;

      // Clear instances to reset
      factory['instances'].clear();

      // Second run with cache warm
      const secondRunStart = performance.now();
      
      for (let i = 0; i < 100; i++) {
        await factory.createInstance('perf-template-1', {
          input: 'cache-test',
          count: 20
        });
      }
      
      const secondRunEnd = performance.now();
      const secondRunDuration = secondRunEnd - secondRunStart;

      // Second run should be faster due to caching
      expect(secondRunDuration).toBeLessThanOrEqual(firstRunDuration);
      console.log(`First run: ${firstRunDuration.toFixed(2)}ms, Second run: ${secondRunDuration.toFixed(2)}ms`);
    });
  });

  describe('Template Processing Performance', () => {
    it('should process complex templates efficiently', async () => {
      const complexTemplate: TemplateDefinition = {
        id: 'complex-template',
        name: 'Complex Template',
        category: 'performance',
        version: '1.0.0',
        parameters: {
          iterations: { type: 'number', required: true }
        },
        preProcessors: [
          async (context) => {
            context.startTime = Date.now();
          },
          async (context) => {
            context.initialized = true;
          }
        ],
        transform: async (context) => {
          const results = [];
          for (let i = 0; i < context.parameters.iterations; i++) {
            results.push({
              index: i,
              value: Math.random(),
              timestamp: Date.now()
            });
          }
          return { results, count: results.length };
        },
        postProcessors: [
          async (result, context) => {
            result.duration = Date.now() - context.startTime;
            return result;
          },
          async (result) => {
            result.average = result.results.reduce((sum, r) => sum + r.value, 0) / result.count;
            return result;
          }
        ]
      };

      await factory.registerTemplate(complexTemplate);

      const startTime = performance.now();
      
      const instance = await factory.createInstance('complex-template', {
        iterations: 10000
      });
      
      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(instance.result.count).toBe(10000);
      expect(duration).toBeLessThan(1000); // Should complete within 1 second
      console.log(`Processed complex template with 10000 iterations in ${duration.toFixed(2)}ms`);
    });

    it('should handle template composition efficiently', async () => {
      const compositionSteps = Array.from({ length: 10 }, (_, i) => ({
        templateId: `perf-template-${i}`,
        parameters: {
          input: `step-${i}`,
          count: 5
        }
      }));

      const startTime = performance.now();
      
      const results = [];
      for (const step of compositionSteps) {
        const instance = await factory.createInstance(step.templateId, step.parameters);
        results.push(instance);
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(results).toHaveLength(10);
      expect(duration).toBeLessThan(500); // Should complete within 500ms
      console.log(`Composed 10 templates in ${duration.toFixed(2)}ms`);
    });
  });

  describe('Template Search and Retrieval Performance', () => {
    it('should search templates quickly', async () => {
      // Register many templates for search
      for (let i = 0; i < 1000; i++) {
        await factory.registerTemplate({
          id: `search-template-${i}`,
          name: `Search Template ${i}`,
          category: i % 2 === 0 ? 'even' : 'odd',
          version: '1.0.0',
          tags: [`tag-${i % 10}`, `group-${i % 5}`],
          parameters: {},
          transform: async () => ({ id: i })
        });
      }

      const startTime = performance.now();
      
      // Perform various searches
      const evenTemplates = factory.listTemplates({ category: 'even' });
      const taggedTemplates = factory.listTemplates({ tags: ['tag-5'] });
      const searchResults = factory.listTemplates({ search: 'Template 50' });
      
      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(evenTemplates.length).toBeGreaterThan(0);
      expect(taggedTemplates.length).toBeGreaterThan(0);
      expect(searchResults.length).toBeGreaterThan(0);
      expect(duration).toBeLessThan(100); // Should complete within 100ms
      console.log(`Searched templates in ${duration.toFixed(2)}ms`);
    });

    it('should retrieve templates by ID quickly', async () => {
      const retrievals = 10000;
      const startTime = performance.now();
      
      for (let i = 0; i < retrievals; i++) {
        const templateId = `perf-template-${i % 100}`;
        await factory.getTemplate(templateId);
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(1000); // Should complete within 1 second
      const averageTime = duration / retrievals;
      console.log(`Retrieved ${retrievals} templates in ${duration.toFixed(2)}ms (avg: ${averageTime.toFixed(4)}ms)`);
    });
  });

  describe('Memory Management Performance', () => {
    it('should handle memory efficiently with many templates', async () => {
      const initialMemory = process.memoryUsage().heapUsed;

      // Create many large templates
      for (let i = 0; i < 100; i++) {
        await factory.registerTemplate({
          id: `memory-template-${i}`,
          name: `Memory Template ${i}`,
          category: 'memory',
          version: '1.0.0',
          parameters: {},
          transform: async () => ({
            // Large object
            data: Array(1000).fill(null).map((_, j) => ({
              id: j,
              value: Math.random().toString(36).repeat(10),
              nested: {
                deep: {
                  value: Math.random()
                }
              }
            }))
          })
        });
      }

      const afterTemplatesMemory = process.memoryUsage().heapUsed;
      const templateMemoryUsage = (afterTemplatesMemory - initialMemory) / 1024 / 1024;

      // Create instances
      const instances = [];
      for (let i = 0; i < 50; i++) {
        const instance = await factory.createInstance(`memory-template-${i}`, {});
        instances.push(instance);
      }

      const afterInstancesMemory = process.memoryUsage().heapUsed;
      const instanceMemoryUsage = (afterInstancesMemory - afterTemplatesMemory) / 1024 / 1024;

      console.log(`Template memory usage: ${templateMemoryUsage.toFixed(2)}MB`);
      console.log(`Instance memory usage: ${instanceMemoryUsage.toFixed(2)}MB`);

      // Memory usage should be reasonable
      expect(templateMemoryUsage).toBeLessThan(100); // Less than 100MB for templates
      expect(instanceMemoryUsage).toBeLessThan(200); // Less than 200MB for instances
    });

    it('should clean up old instances efficiently', async () => {
      // Fill up instance cache
      for (let i = 0; i < 1000; i++) {
        await factory.createInstance('perf-template-0', {
          input: `cleanup-${i}`,
          count: 1
        });
      }

      const beforeCleanup = factory['instances'].size;
      const startTime = performance.now();
      
      // Trigger cleanup (this happens automatically when max is reached)
      factory['cleanupOldInstances']();
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      const afterCleanup = factory['instances'].size;

      expect(afterCleanup).toBeLessThan(beforeCleanup);
      expect(duration).toBeLessThan(50); // Cleanup should be fast
      console.log(`Cleaned up ${beforeCleanup - afterCleanup} instances in ${duration.toFixed(2)}ms`);
    });
  });

  describe('Concurrent Operations Performance', () => {
    it('should handle mixed concurrent operations', async () => {
      const operations = [];
      const operationCount = 1000;
      const startTime = performance.now();

      // Mix of different operations
      for (let i = 0; i < operationCount; i++) {
        const operation = i % 4;
        
        switch (operation) {
          case 0: // Register
            operations.push(
              factory.registerTemplate({
                id: `concurrent-op-${i}`,
                name: `Concurrent Op ${i}`,
                category: 'concurrent',
                version: '1.0.0',
                parameters: {},
                transform: async () => ({ op: i })
              })
            );
            break;
          case 1: // Create instance
            operations.push(
              factory.createInstance(`perf-template-${i % 100}`, {
                input: `op-${i}`,
                count: 1
              })
            );
            break;
          case 2: // Get template
            operations.push(
              factory.getTemplate(`perf-template-${i % 100}`)
            );
            break;
          case 3: // List templates
            operations.push(
              Promise.resolve(factory.listTemplates({ category: 'performance' }))
            );
            break;
        }
      }

      await Promise.all(operations);
      
      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
      console.log(`Completed ${operationCount} mixed concurrent operations in ${duration.toFixed(2)}ms`);
    });
  });

  describe('Template Engine Pipeline Performance', () => {
    it('should process pipeline efficiently', async () => {
      const pipeline = engine.createPipeline();
      
      // Add 20 pipeline steps
      for (let i = 0; i < 20; i++) {
        pipeline.add(`step-${i}`, async (data) => ({
          ...data,
          [`step${i}`]: i * 2,
          [`processed${i}`]: true
        }));
      }

      const startTime = performance.now();
      
      // Execute pipeline 100 times
      const results = [];
      for (let i = 0; i < 100; i++) {
        const result = await pipeline.execute({ initial: i });
        results.push(result);
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(results).toHaveLength(100);
      expect(duration).toBeLessThan(1000); // Should complete within 1 second
      console.log(`Executed 100 pipelines with 20 steps each in ${duration.toFixed(2)}ms`);
    });
  });

  describe('Stress Testing', () => {
    it('should handle extreme load', async () => {
      const stressTemplate: TemplateDefinition = {
        id: 'stress-template',
        name: 'Stress Template',
        category: 'stress',
        version: '1.0.0',
        parameters: {
          size: { type: 'number', required: true }
        },
        transform: async (context) => {
          // Simulate heavy computation
          const data = [];
          for (let i = 0; i < context.parameters.size; i++) {
            data.push({
              id: i,
              value: Math.sqrt(i) * Math.random(),
              nested: Array(10).fill(null).map(() => Math.random())
            });
          }
          return {
            data,
            stats: {
              count: data.length,
              sum: data.reduce((s, d) => s + d.value, 0)
            }
          };
        }
      };

      await factory.registerTemplate(stressTemplate);

      const startTime = performance.now();
      
      // Create multiple heavy instances concurrently
      const promises = Array(50).fill(null).map((_, i) => 
        factory.createInstance('stress-template', {
          size: 1000
        })
      );
      
      const instances = await Promise.all(promises);
      
      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(instances).toHaveLength(50);
      instances.forEach(instance => {
        expect(instance.result.stats.count).toBe(1000);
      });
      
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
      console.log(`Stress test with 50 heavy instances completed in ${duration.toFixed(2)}ms`);
    });
  });

  describe('Performance Metrics', () => {
    it('should collect and report performance metrics', async () => {
      const metrics = {
        registrations: [],
        instantiations: [],
        retrievals: []
      };

      // Measure registration performance
      for (let i = 0; i < 100; i++) {
        const start = performance.now();
        await factory.registerTemplate({
          id: `metric-template-${i}`,
          name: `Metric Template ${i}`,
          category: 'metrics',
          version: '1.0.0',
          parameters: {},
          transform: async () => ({ id: i })
        });
        metrics.registrations.push(performance.now() - start);
      }

      // Measure instantiation performance
      for (let i = 0; i < 100; i++) {
        const start = performance.now();
        await factory.createInstance(`metric-template-${i}`, {});
        metrics.instantiations.push(performance.now() - start);
      }

      // Measure retrieval performance
      for (let i = 0; i < 100; i++) {
        const start = performance.now();
        await factory.getTemplate(`metric-template-${i}`);
        metrics.retrievals.push(performance.now() - start);
      }

      // Calculate statistics
      const calculateStats = (data: number[]) => {
        const sorted = [...data].sort((a, b) => a - b);
        return {
          min: sorted[0],
          max: sorted[sorted.length - 1],
          avg: data.reduce((a, b) => a + b, 0) / data.length,
          median: sorted[Math.floor(sorted.length / 2)],
          p95: sorted[Math.floor(sorted.length * 0.95)],
          p99: sorted[Math.floor(sorted.length * 0.99)]
        };
      };

      const stats = {
        registration: calculateStats(metrics.registrations),
        instantiation: calculateStats(metrics.instantiations),
        retrieval: calculateStats(metrics.retrievals)
      };

      console.log('Performance Statistics:');
      console.log('Registration:', stats.registration);
      console.log('Instantiation:', stats.instantiation);
      console.log('Retrieval:', stats.retrieval);

      // Assert reasonable performance
      expect(stats.registration.avg).toBeLessThan(10);
      expect(stats.instantiation.avg).toBeLessThan(10);
      expect(stats.retrieval.avg).toBeLessThan(1);
    });
  });
});
