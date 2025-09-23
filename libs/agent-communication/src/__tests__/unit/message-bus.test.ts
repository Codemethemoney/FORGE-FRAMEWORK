/**
 * @fileoverview Unit tests for Message Bus
 * @module @forge/agent-communication/__tests__
 */

import { MessageBus } from '../../bus/message-bus';
import { AgentType, MessageType, Priority, TransportType } from '../../types';

describe('MessageBus', () => {
  let bus: MessageBus;

  beforeEach(() => {
    bus = new MessageBus({
      transport: {
        type: TransportType.IN_MEMORY
      }
    });
  });

  afterEach(async () => {
    await bus.stop();
  });

  describe('lifecycle', () => {
    it('should start and stop correctly', async () => {
      await bus.start();
      const health = await bus.getHealth();
      expect(health.status).toBe('healthy');
      
      await bus.stop();
    });

    it('should handle multiple start calls', async () => {
      await bus.start();
      await bus.start(); // Should not error
      await bus.stop();
    });

    it('should handle multiple stop calls', async () => {
      await bus.start();
      await bus.stop();
      await bus.stop(); // Should not error
    });
  });

  describe('message sending', () => {
    it('should send a message successfully', async () => {
      await bus.start();
      
      const message = {
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: { test: 'data' }
      };
      
      await expect(bus.send(message)).resolves.not.toThrow();
    });

    it('should assign default values to message', async () => {
      await bus.start();
      
      let sentMessage: any;
      bus.on('message.sent', (msg) => {
        sentMessage = msg;
      });
      
      await bus.send({
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {}
      });
      
      expect(sentMessage).toBeDefined();
      expect(sentMessage.id).toBeDefined();
      expect(sentMessage.priority).toBe(Priority.MEDIUM);
      expect(sentMessage.timestamp).toBeDefined();
      expect(sentMessage.context).toBeDefined();
    });

    it('should handle message with multiple recipients', async () => {
      await bus.start();
      
      await expect(bus.send({
        from: AgentType.ORCHESTRATOR,
        to: [AgentType.DEVELOPER, AgentType.TEST],
        type: MessageType.BROADCAST,
        payload: { message: 'broadcast' }
      })).resolves.not.toThrow();
    });
  });

  describe('subscriptions', () => {
    it('should create and remove subscriptions', async () => {
      await bus.start();
      
      const handler = jest.fn();
      const subscription = bus.subscribe('test-topic', handler);
      
      expect(subscription).toBeDefined();
      expect(subscription.id).toBeDefined();
      expect(subscription.topic).toBe('test-topic');
      
      subscription.unsubscribe();
    });

    it('should pause and resume subscriptions', async () => {
      await bus.start();
      
      const handler = jest.fn();
      const subscription = bus.subscribe('test-topic', handler);
      
      subscription.pause();
      expect(subscription.active).toBe(false);
      
      subscription.resume();
      expect(subscription.active).toBe(true);
    });
  });

  describe('health check', () => {
    it('should return healthy status when running', async () => {
      await bus.start();
      
      const health = await bus.getHealth();
      
      expect(health.status).toBe('healthy');
      expect(health.checks.transport).toBe(true);
      expect(health.checks.router).toBe(true);
      expect(health.checks.queue).toBe(true);
      expect(health.checks.memory).toBe(true);
    });

    it('should include metrics in health check', async () => {
      await bus.start();
      
      const health = await bus.getHealth();
      
      expect(health.metrics).toBeDefined();
      expect(health.metrics.messagesSent).toBeDefined();
      expect(health.metrics.messagesReceived).toBeDefined();
      expect(health.metrics.throughput).toBeDefined();
    });
  });

  describe('metrics', () => {
    it('should track message metrics', async () => {
      await bus.start();
      
      await bus.send({
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {}
      });
      
      const metrics = bus.getMetrics();
      
      expect(metrics.messagesSent).toBeGreaterThan(0);
    });
  });

  describe('error handling', () => {
    it('should handle send errors gracefully', async () => {
      // Not started
      await expect(bus.send({
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {}
      })).rejects.toThrow();
    });

    it('should handle invalid messages', async () => {
      await bus.start();
      
      await expect(bus.send({
        from: null as any,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {}
      })).rejects.toThrow();
    });
  });
});
