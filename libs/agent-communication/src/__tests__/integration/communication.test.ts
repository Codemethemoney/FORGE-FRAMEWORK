/**
 * @fileoverview Integration tests for Agent Communication System
 * @module @forge/agent-communication/__tests__
 */

import {
  createMessageBus,
  createHighPerformanceBus,
  createReliableBus,
  MessageBus,
  RequestResponsePattern,
  PubSubPattern,
  AgentType,
  MessageType,
  Priority,
  CircuitBreaker,
  CircuitState
} from '../../index';

describe('Agent Communication System - Integration', () => {
  let bus: MessageBus;

  beforeEach(async () => {
    bus = createMessageBus();
    await bus.start();
  });

  afterEach(async () => {
    if (bus) {
      await bus.stop();
    }
  });

  describe('End-to-End Message Flow', () => {
    it('should handle complete request-response cycle', async () => {
      const reqRes = new RequestResponsePattern(bus);
      
      // Setup response handler
      reqRes.onRequest(AgentType.DEVELOPER, async (request: any) => {
        return { result: `Processed: ${request.data}` };
      });
      
      // Send request
      const response = await reqRes.request(
        AgentType.ORCHESTRATOR,
        AgentType.DEVELOPER,
        { data: 'test-data' },
        { timeout: 5000 }
      );
      
      expect(response.result).toBe('Processed: test-data');
    });

    it('should handle pub-sub messaging', async () => {
      const pubSub = new PubSubPattern(bus);
      const received: any[] = [];
      
      // Subscribe
      const subscription = pubSub.subscribe(
        'test/topic',
        AgentType.DEVELOPER,
        async (message) => {
          received.push(message.payload);
        }
      );
      
      // Publish
      await pubSub.publish(
        'test/topic',
        AgentType.ORCHESTRATOR,
        { data: 'message-1' }
      );
      
      await pubSub.publish(
        'test/topic',
        AgentType.ORCHESTRATOR,
        { data: 'message-2' }
      );
      
      // Wait for async processing
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(received).toHaveLength(2);
      expect(received[0].data).toBe('message-1');
      expect(received[1].data).toBe('message-2');
      
      subscription.unsubscribe();
    });

    it('should handle broadcast messages', async () => {
      const pubSub = new PubSubPattern(bus);
      const receivedDev: any[] = [];
      const receivedTest: any[] = [];
      
      // Multiple subscribers
      pubSub.subscribe('*', AgentType.DEVELOPER, async (msg) => {
        receivedDev.push(msg.payload);
      });
      
      pubSub.subscribe('*', AgentType.TEST, async (msg) => {
        receivedTest.push(msg.payload);
      });
      
      // Broadcast
      await pubSub.broadcast(
        AgentType.ORCHESTRATOR,
        { announcement: 'global-message' }
      );
      
      // Wait for async processing
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(receivedDev).toHaveLength(1);
      expect(receivedTest).toHaveLength(1);
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle timeouts gracefully', async () => {
      const reqRes = new RequestResponsePattern(bus);
      
      // No handler setup - will timeout
      await expect(reqRes.request(
        AgentType.ORCHESTRATOR,
        AgentType.DEVELOPER,
        { data: 'test' },
        { timeout: 100 }
      )).rejects.toThrow('timeout');
    });

    it('should retry failed messages', async () => {
      const reqRes = new RequestResponsePattern(bus);
      let attempts = 0;
      
      reqRes.onRequest(AgentType.DEVELOPER, async () => {
        attempts++;
        if (attempts < 3) {
          throw new Error('Temporary failure');
        }
        return { success: true };
      });
      
      const response = await reqRes.request(
        AgentType.ORCHESTRATOR,
        AgentType.DEVELOPER,
        { data: 'test' },
        {
          timeout: 5000,
          retry: {
            attempts: 3,
            backoff: 'linear',
            delay: 10
          }
        }
      );
      
      expect(response.success).toBe(true);
      expect(attempts).toBe(3);
    });

    it('should handle circuit breaker', async () => {
      const circuitBreaker = new CircuitBreaker({
        threshold: 2,
        timeout: 100,
        resetTimeout: 200
      });
      
      // Fail twice to open circuit
      try {
        await circuitBreaker.execute(async () => {
          throw new Error('Failed');
        });
      } catch {}
      
      try {
        await circuitBreaker.execute(async () => {
          throw new Error('Failed');
        });
      } catch {}
      
      expect(circuitBreaker.getState()).toBe(CircuitState.OPEN);
      
      // Should reject while open
      await expect(circuitBreaker.execute(async () => 'success')).rejects.toThrow();
      
      // Wait for half-open
      await new Promise(resolve => setTimeout(resolve, 150));
      expect(circuitBreaker.getState()).toBe(CircuitState.HALF_OPEN);
      
      // Success should close circuit
      const result = await circuitBreaker.execute(async () => 'success');
      expect(result).toBe('success');
      expect(circuitBreaker.getState()).toBe(CircuitState.CLOSED);
    });
  });

  describe('Performance', () => {
    it('should handle high message throughput', async () => {
      const pubSub = new PubSubPattern(bus);
      let received = 0;
      
      pubSub.subscribe('perf/test', AgentType.DEVELOPER, async () => {
        received++;
      });
      
      const startTime = Date.now();
      const messageCount = 1000;
      
      // Send many messages
      const promises = [];
      for (let i = 0; i < messageCount; i++) {
        promises.push(pubSub.publish(
          'perf/test',
          AgentType.ORCHESTRATOR,
          { index: i }
        ));
      }
      
      await Promise.all(promises);
      
      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const duration = Date.now() - startTime;
      const throughput = messageCount / (duration / 1000);
      
      expect(received).toBeGreaterThan(900); // Allow some loss
      expect(throughput).toBeGreaterThan(1000); // > 1000 msg/sec
    });

    it('should handle priority correctly under load', async () => {
      const results: number[] = [];
      
      bus.subscribe('*', async (message) => {
        results.push(message.payload.priority);
      });
      
      // Send messages with different priorities
      const messages = [
        { priority: Priority.LOW, payload: { priority: 3 } },
        { priority: Priority.MEDIUM, payload: { priority: 2 } },
        { priority: Priority.HIGH, payload: { priority: 1 } },
        { priority: Priority.CRITICAL, payload: { priority: 0 } }
      ];
      
      for (const msg of messages) {
        await bus.send({
          from: AgentType.ORCHESTRATOR,
          to: AgentType.DEVELOPER,
          type: MessageType.EVENT,
          priority: msg.priority,
          payload: msg.payload
        });
      }
      
      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Critical should be processed first
      expect(results[0]).toBe(0);
    });
  });

  describe('Wildcard Subscriptions', () => {
    it('should handle wildcard topic subscriptions', async () => {
      const pubSub = new PubSubPattern(bus);
      const received: string[] = [];
      
      // Subscribe to wildcard
      pubSub.subscribe('sensors/*', AgentType.MONITORING, async (msg) => {
        received.push(msg.headers?.['topic'] ?? '');
      });
      
      // Publish to specific topics
      await pubSub.publish('sensors/temperature', AgentType.DEVELOPER, { temp: 25 });
      await pubSub.publish('sensors/humidity', AgentType.DEVELOPER, { humidity: 60 });
      await pubSub.publish('actuators/motor', AgentType.DEVELOPER, { speed: 100 });
      
      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(received).toHaveLength(2);
      expect(received).toContain('sensors/temperature');
      expect(received).toContain('sensors/humidity');
      expect(received).not.toContain('actuators/motor');
    });

    it('should handle multi-level wildcards', async () => {
      const pubSub = new PubSubPattern(bus);
      const received: string[] = [];
      
      // Subscribe to multi-level wildcard
      pubSub.subscribe('logs/#', AgentType.MONITORING, async (msg) => {
        received.push(msg.headers?.['topic'] ?? '');
      });
      
      // Publish to various topics
      await pubSub.publish('logs/error', AgentType.DEVELOPER, {});
      await pubSub.publish('logs/app/debug', AgentType.DEVELOPER, {});
      await pubSub.publish('logs/system/kernel/panic', AgentType.DEVELOPER, {});
      await pubSub.publish('metrics/cpu', AgentType.DEVELOPER, {});
      
      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(received).toHaveLength(3);
      expect(received).not.toContain('metrics/cpu');
    });
  });

  describe('Retained Messages', () => {
    it('should deliver retained messages to new subscribers', async () => {
      const pubSub = new PubSubPattern(bus);
      
      // Publish with retain flag
      await pubSub.publish(
        'config/database',
        AgentType.ORCHESTRATOR,
        { host: 'localhost', port: 5432 },
        { retain: true }
      );
      
      // Subscribe after publish
      const received: any[] = [];
      pubSub.subscribe('config/database', AgentType.DEVELOPER, async (msg) => {
        received.push(msg.payload);
      });
      
      // Wait for retained message delivery
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(received).toHaveLength(1);
      expect(received[0].host).toBe('localhost');
    });
  });

  describe('Dead Letter Queue', () => {
    it('should send failed messages to dead letter queue', async () => {
      const pubSub = new PubSubPattern(bus);
      const deadLetters: any[] = [];
      
      // Subscribe with failing handler
      pubSub.subscribe(
        'process/data',
        AgentType.DEVELOPER,
        async () => {
          throw new Error('Processing failed');
        },
        {
          retry: {
            maxAttempts: 2,
            backoff: 'linear',
            initialDelay: 10,
            maxDelay: 50
          },
          deadLetter: {
            enabled: true,
            maxRetries: 2,
            queue: 'dead-letter-queue'
          }
        }
      );
      
      // Subscribe to dead letter queue
      pubSub.subscribe('dead-letter-queue', AgentType.AUDIT, async (msg) => {
        deadLetters.push(msg.payload);
      });
      
      // Publish message that will fail
      await pubSub.publish('process/data', AgentType.ORCHESTRATOR, { data: 'test' });
      
      // Wait for retries and dead letter
      await new Promise(resolve => setTimeout(resolve, 200));
      
      expect(deadLetters).toHaveLength(1);
      expect(deadLetters[0].original.payload.data).toBe('test');
    });
  });

  describe('Metrics and Monitoring', () => {
    it('should track communication metrics', async () => {
      // Send some messages
      for (let i = 0; i < 10; i++) {
        await bus.send({
          from: AgentType.ORCHESTRATOR,
          to: AgentType.DEVELOPER,
          type: MessageType.REQUEST,
          payload: { index: i }
        });
      }
      
      const metrics = bus.getMetrics();
      
      expect(metrics.messagesSent).toBeGreaterThanOrEqual(10);
      expect(metrics.avgLatency).toBeGreaterThanOrEqual(0);
      expect(metrics.errorRate).toBeLessThanOrEqual(10);
    });

    it('should provide health check information', async () => {
      const health = await bus.getHealth();
      
      expect(health.status).toBe('healthy');
      expect(health.checks.transport).toBe(true);
      expect(health.checks.router).toBe(true);
      expect(health.checks.queue).toBe(true);
      expect(health.checks.memory).toBe(true);
      expect(health.metrics).toBeDefined();
    });
  });

  describe('Message Bus Variants', () => {
    it('should create high-performance bus', async () => {
      const hpBus = createHighPerformanceBus();
      await hpBus.start();
      
      const config = (hpBus as any).config;
      expect(config.transport.serialization).toBe('msgpack');
      expect(config.transport.compression?.enabled).toBe(true);
      expect(config.queue.maxSize).toBe(50000);
      
      await hpBus.stop();
    });

    it('should create reliable bus', async () => {
      const reliableBus = createReliableBus();
      await reliableBus.start();
      
      const config = (reliableBus as any).config;
      expect(config.router?.strategy).toBe('least-loaded');
      expect(config.router?.circuitBreaker?.enabled).toBe(true);
      expect(config.queue?.persistent).toBe(true);
      
      await reliableBus.stop();
    });
  });
});
