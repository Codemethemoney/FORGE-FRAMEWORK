/**
 * @fileoverview Performance tests for Agent Communication System
 * @module @forge/agent-communication/__tests__
 */

import {
  createMessageBus,
  createHighPerformanceBus,
  MessageBus,
  PubSubPattern,
  RequestResponsePattern,
  AgentType,
  MessageType,
  Priority
} from '../../index';

describe('Agent Communication - Performance', () => {
  let bus: MessageBus;

  beforeEach(async () => {
    bus = createHighPerformanceBus();
    await bus.start();
  });

  afterEach(async () => {
    if (bus) {
      await bus.stop();
    }
  });

  describe('Throughput Tests', () => {
    it('should achieve 10,000+ messages/second', async () => {
      const messageCount = 10000;
      const pubSub = new PubSubPattern(bus);
      let received = 0;

      // Subscribe
      pubSub.subscribe('perf-test', AgentType.DEVELOPER, async () => {
        received++;
      });

      const startTime = Date.now();

      // Send messages
      const promises = [];
      for (let i = 0; i < messageCount; i++) {
        promises.push(
          pubSub.publish(
            'perf-test',
            AgentType.ORCHESTRATOR,
            { index: i, data: 'x'.repeat(100) }
          )
        );
      }

      await Promise.all(promises);

      // Wait for processing
      const maxWait = 5000; // 5 seconds max
      const waitStart = Date.now();
      while (received < messageCount * 0.95 && Date.now() - waitStart < maxWait) {
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      const duration = Date.now() - startTime;
      const throughput = messageCount / (duration / 1000);

      console.log(`Throughput: ${throughput.toFixed(2)} msg/s`);
      console.log(`Messages received: ${received}/${messageCount}`);

      expect(throughput).toBeGreaterThan(10000);
      expect(received).toBeGreaterThan(messageCount * 0.95); // Allow 5% loss
    });

    it('should handle concurrent publishers', async () => {
      const publishersCount = 10;
      const messagesPerPublisher = 1000;
      const pubSub = new PubSubPattern(bus);
      let totalReceived = 0;

      // Subscribe
      pubSub.subscribe('concurrent-test', AgentType.DEVELOPER, async () => {
        totalReceived++;
      });

      const startTime = Date.now();

      // Multiple concurrent publishers
      const publisherPromises = [];
      for (let p = 0; p < publishersCount; p++) {
        publisherPromises.push(
          (async () => {
            for (let i = 0; i < messagesPerPublisher; i++) {
              await pubSub.publish(
                'concurrent-test',
                AgentType.ORCHESTRATOR,
                { publisher: p, index: i }
              );
            }
          })()
        );
      }

      await Promise.all(publisherPromises);

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 1000));

      const duration = Date.now() - startTime;
      const totalMessages = publishersCount * messagesPerPublisher;
      const throughput = totalMessages / (duration / 1000);

      console.log(`Concurrent throughput: ${throughput.toFixed(2)} msg/s`);
      console.log(`Total received: ${totalReceived}/${totalMessages}`);

      expect(throughput).toBeGreaterThan(5000);
      expect(totalReceived).toBeGreaterThan(totalMessages * 0.9);
    });
  });

  describe('Latency Tests', () => {
    it('should maintain < 5ms latency for local messages', async () => {
      const reqRes = new RequestResponsePattern(bus);
      const latencies: number[] = [];

      // Setup handler
      reqRes.onRequest(AgentType.DEVELOPER, async (request) => {
        return { echo: request };
      });

      // Measure latency for multiple requests
      for (let i = 0; i < 100; i++) {
        const startTime = Date.now();
        
        await reqRes.request(
          AgentType.ORCHESTRATOR,
          AgentType.DEVELOPER,
          { test: i },
          { timeout: 1000 }
        );
        
        const latency = Date.now() - startTime;
        latencies.push(latency);
      }

      // Calculate percentiles
      latencies.sort((a, b) => a - b);
      const p50 = latencies[Math.floor(latencies.length * 0.5)]!;
      const p95 = latencies[Math.floor(latencies.length * 0.95)]!;
      const p99 = latencies[Math.floor(latencies.length * 0.99)]!;

      console.log(`Latency P50: ${p50}ms`);
      console.log(`Latency P95: ${p95}ms`);
      console.log(`Latency P99: ${p99}ms`);

      expect(p50).toBeLessThan(5);
      expect(p95).toBeLessThan(10);
      expect(p99).toBeLessThan(20);
    });

    it('should handle priority correctly under load', async () => {
      const results: { priority: Priority; latency: number }[] = [];
      const messageCount = 1000;

      // Send mixed priority messages
      const promises = [];
      for (let i = 0; i < messageCount; i++) {
        const priority = i % 5; // Distribute across all priorities
        const startTime = Date.now();
        
        promises.push(
          bus.send({
            from: AgentType.ORCHESTRATOR,
            to: AgentType.DEVELOPER,
            type: MessageType.EVENT,
            priority: priority as Priority,
            payload: { index: i }
          }).then(() => {
            results.push({
              priority: priority as Priority,
              latency: Date.now() - startTime
            });
          })
        );
      }

      await Promise.all(promises);

      // Group by priority
      const priorityGroups = results.reduce((acc, r) => {
        if (!acc[r.priority]) acc[r.priority] = [];
        acc[r.priority]!.push(r.latency);
        return acc;
      }, {} as Record<Priority, number[]>);

      // Calculate average latency per priority
      const avgLatencies = Object.entries(priorityGroups).map(([priority, latencies]) => ({
        priority: Number(priority),
        avgLatency: latencies.reduce((sum, l) => sum + l, 0) / latencies.length
      }));

      avgLatencies.sort((a, b) => a.priority - b.priority);

      console.log('Average latency by priority:');
      avgLatencies.forEach(({ priority, avgLatency }) => {
        console.log(`  Priority ${priority}: ${avgLatency.toFixed(2)}ms`);
      });

      // Critical should have lower latency than Idle
      const criticalAvg = avgLatencies.find(a => a.priority === Priority.CRITICAL)?.avgLatency ?? 0;
      const idleAvg = avgLatencies.find(a => a.priority === Priority.IDLE)?.avgLatency ?? 0;

      expect(criticalAvg).toBeLessThan(idleAvg);
    });
  });

  describe('Memory Tests', () => {
    it('should handle large message payloads', async () => {
      const pubSub = new PubSubPattern(bus);
      const largePaylod = 'x'.repeat(1024 * 1024); // 1MB payload
      let received = false;

      pubSub.subscribe('large-message', AgentType.DEVELOPER, async (msg) => {
        expect(msg.payload.data.length).toBe(1024 * 1024);
        received = true;
      });

      const memBefore = process.memoryUsage();

      await pubSub.publish(
        'large-message',
        AgentType.ORCHESTRATOR,
        { data: largePaylod }
      );

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 100));

      const memAfter = process.memoryUsage();
      const memIncrease = (memAfter.heapUsed - memBefore.heapUsed) / (1024 * 1024);

      console.log(`Memory increase: ${memIncrease.toFixed(2)} MB`);

      expect(received).toBe(true);
      expect(memIncrease).toBeLessThan(10); // Should not balloon memory
    });

    it('should not leak memory under sustained load', async () => {
      const pubSub = new PubSubPattern(bus);
      const iterations = 5;
      const messagesPerIteration = 1000;
      const memoryUsage: number[] = [];

      pubSub.subscribe('memory-test', AgentType.DEVELOPER, async () => {
        // Simple handler
      });

      for (let iter = 0; iter < iterations; iter++) {
        // Send batch of messages
        const promises = [];
        for (let i = 0; i < messagesPerIteration; i++) {
          promises.push(
            pubSub.publish(
              'memory-test',
              AgentType.ORCHESTRATOR,
              { iter, index: i, data: 'x'.repeat(1000) }
            )
          );
        }

        await Promise.all(promises);
        await new Promise(resolve => setTimeout(resolve, 100));

        // Force garbage collection if available
        if (global.gc) {
          global.gc();
        }

        // Record memory usage
        const mem = process.memoryUsage();
        memoryUsage.push(mem.heapUsed / (1024 * 1024));

        console.log(`Iteration ${iter + 1}: ${memoryUsage[iter]!.toFixed(2)} MB`);
      }

      // Check for memory leak (last should not be much higher than first)
      const initialMem = memoryUsage[0]!;
      const finalMem = memoryUsage[memoryUsage.length - 1]!;
      const increase = finalMem - initialMem;

      console.log(`Memory increase over test: ${increase.toFixed(2)} MB`);

      expect(increase).toBeLessThan(50); // Allow 50MB increase
    });
  });

  describe('Stress Tests', () => {
    it('should handle queue overflow gracefully', async () => {
      const smallBus = createMessageBus({
        queue: {
          maxSize: 100,
          strategy: 'priority',
          persistent: false
        }
      });

      await smallBus.start();

      let sent = 0;
      let failed = 0;

      // Try to send more than queue capacity
      const promises = [];
      for (let i = 0; i < 200; i++) {
        promises.push(
          smallBus.send({
            from: AgentType.ORCHESTRATOR,
            to: AgentType.DEVELOPER,
            type: MessageType.EVENT,
            payload: { index: i }
          }).then(() => sent++).catch(() => failed++)
        );
      }

      await Promise.allSettled(promises);

      console.log(`Sent: ${sent}, Failed: ${failed}`);

      expect(sent).toBeGreaterThan(0);
      expect(sent + failed).toBe(200);

      await smallBus.stop();
    });

    it('should recover from circuit breaker trips', async () => {
      const reqRes = new RequestResponsePattern(bus);
      let handlerFails = true;
      let attempts = 0;

      // Handler that fails initially
      reqRes.onRequest(AgentType.DEVELOPER, async () => {
        attempts++;
        if (handlerFails && attempts < 5) {
          throw new Error('Service unavailable');
        }
        return { success: true };
      });

      // First requests should fail and trip circuit
      const failures = [];
      for (let i = 0; i < 3; i++) {
        try {
          await reqRes.request(
            AgentType.ORCHESTRATOR,
            AgentType.DEVELOPER,
            { test: i },
            { timeout: 100 }
          );
        } catch (error) {
          failures.push(error);
        }
      }

      expect(failures.length).toBeGreaterThan(0);

      // "Fix" the service
      handlerFails = false;

      // Wait for circuit to recover
      await new Promise(resolve => setTimeout(resolve, 200));

      // Should work now
      const result = await reqRes.request(
        AgentType.ORCHESTRATOR,
        AgentType.DEVELOPER,
        { test: 'recovery' },
        { timeout: 1000 }
      );

      expect(result.success).toBe(true);
    });

    it('should handle rapid subscribe/unsubscribe', async () => {
      const pubSub = new PubSubPattern(bus);
      const subscriptions = [];

      // Rapidly create and destroy subscriptions
      for (let i = 0; i < 100; i++) {
        const sub = pubSub.subscribe(
          `topic-${i}`,
          AgentType.DEVELOPER,
          async () => {}
        );
        subscriptions.push(sub);

        if (i % 10 === 0) {
          // Unsubscribe some
          const toRemove = subscriptions.splice(0, 5);
          toRemove.forEach(s => s.unsubscribe());
        }
      }

      // Publish to various topics
      const publishPromises = [];
      for (let i = 0; i < 100; i++) {
        publishPromises.push(
          pubSub.publish(
            `topic-${i}`,
            AgentType.ORCHESTRATOR,
            { test: i }
          )
        );
      }

      await Promise.all(publishPromises);

      // Clean up remaining subscriptions
      subscriptions.forEach(s => s.unsubscribe());

      // Should not crash or leak
      const health = await bus.getHealth();
      expect(health.status).toBe('healthy');
    });
  });

  describe('Scalability Tests', () => {
    it('should scale with multiple topics', async () => {
      const pubSub = new PubSubPattern(bus);
      const topicCount = 100;
      const messagesPerTopic = 10;
      const received: Record<string, number> = {};

      // Create subscriptions for many topics
      for (let t = 0; t < topicCount; t++) {
        const topic = `scale-topic-${t}`;
        received[topic] = 0;

        pubSub.subscribe(topic, AgentType.DEVELOPER, async () => {
          received[topic]++;
        });
      }

      const startTime = Date.now();

      // Publish to all topics
      const promises = [];
      for (let t = 0; t < topicCount; t++) {
        const topic = `scale-topic-${t}`;
        for (let m = 0; m < messagesPerTopic; m++) {
          promises.push(
            pubSub.publish(topic, AgentType.ORCHESTRATOR, { topic: t, msg: m })
          );
        }
      }

      await Promise.all(promises);

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 1000));

      const duration = Date.now() - startTime;
      const totalMessages = topicCount * messagesPerTopic;
      const totalReceived = Object.values(received).reduce((sum, count) => sum + count, 0);
      const throughput = totalMessages / (duration / 1000);

      console.log(`Topics: ${topicCount}`);
      console.log(`Total messages: ${totalMessages}`);
      console.log(`Total received: ${totalReceived}`);
      console.log(`Throughput: ${throughput.toFixed(2)} msg/s`);

      expect(totalReceived).toBeGreaterThan(totalMessages * 0.9);
      expect(throughput).toBeGreaterThan(1000);
    });

    it('should handle many concurrent subscribers', async () => {
      const pubSub = new PubSubPattern(bus);
      const subscriberCount = 50;
      const messageCount = 100;
      const received: number[] = new Array(subscriberCount).fill(0);

      // Create many subscribers to same topic
      for (let s = 0; s < subscriberCount; s++) {
        const index = s;
        pubSub.subscribe('broadcast-topic', AgentType.DEVELOPER, async () => {
          received[index]++;
        });
      }

      const startTime = Date.now();

      // Publish messages
      for (let m = 0; m < messageCount; m++) {
        await pubSub.publish(
          'broadcast-topic',
          AgentType.ORCHESTRATOR,
          { message: m }
        );
      }

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 1000));

      const duration = Date.now() - startTime;
      const totalExpected = subscriberCount * messageCount;
      const totalReceived = received.reduce((sum, count) => sum + count, 0);

      console.log(`Subscribers: ${subscriberCount}`);
      console.log(`Messages sent: ${messageCount}`);
      console.log(`Total deliveries: ${totalReceived}/${totalExpected}`);
      console.log(`Time: ${duration}ms`);

      // Each subscriber should receive most messages
      received.forEach((count, i) => {
        expect(count).toBeGreaterThan(messageCount * 0.8);
      });
    });
  });

  describe('Metrics Accuracy', () => {
    it('should accurately track metrics', async () => {
      const messageCount = 100;
      const pubSub = new PubSubPattern(bus);
      let receivedCount = 0;

      pubSub.subscribe('metrics-test', AgentType.DEVELOPER, async () => {
        receivedCount++;
      });

      // Reset metrics
      (bus as any).metrics.reset();

      // Send messages
      for (let i = 0; i < messageCount; i++) {
        await bus.send({
          from: AgentType.ORCHESTRATOR,
          to: AgentType.DEVELOPER,
          type: MessageType.EVENT,
          payload: { index: i }
        });
      }

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 500));

      const metrics = bus.getMetrics();

      console.log('Metrics:', {
        sent: metrics.messagesSent,
        received: metrics.messagesReceived,
        failed: metrics.messagesFailed,
        errorRate: metrics.errorRate,
        throughput: metrics.throughput
      });

      expect(metrics.messagesSent).toBeGreaterThanOrEqual(messageCount);
      expect(metrics.errorRate).toBeLessThan(5);
      expect(metrics.throughput).toBeGreaterThan(0);
    });
  });
});
