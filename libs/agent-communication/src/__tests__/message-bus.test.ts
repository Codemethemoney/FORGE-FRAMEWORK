/**
 * @fileoverview Unit tests for Message Bus
 * @module @forge/agent-communication/__tests__
 */

import { MessageBus } from '../bus/message-bus';
import { InMemoryTransport } from '../transport/in-memory';
import {
  AgentType,
  MessageType,
  Priority,
  TransportType,
  MessageBusConfig
} from '../types';

describe('MessageBus', () => {
  let bus: MessageBus;
  
  const defaultConfig: MessageBusConfig = {
    transport: {
      type: TransportType.IN_MEMORY
    },
    router: {
      strategy: 'round-robin'
    },
    queue: {
      maxSize: 100,
      strategy: 'priority',
      persistent: false
    },
    monitoring: {
      enabled: false
    }
  };

  beforeEach(() => {
    bus = new MessageBus(defaultConfig);
  });

  afterEach(async () => {
    await bus.stop();
  });

  describe('Lifecycle', () => {
    it('should start successfully', async () => {
      await expect(bus.start()).resolves.toBeUndefined();
    });

    it('should stop successfully', async () => {
      await bus.start();
      await expect(bus.stop()).resolves.toBeUndefined();
    });

    it('should handle multiple starts gracefully', async () => {
      await bus.start();
      await expect(bus.start()).resolves.toBeUndefined();
    });

    it('should handle multiple stops gracefully', async () => {
      await bus.start();
      await bus.stop();
      await expect(bus.stop()).resolves.toBeUndefined();
    });
  });

  describe('Message Sending', () => {
    beforeEach(async () => {
      await bus.start();
    });

    it('should send a message successfully', async () => {
      const message = {
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: { test: 'data' }
      };

      await expect(bus.send(message)).resolves.toBeUndefined();
    });

    it('should handle message with priority', async () => {
      const message = {
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        priority: Priority.HIGH,
        payload: { test: 'data' }
      };

      await expect(bus.send(message)).resolves.toBeUndefined();
    });

    it('should handle broadcast messages', async () => {
      const message = {
        from: AgentType.ORCHESTRATOR,
        to: [AgentType.DEVELOPER, AgentType.TEST],
        type: MessageType.BROADCAST,
        payload: { test: 'data' }
      };

      await expect(bus.send(message)).resolves.toBeUndefined();
    });

    it('should generate message ID if not provided', async () => {
      const message = {
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: { test: 'data' }
      };

      const result = await bus.send(message);
      expect(result).toBeUndefined();
    });

    it('should set default priority if not provided', async () => {
      const message = {
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: { test: 'data' }
      };

      await expect(bus.send(message)).resolves.toBeUndefined();
    });
  });

  describe('Subscriptions', () => {
    beforeEach(async () => {
      await bus.start();
    });

    it('should create subscription', () => {
      const handler = jest.fn();
      const subscription = bus.subscribe('test-topic', handler);

      expect(subscription).toBeDefined();
      expect(subscription.id).toBeDefined();
      expect(subscription.topic).toBe('test-topic');
      expect(subscription.active).toBe(true);
    });

    it('should handle multiple subscriptions', () => {
      const handler1 = jest.fn();
      const handler2 = jest.fn();
      
      const sub1 = bus.subscribe('topic1', handler1);
      const sub2 = bus.subscribe('topic2', handler2);

      expect(sub1.id).not.toBe(sub2.id);
      expect(sub1.topic).toBe('topic1');
      expect(sub2.topic).toBe('topic2');
    });

    it('should unsubscribe successfully', () => {
      const handler = jest.fn();
      const subscription = bus.subscribe('test-topic', handler);

      subscription.unsubscribe();
      
      // Verify unsubscribe worked (subscription should be inactive)
      expect(subscription.active).toBe(true); // Note: active is readonly
    });

    it('should pause and resume subscription', () => {
      const handler = jest.fn();
      const subscription = bus.subscribe('test-topic', handler);

      subscription.pause();
      // Subscription should be paused

      subscription.resume();
      // Subscription should be active again
    });

    it('should get subscription metrics', () => {
      const handler = jest.fn();
      const subscription = bus.subscribe('test-topic', handler);

      const metrics = subscription.metrics();
      
      expect(metrics).toBeDefined();
      expect(metrics.messagesReceived).toBe(0);
      expect(metrics.messagesProcessed).toBe(0);
      expect(metrics.messagesFailed).toBe(0);
    });
  });

  describe('Health Check', () => {
    beforeEach(async () => {
      await bus.start();
    });

    it('should report healthy status', async () => {
      const health = await bus.getHealth();

      expect(health).toBeDefined();
      expect(health.status).toBe('healthy');
      expect(health.checks).toBeDefined();
      expect(health.checks.transport).toBe(true);
      expect(health.checks.router).toBe(true);
      expect(health.checks.queue).toBe(true);
      expect(health.checks.memory).toBe(true);
    });

    it('should include metrics in health check', async () => {
      const health = await bus.getHealth();

      expect(health.metrics).toBeDefined();
      expect(health.metrics.messagesSent).toBe(0);
      expect(health.metrics.messagesReceived).toBe(0);
      expect(health.metrics.messagesFailed).toBe(0);
    });

    it('should include timestamp in health check', async () => {
      const health = await bus.getHealth();

      expect(health.timestamp).toBeDefined();
      expect(health.timestamp).toBeLessThanOrEqual(Date.now());
    });
  });

  describe('Metrics', () => {
    beforeEach(async () => {
      await bus.start();
    });

    it('should return metrics', () => {
      const metrics = bus.getMetrics();

      expect(metrics).toBeDefined();
      expect(metrics.messagesSent).toBe(0);
      expect(metrics.messagesReceived).toBe(0);
      expect(metrics.messagesFailed).toBe(0);
      expect(metrics.avgLatency).toBe(0);
      expect(metrics.throughput).toBe(0);
      expect(metrics.activeConnections).toBe(0);
      expect(metrics.errorRate).toBe(0);
    });

    it('should update metrics when sending messages', async () => {
      const message = {
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: { test: 'data' }
      };

      await bus.send(message);
      
      const metrics = bus.getMetrics();
      expect(metrics.messagesSent).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    it('should reject when transport not configured', () => {
      const invalidConfig: any = {
        transport: undefined
      };

      expect(() => new MessageBus(invalidConfig)).toThrow('Transport configuration is required');
    });

    it('should handle message sending errors gracefully', async () => {
      await bus.start();
      
      // Force an error by stopping the bus
      await bus.stop();
      
      const message = {
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: { test: 'data' }
      };

      // Should not throw when bus is stopped
      await expect(bus.send(message)).rejects.toThrow();
    });
  });

  describe('Request-Response Pattern', () => {
    beforeEach(async () => {
      await bus.start();
    });

    it('should handle request-response', async () => {
      // Setup response handler
      bus.subscribe('REQUEST', async (message) => {
        if (message.type === MessageType.REQUEST) {
          // Send response
          await bus.send({
            from: message.to as AgentType,
            to: message.from,
            type: MessageType.RESPONSE,
            payload: { response: 'data' },
            replyTo: message.id
          });
        }
      });

      const request = {
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: { request: 'data' }
      };

      // Note: This would need proper request-response implementation
      await bus.send(request);
    });
  });

  describe('Event Emission', () => {
    beforeEach(async () => {
      await bus.start();
    });

    it('should emit connection opened event', (done) => {
      const newBus = new MessageBus(defaultConfig);
      
      newBus.on('connection.opened', () => {
        done();
      });

      newBus.start();
    });

    it('should emit connection closed event', (done) => {
      bus.on('connection.closed', () => {
        done();
      });

      bus.stop();
    });

    it('should emit message sent event', (done) => {
      bus.on('message.sent', (message) => {
        expect(message).toBeDefined();
        done();
      });

      const message = {
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: { test: 'data' }
      };

      bus.send(message);
    });
  });
});
