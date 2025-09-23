/**
 * @fileoverview Test suite for Message Broker
 * @module @forge/agent-core/tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MessageBroker } from '../src/communication/message-broker';
import {
  AgentMessage,
  MessageType,
  Priority,
  AgentContext,
  AgentRole,
} from '../src/types';

describe('MessageBroker', () => {
  let broker: MessageBroker;
  let testContext: AgentContext;

  beforeEach(() => {
    broker = new MessageBroker();
    testContext = {
      agentId: 'test-agent',
      role: AgentRole.CUSTOM,
      sessionId: 'test-session',
      correlationId: 'test-correlation',
      environment: 'test',
      config: {
        name: 'TestAgent',
        role: AgentRole.CUSTOM,
        version: '1.0.0',
      },
      metadata: {},
      startTime: Date.now(),
    };
  });

  afterEach(() => {
    broker.clear();
  });

  describe('message sending', () => {
    it('should send message to subscribed agent', async () => {
      const handler = vi.fn();
      broker.subscribe('agent-1', handler);

      const message: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: 'agent-1',
        type: MessageType.REQUEST,
        priority: Priority.MEDIUM,
        payload: { test: 'data' },
        context: testContext,
        timestamp: Date.now(),
      };

      await broker.send(message);

      expect(handler).toHaveBeenCalledWith(message);
    });

    it('should queue message if recipient not subscribed', async () => {
      const message: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: 'agent-1',
        type: MessageType.REQUEST,
        priority: Priority.MEDIUM,
        payload: { test: 'data' },
        context: testContext,
        timestamp: Date.now(),
      };

      await broker.send(message);

      expect(broker.getQueueSize('agent-1')).toBe(1);
    });

    it('should deliver queued messages when agent subscribes', async () => {
      const message: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: 'agent-1',
        type: MessageType.REQUEST,
        priority: Priority.MEDIUM,
        payload: { test: 'data' },
        context: testContext,
        timestamp: Date.now(),
      };

      await broker.send(message);
      expect(broker.getQueueSize('agent-1')).toBe(1);

      const handler = vi.fn();
      broker.subscribe('agent-1', handler);

      // Wait for async delivery
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(handler).toHaveBeenCalledWith(message);
      expect(broker.getQueueSize('agent-1')).toBe(0);
    });

    it('should respect message TTL', async () => {
      const handler = vi.fn();
      broker.subscribe('agent-1', handler);

      const message: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: 'agent-1',
        type: MessageType.REQUEST,
        priority: Priority.MEDIUM,
        payload: { test: 'data' },
        context: testContext,
        timestamp: Date.now() - 1000,
        ttl: 500, // Already expired
      };

      await broker.send(message);

      expect(handler).not.toHaveBeenCalled();
    });

    it('should emit send event', async () => {
      const eventSpy = vi.fn();
      broker.on('message:sent', eventSpy);

      const message: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: 'agent-1',
        type: MessageType.REQUEST,
        priority: Priority.MEDIUM,
        payload: { test: 'data' },
        context: testContext,
        timestamp: Date.now(),
      };

      await broker.send(message);

      expect(eventSpy).toHaveBeenCalledWith(message);
    });

    it('should validate message before sending', async () => {
      const invalidMessage = {
        // Missing required fields
        payload: { test: 'data' },
      } as any;

      await expect(broker.send(invalidMessage)).rejects.toThrow();
    });
  });

  describe('message broadcasting', () => {
    it('should broadcast to all subscribed agents', async () => {
      const handler1 = vi.fn();
      const handler2 = vi.fn();
      const handler3 = vi.fn();

      broker.subscribe('agent-1', handler1);
      broker.subscribe('agent-2', handler2);
      broker.subscribe('agent-3', handler3);

      const message: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: '', // Broadcast
        type: MessageType.EVENT,
        priority: Priority.MEDIUM,
        payload: { event: 'test' },
        context: testContext,
        timestamp: Date.now(),
      };

      await broker.broadcast(message);

      expect(handler1).toHaveBeenCalled();
      expect(handler2).toHaveBeenCalled();
      expect(handler3).not.toHaveBeenCalled(); // Sender excluded
    });

    it('should emit broadcast event', async () => {
      const eventSpy = vi.fn();
      broker.on('message:broadcast', eventSpy);

      const message: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: '',
        type: MessageType.EVENT,
        priority: Priority.MEDIUM,
        payload: { event: 'test' },
        context: testContext,
        timestamp: Date.now(),
      };

      await broker.broadcast(message);

      expect(eventSpy).toHaveBeenCalledWith(message);
    });
  });

  describe('request-response', () => {
    it('should handle request-response pattern', async () => {
      // Set up responder
      broker.subscribe('responder', async (msg) => {
        if (msg.type === MessageType.REQUEST) {
          await broker.respond(msg, { result: 'success' });
        }
      });

      const request: Omit<AgentMessage, 'id' | 'timestamp'> = {
        from: 'requester',
        to: 'responder',
        type: MessageType.REQUEST,
        priority: Priority.HIGH,
        payload: { action: 'test' },
        context: testContext,
      };

      const response = await broker.request(request, 5000);

      expect(response.type).toBe(MessageType.RESPONSE);
      expect(response.payload).toEqual({ result: 'success' });
      expect(response.replyTo).toBeDefined();
    });

    it('should timeout on no response', async () => {
      const request: Omit<AgentMessage, 'id' | 'timestamp'> = {
        from: 'requester',
        to: 'responder',
        type: MessageType.REQUEST,
        priority: Priority.HIGH,
        payload: { action: 'test' },
        context: testContext,
      };

      await expect(broker.request(request, 100)).rejects.toThrow(
        'Request timeout'
      );
    });
  });

  describe('subscription', () => {
    it('should subscribe agent to messages', () => {
      const handler = vi.fn();
      broker.subscribe('agent-1', handler);

      const stats = broker.getStats();
      expect(stats.subscriberCount).toBe(1);
    });

    it('should unsubscribe agent from messages', () => {
      const handler = vi.fn();
      broker.subscribe('agent-1', handler);
      broker.unsubscribe('agent-1');

      const stats = broker.getStats();
      expect(stats.subscriberCount).toBe(0);
    });

    it('should emit subscription events', () => {
      const subscribeSpy = vi.fn();
      const unsubscribeSpy = vi.fn();

      broker.on('agent:subscribed', subscribeSpy);
      broker.on('agent:unsubscribed', unsubscribeSpy);

      const handler = vi.fn();
      broker.subscribe('agent-1', handler);
      broker.unsubscribe('agent-1');

      expect(subscribeSpy).toHaveBeenCalledWith({ agentId: 'agent-1' });
      expect(unsubscribeSpy).toHaveBeenCalledWith({ agentId: 'agent-1' });
    });
  });

  describe('message queue', () => {
    it('should queue messages by priority', async () => {
      const lowPriorityMsg: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: 'agent-1',
        type: MessageType.REQUEST,
        priority: Priority.LOW,
        payload: { order: 'low' },
        context: testContext,
        timestamp: Date.now(),
      };

      const highPriorityMsg: AgentMessage = {
        id: 'msg-2',
        from: 'agent-0',
        to: 'agent-1',
        type: MessageType.REQUEST,
        priority: Priority.HIGH,
        payload: { order: 'high' },
        context: testContext,
        timestamp: Date.now(),
      };

      await broker.send(lowPriorityMsg);
      await broker.send(highPriorityMsg);

      const receivedMessages: AgentMessage[] = [];
      broker.subscribe('agent-1', (msg) => {
        receivedMessages.push(msg);
      });

      // Wait for async delivery
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(receivedMessages[0].payload).toEqual({ order: 'high' });
      expect(receivedMessages[1].payload).toEqual({ order: 'low' });
    });

    it('should respect max queue size', async () => {
      // Fill queue beyond max size
      for (let i = 0; i < 150; i++) {
        const message: AgentMessage = {
          id: `msg-${i}`,
          from: 'agent-0',
          to: 'agent-1',
          type: MessageType.REQUEST,
          priority: Priority.MEDIUM,
          payload: { index: i },
          context: testContext,
          timestamp: Date.now(),
        };
        await broker.send(message);
      }

      expect(broker.getQueueSize('agent-1')).toBeLessThanOrEqual(100);
    });
  });

  describe('message history', () => {
    it('should maintain message history', async () => {
      const message: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: 'agent-1',
        type: MessageType.REQUEST,
        priority: Priority.MEDIUM,
        payload: { test: 'data' },
        context: testContext,
        timestamp: Date.now(),
      };

      await broker.send(message);

      const history = broker.getHistory();
      expect(history).toHaveLength(1);
      expect(history[0]).toEqual(message);
    });

    it('should filter message history', async () => {
      const msg1: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: 'agent-1',
        type: MessageType.REQUEST,
        priority: Priority.MEDIUM,
        payload: { test: 1 },
        context: testContext,
        timestamp: Date.now(),
      };

      const msg2: AgentMessage = {
        id: 'msg-2',
        from: 'agent-1',
        to: 'agent-0',
        type: MessageType.RESPONSE,
        priority: Priority.MEDIUM,
        payload: { test: 2 },
        context: testContext,
        timestamp: Date.now() + 100,
      };

      await broker.send(msg1);
      await broker.send(msg2);

      const filteredHistory = broker.getHistory({
        from: 'agent-0',
        type: MessageType.REQUEST,
      });

      expect(filteredHistory).toHaveLength(1);
      expect(filteredHistory[0]).toEqual(msg1);
    });

    it('should clear message history', async () => {
      const message: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: 'agent-1',
        type: MessageType.REQUEST,
        priority: Priority.MEDIUM,
        payload: { test: 'data' },
        context: testContext,
        timestamp: Date.now(),
      };

      await broker.send(message);
      broker.clearHistory();

      const history = broker.getHistory();
      expect(history).toHaveLength(0);
    });
  });

  describe('statistics', () => {
    it('should provide broker statistics', async () => {
      const handler = vi.fn();
      broker.subscribe('agent-1', handler);

      const message: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: 'agent-2', // Different agent, will be queued
        type: MessageType.REQUEST,
        priority: Priority.HIGH,
        payload: { test: 'data' },
        context: testContext,
        timestamp: Date.now(),
      };

      await broker.send(message);

      const stats = broker.getStats();
      
      expect(stats.subscriberCount).toBe(1);
      expect(stats.queuedMessages).toBe(1);
      expect(stats.historySize).toBe(1);
      expect(stats.messagesByType[MessageType.REQUEST]).toBe(1);
      expect(stats.messagesByPriority[Priority.HIGH]).toBe(1);
    });
  });

  describe('cleanup', () => {
    it('should clear all data', async () => {
      const handler = vi.fn();
      broker.subscribe('agent-1', handler);

      const message: AgentMessage = {
        id: 'msg-1',
        from: 'agent-0',
        to: 'agent-2',
        type: MessageType.REQUEST,
        priority: Priority.MEDIUM,
        payload: { test: 'data' },
        context: testContext,
        timestamp: Date.now(),
      };

      await broker.send(message);
      
      broker.clear();

      const stats = broker.getStats();
      expect(stats.subscriberCount).toBe(0);
      expect(stats.queuedMessages).toBe(0);
      expect(stats.historySize).toBe(0);
    });
  });
});