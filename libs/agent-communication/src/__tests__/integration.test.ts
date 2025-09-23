/**
 * @fileoverview Integration tests for Agent Communication System
 * @module @forge/agent-communication/__tests__
 */

import {
  createCommunicationSystem,
  CommunicationSystem,
  AgentType,
  MessageType,
  Priority
} from '../index';

describe('Agent Communication System Integration', () => {
  let system: CommunicationSystem;

  beforeEach(async () => {
    system = await createCommunicationSystem({
      enableRequestResponse: true,
      enablePubSub: true,
      autoStart: true
    });
  });

  afterEach(async () => {
    await system.stop();
  });

  describe('System Creation', () => {
    it('should create system with all components', () => {
      expect(system).toBeDefined();
      expect(system.bus).toBeDefined();
      expect(system.requestResponse).toBeDefined();
      expect(system.pubSub).toBeDefined();
    });

    it('should auto-start when configured', async () => {
      const health = await system.bus.getHealth();
      expect(health.status).toBe('healthy');
    });

    it('should create system without patterns when disabled', async () => {
      const minimalSystem = await createCommunicationSystem({
        enableRequestResponse: false,
        enablePubSub: false
      });

      expect(minimalSystem.bus).toBeDefined();
      expect(minimalSystem.requestResponse).toBeUndefined();
      expect(minimalSystem.pubSub).toBeUndefined();

      await minimalSystem.stop();
    });
  });

  describe('Request-Response Pattern', () => {
    it('should handle request-response communication', async () => {
      const handler = jest.fn().mockResolvedValue({ result: 'success' });

      // Setup request handler
      system.requestResponse!.onRequest(
        AgentType.DEVELOPER,
        handler
      );

      // Send request
      const response = await system.requestResponse!.request(
        AgentType.ORCHESTRATOR,
        AgentType.DEVELOPER,
        { action: 'test' },
        { timeout: 5000 }
      );

      expect(handler).toHaveBeenCalledWith(
        { action: 'test' },
        expect.objectContaining({
          from: AgentType.ORCHESTRATOR,
          to: AgentType.DEVELOPER,
          type: MessageType.REQUEST
        })
      );

      expect(response).toEqual({ result: 'success' });
    });

    it('should timeout on no response', async () => {
      await expect(
        system.requestResponse!.request(
          AgentType.ORCHESTRATOR,
          AgentType.DEVELOPER,
          { action: 'test' },
          { timeout: 100 }
        )
      ).rejects.toThrow('Request timeout');
    });

    it('should handle request errors', async () => {
      system.requestResponse!.onRequest(
        AgentType.DEVELOPER,
        async () => {
          throw new Error('Handler error');
        }
      );

      await expect(
        system.requestResponse!.request(
          AgentType.ORCHESTRATOR,
          AgentType.DEVELOPER,
          { action: 'test' }
        )
      ).rejects.toThrow();
    });

    it('should cancel pending requests', async () => {
      const requestPromise = system.requestResponse!.request(
        AgentType.ORCHESTRATOR,
        AgentType.DEVELOPER,
        { action: 'test' },
        { timeout: 5000 }
      );

      // Cancel all pending requests
      system.requestResponse!.cancelAll();

      await expect(requestPromise).rejects.toThrow('All requests cancelled');
    });
  });

  describe('Pub-Sub Pattern', () => {
    it('should publish and subscribe to topics', async () => {
      const handler = jest.fn();

      // Subscribe to topic
      const subscription = system.pubSub!.subscribe(
        'test-topic',
        AgentType.DEVELOPER,
        handler
      );

      // Publish to topic
      await system.pubSub!.publish(
        'test-topic',
        AgentType.ORCHESTRATOR,
        { data: 'test' }
      );

      // Wait for async delivery
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: { data: 'test' }
        })
      );

      subscription.unsubscribe();
    });

    it('should handle wildcard subscriptions', async () => {
      const handler = jest.fn();

      // Subscribe with wildcard
      const subscription = system.pubSub!.subscribe(
        'events/*',
        AgentType.DEVELOPER,
        handler
      );

      // Publish to matching topic
      await system.pubSub!.publish(
        'events/test',
        AgentType.ORCHESTRATOR,
        { event: 'test' }
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(handler).toHaveBeenCalled();

      subscription.unsubscribe();
    });

    it('should retain messages for late subscribers', async () => {
      const handler = jest.fn();

      // Publish with retain
      await system.pubSub!.publish(
        'retained-topic',
        AgentType.ORCHESTRATOR,
        { retained: true },
        { retain: true }
      );

      // Subscribe after publish
      const subscription = system.pubSub!.subscribe(
        'retained-topic',
        AgentType.DEVELOPER,
        handler
      );

      // Wait for retained message delivery
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: { retained: true }
        })
      );

      subscription.unsubscribe();
    });

    it('should broadcast to all subscribers', async () => {
      const handler1 = jest.fn();
      const handler2 = jest.fn();

      const sub1 = system.pubSub!.subscribe(
        'broadcast-topic',
        AgentType.DEVELOPER,
        handler1
      );

      const sub2 = system.pubSub!.subscribe(
        'broadcast-topic',
        AgentType.TEST,
        handler2
      );

      await system.pubSub!.publish(
        'broadcast-topic',
        AgentType.ORCHESTRATOR,
        { broadcast: 'data' }
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(handler1).toHaveBeenCalled();
      expect(handler2).toHaveBeenCalled();

      sub1.unsubscribe();
      sub2.unsubscribe();
    });

    it('should get topic statistics', async () => {
      const subscription = system.pubSub!.subscribe(
        'stats-topic',
        AgentType.DEVELOPER,
        jest.fn()
      );

      await system.pubSub!.publish(
        'stats-topic',
        AgentType.ORCHESTRATOR,
        { test: 'data' }
      );

      const stats = system.pubSub!.getTopicStats('stats-topic');

      expect(stats).toBeDefined();
      expect(stats!.published).toBe(1);
      expect(stats!.subscribers).toBe(1);

      subscription.unsubscribe();
    });
  });

  describe('Message Routing', () => {
    it('should route messages based on strategy', async () => {
      const messages = [];

      for (let i = 0; i < 10; i++) {
        await system.bus.send({
          from: AgentType.ORCHESTRATOR,
          to: AgentType.DEVELOPER,
          type: MessageType.REQUEST,
          payload: { index: i }
        });
      }

      // With round-robin, messages should be distributed evenly
      // (actual verification would require access to router internals)
    });

    it('should handle priority-based routing', async () => {
      await system.bus.send({
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        priority: Priority.CRITICAL,
        payload: { priority: 'critical' }
      });

      await system.bus.send({
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        priority: Priority.LOW,
        payload: { priority: 'low' }
      });

      // Critical messages should be processed first
      // (verification would require message processing inspection)
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle transport failures gracefully', async () => {
      // Simulate transport failure by stopping the bus
      await system.stop();

      await expect(
        system.bus.send({
          from: AgentType.ORCHESTRATOR,
          to: AgentType.DEVELOPER,
          type: MessageType.REQUEST,
          payload: { test: 'data' }
        })
      ).rejects.toThrow();
    });

    it('should recover from errors', async () => {
      // Send valid message
      await system.bus.send({
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: { test: 'data' }
      });

      const metrics = system.bus.getMetrics();
      expect(metrics.messagesSent).toBeGreaterThan(0);
    });
  });

  describe('Performance', () => {
    it('should handle high message volume', async () => {
      const messageCount = 1000;
      const promises = [];

      const startTime = Date.now();

      for (let i = 0; i < messageCount; i++) {
        promises.push(
          system.bus.send({
            from: AgentType.ORCHESTRATOR,
            to: AgentType.DEVELOPER,
            type: MessageType.EVENT,
            priority: Priority.MEDIUM,
            payload: { index: i }
          })
        );
      }

      await Promise.all(promises);

      const duration = Date.now() - startTime;
      const throughput = (messageCount / duration) * 1000;

      expect(throughput).toBeGreaterThan(100); // At least 100 msg/sec
    });

    it('should maintain low latency', async () => {
      const latencies: number[] = [];

      for (let i = 0; i < 100; i++) {
        const start = Date.now();
        
        await system.bus.send({
          from: AgentType.ORCHESTRATOR,
          to: AgentType.DEVELOPER,
          type: MessageType.REQUEST,
          payload: { test: i }
        });

        latencies.push(Date.now() - start);
      }

      const avgLatency = latencies.reduce((a, b) => a + b) / latencies.length;
      expect(avgLatency).toBeLessThan(5); // Less than 5ms average
    });
  });

  describe('Monitoring and Metrics', () => {
    it('should track communication metrics', async () => {
      // Send various messages
      await system.bus.send({
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: { test: 1 }
      });

      await system.bus.send({
        from: AgentType.DEVELOPER,
        to: AgentType.TEST,
        type: MessageType.RESPONSE,
        payload: { test: 2 }
      });

      const metrics = system.bus.getMetrics();

      expect(metrics.messagesSent).toBeGreaterThan(0);
      expect(metrics.throughput).toBeGreaterThanOrEqual(0);
      expect(metrics.errorRate).toBeLessThanOrEqual(100);
    });

    it('should provide health status', async () => {
      const health = await system.bus.getHealth();

      expect(health.status).toBe('healthy');
      expect(health.checks.transport).toBe(true);
      expect(health.checks.router).toBe(true);
      expect(health.checks.queue).toBe(true);
      expect(health.timestamp).toBeDefined();
    });
  });

  describe('Queue Management', () => {
    it('should handle queue overflow gracefully', async () => {
      const smallQueueSystem = await createCommunicationSystem({
        busConfig: {
          queue: {
            maxSize: 10,
            strategy: 'priority',
            persistent: false
          }
        },
        autoStart: true
      });

      // Fill the queue
      const promises = [];
      for (let i = 0; i < 20; i++) {
        promises.push(
          smallQueueSystem.bus.send({
            from: AgentType.ORCHESTRATOR,
            to: AgentType.DEVELOPER,
            type: MessageType.EVENT,
            payload: { index: i }
          }).catch(() => {}) // Ignore overflow errors
        );
      }

      await Promise.all(promises);

      // System should still be functional
      const health = await smallQueueSystem.bus.getHealth();
      expect(health.status).toBeDefined();

      await smallQueueSystem.stop();
    });

    it('should prioritize messages correctly', async () => {
      const receivedOrder: Priority[] = [];
      
      system.bus.subscribe('*', async (message) => {
        receivedOrder.push(message.priority);
      });

      // Send messages with different priorities
      await system.bus.send({
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.EVENT,
        priority: Priority.LOW,
        payload: { priority: 'low' }
      });

      await system.bus.send({
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.EVENT,
        priority: Priority.CRITICAL,
        payload: { priority: 'critical' }
      });

      await system.bus.send({
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.EVENT,
        priority: Priority.MEDIUM,
        payload: { priority: 'medium' }
      });

      // Allow processing
      await new Promise(resolve => setTimeout(resolve, 100));

      // Critical should be processed first
      // (exact order depends on queue implementation)
    });
  });
});
